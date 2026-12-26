// Химкарточки — личный кабинет и учебная история.
// Существующая авторизация Supabase используется без изменения таблиц наборов.
(function initStudentProfiles(client, getSession) {
    "use strict";

    const $ = id => document.getElementById(id);
    const profileButton = $("student-profile-button");
    const dialog = $("student-profile");
    const emailLabel = $("student-profile-email");
    const avatar = $("student-avatar");
    const nameInput = $("student-display-name");
    const nameForm = $("student-profile-form");
    const nameSave = $("student-profile-save");
    const nameStatus = $("student-profile-status");
    const historyList = $("student-history-list");
    const historyCount = $("student-history-count");
    const historyStatus = $("student-history-status");
    const refreshButton = $("student-history-refresh");
    const moreButton = $("student-history-more");

    const PROFILE_TABLE = "chemcard_profiles";
    const ATTEMPT_TABLE = "chemcard_test_attempts";
    const PAGE_SIZE = 20;
    let activeUserId = null;
    let authEpoch = 0;
    let profileRequest = 0;
    let historyRequest = 0;
    let historyOffset = 0;

    function userId() {
        return getSession()?.user?.id ?? null;
    }

    function isCurrent(id, epoch) {
        return !!id && id === userId() && epoch === authEpoch;
    }

    function writeStatus(node, message, kind = "") {
        node.textContent = message;
        node.dataset.kind = kind;
    }

    function errorMessage(error) {
        // Детали сервера не показываем ученикам.
        if (["42P01", "PGRST205", "PGRST204"].includes(error?.code)) {
            return "История ещё не подключена. Сообщите преподавателю.";
        }
        if (error?.code === "42501") {
            return "Нет доступа. Проверьте вход в аккаунт.";
        }
        return "Не удалось связаться с хранилищем. Попробуйте ещё раз.";
    }

    function clearProfile() {
        profileRequest++;
        historyRequest++;
        historyOffset = 0;
        emailLabel.textContent = "";
        avatar.textContent = "🧪";
        nameInput.value = "";
        historyList.replaceChildren();
        historyCount.textContent = "Завершённые тесты";
        writeStatus(nameStatus, "");
        writeStatus(historyStatus, "");
        nameSave.disabled = true;
        nameInput.disabled = true;
        refreshButton.disabled = false;
        moreButton.classList.add("hidden");
        moreButton.disabled = false;
    }

    function onAuthChange(session) {
        const id = session?.user?.id ?? null;
        profileButton.classList.toggle("hidden", !id);
        if (id === activeUserId) return;
        activeUserId = id;
        authEpoch++;
        if (dialog.open) dialog.close();
        clearProfile();
    }

    function displayAvatar(name) {
        avatar.textContent = Array.from(name.trim())[0]?.toLocaleUpperCase("ru-RU") || "🧪";
    }

    async function loadProfile() {
        const id = userId(), epoch = authEpoch, request = ++profileRequest;
        if (!id) return;
        nameInput.disabled = nameSave.disabled = true;
        writeStatus(nameStatus, "Загрузка профиля…");
        try {
            const { data, error } = await client.from(PROFILE_TABLE)
                .select("display_name").eq("user_id", id).maybeSingle();
            if (!isCurrent(id, epoch) || request !== profileRequest) return;
            if (error) {
                writeStatus(nameStatus, errorMessage(error), "error");
                return;
            }
            nameInput.value = data?.display_name ?? "";
            displayAvatar(nameInput.value);
            nameInput.disabled = nameSave.disabled = false;
            writeStatus(nameStatus, data ? "" : "Можно указать имя или псевдоним.");
        } catch (error) {
            if (isCurrent(id, epoch) && request === profileRequest) {
                writeStatus(nameStatus, errorMessage(error), "error");
            }
        }
    }

    async function saveProfile(event) {
        event.preventDefault();
        const id = userId(), epoch = authEpoch, request = ++profileRequest;
        if (!id || nameInput.disabled) return;
        const name = nameInput.value.trim();
        if (!name || Array.from(name).length > 60) {
            writeStatus(nameStatus, "Введите имя или псевдоним (до 60 символов).", "error");
            return;
        }
        nameInput.disabled = nameSave.disabled = true;
        writeStatus(nameStatus, "Сохранение…");
        try {
            const { error } = await client.from(PROFILE_TABLE).upsert(
                { user_id: id, display_name: name }, { onConflict: "user_id" }
            );
            if (!isCurrent(id, epoch) || request !== profileRequest) return;
            if (error) {
                writeStatus(nameStatus, errorMessage(error), "error");
                return;
            }
            nameInput.value = name;
            displayAvatar(name);
            writeStatus(nameStatus, "Профиль сохранён.", "success");
        } catch (error) {
            if (isCurrent(id, epoch) && request === profileRequest) {
                writeStatus(nameStatus, errorMessage(error), "error");
            }
        } finally {
            if (isCurrent(id, epoch) && request === profileRequest) {
                nameInput.disabled = nameSave.disabled = false;
            }
        }
    }

    function formatDate(value) {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? "Дата неизвестна" :
            new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" }).format(date);
    }

    function el(tag, className, value) {
        const node = document.createElement(tag);
        node.className = className;
        if (value !== undefined) node.textContent = String(value);
        return node;
    }

    function renderAttempt(row) {
        const percent = Math.round(100 * row.correct_count / row.question_count);
        const item = el("article", "student-attempt");
        const details = el("div", "student-attempt-details");
        details.append(el("h4", "student-attempt-title", row.set_title));
        details.append(el("p", "student-attempt-meta",
            formatDate(row.completed_at) + " · " +
            (row.test_mode === "input" ? "Ввод ответа" : "Выбор ответа")));
        details.append(el("p", "student-attempt-score",
            row.correct_count + " из " + row.question_count + " правильных" +
            (row.server_checked ? " · Проверено сервером" : "")));
        const result = el("div", "student-attempt-percent", percent + "%");
        result.dataset.level = percent >= 80 ? "high" : percent >= 40 ? "medium" : "low";
        item.append(details, result);
        return item;
    }

    async function loadHistory(append = false) {
        const id = userId(), epoch = authEpoch, request = ++historyRequest;
        if (!id) return;
        const offset = append ? historyOffset : 0;
        refreshButton.disabled = moreButton.disabled = true;
        if (!append) {
            historyOffset = 0;
            historyList.replaceChildren();
            moreButton.classList.add("hidden");
        }
        writeStatus(historyStatus, "Загрузка результатов…");
        try {
            const { data, error, count } = await client.from(ATTEMPT_TABLE)
                .select("id,set_title,test_mode,correct_count,question_count,completed_at,server_checked", { count: "exact" })
                .eq("user_id", id)
                .order("completed_at", { ascending: false })
                .order("id", { ascending: false })
                .range(offset, offset + PAGE_SIZE - 1);
            if (!isCurrent(id, epoch) || request !== historyRequest) return;
            if (error) {
                writeStatus(historyStatus, errorMessage(error), "error");
                historyCount.textContent = "Завершённые тесты";
                return;
            }
            const rows = data ?? [];
            const existing = new Set(Array.from(historyList.children, node => node.dataset.attemptId));
            for (const row of rows) {
                if (existing.has(row.id)) continue;
                const item = renderAttempt(row);
                item.dataset.attemptId = row.id;
                historyList.append(item);
            }
            historyOffset = offset + rows.length;
            const total = typeof count === "number" ? count : historyOffset;
            historyCount.textContent = "Всего попыток: " + total;
            moreButton.classList.toggle("hidden",
                typeof count === "number" ? historyOffset >= count : rows.length < PAGE_SIZE);
            writeStatus(historyStatus, total === 0
                ? "Пока нет результатов. Пройди любой тест, и результат появится здесь." : "");
        } catch (error) {
            if (isCurrent(id, epoch) && request === historyRequest) {
                writeStatus(historyStatus, errorMessage(error), "error");
            }
        } finally {
            if (isCurrent(id, epoch) && request === historyRequest) {
                refreshButton.disabled = moreButton.disabled = false;
            }
        }
    }

    function openProfile() {
        const session = getSession();
        if (!session?.user?.id) return;
        if (!dialog.open) {
            clearProfile();
            dialog.showModal();
        }
        emailLabel.textContent = session.user.email || "";
        void loadProfile();
        void loadHistory();
    }

    // Идентификатор фиксируется в момент начала, повторная отправка не создаёт новую попытку.
    function startAttempt(set, mode, total) {
        const id = userId();
        if (!id) return null;
        return Object.freeze({
            id: crypto.randomUUID(),
            user_id: id,
            session_epoch: authEpoch,
            set_ref: set.id == null ? null : String(set.id).slice(0, 160),
            set_title: Array.from(String(set.title || "Набор").trim() || "Набор").slice(0, 500).join(""),
            test_mode: mode === "input" ? "input" : "choice",
            question_count: total
        });
    }

    async function insertAttempt(row) {
        const { error } = await client.from(ATTEMPT_TABLE).insert(row);
        if (!error) return;
        // Если сеть оборвалась после записи, повторное сохранение уже существующей
        // попытки не удваивает статистику. Проверяем наличие своей записи.
        if (error.code === "23505") {
            const existing = await client.from(ATTEMPT_TABLE)
                .select("id").eq("id", row.id).eq("user_id", row.user_id).maybeSingle();
            if (!existing.error && existing.data?.id === row.id) return;
        }
        throw error;
    }

    function finishAttempt(attempt, score, root) {
        const status = root.querySelector("#test-save-status");
        const retry = root.querySelector("#test-save-retry");
        const profile = root.querySelector("#test-open-profile");
        if (!status || !retry || !profile) return;
        profile.classList.toggle("hidden", !userId());
        profile.addEventListener("click", openProfile);
        if (!attempt) {
            writeStatus(status, "Результат показан, но не сохранён. Войди перед началом следующего теста.");
            return;
        }
        if (!isCurrent(attempt.user_id, attempt.session_epoch)) {
            writeStatus(status, "Аккаунт изменился во время теста. Результат не сохранён.", "error");
            return;
        }
        if (!Number.isInteger(score) || score < 0 || score > attempt.question_count) {
            writeStatus(status, "Не удалось проверить результат.", "error");
            return;
        }
        const { session_epoch, ...fields } = attempt;
        const row = { ...fields, correct_count: score };
        let saving = false, saved = false;

        async function save() {
            if (saving || saved) return;
            if (!isCurrent(row.user_id, session_epoch)) {
                retry.classList.add("hidden");
                writeStatus(status, "Аккаунт изменился. Результат не сохранён.", "error");
                return;
            }
            saving = true;
            retry.disabled = true;
            retry.classList.add("hidden");
            writeStatus(status, "Сохраняем результат…");
            try {
                await insertAttempt(row);
                saved = true;
                writeStatus(status, "Результат сохранён в истории.", "success");
                if (dialog.open && isCurrent(row.user_id, session_epoch)) void loadHistory();
            } catch (error) {
                writeStatus(status, errorMessage(error), "error");
                if (isCurrent(row.user_id, session_epoch)) retry.classList.remove("hidden");
            } finally {
                saving = false;
                retry.disabled = false;
            }
        }
        retry.addEventListener("click", save);
        void save();
    }

    profileButton.addEventListener("click", openProfile);
    $("student-profile-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
        if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => { if (!dialog.open) clearProfile(); });
    nameForm.addEventListener("submit", saveProfile);
    refreshButton.addEventListener("click", () => {
        void loadProfile();
        void loadHistory();
    });
    moreButton.addEventListener("click", () => void loadHistory(true));

    window.ChemcardStudent = Object.freeze({ onAuthChange, startAttempt, finishAttempt, openProfile });
    onAuthChange(getSession());
})(supabaseClient, () => currentAuthSession);
