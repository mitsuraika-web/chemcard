// Учебные группы: членство проверяется сервером, данные не сохраняются в браузере.
(function (client, getSession, getAuthorStatus) {
    "use strict";
    const $ = id => document.getElementById(id);
    const button = $("groups-button"), dialog = $("groups-dialog"), ownerPanel = $("groups-owner-panel");
    const manage = $("groups-manage"), select = $("groups-select"), code = $("groups-code");
    const status = $("groups-status"), rosterStatus = $("groups-roster-status");
    const roster = $("groups-roster"), memberships = $("groups-memberships");
    const prev = $("groups-prev"), next = $("groups-next");
    const PAGE = 50, GT = "chemcard_groups", MT = "chemcard_group_members";
    const id = () => getSession()?.user?.id ?? null;
    let user = null, author = false, generation = 0, listRequest = 0, rosterRequest = 0;
    let groups = [], selected = "", offset = 0, total = 0, busy = false;
    const current = (u, g) => !!u && id() === u && user === u && g === generation && dialog.open;
    const live = () => current(user, generation);
    const owned = () => author && groups.find(g => g.id === selected);
    const node = (tag, value, cls) => { const n = document.createElement(tag); if (value !== undefined) n.textContent = String(value); if(cls) n.className=cls; return n; };
    function msg(text, kind = "", target = status) { target.textContent = text; target.dataset.kind = kind; }
    function errorText(e) {
        if (e?.code === "22023" || e?.code === "22P02") return "Код недействителен. Попроси преподавателя прислать актуальный код.";
        if (e?.code === "42501") return "Нет доступа. Проверь, под каким аккаунтом ты вошёл.";
        if (["PGRST202","42P01","42883","PGRST205"].includes(e?.code)) return "Группы ещё не подключены. Проверь SQL третьего этапа.";
        return "Не удалось выполнить действие. Попробуй ещё раз.";
    }
    function clearRoster() {
        rosterRequest++; roster.replaceChildren(); offset=total=0;
        $("groups-roster-count").textContent = ""; $("groups-roster-page").textContent = "";
        prev.disabled=next.disabled=true; msg("", "", rosterStatus);
    }
    function clear() {
        generation++; listRequest++;
        busy=false; groups=[]; selected="";
        select.replaceChildren(); code.value=""; $("groups-name").value=""; $("groups-invite").value="";
        memberships.replaceChildren(); manage.classList.add("hidden");
        clearRoster(); msg(""); setBusy(false);
    }
    function onAuthChange(session) {
        const nextId = session?.user?.id ?? null;
        button.classList.toggle("hidden", !nextId);
        if (nextId === user) return;
        user=nextId; author=false;
        if (dialog.open) dialog.close();
        clear(); ownerPanel.classList.add("hidden");
    }
    function setAuthorStatus(value) {
        const allowed=!!value && !!id() && id()===user;
        if (author!==allowed) {
            author=allowed;
            if (!allowed && dialog.open) { dialog.close(); clear(); }
            else if (allowed && dialog.open) void loadLists();
        }
        ownerPanel.classList.toggle("hidden", !author);
    }
    function setBusy(value) {
        busy=value;
        for (const n of dialog.querySelectorAll("form button, #groups-rotate, #groups-rename, #groups-delete, .groups-remove, #groups-refresh, #groups-select"))
            n.disabled=value;
        prev.disabled=value || offset===0;
        next.disabled=value || offset+PAGE>=total;
    }
    function actionButton(text, fn) {
        const b=node("button",text,"secondary-button student-small-button groups-remove groups-danger");
        b.type="button"; b.disabled=busy; b.addEventListener("click",fn); return b;
    }
    async function mutate(work, success) {
        if (!live() || busy) return;
        const u=user,g=generation;
        setBusy(true); msg("Сохраняем…");
        try {
            const {error}=await work();
            if (!current(u,g)) return;
            if(error) { msg(errorText(error),"error"); return; }
            const refreshed=await loadLists();
            if(current(u,g) && refreshed) msg(success,"success");
        } catch(e) { if(current(u,g)) msg(errorText(e),"error"); }
        finally { if(current(u,g)) setBusy(false); }
    }
    function renderMemberships(data) {
        memberships.replaceChildren();
        if(!data.length) { memberships.append(node("p","Ты пока не состоишь ни в одной группе.","student-subtitle")); return; }
        for(const row of data) {
            const item=node("div",undefined,"groups-list-item");
            item.append(node("strong",row.group_name),actionButton("Выйти",()=>{
                if(!confirm("Выйти из группы «"+row.group_name+"»? История тестов останется в профиле.")) return;
                const u=user;
                void mutate(()=>client.from(MT).delete().eq("group_id",row.group_id).eq("student_id",u),"Ты вышел из группы.");
            }));
            memberships.append(item);
        }
    }
    async function loadLists() {
        const u=user,g=generation,token=++listRequest;
        if(!current(u,g)) return;
        try {
            const [mine,own]=await Promise.all([
                client.rpc("chemcard_my_groups"),
                author ? client.from(GT).select("id,name,join_code").eq("owner_id",u).order("name").limit(1000) : Promise.resolve({data:[]})
            ]);
            if(!current(u,g) || token!==listRequest) return false;
            if(mine.error || own.error) { msg(errorText(mine.error||own.error),"error"); return false; }
            renderMemberships(mine.data??[]);
            groups=author?(own.data??[]):[];
            select.replaceChildren(...groups.map(x=>new Option(x.name,x.id)));
            if(!groups.some(x=>x.id===selected)) selected=groups[0]?.id??"";
            select.value=selected; renderSelected(); return true;
        } catch(e) { if(current(u,g) && token===listRequest) msg(errorText(e),"error"); return false; }
    }
    function renderSelected() {
        const group=owned(); manage.classList.toggle("hidden",!group);
        code.value=group?.join_code??"";
        clearRoster();
        if(group) void loadRoster(0);
    }
    async function loadRoster(target) {
        const u=user,g=generation,group=owned(),token=++rosterRequest;
        if(!current(u,g)||!group) return;
        offset=Math.max(0,target); roster.replaceChildren(); total=0;
        prev.disabled=next.disabled=true; msg("Загрузка участников…","",rosterStatus);
        try {
            const {data,error}=await client.rpc("chemcard_group_roster",{p_group_id:group.id,p_offset:offset});
            if(!current(u,g)||token!==rosterRequest||selected!==group.id||!author) return;
            if(error) { msg(errorText(error),"error",rosterStatus); return; }
            const entries=data??[];
            if(!entries.length&&offset>0) { void loadRoster(0); return; }
            total=entries.length?Number(entries[0].total_count):0;
            $("groups-roster-count").textContent="Участников: "+total;
            $("groups-roster-page").textContent=total?`${offset+1}–${Math.min(offset+PAGE,total)} из ${total}`:"";
            for(const row of entries) {
                const item=node("div",undefined,"groups-list-item"), info=node("div");
                info.append(node("strong",row.student_name),node("p","Код: "+row.student_code,"student-subtitle"));
                item.append(info, actionButton("Исключить",()=>{
                    if(!author || selected!==group.id || !confirm("Исключить «"+row.student_name+"»? Результаты тестов не удалятся.")) return;
                    void mutate(()=>client.from(MT).delete().eq("group_id",group.id).eq("student_id",row.student_id),"Участник исключён.");
                }));
                roster.append(item);
            }
            msg(entries.length?"":"Пока никто не вступил. Отправь ученикам код.","",rosterStatus);
            prev.disabled=busy||offset===0; next.disabled=busy||offset+PAGE>=total;
        } catch(e) { if(current(u,g)&&token===rosterRequest) msg(errorText(e),"error",rosterStatus); }
    }
    button.addEventListener("click",()=>{
        if(!id()||dialog.open) return;
        clear(); dialog.showModal(); ownerPanel.classList.toggle("hidden",!author); void loadLists();
    });
    $("groups-close").addEventListener("click",()=>dialog.close());
    dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
    dialog.addEventListener("close",()=>{if(!dialog.open)clear();});
    $("groups-create").addEventListener("submit",e=>{
        e.preventDefault(); if(!author)return;
        const name=$("groups-name").value.trim(),u=user,g=generation;
        if(!name||name.length>80)return;
        void mutate(async()=>{const result=await client.from(GT).insert({owner_id:u,name}).select("id").single();
            if(current(u,g)&&!result.error){selected=result.data.id;$("groups-name").value="";}return result;},"Группа создана.");
    });
    $("groups-join").addEventListener("submit",e=>{
        e.preventDefault();
        const invitation=$("groups-invite").value.trim().toLowerCase();
        if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(invitation)) {msg("Вставь код приглашения целиком.","error");return;}
        const u=user,g=generation;
        void mutate(async()=>{const result=await client.rpc("chemcard_join_group",{p_code:invitation});if(current(u,g)&&!result.error)$("groups-invite").value="";return result;},"Ты в группе!");
    });
    select.addEventListener("change",()=>{if(!author||busy)return;selected=select.value;renderSelected();});
    $("groups-copy").addEventListener("click",async()=>{
        if(!owned())return;
        const u=user,g=generation;
        try { await navigator.clipboard.writeText(code.value); if(current(u,g))msg("Код скопирован.","success"); }
        catch { if(current(u,g)){code.focus();code.select();msg("Выделила код. Нажми Ctrl+C.");} }
    });
    $("groups-rotate").addEventListener("click",()=>{
        const group=owned(); if(!group||!confirm("Старый код перестанет работать. Участники останутся. Сменить код?"))return;
        void mutate(()=>client.from(GT).update({join_code:crypto.randomUUID()}).eq("id",group.id).eq("owner_id",user),"Код обновлён.");
    });
    $("groups-rename").addEventListener("click",()=>{
        const group=owned(); if(!group)return;
        const name=prompt("Новое название группы (до 80 символов):",group.name)?.trim();
        if(!name||name.length>80)return;
        void mutate(()=>client.from(GT).update({name}).eq("id",group.id).eq("owner_id",user),"Название обновлено.");
    });
    $("groups-delete").addEventListener("click",()=>{
        const group=owned();if(!group||!confirm("Удалить группу «"+group.name+"» и её список участников? История тестов сохранится."))return;
        void mutate(()=>client.from(GT).delete().eq("id",group.id).eq("owner_id",user),"Группа удалена.");
    });
    $("groups-refresh").addEventListener("click",()=>{if(!busy)void loadLists();});
    prev.addEventListener("click",()=>{if(!busy&&offset>0)void loadRoster(offset-PAGE);});
    next.addEventListener("click",()=>{if(!busy&&offset+PAGE<total)void loadRoster(offset+PAGE);});
    window.ChemcardGroups=Object.freeze({onAuthChange,setAuthorStatus});
    onAuthChange(getSession()); setAuthorStatus(getAuthorStatus());
})(supabaseClient,()=>currentAuthSession,()=>currentUserIsAuthor);
