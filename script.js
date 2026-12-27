// ========================================
// ХИМКАРТОЧКИ
// Основной JavaScript
// ========================================


// ========================================
// НАХОДИМ ЭЛЕМЕНТЫ СТРАНИЦЫ
// ========================================
// ========================================
// SUPABASE
// ========================================

const SUPABASE_URL = "https://itoljitbusamycafwmps.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_JFMVTNy1Yjcz4YHaB_go-g_VPFQTyXR";

// Supabase возвращает ошибки почтовой авторизации в hash.
// Очищаем только заведомо неуспешные переходы, не трогая действующие
// access_token, refresh_token, PKCE code и обычные якоря страницы.
function consumeAuthErrorFragment() {
    const params = new URLSearchParams(window.location.hash.slice(1));
    if (!params.has("error") ||
        (!params.has("error_code") && !params.has("error_description")) ||
        ["access_token", "refresh_token", "code", "token", "token_hash"].some(key => params.has(key))) {
        return null;
    }

    const error = { type: params.get("error"), code: params.get("error_code") };
    for (const key of ["error", "error_code", "error_description", "sb"]) {
        params.delete(key);
    }
    const remaining = params.toString();
    const clean = window.location.pathname + window.location.search +
        (remaining ? "#" + remaining : "");
    window.history.replaceState(window.history.state, "", clean);
    return error;
}

const authRedirectError = consumeAuthErrorFragment();

const supabaseClient =
    window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
    );

// ========================================
// АВТОРИЗАЦИЯ — ИНТЕРФЕЙС
// ========================================

const authButton = document.querySelector("#auth-button");
const authModal = document.querySelector("#auth-modal");
const authCloseButton = document.querySelector("#auth-close-button");
const authTitle = document.querySelector("#auth-title");
const authSubmitButton = document.querySelector("#auth-submit-button");
const authSwitchButton = document.querySelector("#auth-switch-button");
const authMessage = document.querySelector("#auth-message");
const authResendButton = document.querySelector("#auth-resend-button");

let authMode = "login";

let currentAuthSession = null;
let authInitialized = false;
let authReloadPending = false;

// Только гостевые наборы остаются на устройстве. Облачные данные
// каждый раз получаем заново с учётом прав текущего аккаунта.
function isLocalOnlySet(set) {
    return !!set && typeof set === "object" && set.id == null &&
        set.owner_id == null && !set.is_author;
}

let setsInMemory = [];
try {
    const stored = JSON.parse(localStorage.getItem("chemSets") || "[]");
    setsInMemory = Array.isArray(stored) ? stored.filter(isLocalOnlySet) : [];
    localStorage.setItem("chemSets", JSON.stringify(setsInMemory));
} catch (error) {
    console.warn("Не удалось прочитать или очистить локальные наборы:", error);
}

function readSets() {
    return setsInMemory.slice();
}

function writeSets(sets) {
    if (authReloadPending) return;
    setsInMemory = sets.slice();
    try {
        localStorage.setItem("chemSets", JSON.stringify(sets.filter(isLocalOnlySet)));
    } catch (error) {
        console.warn("Не удалось сохранить локальные наборы:", error);
    }
}

function canEditSet(set) {
    return isLocalOnlySet(set) || (!!set?.id &&
        !!currentAuthSession && set.owner_id === currentAuthSession.user.id);
}

if (authRedirectError) {
    authModal.classList.remove("hidden");
    authMessage.textContent = authRedirectError.code === "otp_expired"
        ? "Ссылка из письма устарела или уже использована. Если почта подтверждена, войдите. Иначе введите email и запросите новое письмо."
        : "Не удалось подтвердить вход по ссылке. Попробуйте войти или запросить новое письмо.";
    authResendButton.classList.remove("hidden");
}

authResendButton.addEventListener("click", async () => {
    const email = document.querySelector("#auth-email").value.trim();
    if (!email || !document.querySelector("#auth-email").checkValidity()) {
        authMessage.textContent = "Введите корректный email.";
        return;
    }
    authResendButton.disabled = true;
    authMessage.textContent = "Отправляем письмо...";
    try {
        const { error } = await supabaseClient.auth.resend({ type: "signup", email });
        authMessage.textContent = error
            ? "Не удалось отправить письмо. Проверьте адрес и повторите попытку позже."
            : "Запрос принят. Проверьте почту, включая папку «Спам».";
    } catch {
        authMessage.textContent = "Не удалось связаться с сервисом. Попробуйте позже.";
    } finally {
        authResendButton.disabled = false;
    }
});

authButton.addEventListener("click", async () => {
    if (currentAuthSession) {
        await supabaseClient.auth.signOut();
        return;
    }

    authModal.classList.remove("hidden");
    authMessage.textContent = "";
});

// ========================================
// СОСТОЯНИЕ АВТОРИЗАЦИИ
// ========================================

function updateAuthButton(session) {
    if (authReloadPending) return;
    const previousId = currentAuthSession?.user?.id ?? null;
    const nextId = session?.user?.id ?? null;
    const initial = !authInitialized;
    authInitialized = true;
    currentAuthSession = session;
    window.ChemcardStudent?.onAuthChange(session);
    window.ChemcardTeacher?.onAuthChange(session);
    window.ChemcardGroups?.onAuthChange(session);
    authButton.textContent = session ? "Выйти" : "Войти";

    if (!initial && previousId !== nextId) {
        authReloadPending = true;
        setsInMemory = setsInMemory.filter(isLocalOnlySet);
        // Смена аккаунта сбрасывает открытые карточки, редактор и тесты.
        document.querySelectorAll("main").forEach(page => page.classList.add("hidden"));
        window.location.reload();
        return;
    }

    if (initial) {
        // Запросы Supabase не выполняются внутри callback авторизации.
        setTimeout(() => {
            if (authReloadPending) return;
            void syncSetsFromSupabase();
            void refreshFolderData();
        }, 0);
    }
}

supabaseClient.auth.onAuthStateChange((_event, session) => {
    updateAuthButton(session);
});

authCloseButton.addEventListener("click", () => {
    authModal.classList.add("hidden");
});

authModal.addEventListener("click", (event) => {
    if (event.target === authModal) {
        authModal.classList.add("hidden");
    }
});

authSwitchButton.addEventListener("click", () => {
    authMode = authMode === "login" ? "signup" : "login";

    if (authMode === "login") {
        authTitle.textContent = "Вход";
        authSubmitButton.textContent = "Войти";
        authSwitchButton.textContent =
            "Нет аккаунта? Зарегистрироваться";
    } else {
        authTitle.textContent = "Регистрация";
        authSubmitButton.textContent = "Зарегистрироваться";
        authSwitchButton.textContent =
            "Уже есть аккаунт? Войти";
    }

    authMessage.textContent = "";
});     

// ========================================
// АВТОРИЗАЦИЯ — ВХОД И РЕГИСТРАЦИЯ
// ========================================

authSubmitButton.addEventListener("click", async () => {
    const email = document.querySelector("#auth-email").value.trim();
    const password = document.querySelector("#auth-password").value;

    if (!email || !password) {
        authMessage.textContent =
            "Введите электронную почту и пароль.";
        return;
    }

    authMessage.textContent = "Подождите...";

    if (authMode === "signup") {
        const { error } = await supabaseClient.auth.signUp({
            email: email,
            password: password
        });

        if (error) {
            authMessage.textContent =
                "Ошибка: " + error.message;
            return;
        }

        authMessage.textContent =
            "Регистрация выполнена! Проверьте почту для подтверждения.";
        authResendButton.classList.remove("hidden");
    } else {
        const { error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) {
            authMessage.textContent =
                "Ошибка: " + error.message;
            if (error.code === "email_not_confirmed") {
                authResendButton.classList.remove("hidden");
            }
            return;
        }

        authResendButton.classList.add("hidden");
        authMessage.textContent = "Вы вошли в аккаунт!";
        authModal.classList.add("hidden");
    }
});

const homePage = document.querySelector("#home-page");
const creatorPage = document.querySelector("#creator-page");

const editSetButton =
    document.querySelector("#edit-set-button");

let editingSetIndex = null;

const setPage =
    document.querySelector("#set-page");

const setBackButton =
    document.querySelector("#set-back-button");

const selectedSetTitle =
    document.querySelector("#selected-set-title");

const selectedSetCount =
    document.querySelector("#selected-set-count");

const createSetButton =
    document.querySelector("#create-set-button");

const backButton =
    document.querySelector(".back-button");

const addCardButton =
    document.querySelector("#add-card-button");

const saveSetButton =
    document.querySelector("#save-set-button");

const creatorTitle =
    document.querySelector("#creator-title");

const cardsContainer =
    document.querySelector("#cards-container");

    // ========================================
// ГРУППОВОЙ КОНСТРУКТОР
// ========================================

const groupingCreator =
    document.querySelector("#grouping-creator");


const groupsContainer =
    document.querySelector("#groups-container");


// ========================================
// ХИМИЧЕСКОЕ ФОРМАТИРОВАНИЕ ТЕКСТА
// ========================================

function sanitizeRichHTML(value = "") {

    const source = String(value);

    if (!/<(?:sub|sup|br|img)\b/i.test(source)) {
        const holder = document.createElement("div");
        holder.textContent = source;
        return holder.innerHTML;
    }

    const parser = new DOMParser();
    const root = parser.parseFromString(
        `<div>${source}</div>`,
        "text/html"
    ).body.firstElementChild;

    function cleanNode(node) {
        if (node.nodeType === Node.TEXT_NODE) {
            return document.createTextNode(node.nodeValue || "");
        }

        if (node.nodeType !== Node.ELEMENT_NODE) {
            return document.createDocumentFragment();
        }

        if (node.tagName === "BR") {
            return document.createElement("br");
        }

        if (node.tagName === "IMG") {
            const src = node.getAttribute("src") || "";

            if (
                !src.startsWith(
                    "https://itoljitbusamycafwmps.supabase.co/storage/v1/object/public/card-images/"
                )
            ) {
                return document.createDocumentFragment();
            }

            const image = document.createElement("img");
            image.src = src;
            image.alt = "";
            image.className = "rich-inline-image";

            return image;
        }

        if (node.tagName === "SUB" || node.tagName === "SUP") {
            const cleanElement = document.createElement(
                node.tagName.toLowerCase()
            );

            Array.from(node.childNodes).forEach(function(child) {
                cleanElement.appendChild(cleanNode(child));
            });

            return cleanElement;
        }

        const fragment = document.createDocumentFragment();

        Array.from(node.childNodes).forEach(function(child) {
            fragment.appendChild(cleanNode(child));
        });

        return fragment;
    }

    const result = document.createElement("div");

    Array.from(root.childNodes).forEach(function(child) {
        result.appendChild(cleanNode(child));
    });

    return result.innerHTML;
}


function setRichTextValue(editor, value = "") {

    const stringValue = String(value);

    if (/<(?:sub|sup|br|img)\b/i.test(stringValue)) {
        editor.innerHTML = sanitizeRichHTML(stringValue);
    } else {
        editor.textContent = stringValue;
    }
}


function getRichTextValue(editor) {

    const text = (editor.innerText || "")
        .replace(/\u00a0/g, " ")
        .trim();

    if (
        text === "" &&
        !editor.querySelector("img")
    ) {
        return "";
    }

    // Обычный текст сохраняем как текст; HTML-экранирование выполняется при показе.
    // Иначе знаки <, > и & из Word могли экранироваться повторно.
    if (!editor.querySelector("sub,sup,br,img")) return text;
    return sanitizeRichHTML(editor.innerHTML).trim();
}


function formatChemicalText(value = "") {
    let text = String(value);

    // Если форматирование уже есть — ничего автоматически не меняем
    if (/<(?:sub|sup|br|img)\b/i.test(text)) {
        return sanitizeRichHTML(text);
    }

    // Защищаем HTML-символы
    text = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    // Убираем знак ^ перед зарядом:
    // CO3^2- → CO3 2-
    text = text.replace(
        /\^(\d+)([+-])/g,
        " $1$2"
    );

    // Нижние индексы:
    // H2O → H<sub>2</sub>O
    // Na2CO3 → Na<sub>2</sub>CO<sub>3</sub>
    // Ca(OH)2 → Ca(OH)<sub>2</sub>
    text = text.replace(
        /([A-Za-z\)])(\d+)/g,
        "$1<sub>$2</sub>"
    );

    // Заряд после числа:
    // 2+ → 2+
    // 3- → 3-
    text = text.replace(
        /<sub>(\d+)<\/sub>([+-])(?=\s|$)/g,
        "<sub>$1</sub><sup>$2</sup>"
    );

    // Заряд непосредственно после элемента:
    // Na+ → Na+
    // Cl- → Cl-
    text = text.replace(
        /([A-Za-z\)])([+-])(?=\s|$)/g,
        "$1<sup>$2</sup>"
    );

    return text;
}


// Отдельная лупа: нажатие на неё не выбирает ответ и не переворачивает карточку.
const imagePreviewDialog = document.querySelector("#image-preview");
const imagePreviewImg = document.querySelector("#image-preview-img");
const imagePreviewControls = document.querySelector("#image-preview-controls");
const imagePreviewCount = document.querySelector("#image-preview-count");
const imagePreviewPrev = document.querySelector("#image-preview-prev");
const imagePreviewNext = document.querySelector("#image-preview-next");
let previewImages = [];
let previewIndex = 0;

function renderPreviewImage() {
    imagePreviewImg.src = previewImages[previewIndex];
    imagePreviewControls.classList.toggle("hidden", previewImages.length < 2);
    imagePreviewCount.textContent = (previewIndex + 1) + " / " + previewImages.length;
    imagePreviewPrev.disabled = previewIndex === 0;
    imagePreviewNext.disabled = previewIndex >= previewImages.length - 1;
}

function openImagePreview(element) {
    previewImages = Array.from(element.querySelectorAll("img.rich-inline-image"), image => image.src);
    if (!previewImages.length) return;
    previewIndex = 0;
    renderPreviewImage();
    if (!imagePreviewDialog.open) imagePreviewDialog.showModal();
}

document.querySelector("#image-preview-close").addEventListener("click", () => imagePreviewDialog.close());
imagePreviewPrev.addEventListener("click", () => {
    if (previewIndex > 0) { previewIndex--; renderPreviewImage(); }
});
imagePreviewNext.addEventListener("click", () => {
    if (previewIndex < previewImages.length - 1) { previewIndex++; renderPreviewImage(); }
});
imagePreviewDialog.addEventListener("click", event => {
    if (event.target === imagePreviewDialog) imagePreviewDialog.close();
});
imagePreviewDialog.addEventListener("close", () => {
    imagePreviewImg.removeAttribute("src");
    previewImages = [];
});

function addImagePreviewButton(element, container = element) {
    const images = element.querySelectorAll("img.rich-inline-image");
    element.classList.toggle("has-study-images", images.length > 0);
    if (!images.length) return;
    images.forEach(image => { image.draggable = false; });
    const zoom = document.createElement("button");
    zoom.type = "button";
    zoom.className = "image-zoom-button";
    zoom.textContent = "🔍";
    zoom.title = "Увеличить изображение";
    zoom.setAttribute("aria-label", "Увеличить изображение");
    zoom.draggable = false;
    zoom.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        openImagePreview(element);
    });
    container.appendChild(zoom);
}

// Вариант ответа остаётся обычной кнопкой. Лупа находится рядом,
// а не внутри кнопки, чтобы не нарушать HTML и выбор ответа.
function appendStudyOption(container, button) {
    if (!button.querySelector("img.rich-inline-image")) {
        container.appendChild(button);
        return;
    }
    const wrapper = document.createElement("div");
    wrapper.className = "study-option-wrap";
    wrapper.appendChild(button);
    addImagePreviewButton(button, wrapper);
    container.appendChild(wrapper);
}

function setRichTextContent(element, value = "") {
    const stringValue = String(value);

    // В flex-карточках формулы должны быть единым текстовым блоком,
    // иначе отдельные текстовые узлы, sub/sup и изображения разъезжаются.
    if (element.matches(".matching-term, .matching-answer, .grouping-item")) {
        const content = document.createElement("span");
        content.className = "card-text";
        content.innerHTML = formatChemicalText(stringValue);
        element.replaceChildren(content);
    } else {
        element.innerHTML = formatChemicalText(stringValue);
    }
    if (element.matches(".matching-term, .matching-answer, .grouping-item, .grouping-target-title, .flashcard-term, .flashcard-answer, .quiz-term, .test-term")) {
        addImagePreviewButton(element);
    }
}


function getPlainRichText(value = "") {

    const holder = document.createElement("div");
    setRichTextContent(holder, value);

    return holder.textContent || "";
}

async function uploadCardImage(file) {

    if (!currentAuthSession) {
        alert("Чтобы вставить картинку, войдите в аккаунт.");
        return null;
    }

    const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif"
    ];

    if (!allowedTypes.includes(file.type)) {
        alert("Можно загружать PNG, JPG, WEBP или GIF.");
        return null;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert("Размер картинки не должен превышать 5 МБ.");
        return null;
    }

    const extension =
        file.name.split(".").pop().toLowerCase();

    const randomId =
        typeof crypto !== "undefined" &&
        crypto.randomUUID
            ? crypto.randomUUID()
            : Date.now() +
              "-" +
              Math.random()
                  .toString(16)
                  .slice(2);

    const path =
        `${currentAuthSession.user.id}/${randomId}.${extension}`;

    const { error } =
        await supabaseClient.storage
            .from("card-images")
            .upload(path, file, {
                contentType: file.type,
                upsert: false
            });

    if (error) {
        alert(
            "Не удалось загрузить картинку: " +
            error.message
        );
        return null;
    }

    const { data } =
        supabaseClient.storage
            .from("card-images")
            .getPublicUrl(path);

    return data.publicUrl;
}

function createRichTextField(className, placeholder, value = "") {

    const wrapper = document.createElement("div");
    wrapper.className = "rich-text-field";

    const toolbar = document.createElement("div");
    toolbar.className = "rich-text-toolbar";

    const subButton = document.createElement("button");
    subButton.type = "button";
    subButton.className = "rich-format-button";
    subButton.innerHTML = "x<sub>2</sub>";
    subButton.title = "Подстрочный индекс";
    subButton.setAttribute("aria-label", "Подстрочный индекс");

    const supButton = document.createElement("button");
    supButton.type = "button";
    supButton.className = "rich-format-button";
    supButton.innerHTML = "x<sup>2</sup>";
    supButton.title = "Надстрочный индекс / заряд";
    supButton.setAttribute("aria-label", "Надстрочный индекс / заряд");

    toolbar.appendChild(subButton);
    toolbar.appendChild(supButton);

    const imageButton = document.createElement("button");
    imageButton.type = "button";
    imageButton.className = "rich-format-button";
    imageButton.textContent = "🖼️";
    imageButton.title = "Вставить картинку";
    imageButton.setAttribute("aria-label", "Вставить картинку");

    const imageInput = document.createElement("input");
    imageInput.type = "file";
    imageInput.accept = "image/png,image/jpeg,image/webp,image/gif";
    imageInput.style.display = "none";

    toolbar.appendChild(imageButton);
    toolbar.appendChild(imageInput);

    let savedRange = null;

    function saveSelection() {
        const selection = window.getSelection();

        if (!selection || selection.rangeCount === 0) {
            return;
        }

        const range = selection.getRangeAt(0);

        if (editor.contains(range.commonAncestorContainer)) {
            savedRange = range.cloneRange();
        }
    }

    const editor = document.createElement("div");
    editor.className = className + " rich-text-editor";
    editor.contentEditable = "true";
    editor.setAttribute("role", "textbox");
    editor.setAttribute("aria-multiline", "true");
    editor.setAttribute("data-placeholder", placeholder);
    editor.spellcheck = true;

    setRichTextValue(editor, value);

    function applyFormat(command) {
        editor.focus();
        document.execCommand(command, false, null);
    }

    // Не даём кнопке забрать выделение текста.
    subButton.addEventListener("mousedown", function(event) {
        event.preventDefault();
    });

    supButton.addEventListener("mousedown", function(event) {
        event.preventDefault();
    });

    subButton.addEventListener("click", function() {
        applyFormat("subscript");
    });

    supButton.addEventListener("click", function() {
        applyFormat("superscript");
    });

    imageButton.addEventListener("mousedown", function(event) {
        event.preventDefault();
        saveSelection();
    });

    imageButton.addEventListener("click", function() {
        imageInput.click();
    });

    imageInput.addEventListener("change", async function() {
        const file = imageInput.files[0];

        if (!file) {
            return;
        }

        const imageUrl = await uploadCardImage(file);

        if (imageUrl) {
            editor.focus();

            const image = document.createElement("img");
            image.src = imageUrl;
            image.alt = "";
            image.className = "rich-inline-image";

            if (savedRange) {
                const selection = window.getSelection();

                selection.removeAllRanges();
                selection.addRange(savedRange);

                savedRange.deleteContents();
                savedRange.insertNode(image);

                const newRange = document.createRange();
                newRange.setStartAfter(image);
                newRange.collapse(true);

                selection.removeAllRanges();
                selection.addRange(newRange);
            } else {
                editor.appendChild(image);
            }
        }

        imageInput.value = "";
    });

    editor.addEventListener("paste", async function(event) {
        const items = event.clipboardData?.items;

        if (!items) {
            return;
        }

        let imageFile = null;

        for (const item of items) {
            if (item.type.startsWith("image/")) {
                imageFile = item.getAsFile();
                break;
            }
        }

        if (!imageFile) {
            return;
        }

        event.preventDefault();

        saveSelection();

        const imageUrl = await uploadCardImage(imageFile);

        if (!imageUrl) {
            return;
        }

        editor.focus();

        const image = document.createElement("img");
        image.src = imageUrl;
        image.alt = "";
        image.className = "rich-inline-image";

        if (savedRange) {
            const selection = window.getSelection();

            selection.removeAllRanges();
            selection.addRange(savedRange);

            savedRange.deleteContents();
            savedRange.insertNode(image);

            const newRange = document.createRange();
            newRange.setStartAfter(image);
            newRange.collapse(true);

            selection.removeAllRanges();
            selection.addRange(newRange);
        } else {
            editor.appendChild(image);
        }
    });

    wrapper.appendChild(toolbar);
    wrapper.appendChild(editor);

    return wrapper;
}

const addGroupButton =
    document.querySelector("#add-group-button");

const setsContainer =
    document.querySelector("#sets-container");

const foldersContainer =
    document.querySelector("#folders-container");

let savedFolders = [];
let currentUserIsAuthor = false;
let currentFolderId = null;

const titleSizeStorageKey = "chemcardTitleSizes";

function getTitleSizePreferences() {
    try { return JSON.parse(localStorage.getItem(titleSizeStorageKey)) || {}; }
    catch (_) { return {}; }
}

function applyTitleSize(element, key, defaultSize) {
    const preferences = getTitleSizePreferences();
    element.style.fontSize = (preferences[key] || defaultSize) + "px";
}

function addTitleSizeControl(container, key, defaultSize, titleElement) {
    const label = document.createElement("label");
    label.className = "title-size-control";
    label.textContent = "Размер названия: ";
    const select = document.createElement("select");
    [14, 16, 18, 20, 22, 24, 26, 28, 30].forEach(size => {
        const option = document.createElement("option");
        option.value = String(size);
        option.textContent = size + " px";
        select.appendChild(option);
    });
    const preferences = getTitleSizePreferences();
    select.value = String(preferences[key] || defaultSize);
    select.addEventListener("change", () => {
        const updated = getTitleSizePreferences();
        updated[key] = Number(select.value);
        localStorage.setItem(titleSizeStorageKey, JSON.stringify(updated));
        titleElement.style.fontSize = select.value + "px";
    });
    label.appendChild(select);
    container.appendChild(label);
}

function createManageMenu() {
    const details = document.createElement("details");
    details.className = "item-manage-menu";
    const summary = document.createElement("summary");
    summary.textContent = "✎";
    summary.title = "Настройки";
    summary.setAttribute("aria-label", "Настройки элемента");
    details.appendChild(summary);
    const panel = document.createElement("div");
    panel.className = "item-manage-panel";
    details.appendChild(panel);
    return { details, panel };
}

function getFolderPath(folderId) {
    const parts = [];
    let folder = savedFolders.find(item => item.id === folderId);
    const visited = new Set();
    while (folder && !visited.has(folder.id)) {
        visited.add(folder.id);
        parts.unshift(folder.name);
        folder = folder.parent_id ? savedFolders.find(item => item.id === folder.parent_id) : null;
    }
    return parts.join(" / ");
}

async function loadFoldersFromSupabase() {
    const { data, error } = await supabaseClient
        .from("folders")
        .select("*")
        .order("created_at", { ascending: true });

    if (error) {
        console.error("Ошибка загрузки папок:", error);
        return [];
    }
    return data || [];
}

async function refreshFolderData() {
    if (authReloadPending) return;
    const userId = currentAuthSession?.user?.id ?? null;
    const folders = await loadFoldersFromSupabase();
    if (authReloadPending || userId !== (currentAuthSession?.user?.id ?? null)) return;

    let isAuthor = false;
    if (userId) {
        const { data, error } = await supabaseClient
            .from("author_users")
            .select("user_id")
            .eq("user_id", userId)
            .maybeSingle();
        isAuthor = !error && !!data;
    }
    if (authReloadPending || userId !== (currentAuthSession?.user?.id ?? null)) return;
    savedFolders = folders;
    currentUserIsAuthor = isAuthor;
    window.ChemcardTeacher?.setAuthorStatus(isAuthor);
    window.ChemcardGroups?.setAuthorStatus(isAuthor);
    renderSets();
}

async function createFolder() {
    if (!currentUserIsAuthor || !currentAuthSession) return;
    const name = prompt("Название новой папки:");
    if (!name || !name.trim()) return;

    const { error } = await supabaseClient.from("folders").insert({
        name: name.trim(),
        owner_id: currentAuthSession.user.id,
        parent_id: currentFolderId
    });
    if (error) {
        console.error("Ошибка создания папки:", error);
        alert("Не удалось создать папку: " + error.message);
        return;
    }
    await refreshFolderData();
}

async function renameFolder(folder) {
    if (!currentUserIsAuthor || !currentAuthSession ||
        folder.owner_id !== currentAuthSession.user.id) return;

    const name = prompt("Новое название папки:", folder.name);
    if (!name || !name.trim()) return;

    const { error } = await supabaseClient.from("folders")
        .update({ name: name.trim() }).eq("id", folder.id);
    if (error) {
        console.error("Ошибка переименования папки:", error);
        alert("Не удалось переименовать папку: " + error.message);
        return;
    }
    await refreshFolderData();
}

async function deleteFolder(folder) {
    if (!currentUserIsAuthor || !currentAuthSession ||
        folder.owner_id !== currentAuthSession.user.id) return;

    if (!confirm(`Удалить папку «${folder.name}»? Вложенные папки переместятся на уровень выше, а наборы останутся на сайте без папки.`)) return;

    // Сначала поднимаем вложенные папки на уровень удаляемой папки.
    const { error: childrenError } = await supabaseClient.from("folders")
        .update({ parent_id: folder.parent_id || null }).eq("parent_id", folder.id);
    if (childrenError) {
        alert("Не удалось переместить вложенные папки: " + childrenError.message);
        return;
    }

    const { error: setsError } = await supabaseClient.from("sets")
        .update({ folder_id: null }).eq("folder_id", folder.id);
    if (setsError) {
        alert("Не удалось извлечь наборы из папки: " + setsError.message);
        return;
    }

    const { error } = await supabaseClient.from("folders")
        .delete().eq("id", folder.id);
    if (error) {
        console.error("Ошибка удаления папки:", error);
        alert("Не удалось удалить папку: " + error.message);
        return;
    }
    await syncSetsFromSupabase();
    await refreshFolderData();
}

async function moveSetToFolder(set, folderId) {
    if (!currentUserIsAuthor || !currentAuthSession || !set.is_author ||
        set.owner_id !== currentAuthSession.user.id || !set.id) {
        alert("Перемещать можно только собственные авторские наборы.");
        return;
    }

    const newFolderId = folderId || null;
    if (newFolderId) {
        const targetFolder = savedFolders.find(folder => folder.id === newFolderId);
        if (!targetFolder || targetFolder.owner_id !== currentAuthSession.user.id) {
            alert("Можно выбрать только свою папку.");
            return;
        }
    }

    const { error } = await supabaseClient.from("sets")
        .update({ folder_id: newFolderId }).eq("id", set.id);
    if (error) {
        console.error("Ошибка перемещения набора:", error);
        alert("Не удалось переместить набор: " + error.message);
        return;
    }

    const localSets = readSets();
    const localIndex = localSets.findIndex(item => item.id === set.id);
    if (localIndex !== -1) {
        localSets[localIndex].folder_id = newFolderId;
        writeSets(localSets);
    }
    await syncSetsFromSupabase();
}

async function moveFolder(folder, parentId) {
    if (!currentUserIsAuthor || !currentAuthSession || folder.owner_id !== currentAuthSession.user.id) return;
    const newParentId = parentId || null;
    if (newParentId === folder.id) {
        alert("Папку нельзя поместить внутрь самой себя.");
        return;
    }
    let ancestor = newParentId;
    while (ancestor) {
        if (ancestor === folder.id) {
            alert("Нельзя переместить папку внутрь её собственного подраздела.");
            return;
        }
        const parent = savedFolders.find(item => item.id === ancestor);
        ancestor = parent ? parent.parent_id : null;
    }
    if (newParentId) {
        const target = savedFolders.find(item => item.id === newParentId);
        if (!target || target.owner_id !== currentAuthSession.user.id) {
            alert("Можно вложить папку только в свою папку.");
            return;
        }
    }
    const { error } = await supabaseClient.from("folders")
        .update({ parent_id: newParentId }).eq("id", folder.id);
    if (error) {
        alert("Не удалось переместить папку: " + error.message);
        return;
    }
    await refreshFolderData();
}


// ========================================
// ПРАВИЛЬНОЕ СКЛОНЕНИЕ "КАРТОЧКА"
// ========================================

function getCardWord(number) {

    const lastTwo = number % 100;
    const lastOne = number % 10;

    if (lastTwo >= 11 && lastTwo <= 14) {
        return "карточек";
    }

    if (lastOne === 1) {
        return "карточка";
    }

    if (lastOne >= 2 && lastOne <= 4) {
        return "карточки";
    }

    return "карточек";
}

// ========================================
// ПРАВИЛЬНОЕ СКЛОНЕНИЕ "ГРУППА"
// ========================================

function getGroupWord(number) {

    if (
        number % 10 === 1 &&
        number % 100 !== 11
    ) {
        return "группа";
    }

    if (
        number % 10 >= 2 &&
        number % 10 <= 4 &&
        (
            number % 100 < 10 ||
            number % 100 >= 20
        )
    ) {
        return "группы";
    }

    return "групп";
}


// ========================================
// ОТКРЫВАЕМ СОЗДАНИЕ НАБОРА
// ========================================

createSetButton.addEventListener(
    "click",
    function() {

        editingSetIndex = null;

        creatorTitle.textContent = "Создание набора";
        saveSetButton.textContent = "Сохранить набор";

        homePage.classList.add("hidden");
        creatorPage.classList.remove("hidden");

        // Если конструктор пустой —
        // сразу создаём первую карточку
        if (cardsContainer.children.length === 0) {
            addCard();
        }
    }
);


// ========================================
// ВОЗВРАЩАЕМСЯ ИЗ СОЗДАНИЯ НАБОРА
// ========================================

backButton.addEventListener(
    "click",
    function() {

        creatorPage.classList.add("hidden");
        homePage.classList.remove("hidden");

        renderSets();
    }
);


// ========================================
// ОБНОВЛЯЕМ НОМЕРА КАРТОЧЕК
// ========================================

function updateCardNumbers() {

    const cards =
        document.querySelectorAll(".card");

    cards.forEach(
        function(card, index) {

            const title =
                card.querySelector(".card-title");

            title.textContent = index + 1;
        }
    );
}


// ========================================
// ДОБАВЛЕНИЕ КАРТОЧКИ
// ========================================

function addCard(termValue = "", answerValue = "") {

    const card = document.createElement("div");
    card.className = "card";

    card.innerHTML = `
        <div class="card-header">
            <strong class="card-title">1</strong>
            <button class="delete-card" type="button">🗑</button>
        </div>

        <label>Термин</label>
        <div class="term-editor-host"></div>

        <label>Ответ</label>
        <div class="answer-editor-host"></div>
    `;

    card.querySelector(".term-editor-host").appendChild(
        createRichTextField(
            "term-input",
            "Например: Na₂CO₃",
            termValue
        )
    );

    card.querySelector(".answer-editor-host").appendChild(
        createRichTextField(
            "answer-input",
            "Например: Na",
            answerValue
        )
    );

    cardsContainer.appendChild(card);

    card.querySelector(".delete-card").addEventListener(
        "click",
        function() {
            card.remove();
            updateCardNumbers();
        }
    );

    updateCardNumbers();
}

// ========================================
// ДОБАВЛЕНИЕ ГРУППЫ
// ========================================

function addGroup(groupTitle = "", items = []) {

    const group = document.createElement("div");
    group.className = "group-card";

    group.innerHTML = `
        <div class="group-card-header">
            <div class="group-title-editor-host"></div>
            <button class="delete-group" type="button">🗑</button>
        </div>

        <div class="group-items"></div>

        <button class="add-group-item" type="button">
            + Добавить элемент
        </button>
    `;

    groupsContainer.appendChild(group);

    group.querySelector(".group-title-editor-host").appendChild(
        createRichTextField(
            "group-title-input",
            "Название группы",
            groupTitle
        )
    );

    const itemsContainer = group.querySelector(".group-items");
    const addItemButton = group.querySelector(".add-group-item");

    function addItem(value = "") {

        const item = document.createElement("div");
        item.className = "group-item";

        item.innerHTML = `
            <div class="group-item-editor-host"></div>
            <button class="delete-group-item" type="button">🗑</button>
        `;

        item.querySelector(".group-item-editor-host").appendChild(
            createRichTextField(
                "group-item-input",
                "Например: CO₂",
                value
            )
        );

        itemsContainer.appendChild(item);

        item.querySelector(".delete-group-item").addEventListener(
            "click",
            function() {
                item.remove();
            }
        );
    }

    addItemButton.addEventListener("click", function() {
        addItem();
    });

    if (items.length > 0) {
        items.forEach(function(item) {
            addItem(item);
        });
    } else {
        addItem();
    }

    group.querySelector(".delete-group").addEventListener(
        "click",
        function() {
            group.remove();
            updateGroupNumbers();
        }
    );

    updateGroupNumbers();
}

// ========================================
// НУМЕРАЦИЯ ГРУПП
// ========================================

function updateGroupNumbers() {
    // Нумерация больше не нужна:
    // название группы находится прямо в её шапке.
}


// ========================================
// КНОПКА "ДОБАВИТЬ ГРУППУ"
// ========================================

addGroupButton.addEventListener(
    "click",
    function() {

        addGroup();

    }
);

// ========================================
// ПЕРЕКЛЮЧЕНИЕ ТИПА НАБОРА
// ========================================

document
    .querySelectorAll(
        'input[name="set-type"]'
    )
    .forEach(
        function(radio) {

            radio.addEventListener(
                "change",
                function() {

                    if (
                        this.value ===
                        "grouping"
                    ) {

                        cardsContainer
                            .classList
                            .add("hidden");

                        addCardButton
                            .classList
                            .add("hidden");

                        groupingCreator
                            .classList
                            .remove("hidden");


                        // Если групп ещё нет —
                        // создаём первую.

                        if (
                            groupsContainer
                                .children
                                .length === 0
                        ) {

                            addGroup();

                        }

                    } else {

                        cardsContainer
                            .classList
                            .remove("hidden");

                        addCardButton
                            .classList
                            .remove("hidden");

                        groupingCreator
                            .classList
                            .add("hidden");

                    }

                }
            );

        }
    );

// ========================================
// КНОПКА "+ ДОБАВИТЬ КАРТОЧКУ"
// ========================================

addCardButton.addEventListener(
    "click",
    function() {

        addCard();
    }
);

// ========================================
// СОХРАНЕНИЕ НАБОРА
// ========================================

// ========================================
// СОХРАНЕНИЕ НАБОРА
// ========================================

saveSetButton.addEventListener(
    "click",
    async function() {

        const title =
            document
                .querySelector("#set-title")
                .value
                .trim();


        if (title === "") {

            alert(
                "Введите название набора."
            );

            return;

        }


        const setType =
            document
                .querySelector(
                    'input[name="set-type"]:checked'
                )
                .value;


        // ========================================
        // ОБЫЧНЫЙ НАБОР
        // ========================================

        if (setType === "cards") {

            const cards = [];

            const allCards =
                document.querySelectorAll(
                    ".card"
                );


            allCards.forEach(
                function(card) {

                    const term =
                        getRichTextValue(
                            card.querySelector(
                                ".term-input"
                            )
                        );


                    const answer =
                        getRichTextValue(
                            card.querySelector(
                                ".answer-input"
                            )
                        );


                    if (
                        term !== "" ||
                        answer !== ""
                    ) {

                        cards.push({
                            term: term,
                            answer: answer
                        });

                    }

                }
            );


            if (cards.length === 0) {

                alert(
                    "Добавьте хотя бы одну карточку."
                );

                return;

            }


            saveSetButton.disabled = true;

            await saveSetData({
                title: title,
                cards: cards
            });

            saveSetButton.disabled = false;


            return;

        }


        // ========================================
        // ГРУППОВОЙ НАБОР
        // ========================================

        const groups = [];


        const groupElements =
            groupsContainer.querySelectorAll(
                ".group-card"
            );


        groupElements.forEach(
            function(group) {

                const groupTitle =
                    getRichTextValue(
                        group.querySelector(
                            ".group-title-input"
                        )
                    );


                const items = [];


                group
                    .querySelectorAll(
                        ".group-item-input"
                    )
                    .forEach(
                        function(input) {

                            const value =
                                getRichTextValue(input);


                            if (
                                value !== ""
                            ) {

                                items.push(
                                    value
                                );

                            }

                        }
                    );


                if (
                    groupTitle !== "" &&
                    items.length > 0
                ) {

                    groups.push({
                        title: groupTitle,
                        items: items
                    });

                }

            }
        );


        if (groups.length < 2) {

            alert(
                "Добавьте хотя бы две группы."
            );

            return;

        }


        saveSetButton.disabled = true;

        await saveSetData({
            title: title,
            type: "grouping",
            groups: groups
        });

        saveSetButton.disabled = false;

    }
);


// ========================================
// СОХРАНЕНИЕ ДАННЫХ В LOCALSTORAGE
// ========================================

async function saveSetData(setData) {

    const {
        data: { session }
    } = await supabaseClient.auth.getSession();

    if (authReloadPending ||
        (session?.user?.id ?? null) !== (currentAuthSession?.user?.id ?? null)) return;

    // Если пользователь не вошёл —
    // пока сохраняем набор только локально
    if (!session) {

        const savedSets =
            readSets();

        if (
            editingSetIndex !== null &&
            savedSets[editingSetIndex]
        ) {
            savedSets[editingSetIndex] = setData;

            alert(
                "Изменения сохранены!"
            );

        } else {
            savedSets.push(setData);

            alert(
                "Набор сохранён!"
            );
        }

        writeSets(savedSets);

        editingSetIndex = null;

        document
            .querySelector("#set-title")
            .value = "";

        cardsContainer.innerHTML = "";
        groupsContainer.innerHTML = "";

        const cardsRadio =
            document.querySelector(
                'input[name="set-type"][value="cards"]'
            );

        if (cardsRadio) {
            cardsRadio.checked = true;
        }

        cardsContainer
            .classList
            .remove("hidden");

        addCardButton
            .classList
            .remove("hidden");

        groupingCreator
            .classList
            .add("hidden");

        creatorPage
            .classList
            .add("hidden");

        setPage
            .classList
            .add("hidden");

        homePage
            .classList
            .remove("hidden");

        renderSets();

        return;
    }


    // ========================================
    // ПРОВЕРЯЕМ, ЯВЛЯЕТСЯ ЛИ ПОЛЬЗОВАТЕЛЬ АВТОРОМ
    // ========================================

    const { data: authorData } =
        await supabaseClient
            .from("author_users")
            .select("user_id")
            .eq("user_id", session.user.id)
            .maybeSingle();

    const isAuthor =
        !!authorData;


    // ========================================
    // СОХРАНЯЕМ В SUPABASE
    // ========================================

    const cloudData = {
        title: setData.title,
        type: setData.type || "cards",
        data: {
            cards: setData.cards || [],
            groups: setData.groups || []
        },
        owner_id: session.user.id,
        is_author: isAuthor
    };


    let savedCloudSet = null;
    let cloudError = null;


    // ========================================
    // НОВЫЙ НАБОР
    // ========================================

    if (
        editingSetIndex === null
    ) {

        const result =
            await supabaseClient
                .from("sets")
                .insert(cloudData)
                .select()
                .single();

        savedCloudSet = result.data;
        cloudError = result.error;

    } else {

        const savedSets =
            readSets();

        const oldSet =
            savedSets[editingSetIndex];


        if (oldSet && oldSet.id) {

            const result =
                await supabaseClient
                    .from("sets")
                    .update(cloudData)
                    .eq("id", oldSet.id)
                    .select()
                    .single();

            savedCloudSet = result.data;
            cloudError = result.error;

        } else {

            const result =
                await supabaseClient
                    .from("sets")
                    .insert(cloudData)
                    .select()
                    .single();

            savedCloudSet = result.data;
            cloudError = result.error;
        }
    }


    // ========================================
    // ЕСЛИ SUPABASE ВЕРНУЛА ОШИБКУ
    // ========================================

    if (cloudError) {

        console.error(
            "Ошибка сохранения набора в Supabase:",
            cloudError
        );

        alert(
            "Не удалось сохранить набор в облако.\n\n" +
            cloudError.message
        );

        return;
    }


    // ========================================
    // СОХРАНЯЕМ ОБЛАЧНЫЙ НАБОР ЛОКАЛЬНО
    // ========================================

    const localSets =
        readSets();


    if (authReloadPending || session.user.id !== currentAuthSession?.user?.id) return;

    const localSet = {
        id: savedCloudSet.id,
        title: savedCloudSet.title,
        type: savedCloudSet.type,
        cards: Array.isArray(savedCloudSet.data?.cards) ? savedCloudSet.data.cards : [],
        groups: Array.isArray(savedCloudSet.data?.groups) ? savedCloudSet.data.groups : [],
        owner_id: savedCloudSet.owner_id,
        is_author: savedCloudSet.is_author,
        folder_id: savedCloudSet.folder_id || null
    };


    if (
        editingSetIndex !== null &&
        localSets[editingSetIndex]
    ) {
        localSets[editingSetIndex] =
            localSet;

        alert(
            "Изменения сохранены!"
        );

    } else {

        localSets.push(localSet);

        alert(
            isAuthor
                ? "Авторский набор сохранён!"
                : "Набор сохранён!"
        );
    }


    writeSets(localSets);


    // ========================================
    // ОЧИЩАЕМ РЕДАКТОР
    // ========================================

    editingSetIndex = null;

    document
        .querySelector("#set-title")
        .value = "";

    cardsContainer.innerHTML = "";
    groupsContainer.innerHTML = "";


    const cardsRadio =
        document.querySelector(
            'input[name="set-type"][value="cards"]'
        );

    if (cardsRadio) {
        cardsRadio.checked = true;
    }


    cardsContainer
        .classList
        .remove("hidden");

    addCardButton
        .classList
        .remove("hidden");

    groupingCreator
        .classList
        .add("hidden");

    creatorPage
        .classList
        .add("hidden");

    setPage
        .classList
        .add("hidden");

    homePage
        .classList
        .remove("hidden");


    renderSets();
}

// ========================================
// ЗАГРУЗКА НАБОРОВ ИЗ SUPABASE
// ========================================

async function loadSetsFromSupabase() {

    const { data, error } =
        await supabaseClient
            .from("sets")
            .select("*")
            .order("created_at", {
                ascending: true
            });

    if (error) {

        console.error(
            "Ошибка загрузки наборов из Supabase:",
            error
        );

        return null;
    }

    return data.map(function(row) {

        return {
            id: row.id,
            title: row.title,
            type: row.type,
            cards: Array.isArray(row.data?.cards) ? row.data.cards : [],
            groups: Array.isArray(row.data?.groups) ? row.data.groups : [],
            owner_id: row.owner_id,
            is_author: row.is_author,
            folder_id: row.folder_id || null
        };

    });
}

// ========================================
// СИНХРОНИЗАЦИЯ НАБОРОВ С SUPABASE
// ========================================

async function syncSetsFromSupabase() {
    if (authReloadPending) return;
    const userId = currentAuthSession?.user?.id ?? null;
    const cloudSets = await loadSetsFromSupabase();
    if (!cloudSets || authReloadPending ||
        userId !== (currentAuthSession?.user?.id ?? null)) return;

    const byId = new Map(cloudSets.map(set => [set.id, set]));
    const merged = [];
    for (const set of readSets()) {
        if (isLocalOnlySet(set)) {
            merged.push(set);
        } else if (byId.has(set.id)) {
            merged.push(byId.get(set.id));
            byId.delete(set.id);
        }
    }
    merged.push(...byId.values());
    writeSets(merged);
    renderSets();
}

// ========================================
// ПОКАЗЫВАЕМ СОХРАНЁННЫЕ НАБОРЫ
// ========================================

function renderSets() {

    // ========================================
    // СКОЛЬКО ЭЛЕМЕНТОВ ПОКАЗЫВАЕМ У НАБОРА
    // ========================================

    function getSetItemCount(set) {

        // Для группового набора —
        // количество групп
        if (
            set.type === "grouping" &&
            set.groups
        ) {
            return set.groups.length;
        }

        // Для обычного набора —
        // количество карточек
        return set.cards
            ? set.cards.length
            : 0;
    }


    // ========================================
    // ОЧИЩАЕМ КОНТЕЙНЕР
    // ========================================

    setsContainer.innerHTML = "";


    // ========================================
    // ПОЛУЧАЕМ НАБОРЫ
    // ========================================

    const savedSets =
        readSets();

    foldersContainer.innerHTML = "";

    // Навигация по иерархии папок: на экране видны только текущий уровень.
    const currentFolder = currentFolderId
        ? savedFolders.find(folder => folder.id === currentFolderId)
        : null;
    if (currentFolderId && !currentFolder) currentFolderId = null;

    const navigation = document.createElement("div");
    navigation.style.cssText = "display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 14px;";
    if (currentFolder) {
        const back = document.createElement("button");
        back.type = "button";
        back.className = "secondary-button";
        back.textContent = "← Назад";
        back.addEventListener("click", () => {
            currentFolderId = currentFolder.parent_id || null;
            renderSets();
        });
        navigation.appendChild(back);
        const crumb = document.createElement("span");
        crumb.textContent = getFolderPath(currentFolder.id);
        crumb.style.fontWeight = "600";
        navigation.appendChild(crumb);
    }
    if (currentUserIsAuthor) {
        const createButton = document.createElement("button");
        createButton.type = "button";
        createButton.className = "secondary-button";
        createButton.textContent = "+ Создать папку";
        createButton.addEventListener("click", createFolder);
        navigation.appendChild(createButton);
    }
    if (navigation.children.length) foldersContainer.appendChild(navigation);

    const visibleFolders = savedFolders.filter(folder =>
        (folder.parent_id || null) === (currentFolderId || null)
    );
    if (visibleFolders.length) {
        const folderGrid = document.createElement("div");
        folderGrid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,190px),1fr));gap:10px;margin-bottom:16px;";
        visibleFolders.forEach(folder => {
            const tile = document.createElement("div");
            tile.className = "folder-tile";
            tile.style.cssText = "border:1px solid #ddd;border-radius:12px;padding:13px;min-width:0;";
            const open = document.createElement("button");
            open.type = "button";
            open.textContent = "📁 " + folder.name + "  ›";
            open.style.cssText = "display:block;width:100%;text-align:left;border:0;background:transparent;padding:4px 0 10px;font:inherit;font-weight:600;cursor:pointer;overflow-wrap:anywhere;";
            open.addEventListener("click", () => { currentFolderId = folder.id; renderSets(); });
            tile.appendChild(open);

            const folderTitleKey = "folder:" + folder.id;
            applyTitleSize(open, folderTitleKey, 18);
            if (currentUserIsAuthor && currentAuthSession && folder.owner_id === currentAuthSession.user.id) {
                const menu = createManageMenu();
                const rename = document.createElement("button");
                rename.type = "button"; rename.className = "secondary-button"; rename.textContent = "Переименовать";
                rename.addEventListener("click", () => renameFolder(folder));
                const remove = document.createElement("button");
                remove.type = "button"; remove.className = "secondary-button danger-button"; remove.textContent = "Удалить папку";
                remove.addEventListener("click", () => deleteFolder(folder));
                menu.panel.append(rename, remove);

                const moveLabel = document.createElement("label");
                moveLabel.className = "title-size-control";
                moveLabel.textContent = "Расположение: ";
                const moveSelect = document.createElement("select");
                const rootOption = document.createElement("option"); rootOption.value = ""; rootOption.textContent = "Главный уровень";
                moveSelect.appendChild(rootOption);
                savedFolders.filter(item => item.owner_id === currentAuthSession.user.id && item.id !== folder.id && !getFolderPath(item.id).startsWith(getFolderPath(folder.id) + " / "))
                    .forEach(item => { const option = document.createElement("option"); option.value = item.id; option.textContent = getFolderPath(item.id); moveSelect.appendChild(option); });
                moveSelect.value = folder.parent_id || "";
                moveSelect.addEventListener("change", () => moveFolder(folder, moveSelect.value));
                moveLabel.appendChild(moveSelect);
                menu.panel.appendChild(moveLabel);
                addTitleSizeControl(menu.panel, folderTitleKey, 18, open);
                tile.appendChild(menu.details);
            }
            folderGrid.appendChild(tile);
        });
        foldersContainer.appendChild(folderGrid);
    }

    // ========================================
    // ЕСЛИ НАБОРОВ НЕТ
    // ========================================

    const visibleSets = savedSets.filter(set =>
        (set.folder_id || null) === (currentFolderId || null)
    );

    if (visibleSets.length === 0) {
        if (visibleFolders.length > 0) {
            setsContainer.innerHTML = "";
        } else {
            setsContainer.innerHTML = `
            <div class="empty-sets">
                Пока нет наборов.
                <br><br>
                Создай свой первый набор!
            </div>
        `;

        }
        return;
    }


    // ========================================
    // СОЗДАЁМ КАРТОЧКУ КАЖДОГО НАБОРА
    // ========================================

    savedSets.forEach(
        function(set, index) {
            if ((set.folder_id || null) !== (currentFolderId || null)) return;

            const setElement =
                document.createElement("div");

            setElement.className =
                "set-item";


            // ========================================
            // ОПРЕДЕЛЯЕМ КОЛИЧЕСТВО
            // ========================================

            const itemCount =
                getSetItemCount(set);


            // ========================================
            // ТЕКСТ КОЛИЧЕСТВА
            // ========================================

            let countText;

            if (set.type === "grouping") {

                countText =
                    itemCount +
                    " " +
                    getGroupWord(itemCount);

            } else {

                countText =
                    itemCount +
                    " " +
                    getCardWord(itemCount);

            }


            // ========================================
            // СОЗДАЁМ КАРТОЧКУ НАБОРА
            // ========================================

            setElement.innerHTML = `
                <h3></h3>

                ${
                    set.is_author
                        ? `
                            <div class="author-badge">
                                ✦ Авторский набор
                            </div>
                        `
                        : ""
                }

                <div class="set-count">
                    ${countText}
                </div>

                <div class="set-actions">

                    <button
                        class="open-set-button"
                        type="button"
                    >
                        Открыть
                    </button>

                </div>

            `;


const setTitle = setElement.querySelector("h3");
setTitle.textContent = String(set.title ?? "");
const setTitleKey = "set:" + (set.id || set.title);
applyTitleSize(setTitle, setTitleKey, 22);

const setMenu = createManageMenu();
const deleteButton = document.createElement("button");
deleteButton.type = "button";
deleteButton.className = "secondary-button danger-button delete-set-button";
deleteButton.textContent = "Удалить набор";

if (currentUserIsAuthor && currentAuthSession && set.is_author &&
    set.owner_id === currentAuthSession.user.id && set.id) {
    const moveLabel = document.createElement("label");
    moveLabel.className = "title-size-control";
    moveLabel.textContent = "Папка: ";
    const moveSelect = document.createElement("select");
    const unfiledOption = document.createElement("option");
    unfiledOption.value = "";
    unfiledOption.textContent = "Без папки";
    moveSelect.appendChild(unfiledOption);
    savedFolders.filter(folder => folder.owner_id === currentAuthSession.user.id).forEach(folder => {
        const option = document.createElement("option");
        option.value = folder.id;
        option.textContent = getFolderPath(folder.id);
        moveSelect.appendChild(option);
    });
    moveSelect.value = set.folder_id || "";
    moveSelect.addEventListener("change", () => moveSetToFolder(set, moveSelect.value));
    moveLabel.appendChild(moveSelect);
    setMenu.panel.appendChild(moveLabel);
    setMenu.panel.appendChild(deleteButton);
}
addTitleSizeControl(setMenu.panel, setTitleKey, 22, setTitle);
setElement.appendChild(setMenu.details);

// ========================================
// УДАЛЕНИЕ НАБОРА
// ========================================

// Авторский набор можно удалить
// только его владельцу
if (canEditSet(set)) {

    deleteButton.addEventListener(
        "click",
        async function() {

            const set =
                savedSets[index];

            if (!set || !canEditSet(set) || authReloadPending) {
                return;
            }


            // Удаляем набор из Supabase
            if (set.id) {

                const { error } =
                    await supabaseClient
                        .from("sets")
                        .delete()
                        .eq("id", set.id);


                if (error) {

                    console.error(
                        "Ошибка удаления набора:",
                        error
                    );

                    alert(
                        "Не удалось удалить набор."
                    );

                    return;
                }
            }


            // Удаляем набор локально
            savedSets.splice(
                index,
                1
            );


            writeSets(savedSets);


            renderSets();

        }
    );
}
            


            // ========================================
            // КНОПКА "ОТКРЫТЬ"
            // ========================================

            const openButton =
                setElement.querySelector(
                    ".open-set-button"
                );


            openButton.addEventListener(
                "click",
                function() {

                    const canEditThisSet = canEditSet(set);

                    editSetButton.classList.toggle("hidden", !canEditThisSet);

                    // Прячем главную
                    homePage.classList.add(
                        "hidden"
                    );


                    // Показываем страницу набора
                    setPage.classList.remove(
                        "hidden"
                    );


                    // Название
                    selectedSetTitle.textContent =
                        set.title;


                    // ========================================
                    // КОЛИЧЕСТВО ЭЛЕМЕНТОВ
                    // ========================================

                    const count =
                        set.type === "grouping"
                            ? set.groups.reduce(
                                function(total, group) {
                                    return total +
                                        group.items.length;
                                },
                                0
                            )
                            : set.cards.length;


                    // ========================================
                    // ДЛЯ ГРУППОВОГО НАБОРА
                    // ПОКАЗЫВАЕМ КОЛИЧЕСТВО ГРУПП
                    // ========================================

                    if (
                        set.type === "grouping"
                    ) {

                        selectedSetCount.textContent =
                            set.groups.length +
                            " " +
                            getGroupWord(
                                set.groups.length
                            );

                    } else {

                        selectedSetCount.textContent =
                            count +
                            " " +
                            getCardWord(count);

                    }


                    // Запоминаем открытый набор
                    editingSetIndex = index;


                    // ========================================
                    // ПОКАЗЫВАЕМ НУЖНЫЕ РЕЖИМЫ
                    // ========================================

                    const modeButtons =
                        document.querySelectorAll(
                            ".mode-card"
                        );


                    modeButtons.forEach(
                        function(button) {

                            if (
                                set.type === "grouping"
                            ) {

                                // У группового набора
                                // оставляем только
                                // групповую сортировку

                                if (
                                    button.dataset.mode ===
                                    "grouping"
                                ) {

                                    button.classList.remove(
                                        "hidden"
                                    );

                                } else {

                                    button.classList.add(
                                        "hidden"
                                    );

                                }

                            } else {

                                // У обычного набора
                                // показываем обычные режимы

                                if (
                                    button.dataset.mode ===
                                    "grouping"
                                ) {

                                    button.classList.add(
                                        "hidden"
                                    );

                                } else {

                                    button.classList.remove(
                                        "hidden"
                                    );

                                }

                            }

                        }
                    );

                }
            );


            // ========================================
            // ДОБАВЛЯЕМ НАБОР НА СТРАНИЦУ
            // ========================================

            setsContainer.appendChild(setElement);

        }
    );

}


// ========================================
// ПОКАЗЫВАЕМ НАБОРЫ ПРИ ЗАПУСКЕ
// ========================================

renderSets();

// ========================================
// НАЗАД СО СТРАНИЦЫ НАБОРА
// ========================================

setBackButton.addEventListener(
    "click",
    function() {

        setPage.classList.add(
            "hidden"
        );

        homePage.classList.remove(
            "hidden"
        );

        renderSets();

        
    }
);

// ========================================
// РЕДАКТИРОВАНИЕ НАБОРА
// ========================================

editSetButton.addEventListener(
    "click",
    function() {

        if (
            editingSetIndex === null
        ) {
            return;
        }


        const savedSets =
            readSets();


        const set =
            savedSets[
                editingSetIndex
            ];


        if (!set) {
            return;
        }

        if (!canEditSet(set)) {
            alert("Редактировать этот набор может только его владелец.");
            return;
        }

        setPage
            .classList
            .add("hidden");

        creatorPage
            .classList
            .remove("hidden");


        creatorTitle.textContent =
            "Редактирование набора";

        saveSetButton.textContent =
            "Сохранить изменения";


        document.querySelector(
            "#set-title"
        ).value =
            set.title;


        cardsContainer.innerHTML = "";
        groupsContainer.innerHTML = "";


        // ========================================
        // ОБЫЧНЫЙ НАБОР
        // ========================================

        if (
            set.type !== "grouping"
        ) {

            document
                .querySelector(
                    'input[name="set-type"][value="cards"]'
                )
                .checked = true;


            cardsContainer
                .classList
                .remove("hidden");

            addCardButton
                .classList
                .remove("hidden");

            groupingCreator
                .classList
                .add("hidden");


            set.cards.forEach(
                function(cardData) {

                    addCard(
                        cardData.term,
                        cardData.answer
                    );

                }
            );


            updateCardNumbers();

            return;

        }


        // ========================================
        // ГРУППОВОЙ НАБОР
        // ========================================

        document
            .querySelector(
                'input[name="set-type"][value="grouping"]'
            )
            .checked = true;


        cardsContainer
            .classList
            .add("hidden");

        addCardButton
            .classList
            .add("hidden");

        groupingCreator
            .classList
            .remove("hidden");


        set.groups.forEach(
            function(groupData) {

                addGroup(
                    groupData.title,
                    groupData.items
                );

            }
        );

        updateGroupNumbers();

    }
);

// ========================================
// РЕЖИМ "КАРТОЧКИ"
// ========================================

const flashcardsPage =
    document.querySelector("#flashcards-page");

const flashcardsDirectionChoice =
    document.querySelector("#flashcards-direction-choice");

const flashcardsBackButton =
    document.querySelector("#flashcards-back-button");

const flashcardsSetTitle =
    document.querySelector("#flashcards-set-title");

const flashcardsProgress =
    document.querySelector("#flashcards-progress");

const flashcard =
    document.querySelector("#flashcard");

const flashcardTerm =
    document.querySelector("#flashcard-term");

const flashcardAnswer =
    document.querySelector("#flashcard-answer");

const flashcardPrev =
    document.querySelector("#flashcard-prev");

const flashcardNext =
    document.querySelector("#flashcard-next");

let flashcardsIndex = 0;
let flashcardShowingAnswer = false;
let flashcardsOrder = [];
let flashcardsDirection = "normal";
let flashcardsPendingDirection = null;

// ========================================
// ОТКРЫВАЕМ РЕЖИМ КАРТОЧЕК
// ========================================

// ========================================
// ОТКРЫВАЕМ РЕЖИМ КАРТОЧЕК
// ========================================

document.querySelectorAll(".mode-card").forEach(
    function(modeButton) {

        modeButton.addEventListener(
            "click",
            function() {

                const mode =
                    modeButton.dataset.mode;

                if (mode !== "flashcards") {
                    return;
                }

                if (editingSetIndex === null) {
                    return;
                }

                const savedSets =
                    readSets();

                const set =
                    savedSets[editingSetIndex];

                if (!set || set.cards.length === 0) {
                    return;
                }

                // Начинаем с первой карточки
                flashcardsIndex = 0;
                flashcardShowingAnswer = false;

                // Скрываем страницу набора
                setPage.classList.add("hidden");

                // Показываем страницу карточек
                flashcardsPage.classList.remove("hidden");

                // Показываем название набора
                flashcardsSetTitle.textContent =
                    "🃏 " + set.title;

                // Показываем выбор направления
                flashcardsDirectionChoice.classList.remove(
                    "hidden"
                );

                // Скрываем сами карточки
                flashcard.classList.add("hidden");

                flashcardsProgress.classList.add("hidden");

                document.querySelector(".flashcard-hint")
                    .classList.add("hidden");

                document.querySelector(".flashcard-controls")
                    .classList.add("hidden");

            }
        );

    }
);


// ========================================
// ПОКАЗЫВАЕМ ТЕКУЩУЮ КАРТОЧКУ
// ========================================

function showFlashcard() {

    const savedSets =
        readSets();

    const set =
        savedSets[editingSetIndex];

    if (!set || !set.cards.length) {
        return;
    }

    const orderItem =
        flashcardsOrder[flashcardsIndex];

    const card =
        set.cards[orderItem.cardIndex];

    // Определяем, какая сторона будет первой

    if (orderItem.reverse) {

        // Обратная карточка: ответ → термин

        setRichTextContent(
            flashcardTerm,
            card.answer
        );

        setRichTextContent(
            flashcardAnswer,
            card.term
        );

    } else {

        // Обычная карточка: термин → ответ

        setRichTextContent(
            flashcardTerm,
            card.term
        );

        setRichTextContent(
            flashcardAnswer,
            card.answer
        );

    }

    // Возвращаем карточку на лицевую сторону
    flashcard.classList.remove("flipped");

    flashcardShowingAnswer = false;

    // Номер карточки
    flashcardsProgress.textContent =
        (flashcardsIndex + 1) +
        " / " +
        set.cards.length;

    // На первой карточке назад нельзя
    flashcardPrev.disabled =
        flashcardsIndex === 0;

    // На последней карточке меняем текст кнопки
    if (
        flashcardsIndex ===
        set.cards.length - 1
    ) {

        flashcardNext.textContent =
            "Завершить";

    } else {

        flashcardNext.textContent =
            "Далее →";

    }
}


// ========================================
// ОТКРЫВАЕМ / СКРЫВАЕМ ОТВЕТ
// ========================================

flashcard.addEventListener(
    "click",
    function() {

        if (flashcardShowingAnswer) {

            flashcard.classList.remove("flipped");

            flashcardShowingAnswer = false;

        } else {

            flashcard.classList.add("flipped");

            flashcardShowingAnswer = true;

        }

    }
);


// ========================================
// СЛЕДУЮЩАЯ КАРТОЧКА
// ========================================

flashcardNext.addEventListener(
    "click",
    function() {

        // Если это последняя карточка
        if (
            flashcardsIndex ===
            flashcardsOrder.length - 1
        ) {

            flashcardsPage.classList.add("hidden");
            setPage.classList.remove("hidden");

            return;
        }

        // Переходим к следующей карточке
        flashcardsIndex++;

        showFlashcard();
    }
);


// ========================================
// ПРЕДЫДУЩАЯ КАРТОЧКА
// ========================================

flashcardPrev.addEventListener(
    "click",
    function() {

        if (flashcardsIndex === 0) {
            return;
        }

        flashcardsIndex--;

        showFlashcard();
    }
);


// ========================================
// НАЗАД ИЗ РЕЖИМА КАРТОЧЕК
// ========================================

flashcardsBackButton.addEventListener(
    "click",
    function() {

        flashcardsPage.classList.add("hidden");

        setPage.classList.remove("hidden");

        // Снова показываем правильное количество
        const savedSets =
            readSets();

        const set =
            savedSets[editingSetIndex];

        if (set) {

            selectedSetTitle.textContent =
                set.title;

            selectedSetCount.textContent =
                set.cards.length +
                " " +
                getCardWord(set.cards.length);

        }

    }
);

// ========================================
// РЕЖИМ "ВИКТОРИНА"
// ========================================

const quizPage =
    document.querySelector("#quiz-page");

const quizBackButton =
    document.querySelector("#quiz-back-button");

const quizSetTitle =
    document.querySelector("#quiz-set-title");

const quizProgress =
    document.querySelector("#quiz-progress");

const quizTerm =
    document.querySelector("#quiz-term");

const quizOptions =
    document.querySelector("#quiz-options");

const quizNext =
    document.querySelector("#quiz-next");

let quizIndex = 0;
let quizScore = 0;
let quizAnswered = false;

let quizCards = [];

// ========================================
// ПЕРЕМЕШИВАНИЕ
// ========================================

function shuffleArray(array) {

    const shuffled =
        [...array];

    for (
        let i = shuffled.length - 1;
        i > 0;
        i--
    ) {

        const j =
            Math.floor(
                Math.random() * (i + 1)
            );

        [
            shuffled[i],
            shuffled[j]
        ] =
        [
            shuffled[j],
            shuffled[i]
        ];
    }

    return shuffled;
}


// ========================================
// ОТКРЫВАЕМ ВИКТОРИНУ
// ========================================

document.querySelectorAll(".mode-card").forEach(
    function(modeButton) {

        modeButton.addEventListener(
            "click",
            function() {

                const mode =
                    modeButton.dataset.mode;

                if (mode !== "quiz") {
                    return;
                }

                if (editingSetIndex === null) {
                    return;
                }

                const savedSets =
                    readSets();

                const set =
                    savedSets[editingSetIndex];

                if (!set || set.cards.length === 0) {
                    return;
                }

                // Начинаем викторину сначала
                quizIndex = 0;
                quizScore = 0;
                quizAnswered = false;

                // Перемешиваем карточки
                quizCards =
                    shuffleArray(set.cards);

                document
                    .querySelector(".quiz-question")
                    .style.display = "block";

                quizNext.style.display = "block";

                document
                    .querySelector(".quiz-question")
                    .style.display = "block";

                quizNext.style.display = "block";

                // Скрываем страницу набора
                setPage.classList.add("hidden");

                // Показываем викторину
                quizPage.classList.remove("hidden");

                // Название набора
                quizSetTitle.textContent =
                    "🎯 " + set.title;

                // Показываем первый вопрос
                showQuizQuestion();
            }
        );

    }
);

// ========================================
// ВЫБОР НАПРАВЛЕНИЯ КАРТОЧЕК
// ========================================

const flashcardsStartButton =
    document.querySelector("#flashcards-start-button");

document.querySelectorAll(
    ".flashcards-direction-button"
).forEach(
    function(directionButton) {

        directionButton.addEventListener(
            "click",
            function() {

                // Запоминаем выбранное направление
                flashcardsPendingDirection =
                    directionButton.dataset.direction;

                // Убираем выделение со всех вариантов
                document.querySelectorAll(
                    ".flashcards-direction-button"
                ).forEach(
                    function(button) {

                        button.classList.remove("selected");

                    }
                );

                // Выделяем выбранный вариант
                directionButton.classList.add("selected");

                // Показываем кнопку Далее
                flashcardsStartButton.classList.remove("hidden");

            }
        );

    }
);


// ========================================
// ЗАПУСК ИЗУЧЕНИЯ КАРТОЧЕК
// ========================================

flashcardsStartButton.addEventListener(
    "click",
    function() {

        if (!flashcardsPendingDirection) {
            return;
        }

        const savedSets =
            readSets();

        const set =
            savedSets[editingSetIndex];

        if (!set || !set.cards.length) {
            return;
        }

        const direction =
            flashcardsPendingDirection;

        flashcardsDirection = direction;

        // Формируем порядок карточек
        flashcardsOrder = set.cards.map(
            function(card, index) {

                return {
                    cardIndex: index,
                    reverse: direction === "reverse"
                };

            }
        );

        // Перемешанный режим
        if (direction === "mixed") {

            // Перемешиваем порядок карточек
            for (
                let i = flashcardsOrder.length - 1;
                i > 0;
                i--
            ) {

                const j =
                    Math.floor(
                        Math.random() * (i + 1)
                    );

                [
                    flashcardsOrder[i],
                    flashcardsOrder[j]
                ] = [
                    flashcardsOrder[j],
                    flashcardsOrder[i]
                ];

            }

            // Случайно выбираем направление каждой карточки
            flashcardsOrder.forEach(
                function(card) {

                    card.reverse =
                        Math.random() < 0.5;

                }
            );

        }

        // Начинаем изучение
        flashcardsIndex = 0;
        flashcardShowingAnswer = false;

        // Скрываем выбор направления
        flashcardsDirectionChoice.classList.add("hidden");

        // Показываем карточки
        flashcard.classList.remove("hidden");

        flashcardsProgress.classList.remove("hidden");

        document.querySelector(".flashcard-hint")
            .classList.remove("hidden");

        document.querySelector(".flashcard-controls")
            .classList.remove("hidden");

        showFlashcard();

    }
);

// ========================================
// ПОКАЗЫВАЕМ ВОПРОС
// ========================================

function showQuizQuestion() {

    const savedSets =
        readSets();

    const set =
        savedSets[editingSetIndex];

    if (!set || !set.cards.length) {
        return;
    }

    const currentCard =
        quizCards[quizIndex];

    // Номер вопроса
    quizProgress.textContent =
        (quizIndex + 1) +
        " / " +
        quizCards.length;

    // Показываем термин
    setRichTextContent(
        quizTerm,
        currentCard.term
    );

    // Очищаем старые варианты
    quizOptions.innerHTML = "";

    quizAnswered = false;

    // ========================================
    // СОЗДАЁМ ВАРИАНТЫ ОТВЕТОВ
    // ========================================

    const correctAnswer =
        currentCard.answer;

    const otherAnswers =
        quizCards
            .filter(
                function(card, index) {
                    return index !== quizIndex;
                }
            )
            .map(
                function(card) {
                    return card.answer;
                }
            );

     // Перемешиваем неправильные ответы
    const shuffledWrongAnswers =
        shuffleArray(otherAnswers);

    // Берём максимум 3 неправильных ответа
    const wrongAnswers =
        otherAnswers.slice(0, 3);

    // Добавляем правильный ответ
    const answers = [
        correctAnswer,
        ...wrongAnswers
    ];

    // Перемешиваем все варианты
    const shuffledAnswers =
        shuffleArray(answers);

    // ========================================
    // СОЗДАЁМ КНОПКИ
    // ========================================

    shuffledAnswers.forEach(
        function(answer) {

            const button =
                document.createElement("button");

            button.className =
                "quiz-option";

            button.type =
                "button";

            setRichTextContent(
                button,
                answer
            );

            button.dataset.answer = answer;

            button.addEventListener(
                "click",
                function() {

                    checkQuizAnswer(
                        button,
                        answer,
                        correctAnswer
                    );

                }
            );

            appendStudyOption(quizOptions, button);
        }
    );

    // Кнопка "Далее" сначала отключена
    quizNext.disabled = true;

    if (
        quizIndex ===
        set.cards.length - 1
    ) {

        quizNext.textContent =
            "Завершить";

    } else {

        quizNext.textContent =
            "Далее →";

    }
}


// ========================================
// ПРОВЕРЯЕМ ОТВЕТ
// ========================================

function checkQuizAnswer(
    selectedButton,
    selectedAnswer,
    correctAnswer
) {

    // Если уже отвечали — ничего не делаем
    if (quizAnswered) {
        return;
    }

    quizAnswered = true;

    // Находим все варианты
    const allButtons =
        quizOptions.querySelectorAll(
            ".quiz-option"
        );

    // Отключаем все кнопки
    allButtons.forEach(
        function(button) {
            button.disabled = true;
        }
    );

    // Проверяем ответ
    if (
        selectedAnswer ===
        correctAnswer
    ) {

        selectedButton.classList.add(
            "correct"
        );

        quizScore++;

    } else {

        selectedButton.classList.add(
            "incorrect"
        );

        // Показываем правильный ответ
        allButtons.forEach(
            function(button) {

                if (
                    button.dataset.answer ===
                    correctAnswer
                ) {

                    button.classList.add(
                        "correct"
                    );

                }

            }
        );
    }

    // Разрешаем перейти дальше
    quizNext.disabled = false;
}


// ========================================
// СЛЕДУЮЩИЙ ВОПРОС
// ========================================

quizNext.addEventListener(
    "click",
    function() {

        const savedSets =
            readSets();

        const set =
            savedSets[editingSetIndex];

        if (!set) {
            return;
        }

        // Если это последний вопрос
        if (
            quizIndex ===
            quizCards.length - 1
        ) {

            showQuizResult();

            return;
        }

        quizIndex++;

        showQuizQuestion();
    }
);


// ========================================
// ПОКАЗЫВАЕМ РЕЗУЛЬТАТ
// ========================================

function showQuizResult() {

    quizProgress.textContent = "";

    quizOptions.innerHTML = "";

    quizTerm.textContent = "";

    // Убираем блок с вопросом
    document
        .querySelector(".quiz-question")
        .style.display = "none";

    quizNext.style.display = "none";

    const result =
        document.createElement("div");

    result.className =
        "quiz-result";

    const resultTitle =
        document.createElement("h2");

    resultTitle.textContent =
        "Викторина завершена! 🎉";

    const resultText =
        document.createElement("p");

    resultText.textContent =
        "Правильных ответов: " +
        quizScore +
        " из " +
        getCardCount();

    result.appendChild(resultTitle);
    result.appendChild(resultText);

    quizOptions.appendChild(result);

    // Кнопка возврата
    const backToSetButton =
        document.createElement("button");

    backToSetButton.className =
        "create-button";

    backToSetButton.type =
        "button";

    backToSetButton.textContent =
        "Вернуться к набору";

    backToSetButton.addEventListener(
        "click",
        function() {

            quizPage.classList.add(
                "hidden"
            );

            setPage.classList.remove(
                "hidden"
            );

            quizNext.style.display =
                "block";

        }
    );

    result.appendChild(
        backToSetButton
    );
}


// ========================================
// ПОЛУЧАЕМ КОЛИЧЕСТВО КАРТОЧЕК
// ========================================

function getCardCount() {

    const savedSets =
        readSets();

    const set =
        savedSets[editingSetIndex];

    if (!set) {
        return 0;
    }

    return set.cards.length;
}


// ========================================
// НАЗАД ИЗ ВИКТОРИНЫ
// ========================================

quizBackButton.addEventListener(
    "click",
    function() {

        quizPage.classList.add(
            "hidden"
        );

        setPage.classList.remove(
            "hidden"
        );

        quizNext.style.display =
            "block";

    }
);

// ========================================
// РЕЖИМ "ТЕСТ"
// ========================================


const testPage =
    document.querySelector("#test-page");

const testBackButton =
    document.querySelector("#test-back-button");

const testSetTitle =
    document.querySelector("#test-set-title");

const testSetup =
    document.querySelector("#test-setup");

const startTestButton =
    document.querySelector("#start-test-button");

const testContent =
    document.querySelector("#test-content");

const testProgress =
    document.querySelector("#test-progress");

const testTerm =
    document.querySelector("#test-term");

const testOptions =
    document.querySelector("#test-options");

const testInputArea =
    document.querySelector("#test-input-area");

const testAnswerInput =
    document.querySelector("#test-answer-input");

const testCheckButton =
    document.querySelector("#test-check-button");

const testFeedback =
    document.querySelector("#test-feedback");

const testNextButton =
    document.querySelector("#test-next-button");

const testResult =
    document.querySelector("#test-result");


let testIndex = 0;

let testScore = 0;

let testAnswered = false;

let testSelectedAnswer = null;

let testCards = [];

let testMode = "choice";
let testSetSnapshot = null;
let testPracticeAttempt = null;
let testFinishHandled = false;
let testRunEpoch = 0;
let testServer = null;
let testResponses = [];
const testStartStatus = document.querySelector("#test-start-status");

function setTestStartStatus(message, kind = "") {
    testStartStatus.textContent = message;
    testStartStatus.dataset.kind = kind;
}
function setTestStarting(value) {
    startTestButton.disabled = value;
    document.querySelectorAll('input[name="test-mode"]').forEach(radio => radio.disabled = value);
}
function serverTestError(error) {
    if (error?.code === "40001") return "Набор изменился во время теста. Начни тест заново.";
    if (["PGRST202", "42883", "42703"].includes(error?.code)) return "Сервер проверки ещё не подключён. Сообщи преподавателю.";
    if (error?.code === "42501") return "Нет доступа к тесту. Проверь вход в аккаунт.";
    if (error?.code === "22023") return "Не удалось проверить этот набор. Проверь содержимое карточек и способ ответа.";
    return "Не удалось связаться с сервером. Попробуй ещё раз.";
}
function normalizeSubmittedTestAnswer(value) {
    const from = "₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹₊₋⁺⁻";
    const to = "01234567890123456789+-+-";
    return Array.from(String(value), c => from.includes(c) ? to[from.indexOf(c)] : c).join("")
        .replace(/\^([0-9]+[+-])/g, "$1").toLowerCase().replace(/\s+/g, "");
}


// ========================================
// ОТКРЫВАЕМ ТЕСТ
// ========================================

document.querySelectorAll(".mode-card").forEach(
    function(modeButton) {

        modeButton.addEventListener(
            "click",
            function() {

                const mode =
                    modeButton.dataset.mode;

                if (mode !== "test") {
                    return;
                }


                if (editingSetIndex === null) {
                    return;
                }


                const savedSets =
                    readSets();


                const set =
                    savedSets[editingSetIndex];


                if (
                    !set ||
                    set.cards.length === 0
                ) {
                    return;
                }


                // Сохраняем название и идентификатор набора на момент открытия.
                testSetSnapshot = { id: set.id ?? null, title: String(set.title || "Набор") };
                testPracticeAttempt = null;
                testFinishHandled = false;
                testRunEpoch++;
                testServer = null;
                testResponses = [];
                setTestStartStatus("");
                setTestStarting(false);

                // Начинаем новый тест
                testIndex = 0;

                testScore = 0;

                testAnswered = false;


                // Перемешиваем вопросы
                testCards =
                    shuffleArray(set.cards.map((card, sourceIndex) => ({ ...card, sourceIndex })));


                // Показываем страницу теста
                setPage.classList.add(
                    "hidden"
                );

                testPage.classList.remove(
                    "hidden"
                );


                // Название набора
                testSetTitle.textContent =
                    "📝 " + set.title;


                // Показываем настройки
                testSetup.classList.remove(
                    "hidden"
                );

                testContent.classList.add(
                    "hidden"
                );

                testResult.classList.add(
                    "hidden"
                );


                // По умолчанию:
                // варианты ответа
                document
                    .querySelector(
                        'input[name="test-mode"][value="choice"]'
                    )
                    .checked = true;


                testMode = "choice";

            }
        );

    }
);


// ========================================
// ВЫБОР СПОСОБА ОТВЕТА
// ========================================

document.querySelectorAll(
    'input[name="test-mode"]'
).forEach(
    function(radio) {

        radio.addEventListener(
            "change",
            function() {

                testMode =
                    radio.value;

            }
        );

    }
);


// ========================================
// НАЧАТЬ ТЕСТ
// ========================================

startTestButton.addEventListener("click", async function() {
    if (!testCards.length || !testSetSnapshot || startTestButton.disabled) return;
    const epoch = ++testRunEpoch;
    const snapshot = testSetSnapshot;
    const userId = currentAuthSession?.user?.id ?? null;
    const mode = testMode;
    const active = () => epoch === testRunEpoch && !authReloadPending &&
        userId === (currentAuthSession?.user?.id ?? null);
    testServer = null;
    testResponses = [];
    testPracticeAttempt = null;
    testFinishHandled = false;
    setTestStarting(true);
    setTestStartStatus("");
    try {
        if (userId && snapshot.id != null) {
            setTestStartStatus("Загружаем актуальные карточки…");
            const {data, error} = await supabaseClient.rpc("chemcard_test_material", {p_set_ref: String(snapshot.id)});
            if (!active()) return;
            if (error) { setTestStartStatus(serverTestError(error), "error"); return; }
            if (!Array.isArray(data?.cards) || !data.cards.length || typeof data.revision !== "string") {
                setTestStartStatus("Набор недоступен.", "error"); return;
            }
            if (mode === "input" && data.cards.some(card => !card.input_key)) {
                setTestStartStatus("В наборе есть ответы только в виде изображений. Выбери варианты ответа.", "error"); return;
            }
            testCards = shuffleArray(data.cards.map((card, sourceIndex) => ({...card, sourceIndex})));
            testServer = Object.freeze({attemptId: crypto.randomUUID(), setRef: String(snapshot.id), mode, revision: data.revision, userId});
            testSetTitle.textContent = "📝 " + String(data.title || snapshot.title);
        } else {
            if (mode === "input" && testCards.some(card => !normalizeTestAnswer(card.answer))) {
                setTestStartStatus("В наборе есть ответы только в виде изображений. Выбери варианты ответа.", "error"); return;
            }
            testPracticeAttempt = window.ChemcardStudent?.startAttempt(snapshot, mode, testCards.length) ?? null;
        }
        testMode = mode;
        testIndex = 0;
        testScore = 0;
        testSetup.classList.add("hidden");
        testContent.classList.remove("hidden");
        testResult.classList.add("hidden");
        setTestStartStatus("");
        showTestQuestion();
    } catch (error) {
        if (active()) setTestStartStatus(serverTestError(error), "error");
    } finally {
        if (active()) setTestStarting(false);
    }
});


// ========================================
// ПОКАЗЫВАЕМ ВОПРОС
// ========================================

function showTestQuestion() {

    if (!testCards.length) {
        return;
    }


    const currentCard =
        testCards[testIndex];


    // Прогресс
    testProgress.textContent =
        (testIndex + 1) +
        " / " +
        testCards.length;


    // Термин
    setRichTextContent(
        testTerm,
        currentCard.term
    );


    // Сбрасываем результат
    testFeedback.textContent = "";

    testFeedback.classList.add(
        "hidden"
    );

    testFeedback.classList.remove(
        "correct",
        "incorrect"
    );


    // Пока не отвечено —
    // "Далее" скрыта
    testNextButton.style.display =
        "none";


    testAnswered = false;

    testSelectedAnswer = null;


    // ========================================
    // ВАРИАНТЫ ОТВЕТА
    // ========================================

    if (testMode === "choice") {

        testOptions.classList.remove(
            "hidden"
        );

        testInputArea.classList.add(
            "hidden"
        );


        showTestOptions();

    }


    // ========================================
    // ВВОД ОТВЕТА
    // ========================================

    else {

        testOptions.classList.add(
            "hidden"
        );

        testInputArea.classList.remove(
            "hidden"
        );


        testAnswerInput.value = "";

        testAnswerInput.disabled = false;

        testCheckButton.disabled = false;


        testAnswerInput.focus();

    }

}


// ========================================
// СОЗДАЁМ ВАРИАНТЫ
// ========================================

function showTestOptions() {

    const currentCard =
        testCards[testIndex];


    const correctAnswer =
        currentCard.answer;


    // Получаем ответы других карточек
    const otherAnswers =
        testCards
            .filter(
                function(card, index) {

                    return index !== testIndex;

                }
            )
            .map(
                function(card) {

                    return card.answer;

                }
            );


    // Убираем дубликаты
    const uniqueAnswers =
        [...new Set(otherAnswers)].filter(answer => answer !== correctAnswer);


    // Перемешиваем
    const shuffledWrongAnswers =
        shuffleArray(
            uniqueAnswers
        );


    // Берём максимум 3 неправильных
    const wrongAnswers =
        shuffledWrongAnswers.slice(
            0,
            3
        );


    // Добавляем правильный
    const answers = [
        correctAnswer,
        ...wrongAnswers
    ];


    // Перемешиваем варианты
    const shuffledAnswers =
        shuffleArray(answers);


    // Очищаем старые кнопки
    testOptions.innerHTML = "";


    // Создаём новые
    shuffledAnswers.forEach(
        function(answer) {

            const button =
                document.createElement(
                    "button"
                );


            button.className =
                "test-option";


            button.type =
                "button";


            setRichTextContent(
                button,
                answer
            );


            button.addEventListener(
                "click",
                function() {

                    checkTestChoice(
                        button,
                        answer,
                        correctAnswer
                    );

                }
            );


            appendStudyOption(testOptions, button);

        }
    );

}


// ========================================
// ПРОВЕРЯЕМ ВАРИАНТ
// ========================================

function checkTestChoice(
    selectedButton,
    selectedAnswer,
    correctAnswer
) {

    // Запоминаем выбранный вариант
    testSelectedAnswer = selectedAnswer;


    // Убираем выделение со всех вариантов
    const allButtons =
        testOptions.querySelectorAll(
            ".test-option"
        );


    allButtons.forEach(
        function(button) {

            button.classList.remove(
                "selected"
            );

        }
    );


    // Выделяем новый выбранный вариант
    selectedButton.classList.add(
        "selected"
    );


    // Пока ответ не засчитываем
    testAnswered = false;


    // Показываем кнопку "Далее"
    showTestNextButton();

}


// ========================================
// ПРОВЕРЯЕМ ВВЕДЁННЫЙ ОТВЕТ
// ========================================

function checkTestInput() {

    if (testAnswered) {
        return;
    }


    const currentCard =
        testCards[testIndex];


    const userAnswer =
        testServer ? normalizeSubmittedTestAnswer(testAnswerInput.value) :
            normalizeTestAnswer(testAnswerInput.value);


    const correctAnswer =
        testServer ? currentCard.input_key : normalizeTestAnswer(currentCard.answer);


    // Пустое поле
    if (!userAnswer) {

        showTestFeedback(
            "Сначала введи ответ.",
            "incorrect"
        );

        return;
    }


    if (testServer) testResponses[currentCard.sourceIndex] = testAnswerInput.value;
    testAnswered = true;


    testAnswerInput.disabled =
        true;

    testCheckButton.disabled =
        true;


    // Правильно
    if (
        userAnswer ===
        correctAnswer
    ) {

        testScore++;


        showTestFeedback(
            "✓ Правильно!",
            "correct"
        );

    }


    // Неправильно
    else {

        showTestFeedback(
            "✗ Неправильно.<br>" +
            "Правильный ответ: " +
            sanitizeRichHTML(currentCard.answer),
            "incorrect"
        );

    }


    showTestNextButton();

}


// ========================================
// НОРМАЛИЗАЦИЯ ОТВЕТА
// ========================================

function normalizeTestAnswer(answer) {

    return getPlainRichText(answer)
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "");

}


// ========================================
// ПОКАЗЫВАЕМ СООБЩЕНИЕ
// ========================================

function showTestFeedback(
    message,
    type
) {

    testFeedback.innerHTML =
        message;


    testFeedback.classList.remove(
        "hidden"
    );


    testFeedback.classList.remove(
        "correct",
        "incorrect"
    );


    testFeedback.classList.add(
        type
    );

}


// ========================================
// ПОКАЗЫВАЕМ "ДАЛЕЕ"
// ========================================

function showTestNextButton() {

    testNextButton.style.display =
        "block";


    if (
        testIndex ===
        testCards.length - 1
    ) {

        testNextButton.textContent =
            "Завершить";

    } else {

        testNextButton.textContent =
            "Далее →";

    }

}


// ========================================
// КНОПКА "ПРОВЕРИТЬ"
// ========================================

testCheckButton.addEventListener(
    "click",
    function() {

        checkTestInput();

    }
);


// ========================================
// ENTER
// ========================================

testAnswerInput.addEventListener(
    "keydown",
    function(event) {

        if (
            event.key === "Enter" &&
            !testAnswered
        ) {

            checkTestInput();

        }

    }
);


// ========================================
// ДАЛЕЕ
// ========================================

testNextButton.addEventListener(
    "click",
    function() {

        if (testFinishHandled || testContent.classList.contains("hidden")) return;
        if (testMode === "input" && !testAnswered) return;

        // Для варианта с выбором ответа
        if (testMode === "choice") {

            // Если пользователь ничего не выбрал
            if (testSelectedAnswer === null) {
                return;
            }


            // Если ответ ещё не был засчитан
            if (!testAnswered) {

                const currentCard =
                    testCards[testIndex];


                const correctAnswer =
                    currentCard.answer;
                if (testServer) testResponses[currentCard.sourceIndex] = testSelectedAnswer;


                // Засчитываем ответ только сейчас
                if (
                    testSelectedAnswer ===
                    correctAnswer
                ) {

                    testScore++;

                }


                testAnswered = true;

            }

        }


        // Для ручного ввода ответ уже
        // был проверен кнопкой "Проверить"


        // Последний вопрос
        if (
            testIndex ===
            testCards.length - 1
        ) {

            showTestResult();

            return;

        }


        // Переходим к следующему вопросу
        testIndex++;


        // Сбрасываем выбранный вариант
        testSelectedAnswer = null;

        testAnswered = false;


        showTestQuestion();

    }
);


// ========================================
// РЕЗУЛЬТАТ
// ========================================

function showTestResult() {
    if (testFinishHandled || !testCards.length) return;
    testFinishHandled = true;
    if (testServer) { void submitServerTest(); return; }
    renderTestResult(false);
}

async function submitServerTest() {
    const server = testServer, epoch = testRunEpoch;
    const answers = Array.from(testResponses);
    const active = () => epoch === testRunEpoch && !authReloadPending && currentAuthSession?.user?.id === server.userId;
    testContent.classList.add("hidden");
    testResult.classList.remove("hidden");
    testResult.innerHTML = `<div class="test-result-card">
        <h2>Проверяем ответы</h2>
        <p class="test-save-status" id="server-test-status" role="status">Отправляем ответы на сервер…</p>
        <div class="test-save-actions">
            <button class="secondary-button hidden" id="server-test-retry" type="button">Повторить</button>
            <button class="secondary-button" id="server-test-return" type="button">Вернуться к набору</button>
        </div>
    </div>`;
    const status = testResult.querySelector("#server-test-status"), retry = testResult.querySelector("#server-test-retry");
    let submitting = false, saved = false;
    testResult.querySelector("#server-test-return").addEventListener("click", () => {
        testPage.classList.add("hidden"); setPage.classList.remove("hidden"); resetTestPage();
    });
    async function send() {
        if (!active() || submitting || saved) return;
        submitting = true; retry.classList.add("hidden");
        status.textContent = "Проверяем ответы на сервере…"; status.dataset.kind = "";
        try {
            const {data, error} = await supabaseClient.rpc("chemcard_grade_test", {
                p_attempt_id: server.attemptId, p_set_ref: server.setRef, p_mode: server.mode,
                p_revision: server.revision, p_answers: answers
            });
            if (!active()) return;
            if (error) throw error;
            if (data?.id !== server.attemptId || !Number.isInteger(data.correct_count) ||
                data.question_count !== testCards.length || data.correct_count < 0 || data.correct_count > data.question_count) {
                throw new Error("Invalid server result");
            }
            saved = true; testScore = data.correct_count;
            renderTestResult(true);
        } catch (error) {
            if (!active()) return;
            status.textContent = serverTestError(error); status.dataset.kind = "error";
            if (!["40001", "22023", "42501"].includes(error?.code)) retry.classList.remove("hidden");
        } finally { submitting = false; }
    }
    retry.addEventListener("click", send);
    await send();
}

function renderTestResult(serverSaved) {

    testContent.classList.add(
        "hidden"
    );


    testResult.classList.remove(
        "hidden"
    );


    const total =
        testCards.length;


    const percent =
        Math.round(
            (testScore / total) * 100
        );


    let resultClass = "";

    let resultText = "";

    let stars = "";


    // ========================================
    // 100%
    // ========================================

    if (percent === 100) {

        resultClass =
            "test-result-perfect";

        resultText =
            "Тест пройден!";

        stars =
            "⭐ ✨ ⭐";

    }


    // ========================================
    // 81–99%
    // ========================================

    else if (percent > 80) {

        resultClass =
            "test-result-high";

        resultText =
            "Тест пройден";

    }


    // ========================================
    // 40–80%
    // ========================================

    else if (percent >= 40) {

        resultClass =
            "test-result-medium";

        resultText =
            "Тест пройден";

    }


    // ========================================
    // 0–39%
    // ========================================

    else {

        resultClass =
            "test-result-low";

        resultText =
            "Тест не пройден";

    }


    testResult.innerHTML = `

        <div
            class="test-result-card ${resultClass}"
        >

            ${
                stars
                    ? `
                        <div class="test-stars">
                            ${stars}
                        </div>
                    `
                    : ""
            }


            <div class="test-result-percent">
                ${percent}%
            </div>


            <div class="test-result-text">
                ${resultText}
            </div>


            <div class="test-result-score">
                Правильных ответов:
                ${testScore} из ${total}
            </div>


            <div id="test-save-panel" class="test-save-panel">
                <p id="test-save-status" class="test-save-status" role="status"></p>
                <div class="test-save-actions">
                    <button id="test-save-retry" class="secondary-button hidden" type="button">Повторить сохранение</button>
                    <button id="test-open-profile" class="secondary-button hidden" type="button">Мои результаты</button>
                </div>
            </div>

            <button
                id="test-return-button"
                class="create-button"
                type="button"
            >
                Вернуться к набору
            </button>

        </div>

    `;


    if (serverSaved) {
        const status = testResult.querySelector("#test-save-status");
        status.textContent = "Результат проверен и сохранён.";
        status.dataset.kind = "success";
        const profileButton = testResult.querySelector("#test-open-profile");
        if (window.ChemcardStudent) {
            profileButton.classList.remove("hidden");
            profileButton.addEventListener("click", window.ChemcardStudent.openProfile);
        }
    } else if (window.ChemcardStudent) {
        window.ChemcardStudent.finishAttempt(testPracticeAttempt, testScore, testResult);
    } else {
        testResult.querySelector("#test-save-status").textContent =
            "История недоступна. Проверьте наличие файла student.js.";
    }

    document
        .querySelector("#test-return-button")
        .addEventListener(
            "click",
            function() {

                testPage.classList.add(
                    "hidden"
                );

                setPage.classList.remove(
                    "hidden"
                );

                resetTestPage();

            }
        );

}


// ========================================
// СБРОС ТЕСТА
// ========================================

function resetTestPage() {
    testRunEpoch++;
    testServer = null;
    testResponses = [];
    setTestStartStatus("");
    setTestStarting(false);
    testPracticeAttempt = null;
    testSetSnapshot = null;
    testFinishHandled = false;

    testSetup.classList.remove(
        "hidden"
    );

    testContent.classList.add(
        "hidden"
    );

    testResult.classList.add(
        "hidden"
    );


    testFeedback.classList.add(
        "hidden"
    );


    testNextButton.style.display =
        "none";


    testCheckButton.style.display =
        "block";


    testAnswerInput.disabled =
        false;


    testCheckButton.disabled =
        false;


    testResult.innerHTML =
        "";

}


// ========================================
// НАЗАД ИЗ ТЕСТА
// ========================================

testBackButton.addEventListener(
    "click",
    function() {

        testPage.classList.add(
            "hidden"
        );

        setPage.classList.remove(
            "hidden"
        );

        resetTestPage();

    }
);

// ========================================
// РЕЖИМ "СОПОСТАВЛЕНИЕ"
// ========================================


const matchingPage =
    document.querySelector("#matching-page");

const matchingBackButton =
    document.querySelector("#matching-back-button");

const matchingSetTitle =
    document.querySelector("#matching-set-title");

const matchingProgress =
    document.querySelector("#matching-progress");

const matchingGame =
    document.querySelector("#matching-game");

const matchingTerms =
    document.querySelector("#matching-terms");

const matchingAnswers =
    document.querySelector("#matching-answers");

const matchingNextButton =
    document.querySelector("#matching-next-button");

const matchingResult =
    document.querySelector("#matching-result");


// ========================================
// ДАННЫЕ ИГРЫ
// ========================================

let matchingCards = [];

let matchingRounds = [];

let matchingRoundIndex = 0;

let matchingRoundCards = [];

let matchingFound = 0;

let matchingTotalFound = 0;


// ========================================
// ПЕРЕМЕШИВАНИЕ
// ========================================

function shuffleMatching(array) {

    const shuffled = [...array];

    for (
        let i = shuffled.length - 1;
        i > 0;
        i--
    ) {

        const j =
            Math.floor(
                Math.random() * (i + 1)
            );

        [
            shuffled[i],
            shuffled[j]
        ] =
        [
            shuffled[j],
            shuffled[i]
        ];

    }

    return shuffled;
}


// ========================================
// СОЗДАЁМ РАУНДЫ СОПОСТАВЛЕНИЯ
// ========================================

function createMatchingRounds(cards) {

    const total = cards.length;

    // ========================================
    // 1–7 карточек:
    // всё показываем сразу
    // ========================================

    if (total <= 7) {

        return [
            shuffleMatching(cards)
        ];

    }


    // ========================================
    // Перемешиваем весь набор один раз
    // ========================================

    const shuffledCards =
        shuffleMatching(cards);


    const rounds = [];

    const fullRounds =
        Math.floor(total / 5);

    const remainder =
        total % 5;


    // ========================================
    // Если остаток 0:
    //
    // 10 = 5 + 5
    // 15 = 5 + 5 + 5
    // 20 = 5 + 5 + 5 + 5
    // ========================================

    if (remainder === 0) {

        for (
            let i = 0;
            i < fullRounds;
            i++
        ) {

            rounds.push(
                shuffledCards.slice(
                    i * 5,
                    i * 5 + 5
                )
            );

        }

    }


    // ========================================
    // Остаток 3 или 4:
    //
    // 8  = 5 + 3
    // 9  = 5 + 4
    //
    // 13 = 5 + 5 + 3
    // 14 = 5 + 5 + 4
    // ========================================

    else if (
        remainder === 3 ||
        remainder === 4
    ) {

        // Все обычные пятёрки
        for (
            let i = 0;
            i < fullRounds;
            i++
        ) {

            rounds.push(
                shuffledCards.slice(
                    i * 5,
                    i * 5 + 5
                )
            );

        }


        // Последний остаток
        rounds.push(
            shuffledCards.slice(
                fullRounds * 5
            )
        );

    }


    // ========================================
    // Остаток 1:
    //
    // 11 = 5 + 6
    // 16 = 5 + 5 + 6
    // 21 = 5 + 5 + 5 + 6
    // ========================================

    else if (remainder === 1) {

        // Оставляем все пятёрки,
        // кроме последней.
        for (
            let i = 0;
            i < fullRounds - 1;
            i++
        ) {

            rounds.push(
                shuffledCards.slice(
                    i * 5,
                    i * 5 + 5
                )
            );

        }


        // Последняя пятёрка
        // получает ещё 1 карточку.
        const start =
            (fullRounds - 1) * 5;

        rounds.push(
            shuffledCards.slice(
                start
            )
        );

    }


    // ========================================
    // Остаток 2:
    //
    // 12 = 5 + 7
    // 17 = 5 + 5 + 7
    // 22 = 5 + 5 + 5 + 7
    // ========================================

    else if (remainder === 2) {

        // Оставляем все пятёрки,
        // кроме последней.
        for (
            let i = 0;
            i < fullRounds - 1;
            i++
        ) {

            rounds.push(
                shuffledCards.slice(
                    i * 5,
                    i * 5 + 5
                )
            );

        }


        // Последняя пятёрка
        // получает ещё 2 карточки.
        const start =
            (fullRounds - 1) * 5;

        rounds.push(
            shuffledCards.slice(
                start
            )
        );

    }


    return rounds;

}


// ========================================
// ОТКРЫВАЕМ СОПОСТАВЛЕНИЕ
// ========================================

document
    .querySelectorAll(".mode-card")
    .forEach(
        function(modeButton) {

            modeButton.addEventListener(
                "click",
                function() {

                    const mode =
                        modeButton.dataset.mode;


                    if (
                        mode !== "matching"
                    ) {
                        return;
                    }


                    if (
                        editingSetIndex === null
                    ) {
                        return;
                    }


                    const savedSets =
                        readSets();


                    const set =
                        savedSets[
                            editingSetIndex
                        ];


                    if (
                        !set ||
                        !set.cards ||
                        set.cards.length === 0
                    ) {
                        return;
                    }


                    // Сохраняем карточки
                    matchingCards =
                        [...set.cards];


                    // Создаём раунды
                    matchingRounds =
                        createMatchingRounds(
                            matchingCards
                        );


                    matchingRoundIndex = 0;
                    matchingTotalFound = 0;


                    // Открываем страницу
                    setPage.classList.add(
                        "hidden"
                    );

                    matchingPage.classList.remove(
                        "hidden"
                    );


                    matchingSetTitle.textContent =
                        "🔗 " + set.title;


                    showMatchingRound();

                }
            );

        }
    );


// ========================================
// НАЗАД ИЗ РЕЖИМА СОПОСТАВЛЕНИЯ
// ========================================

matchingBackButton.addEventListener(
    "click",
    function() {

        // Выходим из режима
        matchingPage.classList.add(
            "hidden"
        );

        // Возвращаемся на страницу набора
        setPage.classList.remove(
            "hidden"
        );


        // Сбрасываем состояние игры
        resetMatchingPage();

    }
);

    // ========================================
// ПОКАЗЫВАЕМ РАУНД
// ========================================

function showMatchingRound() {

    matchingTerms.innerHTML = "";
    matchingAnswers.innerHTML = "";

    matchingResult.classList.add(
        "hidden"
    );

    matchingNextButton.classList.add(
        "hidden"
    );


    matchingFound = 0;


    matchingRoundCards =
        matchingRounds[
            matchingRoundIndex
        ];


    if (
        !matchingRoundCards ||
        matchingRoundCards.length === 0
    ) {
        return;
    }


    // ========================================
    // НЕЗАВИСИМО ПЕРЕМЕШИВАЕМ
    // ТЕРМИНЫ И ОТВЕТЫ
    // ========================================

    const shuffledTerms =
        shuffleMatching(
            matchingRoundCards
        );


    const shuffledAnswers =
        shuffleMatching(
            matchingRoundCards
        );


    // ========================================
    // ПРОГРЕСС
    // ========================================

    matchingProgress.textContent =
        matchingTotalFound +
        " / " +
        matchingCards.length;


    // ========================================
    // СОЗДАЁМ ТЕРМИНЫ
    // ========================================

    shuffledTerms.forEach(
        function(card) {

            const row =
                document.createElement(
                    "div"
                );

            row.className =
                "matching-row";


            // --------------------------------
            // ТЕРМИН
            // --------------------------------

            const term =
                document.createElement(
                    "div"
                );

            term.className =
                "matching-term";

            setRichTextContent(
                term,
                card.term
            );


            // --------------------------------
            // МЕСТО ДЛЯ ОТВЕТА
            // --------------------------------

            const dropzone =
                document.createElement(
                    "div"
                );

            dropzone.className =
                "matching-dropzone";


            dropzone.dataset.cardIndex =
                matchingRoundCards.indexOf(
                    card
                );


            // --------------------------------
            // DRAG & DROP
            // --------------------------------

            dropzone.addEventListener(
                "dragover",
                function(event) {

                    event.preventDefault();

                }
            );


            dropzone.addEventListener(
                "drop",
                function(event) {

                    event.preventDefault();

                    handleMatchingDrop(
                        event,
                        dropzone,
                        term
                    );

                }
            );


            row.appendChild(term);
            row.appendChild(dropzone);

            matchingTerms.appendChild(row);

        }
    );


    // ========================================
    // СОЗДАЁМ ОТВЕТЫ
    // ========================================

    shuffledAnswers.forEach(
        function(card) {

            const answer =
                document.createElement(
                    "div"
                );

            answer.className =
                "matching-answer";

            setRichTextContent(
                answer,
                card.answer
            );

            answer.draggable = true;


            answer.dataset.cardIndex =
                matchingRoundCards.indexOf(
                    card
                );


            // --------------------------------
            // НАЧАЛО ПЕРЕТАСКИВАНИЯ
            // --------------------------------

            answer.addEventListener(
                "dragstart",
                function(event) {

                    // Правильную пару
                    // больше нельзя трогать.
                    if (
                        answer.classList.contains(
                            "matched"
                        )
                    ) {

                        event.preventDefault();

                        return;

                    }


                    event.dataTransfer.setData(
                        "text/plain",
                        answer.dataset.cardIndex
                    );


                    event.dataTransfer.effectAllowed =
                        "move";


                    answer.classList.remove(
                        "wrong"
                    );

                }
            );


            matchingAnswers.appendChild(
                answer
            );

        }
    );

}


// ========================================
// ОБРАБОТКА ПЕРЕТАСКИВАНИЯ
// ========================================

// Одинаково отображаемые ответы взаимозаменяемы; изображения и химические
// индексы учитываются, чтобы разные формулы не принимались как равные.
function matchingAnswersEqual(first, second) {
    if (first == null || second == null) return false;
    const key = value => formatChemicalText(String(value)).replace(/\s+/g, " ").trim();
    return key(first) === key(second);
}

function handleMatchingDrop(
    event,
    dropzone,
    term
) {

    const answerIndex =
        Number(
            event.dataTransfer.getData(
                "text/plain"
            )
        );


    const answer =
        document.querySelector(
            `.matching-answer[data-card-index="${answerIndex}"]`
        );


    if (!answer || answer.classList.contains("matched")) {
        return;
    }


    // Нельзя вставлять что-то
    // в уже найденную пару.
    if (
        dropzone.classList.contains(
            "matched"
        )
    ) {
        return;
    }


    // ========================================
    // ЕСЛИ В ЯЧЕЙКЕ УЖЕ ЕСТЬ
    // НЕПРАВИЛЬНЫЙ ОТВЕТ
    // ========================================

    const oldAnswer =
        dropzone.querySelector(
            ".matching-answer"
        );


    if (
        oldAnswer &&
        oldAnswer !== answer
    ) {

        // Правильная пара сюда
        // попасть не может.
        if (
            oldAnswer.classList.contains(
                "matched"
            )
        ) {
            return;
        }


        // Возвращаем старый ответ
        // обратно в правую колонку.
        oldAnswer.classList.remove(
            "wrong"
        );

        matchingAnswers.appendChild(
            oldAnswer
        );

    }


    // ========================================
    // ПЕРЕМЕЩАЕМ ОТВЕТ В ЯЧЕЙКУ
    // ========================================

    dropzone.appendChild(
        answer
    );


    // ========================================
    // ПРОВЕРЯЕМ
    // ========================================

    const termIndex =
        Number(
            dropzone.dataset.cardIndex
        );


    const isCorrect = matchingAnswersEqual(
        matchingRoundCards[answerIndex]?.answer,
        matchingRoundCards[termIndex]?.answer
    );


    // ========================================
    // ПРАВИЛЬНО
    // ========================================

    if (isCorrect) {

        answer.classList.remove(
            "wrong"
        );

        answer.classList.add(
            "matched"
        );


        answer.draggable = false;


        dropzone.classList.add(
            "matched"
        );


        term.classList.add(
            "matched"
        );


        matchingFound++;
        matchingTotalFound++;

        matchingProgress.textContent =
            matchingTotalFound +
            " / " +
            matchingCards.length;


        // Все пары найдены
        if (
            matchingFound ===
            matchingRoundCards.length
        ) {

            finishMatchingRound();

        }

        return;
    }


    // ========================================
    // НЕПРАВИЛЬНО
    // ========================================
    //
    // Ответ ОСТАЁТСЯ в ячейке.
    // Он краснеет и вздрагивает.
    // Его можно снова перетащить.
    // ========================================

    answer.classList.remove(
        "wrong"
    );


    // Перезапускаем animation,
    // чтобы вздрагивание работало
    // даже при повторной ошибке.
    void answer.offsetWidth;


    answer.classList.add(
        "wrong"
    );

}


// ========================================
// ПРАВИЛЬНОЕ ОКОНЧАНИЕ СЛОВА в результате сопоставления
// ========================================

function getMatchingPlural(number) {

    if (
        number % 10 === 1 &&
        number % 100 !== 11
    ) {

        return "карточку";

    }


    if (
        number % 10 >= 2 &&
        number % 10 <= 4 &&
        (
            number % 100 < 10 ||
            number % 100 >= 20
        )
    ) {

        return "карточки";

    }


    return "карточек";

}

// ========================================
// ЗАВЕРШЕНИЕ РАУНДА
// ========================================

function finishMatchingRound() {

    // Раунд решён.
    // Игровое поле остаётся на экране.

    if (
        matchingRoundIndex >=
        matchingRounds.length - 1
    ) {

        matchingNextButton.textContent =
            "Завершить";

    } else {

        matchingNextButton.textContent =
            "Далее →";

    }

    matchingNextButton.classList.remove(
        "hidden"
    );

}


// ========================================
// КНОПКА "ДАЛЕЕ"
// ========================================

matchingNextButton.addEventListener(
    "click",
    function() {

        // Пока все пары текущего раунда
        // не найдены — переход запрещён.

        if (
            matchingFound !==
            matchingRoundCards.length
        ) {

            return;

        }


        // Если это последний раунд,
        // показываем итоговый результат.

        if (
            matchingRoundIndex >=
            matchingRounds.length - 1
        ) {

            showMatchingResult();

            return;

        }


        // Переходим к следующему раунду.

        matchingRoundIndex++;


        // Прячем кнопку.

        matchingNextButton.classList.add(
            "hidden"
        );


        // Следующий раунд снова показывает
        // прогресс и игровое поле.

        matchingProgress.classList.remove(
            "hidden"
        );

        matchingGame.classList.remove(
            "hidden"
        );

        matchingResult.classList.add(
            "hidden"
        );


        showMatchingRound();

    }
);


// ========================================
// РЕЗУЛЬТАТ
// ========================================

function showMatchingResult() {

    matchingGame.classList.add(
        "hidden"
    );

    matchingNextButton.classList.add(
        "hidden"
    );

    matchingProgress.classList.add(
        "hidden"
    );


    matchingResult.classList.remove(
        "hidden"
    );


    matchingResult.innerHTML = `

        <div class="matching-result-card">

            <h2>
                🎉 Всё сопоставлено!
            </h2>

            <p>
                Ты правильно соединил
                все термины и ответы.
            </p>

            <button
                id="matching-return-button"
                class="create-button"
                type="button"
            >
                Вернуться к набору
            </button>

        </div>

    `;


    document
        .querySelector("#matching-return-button")
        .addEventListener(
            "click",
            function() {

                matchingPage.classList.add(
                    "hidden"
                );

                setPage.classList.remove(
                    "hidden"
                );

                resetMatchingPage();

            }
        );

}


// ========================================
// СБРОС
// ========================================

function resetMatchingPage() {

    matchingRoundIndex = 0;
    matchingRoundCards = [];
    matchingFound = 0;
    matchingTotalFound = 0;
    matchingRounds = [];

    matchingGame.classList.remove(
        "hidden"
    );

    matchingProgress.classList.remove(
        "hidden"
    );

    matchingResult.classList.add(
        "hidden"
    );

    matchingNextButton.classList.add(
        "hidden"
    );

    matchingTerms.innerHTML = "";
    matchingAnswers.innerHTML = "";

}

// ========================================
// РЕЖИМ "ГРУППОВАЯ СОРТИРОВКА"
// ========================================

const groupingPage =
    document.querySelector(
        "#grouping-page"
    );

const groupingBackButton =
    document.querySelector(
        "#grouping-back-button"
    );

const groupingSetTitle =
    document.querySelector(
        "#grouping-set-title"
    );

const groupingProgress =
    document.querySelector(
        "#grouping-progress"
    );

const groupingItems =
    document.querySelector(
        "#grouping-items"
    );

const groupingGroups =
    document.querySelector(
        "#grouping-groups"
    );

const groupingResult =
    document.querySelector(
        "#grouping-result"
    );

const groupingFinishButton =
    document.querySelector(
        "#grouping-finish-button"
    );

let groupingData = [];

let groupingTotalItems = 0;

let groupingCorrectItems = 0;


// ========================================
// ОТКРЫТИЕ РЕЖИМА
// ========================================

document
    .querySelectorAll(".mode-card")
    .forEach(
        function(modeButton) {

            modeButton.addEventListener(
                "click",
                function() {

                    if (
                        modeButton.dataset.mode !==
                        "grouping"
                    ) {
                        return;
                    }


                    if (
                        editingSetIndex === null
                    ) {
                        return;
                    }


                    const savedSets =
                        readSets();


                    const set =
                        savedSets[
                            editingSetIndex
                        ];


                    if (
                        !set ||
                        set.type !==
                        "grouping"
                    ) {
                        return;
                    }


                    groupingData =
                        set.groups;


                    groupingTotalItems =
                        groupingData.reduce(
                            function(total, group) {

                                return total +
                                    group.items.length;

                            },
                            0
                        );


                    groupingCorrectItems = 0;


                    setPage
                        .classList
                        .add("hidden");

                    groupingPage
                        .classList
                        .remove("hidden");


                    groupingSetTitle.textContent =
                        "🗂️ " + set.title;


                    groupingResult
                        .classList
                        .add("hidden");


                    groupingItems
                        .classList
                        .remove("hidden");

                    groupingGroups
                        .classList
                        .remove("hidden");


                    showGroupingGame();

                }
            );

        }
    );


// ========================================
// ПОКАЗ ИГРЫ
// ========================================

function showGroupingGame() {

    groupingItems.innerHTML = "";
    groupingGroups.innerHTML = "";


    // Определяем количество групп
    groupingGroups.classList.remove(
        "grouping-count-5",
        "grouping-count-6",
        "grouping-count-7",
        "grouping-count-8"
    );

    if (
        groupingData.length >= 5 &&
        groupingData.length <= 8
    ) {
        groupingGroups.classList.add(
            "grouping-count-" +
            groupingData.length
        );
    }

    groupingProgress.textContent =
        "0 / " +
        groupingTotalItems;


    // ========================================
    // СОЗДАЁМ ВСЕ КАРТОЧКИ
    // ========================================

    const allItems = [];

    groupingData.forEach(
        function(group, groupIndex) {
            group.items.forEach(
                function(item, itemIndex) {
                    allItems.push({
                        id:
                            groupIndex +
                            "-" +
                            itemIndex,
                        text: item,
                        groupIndex:
                            groupIndex
                    });
                }
            );
        }
    );


    const shuffledItems =
        shuffleArray(allItems);


    shuffledItems.forEach(
        function(item, index) {

            const card =
                document.createElement("div");


            card.className =
                "grouping-item";


            setRichTextContent(
                card,
                item.text
            );


            card.draggable = true;


            card.dataset.groupIndex =
                item.groupIndex;

            card.dataset.itemIndex =
                index;

            card.dataset.itemId =
                item.id;


            // --------------------------------
            // DRAG START
            // --------------------------------

            card.addEventListener(
                "dragstart",
                function(event) {

                    if (
                        card.classList.contains(
                            "grouping-correct"
                        )
                    ) {

                        event.preventDefault();

                        return;

                    }


                    event.dataTransfer
                        .setData(
                            "text/plain",
                            item.id
                        );

                    card.classList.add(
                        "grouping-dragging"
                    );

                }
            );


            card.addEventListener(
                "dragend",
                function() {

                    card.classList.remove(
                        "grouping-dragging"
                    );

                }
            );


            groupingItems.appendChild(
                card
            );

        }
    );


    // ========================================
    // СОЗДАЁМ ГРУППЫ
    // ========================================

    groupingData.forEach(
        function(group, groupIndex) {

            const groupElement =
                document.createElement(
                    "div"
                );


            groupElement.className =
                "grouping-target";


            groupElement.dataset.groupIndex =
                groupIndex;


            groupElement.innerHTML = `

                <h2 class="grouping-target-title"></h2>

                <div
                    class="grouping-target-items"
                >
                    <div
                        class="grouping-drop-hint"
                    >
                        Помести элементы сюда
                    </div>
                </div>

            `;


            setRichTextContent(
                groupElement.querySelector(
                    ".grouping-target-title"
                ),
                group.title
            );


            const target =
                groupElement.querySelector(
                    ".grouping-target-items"
                );


            // --------------------------------
            // НАД ГРУППОЙ
            // --------------------------------

            target.addEventListener(
                "dragover",
                function(event) {

                    event.preventDefault();

                    target.classList.add(
                        "grouping-drag-over"
                    );

                }
            );


            target.addEventListener(
                "dragleave",
                function() {

                    target.classList.remove(
                        "grouping-drag-over"
                    );

                }
            );


            // --------------------------------
            // БРОСАЕМ КАРТОЧКУ
            // --------------------------------

            target.addEventListener(
                "drop",
                function(event) {

                    event.preventDefault();


                    target.classList.remove(
                        "grouping-drag-over"
                    );


                    const itemId =
                        event.dataTransfer.getData(
                            "text/plain"
                        );

                    const card =
                        document.querySelector(
                            `.grouping-item[data-item-id="${itemId}"]`
                        );


                    if (!card || card.classList.contains("grouping-correct")) {
                        return;
                    }


                    const correctGroup =
                        Number(
                            card.dataset.groupIndex
                        );


                    const targetGroup =
                        Number(
                            groupElement.dataset
                                .groupIndex
                        );


                    // ========================================
                    // ПЕРЕМЕЩАЕМ В ГРУППУ
                    // ========================================

                    target.appendChild(
                        card
                    );


                    // ========================================
                    // ПРАВИЛЬНО
                    // ========================================

                    if (
                        correctGroup ===
                        targetGroup
                    ) {

                        // Если карточка до этого была в неправильной группе,
                        // убираем красное состояние
                        card.classList.remove(
                            "grouping-wrong"
                        );

                        // Теперь показываем правильное состояние
                        card.classList.add(
                            "grouping-correct"
                        );

                        card.draggable = false;


                        groupingCorrectItems++;


                        groupingProgress.textContent =
                            groupingCorrectItems +
                            " / " +
                            groupingTotalItems;


                        if (
                            groupingCorrectItems ===
                            groupingTotalItems
                        ) {

                            // Все элементы распределены правильно.
                            // Показываем кнопку завершения.

                            groupingFinishButton.classList.remove(
                                "hidden"
                            );

                        }


                        return;

                    }


                    // ========================================
                    // НЕПРАВИЛЬНО
                    // ========================================

                    card.classList.remove(
                        "grouping-wrong"
                    );


                    void card.offsetWidth;


                    card.classList.add(
                        "grouping-wrong"
                    );

                }
            );


            groupingGroups.appendChild(
                groupElement
            );

        }
    );

}

// ========================================
// ЗАВЕРШЕНИЕ ГРУППОВОЙ СОРТИРОВКИ
// ========================================

groupingFinishButton.addEventListener(
    "click",
    function() {

        // Проверяем, что все элементы распределены

        if (
            groupingCorrectItems !==
            groupingTotalItems
        ) {

            return;

        }

        // Показываем итоговый результат

        showGroupingResult();

    }
);

// ========================================
// ФИНАЛЬНЫЙ РЕЗУЛЬТАТ
// ========================================

function showGroupingResult() {

    groupingFinishButton
        .classList
        .add("hidden");

    groupingItems
        .classList
        .add("hidden");

    groupingGroups
        .classList
        .add("hidden");


    groupingProgress
        .classList
        .add("hidden");


    groupingResult
        .classList
        .remove("hidden");


    groupingResult.innerHTML = `

        <div class="grouping-result-card">

            <h2>
                🎉 Всё распределено!
            </h2>

            <p>
                Ты правильно распределил
                все элементы по группам.
            </p>

            <button
                id="grouping-return-button"
                class="create-button"
                type="button"
            >
                Вернуться к набору
            </button>

        </div>

    `;


    document
        .querySelector(
            "#grouping-return-button"
        )
        .addEventListener(
            "click",
            function() {

                groupingPage
                    .classList
                    .add("hidden");

                setPage
                    .classList
                    .remove("hidden");

                resetGroupingPage();

            }
        );

}


// ========================================
// НАЗАД
// ========================================

groupingBackButton.addEventListener(
    "click",
    function() {

        groupingPage
            .classList
            .add("hidden");

        setPage
            .classList
            .remove("hidden");

        resetGroupingPage();

    }
);


// ========================================
// СБРОС
// ========================================

function resetGroupingPage() {

    groupingData = [];

    groupingTotalItems = 0;

    groupingCorrectItems = 0;

    groupingFinishButton
        .classList
        .add("hidden");

    groupingItems.innerHTML = "";
    groupingGroups.innerHTML = "";


    groupingItems
        .classList
        .remove("hidden");

    groupingGroups
        .classList
        .remove("hidden");

    groupingProgress
        .classList
        .remove("hidden");

    groupingResult
        .classList
        .add("hidden");

}
// Выбор касанием/кликом — альтернативный способ перетаскивания.
// Использует существующую обработку drop, поэтому логика проверки не меняется.
function enableCardSelection(page, cardSelector, targetSelector, doneClass, dataKey) {
    let selected = null;
    function clearSelection() {
        if (selected) {
            selected.classList.remove("is-selected");
            selected = null;
        }
    }
    page.addEventListener("dragstart", clearSelection);
    page.addEventListener("click", (event) => {
        const card = event.target.closest(cardSelector);
        const target = event.target.closest(targetSelector);
        if (selected && !page.contains(selected)) clearSelection();
        if (card && !card.classList.contains(doneClass) && !(target && selected && selected !== card)) {
            const wasSelected = selected === card;
            clearSelection();
            if (!wasSelected) {
                selected = card;
                card.classList.add("is-selected");
            }
            return;
        }
        if (!target || !selected || selected.classList.contains(doneClass)) return;
        if (target.classList.contains("matched")) return;
        const value = selected.dataset[dataKey];
        clearSelection();
        const drop = new Event("drop", { bubbles: true, cancelable: true });
        Object.defineProperty(drop, "dataTransfer", {
            value: { getData: (type) => type === "text/plain" ? value : "" }
        });
        target.dispatchEvent(drop);
    });
}

enableCardSelection(matchingPage, ".matching-answer", ".matching-dropzone", "matched", "cardIndex");
enableCardSelection(groupingPage, ".grouping-item", ".grouping-target-items", "grouping-correct", "itemId");
