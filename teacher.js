// Химкарточки — журнал результатов преподавателя.
// База сама проверяет авторство каждого набора. Интерфейс не является границей доступа.
(function initTeacherDashboard(client, getSession, getAuthorStatus) {
    "use strict";
    const $ = id => document.getElementById(id);
    const button = $("teacher-dashboard-button"), dialog = $("teacher-dashboard");
    const form = $("teacher-filters"), search = $("teacher-search"), setSelect = $("teacher-set");
    const groupSelect = $("teacher-group");
    const rows = $("teacher-rows"), table = $("teacher-table-wrap"), status = $("teacher-status");
    const count = $("teacher-count"), pageLabel = $("teacher-page"), refresh = $("teacher-refresh");
    const prev = $("teacher-prev"), next = $("teacher-next");
    const PAGE_SIZE = 30;
    let activeId = null, author = false, generation = 0, request = 0, filterRequest = 0;
    let groupRequest = 0;
    let offset = 0, total = 0, query = "", setRef = "", groupRef = "", loading = false;

    const id = () => getSession()?.user?.id ?? null;
    const current = (user, gen) => !!user && user === id() && user === activeId && gen === generation && author && dialog.open;
    function message(value, kind = "") { status.textContent = value; status.dataset.kind = kind; }
    function node(tag, cls, value) {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (value !== undefined) n.textContent = String(value);
        return n;
    }
    function reset() {
        request++; filterRequest++; groupRequest++;
        loading = false; offset = total = 0; query = setRef = groupRef = "";
        search.value = "";
        setSelect.replaceChildren(new Option("Все авторские наборы", ""));
        groupSelect.replaceChildren(new Option("Все ученики", ""));
        rows.replaceChildren(); table.classList.add("hidden");
        count.textContent = ""; pageLabel.textContent = ""; message("");
        prev.disabled = next.disabled = true;
        refresh.disabled = false;
    }
    function onAuthChange(session) {
        const user = session?.user?.id ?? null;
        if (user === activeId) return;
        activeId = user; generation++; author = false;
        button.classList.add("hidden");
        if (dialog.open) dialog.close();
        reset();
    }
    function setAuthorStatus(value) {
        const allowed = !!value && !!id() && id() === activeId;
        if (allowed !== author) {
            generation++;
            author = allowed;
            if (!allowed) { if (dialog.open) dialog.close(); reset(); }
        }
        button.classList.toggle("hidden", !author);
    }
    function errorText(error) {
        if (error?.code === "42501") return "Нет доступа к журналу. Войди в аккаунт преподавателя.";
        if (["PGRST202", "42883"].includes(error?.code)) return "Журнал ещё не подключён. Выполни SQL для четвёртого этапа в Supabase.";
        return "Не удалось загрузить результаты. Попробуй обновить журнал.";
    }
    async function loadSets() {
        const user = id(), gen = generation, token = ++filterRequest;
        try {
            const { data, error } = await client.from("sets").select("id,title")
                .eq("owner_id", user).eq("is_author", true).order("title", { ascending: true }).limit(1000);
            if (!current(user, gen) || token !== filterRequest || error) return;
            const previous = setSelect.value;
            const options = [new Option("Все авторские наборы", "")];
            for (const item of data ?? []) options.push(new Option(String(item.title), String(item.id)));
            setSelect.replaceChildren(...options);
            if (options.some(option => option.value === previous)) setSelect.value = previous;
        } catch { /* Поиск по названию продолжает работать без выпадающего списка. */ }
    }
    async function loadGroups() {
        const user = id(), gen = generation, token = ++groupRequest;
        try {
            const { data, error } = await client.from("chemcard_groups").select("id,name")
                .eq("owner_id", user).order("name").limit(1000);
            if (!current(user, gen) || token !== groupRequest || error) return;
            const previous = groupSelect.value;
            const options = [new Option("Все ученики", "")];
            for (const item of data ?? []) options.push(new Option(String(item.name), String(item.id)));
            groupSelect.replaceChildren(...options);
            if (options.some(option => option.value === previous)) groupSelect.value = previous;
            else if (groupRef) { groupRef = ""; void loadResults(0); }
        } catch { /* Старый журнал остаётся доступен, пока группы не подключены. */ }
    }
    function renderRow(row) {
        const tr = document.createElement("tr");
        const student = node("td", "teacher-student");
        student.append(node("strong", "", row.student_name), node("span", "teacher-detail", "Код: " + row.student_code));
        const set = node("td", "teacher-set-name");
        set.append(node("strong", "", row.set_title), node("span", "teacher-detail",
            row.test_mode === "input" ? "Ввод ответа" : "Выбор ответа"));
        const date = new Date(row.completed_at);
        const dateText = Number.isNaN(date.getTime()) ? "Дата неизвестна" :
            new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" }).format(date);
        const dateCell = node("td", "teacher-date", dateText);
        const score = node("td", "teacher-score");
        const value = Math.round(100 * Number(row.correct_count) / Number(row.question_count));
        const badge = node("span", "teacher-percent", value + "%");
        badge.dataset.level = value >= 80 ? "high" : value >= 40 ? "medium" : "low";
        score.append(badge, node("span", "teacher-detail", row.correct_count + " / " + row.question_count));
        score.append(node("span", row.server_checked ? "teacher-detail checked-score" : "teacher-detail", row.server_checked ? "Проверено" : "До обновления"));
        tr.append(student, set, dateCell, score);
        return tr;
    }
    function updatePagination() {
        prev.disabled = loading || offset === 0;
        next.disabled = loading || offset + PAGE_SIZE >= total;
        refresh.disabled = loading;
        pageLabel.textContent = total ? `${offset + 1}–${Math.min(offset + PAGE_SIZE, total)} из ${total}` : "";
    }
    async function loadResults(target = 0) {
        const user = id(), gen = generation, token = ++request;
        if (!current(user, gen)) return;
        offset = Math.max(0, target);
        loading = true;
        rows.replaceChildren(); table.classList.add("hidden"); count.textContent = "";
        message("Загружаем результаты…");
        updatePagination();
        try {
            const params = { p_search: query, p_set_ref: setRef, p_offset: offset, p_limit: PAGE_SIZE };
            params.p_group_id = groupRef || null;
            const { data, error } = await client.rpc("chemcard_teacher_results_checked", params);
            if (!current(user, gen) || token !== request) return;
            if (error) { total = 0; message(errorText(error), "error"); return; }
            const results = Array.isArray(data) ? data : [];
            if (!results.length && offset > 0) { void loadResults(0); return; }
            total = results.length ? Number(results[0].total_count) : 0;
            count.textContent = "Всего попыток: " + total;
            results.forEach(row => rows.append(renderRow(row)));
            table.classList.toggle("hidden", !results.length);
            message(results.length ? "" : "Нет результатов по выбранным условиям. Ученику нужно войти и закончить тест по авторскому набору.");
        } catch {
            if (current(user, gen) && token === request) { total = 0; message(errorText(), "error"); }
        } finally {
            if (current(user, gen) && token === request) { loading = false; updatePagination(); }
        }
    }
    function applyFilters(event) {
        event?.preventDefault();
        query = search.value.trim().slice(0, 100);
        setRef = setSelect.value;
        groupRef = groupSelect.value;
        total = 0;
        void loadResults(0);
    }
    function open() {
        if (!author || !id() || id() !== activeId || dialog.open) return;
        reset(); dialog.showModal();
        void loadSets(); void loadGroups(); void loadResults(0);
    }
    button.addEventListener("click", open);
    $("teacher-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener("close", () => { if (!dialog.open) reset(); });
    form.addEventListener("submit", applyFilters);
    setSelect.addEventListener("change", applyFilters);
    groupSelect.addEventListener("change", applyFilters);
    refresh.addEventListener("click", () => { void loadSets(); void loadGroups(); applyFilters(); });
    prev.addEventListener("click", () => { if (!loading && offset > 0) void loadResults(offset - PAGE_SIZE); });
    next.addEventListener("click", () => { if (!loading && offset + PAGE_SIZE < total) void loadResults(offset + PAGE_SIZE); });
    window.ChemcardTeacher = Object.freeze({ onAuthChange, setAuthorStatus });
    onAuthChange(getSession()); setAuthorStatus(getAuthorStatus());
})(supabaseClient, () => currentAuthSession, () => currentUserIsAuthor);
