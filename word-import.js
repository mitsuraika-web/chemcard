// Импорт Word (.docx): локальный разбор ZIP/XML, никаких ИИ или сторонних API.
(function () {
    "use strict";
    const MAX_DOC = 30 * 1024 * 1024, MAX_XML = 8 * 1024 * 1024;
    const MAX_IMAGE = 5 * 1024 * 1024, MAX_TOTAL = 48 * 1024 * 1024;
    const MAX_PAIRS = 500, MAX_SET = 1000;
    const utf8 = new TextDecoder("utf-8");
    const err = message => new Error(message);
    function zipReader(buffer) {
        const bytes = new Uint8Array(buffer), v = new DataView(buffer);
        if (bytes.length < 22 || bytes.length > MAX_DOC) throw err("Файл повреждён или превышает 30 МБ.");
        const u16 = p => v.getUint16(p, true), u32 = p => v.getUint32(p, true);
        let end = -1;
        for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); --i) {
            if (u32(i) === 0x06054b50 && i + 22 + u16(i + 20) === bytes.length) { end = i; break; }
        }
        if (end < 0 || u16(end+4) || u16(end+6) || u16(end+8) !== u16(end+10))
            throw err("Не удалось открыть .docx. Пересохрани документ в Word.");
        const count=u16(end+10), central=u32(end+16), centralSize=u32(end+12);
        if (count>4096 || central+centralSize>end || centralSize===0xffffffff)
            throw err("Слишком сложный или повреждённый архив Word.");
        const entries=new Map(); let p=central, total=0;
        for(let i=0;i<count;i++){
            if(p+46>central+centralSize || u32(p)!==0x02014b50)throw err("Повреждён каталог Word.");
            const flags=u16(p+8),method=u16(p+10),compressed=u32(p+20),size=u32(p+24),
                nameLen=u16(p+28),extra=u16(p+30),comment=u16(p+32),local=u32(p+42);
            const next=p+46+nameLen+extra+comment;
            if(next>central+centralSize || local+30>central || compressed===0xffffffff || size===0xffffffff)
                throw err("Неподдерживаемая структура архива Word.");
            const name=utf8.decode(bytes.subarray(p+46,p+46+nameLen));
            if(entries.has(name))throw err("В документе повторяются архивные записи.");
            entries.set(name,{flags,method,compressed,size,local,crc:u32(p+16)});
            p=next;
        }
        const cache=new Map();
        const crcTable=Array.from({length:256},(_,n)=>{
            for(let j=0;j<8;j++)n=(n&1)?(0xedb88320^(n>>>1)):(n>>>1);
            return n>>>0;
        });
        function crc32(data){let state=0xffffffff;for(const b of data)state=crcTable[(state^b)&255]^(state>>>8);return (state^0xffffffff)>>>0;}
        async function get(name,limit){
            const e=entries.get(name);
            if(!e)throw err("В документе отсутствует необходимая часть.");
            if(e.size>limit || e.size+total>MAX_TOTAL)throw err("Содержимое Word превышает допустимый размер.");
            if(cache.has(name))return cache.get(name);
            if(e.flags&1 || ![0,8].includes(e.method))throw err("Зашифрованный или неподдерживаемый файл.");
            const l=e.local;
            if(u32(l)!==0x04034b50 || u16(l+8)!==e.method || (u16(l+6)&1))throw err("Повреждена запись Word.");
            const start=l+30+u16(l+26)+u16(l+28);
            if(start+e.compressed>central)throw err("Повреждено содержимое Word.");
            const packed=bytes.subarray(start,start+e.compressed);
            let out;
            if(e.method===0){if(packed.length!==e.size)throw err("Неверный размер записи.");out=packed.slice();}
            else{
                if(typeof DecompressionStream!=="function")throw err("Обнови браузер Chrome или Edge для импорта Word.");
                let stream;
                try{stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));}
                catch{throw err("Этот браузер не поддерживает распаковку Word. Попробуй актуальный Chrome или Edge.");}
                const reader=stream.getReader();out=new Uint8Array(e.size);let pos=0;
                try{
                    for(;;){const {done,value}=await reader.read();if(done)break;
                        if(pos+value.length>e.size){await reader.cancel();throw err("Слишком большой распакованный файл.");}
                        out.set(value,pos);pos+=value.length;
                    }
                    if(pos!==e.size)throw err("Неверный размер распакованной записи.");
                }finally{reader.releaseLock();}
            }
            if(crc32(out)!==e.crc)throw err("Контрольная сумма Word не совпадает. Пересохрани документ.");
            total+=out.length;cache.set(name,out);return out;
        }
        return {get,has:name=>entries.has(name)};
    }
    function parseXML(bytes){
        const text=utf8.decode(bytes);
        if(/<!DOCTYPE|<!ENTITY/i.test(text))throw err("Неподдерживаемый XML в документе.");
        const d=new DOMParser().parseFromString(text,"application/xml");
        if(d.getElementsByTagName("parsererror").length || !d.documentElement)throw err("Не удалось разобрать XML Word.");
        return d;
    }
    const children=n=>Array.from(n?.children||[]);
    const isW=(n,name)=>n?.localName===name && /wordprocessingml/.test(n.namespaceURI||"");
    const wChild=(n,name)=>children(n).find(x=>isW(x,name));
    const attr=(n,name)=>Array.from(n?.attributes||[]).find(a=>a.localName===name)?.value??"";
    const txt=(value,format="")=>({kind:"text",value,format});
    const broken=value=>({kind:"missing",value});
    const relationId=n=>Array.from(n.attributes||[]).find(a=>["embed","id"].includes(a.localName)&&/relationships/.test(a.namespaceURI||""))?.value;
    function paragraph(p){
        const out=[];
        function walk(n,format=""){
            if(!n || n.nodeType!==1)return;
            if(/officeDocument.*math|schemas\.openxmlformats\.org\/officeDocument\/2006\/math/.test(n.namespaceURI||"") || n.localName==="oMath" || n.localName==="oMathPara"){
                out.push(broken("Формула редактора уравнений Word"));return;
            }
            if(n.localName==="AlternateContent"){
                const options=children(n);walk(options.find(x=>x.localName==="Choice")||options.find(x=>x.localName==="Fallback"),format);return;
            }
            if(isW(n,"r")){
                const vertical=attr(wChild(wChild(n,"rPr"),"vertAlign"),"val");
                format=vertical==="subscript"?"sub":vertical==="superscript"?"sup":format;
            }
            if(isW(n,"t")){out.push(txt(n.textContent||"",format));return;}
            if(isW(n,"tab")){out.push(txt("\t"));return;}
            if(isW(n,"br")||isW(n,"cr")){out.push({kind:"break"});return;}
            if(isW(n,"del")||isW(n,"delText")||isW(n,"rPr")||isW(n,"pPr")||isW(n,"instrText"))return;
            if(n.localName==="blip"||n.localName==="imagedata"){
                const id=relationId(n);out.push(id?{kind:"image",id}:broken("Внешнее или неподдерживаемое изображение"));return;
            }
            if(isW(n,"drawing")||isW(n,"pict")){
                const before=out.length;children(n).forEach(x=>walk(x,format));
                if(before===out.length)out.push(broken("Неподдерживаемый рисунок Word"));return;
            }
            if(isW(n,"object")){out.push(broken("Встроенный объект Word"));return;}
            children(n).forEach(x=>walk(x,format));
        }
        walk(p);return out;
    }
    function flatten(tokens){return tokens.map(t=>t.kind==="text"?t.value:t.kind==="break"?"\n":"\ufffc").join("");}
    function trim(tokens){
        const a=tokens.map(t=>({...t}));
        while(a.length){
            const t=a[0];if(t.kind==="break"){a.shift();continue;}
            if(t.kind!=="text")break;t.value=t.value.replace(/^\s+/,"");if(t.value)break;a.shift();
        }
        while(a.length){
            const t=a[a.length-1];if(t.kind==="break"){a.pop();continue;}
            if(t.kind!=="text")break;t.value=t.value.replace(/\s+$/,"");if(t.value)break;a.pop();
        }
        return a;
    }
    const meaningful=t=>flatten(t).trim().length>0;
    function slice(tokens,start,end){
        let pos=0;const result=[];
        for(const t of tokens){
            const size=t.kind==="text"?t.value.length:1, next=pos+size;
            if(next>start && pos<end)result.push(t.kind==="text"?{...t,value:t.value.slice(Math.max(0,start-pos),Math.min(size,end-pos))}:{...t});
            pos=next;
        }
        return trim(result);
    }
    function lines(tokens){
        const data=flatten(tokens);let from=0;const result=[];
        for(const match of data.matchAll(/\n/g)){const part=slice(tokens,from,match.index);if(meaningful(part))result.push(part);from=match.index+1;}
        const last=slice(tokens,from,data.length);if(meaningful(last))result.push(last);return result;
    }
    function delimit(tokens){
        const text=flatten(tokens),m=/\t+|[ \u00a0]+(?:—|–|-|→|::)[ \u00a0]+/.exec(text);
        if(!m)return null;
        const term=slice(tokens,0,m.index),answer=slice(tokens,m.index+m[0].length,text.length);
        return meaningful(term)&&meaningful(answer)?{term,answer}:null;
    }
    function cellTokens(tc){
        const result=[];for(const c of children(tc)){
            if(isW(c,"p")){if(result.length)result.push({kind:"break"});result.push(...paragraph(c));}
            else if(isW(c,"tbl"))result.push(broken("Вложенная таблица"));
        }return trim(result);
    }
    function tablePairs(tbl){
        const pairs=[];let skipped=0,first=true;
        for(const row of children(tbl).filter(x=>isW(x,"tr"))){
            const cells=children(row).filter(x=>isW(x,"tc"));
            if(cells.some(c=>{const p=wChild(c,"tcPr");return Number(attr(wChild(p,"gridSpan"),"val")||1)>1||!!wChild(p,"vMerge");})){skipped++;continue;}
            let values=cells.map(cellTokens);
            if(values.every(v=>!meaningful(v)))continue;
            if(values.length===3&&/^\s*(?:\d+[.)]?|№|номер)\s*$/i.test(flatten(values[0])))values=values.slice(1);
            if(values.length!==2||values.some(v=>!meaningful(v))){skipped++;continue;}
            const a=flatten(values[0]).trim().toLowerCase(),b=flatten(values[1]).trim().toLowerCase();
            if(first&&/^(термин|вопрос|задание|формула|понятие|term|question)$/.test(a)&&/^(ответ|определение|название|значение|answer|definition)$/.test(b)){first=false;continue;}
            first=false;pairs.push({term:values[0],answer:values[1]});
        }
        return {pairs,skipped};
    }
    function mediaPath(target){
        if(!target||/[:?#]/.test(target))return null;
        let path;
        try{path=decodeURIComponent(target).replace(/\\/g,"/");}catch{return null;}
        const parts=(path.startsWith("/")?path.slice(1):"word/"+path).split("/"),out=[];
        for(const part of parts){if(!part||part===".")continue;if(part===".."){if(!out.length)return null;out.pop();}else out.push(part);}
        const name=out.join("/");return name.startsWith("word/media/")?name:null;
    }
    function imageType(b){
        if(b.length>=8&&[137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x))return ["image/png","png"];
        if(b[0]===255&&b[1]===216&&b[2]===255)return ["image/jpeg","jpg"];
        if(b.length>6&&["GIF87a","GIF89a"].includes(utf8.decode(b.subarray(0,6))))return ["image/gif","gif"];
        if(b.length>=12&&utf8.decode(b.subarray(0,4))==="RIFF"&&utf8.decode(b.subarray(8,12))==="WEBP")return ["image/webp","webp"];
        return null;
    }
    async function readDocx(buffer){
        const zip=zipReader(buffer),doc=parseXML(await zip.get("word/document.xml",MAX_XML));
        const body=wChild(doc.documentElement,"body");
        if(!body)throw err("Не найден текст документа Word.");
        const blocks=[],needed=new Set();
        const collect=field=>field.forEach(t=>{if(t.kind==="image")needed.add(t.id);});
        for(const b of children(body)){
            if(isW(b,"p")){
                const l=lines(paragraph(b));l.forEach(collect);if(l.length)blocks.push({type:"paragraph",lines:l});
            }else if(isW(b,"tbl")){
                const t=tablePairs(b);t.pairs.forEach(p=>{collect(p.term);collect(p.answer);});blocks.push({type:"table",...t});
            }
        }
        const rels=new Map();
        if(needed.size&&zip.has("word/_rels/document.xml.rels")){
            const d=parseXML(await zip.get("word/_rels/document.xml.rels",MAX_XML));
            for(const r of children(d.documentElement)){
                if(r.localName!=="Relationship"||attr(r,"TargetMode")==="External"||!attr(r,"Type").endsWith("/image"))continue;
                const path=mediaPath(attr(r,"Target"));if(path)rels.set(attr(r,"Id"),path);
            }
        }
        const assets=new Map(),byPath=new Map();
        for(const id of needed){
            const path=rels.get(id);if(!path)continue;
            if(byPath.has(path)){assets.set(id,byPath.get(path));continue;}
            try{
                const bytes=await zip.get(path,MAX_IMAGE),type=imageType(bytes);
                if(!type)continue;
                const asset={blob:new Blob([bytes],{type:type[0]}),name:"word-image."+type[1],url:null,uploaded:null};
                byPath.set(path,asset);assets.set(id,asset);
            }catch{/* Недоступные изображения будут явно помечены в предпросмотре. */}
        }
        return {blocks,assets};
    }
    function buildPairs(model,mode,skipFirst){
        const pairs=[],warnings=[];
        let unmatched=0,skipped=0,paragraphs=[];
        for(const b of model.blocks){
            if(b.type==="table"){
                if(mode==="auto"||mode==="table"){pairs.push(...b.pairs);skipped+=b.skipped;}
            }else{
                paragraphs.push(...b.lines);
                if(mode==="auto"||mode==="delimited")for(const l of b.lines){const match=delimit(l);if(match)pairs.push(match);else unmatched++;}
            }
        }
        if(mode==="alternating"||(mode==="auto"&&!pairs.length&&paragraphs.length>=2&&!model.blocks.some(b=>b.type==="table"))){
            if(mode==="auto")warnings.push("Пары составлены из соседних строк. Проверь порядок; при необходимости выбери режим «По очереди» и пропусти заголовок.");
            if(skipFirst&&mode==="alternating")paragraphs=paragraphs.slice(1);
            for(let i=0;i+1<paragraphs.length;i+=2)pairs.push({term:paragraphs[i],answer:paragraphs[i+1]});
            if(paragraphs.length%2)warnings.push("Последняя строка не имеет пары и пропущена.");
            unmatched=0;
        }
        if(skipped)warnings.push("Строк таблиц пропущено: "+skipped+" (пустые ячейки, объединения или больше двух рабочих столбцов).");
        if(unmatched)warnings.push("Абзацев без разделителя пропущено: "+unmatched+". Это могут быть заголовки.");
        if(mode==="table"&&paragraphs.length)warnings.push("Текст вне таблиц не импортируется в этом режиме.");
        if(mode==="delimited"||mode==="alternating"){
            if(model.blocks.some(b=>b.type==="table"))warnings.push("Таблицы не импортируются в выбранном режиме.");
        }
        return {pairs,warnings};
    }

    // UI. В предпросмотре используются только текстовые узлы и локальные Blob URL.
    const $=id=>document.getElementById(id);
    const dialog=$("word-import-dialog"),entry=$("word-import-entry"),file=$("word-import-file"),mode=$("word-import-mode");
    const skip=$("word-import-skip"),swap=$("word-import-swap"),status=$("word-import-status"),
        warnings=$("word-import-warnings"),preview=$("word-import-preview"),list=$("word-import-list"),
        count=$("word-import-count"),all=$("word-import-all"),add=$("word-import-add");
    let model=null,rows=[],epoch=0,busy=false;
    function message(value,kind=""){status.textContent=value;status.dataset.kind=kind;}
    function freeModel(m){if(m)for(const a of new Set(m.assets.values()))if(a.url){URL.revokeObjectURL(a.url);a.url=null;}}
    function reset(){epoch++;freeModel(model);model=null;rows=[];file.value="";mode.value="auto";skip.checked=swap.checked=false;
        $("word-import-skip-wrap").classList.add("hidden");preview.classList.add("hidden");list.replaceChildren();
        warnings.classList.add("hidden");warnings.textContent="";message("");setBusy(false);}
    function setBusy(value){
        busy=value;
        for(const id of ["word-import-file","word-import-mode","word-import-skip","word-import-swap","word-import-close","word-import-cancel","word-import-all"])$(id).disabled=value;
        for(const r of rows)if(r.checkbox)r.checkbox.disabled=value||!r.valid;
        updateCount();
    }
    function active(token){return token===epoch&&dialog.open&&!authReloadPending;}
    const selectable=()=>rows.filter(r=>r.valid&&r.selected);
    function updateCount(){
        const selected=selectable(),valid=rows.filter(r=>r.valid).length;
        count.textContent="Выбрано "+selected.length+" из "+rows.length;
        all.textContent=selected.length===valid&&valid?"Снять выбор":"Выбрать все";
        add.textContent=selected.length?"Добавить карточки ("+selected.length+")":"Добавить карточки";
        add.disabled=busy||!selected.length;all.disabled=busy||!valid;
    }
    function tokenMissing(t){return t.kind==="missing"||(t.kind==="image"&&!model.assets.has(t.id));}
    function appendField(target,field,final=false){
        for(const t of field){
            if(t.kind==="text"){
                if(t.format==="sub"||t.format==="sup"){const el=document.createElement(t.format);el.textContent=t.value;target.append(el);}
                else target.append(document.createTextNode(t.value));
            }else if(t.kind==="break")target.append(document.createElement("br"));
            else if(t.kind==="image"&&model.assets.has(t.id)){
                const a=model.assets.get(t.id),img=document.createElement("img");
                if(!final&&!a.url)a.url=URL.createObjectURL(a.blob);
                img.src=final?a.uploaded:a.url;img.alt="Изображение из Word";
                if(final)img.className="rich-inline-image";else img.loading="lazy";
                target.append(img);
            }else if(!final){
                const missing=document.createElement("span");missing.className="word-import-missing";
                missing.textContent="["+(t.value||"Изображение не поддерживается или больше 5 МБ")+"]";target.append(missing);
            }
        }
    }
    function renderRows(){
        list.replaceChildren();
        for(const row of rows){
            const item=document.createElement("article");item.className="word-import-row";item.dataset.invalid=String(!row.valid);
            const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.checked=row.selected;checkbox.disabled=busy||!row.valid;
            checkbox.setAttribute("aria-label","Добавить карточку "+row.number);row.checkbox=checkbox;
            checkbox.addEventListener("change",()=>{row.selected=checkbox.checked;updateCount();});item.append(checkbox);
            const fields=swap.checked?[row.answer,row.term]:[row.term,row.answer];
            fields.forEach((tokens,i)=>{
                const cell=document.createElement("div");cell.className="word-import-cell";
                const label=document.createElement("small");label.textContent=i?"Ответ":"Термин";cell.append(label);appendField(cell,tokens);item.append(cell);
            });
            list.append(item);
        }
        updateCount();
    }
    function rebuild(){
        if(!model)return;
        const {pairs,warnings:notes}=buildPairs(model,mode.value,skip.checked);
        rows=[];list.replaceChildren();warnings.textContent="";warnings.classList.add("hidden");preview.classList.toggle("hidden",!pairs.length);
        if(pairs.length>MAX_PAIRS){message("Найдено "+pairs.length+" пар. Раздели документ: максимум 500 карточек за один импорт.","error");preview.classList.add("hidden");updateCount();return;}
        rows=pairs.map((p,i)=>{
            const valid=![...p.term,...p.answer].some(tokenMissing);
            return {...p,number:i+1,valid,selected:valid};
        });
        const invalid=rows.filter(r=>!r.valid).length,images=rows.filter(r=>[...r.term,...r.answer].some(t=>t.kind==="image")).length;
        if(invalid)notes.push("Карточек с неподдерживаемыми объектами: "+invalid+". Они не будут добавлены. Формулы Word (OMML), EMF/WMF и другие объекты можно заранее преобразовать в PNG.");
        if(images)notes.push("Карточек с изображениями: "+images+". Фото загрузятся в хранилище только после подтверждения (нужен вход в аккаунт).");
        warnings.textContent=notes.join("\n");warnings.classList.toggle("hidden",!notes.length);
        message(rows.length?"":"Не найдено пар. Попробуй другой формат документа.",rows.length?"":"error");
        renderRows();
    }
    async function loadFile(){
        const chosen=file.files?.[0];if(!chosen)return;
        const token=++epoch;freeModel(model);model=null;rows=[];list.replaceChildren();preview.classList.add("hidden");warnings.classList.add("hidden");
        setBusy(true);message("Читаем документ…");
        try{
            if(!/\.docx$/i.test(chosen.name))throw err("Поддерживается .docx. В Word выбери «Сохранить как» → Документ Word (*.docx).");
            if(chosen.size>MAX_DOC)throw err("Документ больше 30 МБ. Раздели его на несколько файлов.");
            const loaded=await readDocx(await chosen.arrayBuffer());
            if(!active(token)){freeModel(loaded);return;}
            model=loaded;rebuild();
        }catch(e){if(active(token))message(e.message||"Не удалось прочитать документ.","error");}
        finally{if(active(token))setBusy(false);}
    }
    function emptyCard(card){
        const a=card.querySelector(".term-input"),b=card.querySelector(".answer-input");
        return a&&b&&![a,b].some(n=>n.textContent.trim()||n.querySelector("img"));
    }
    async function importSelected(){
        if(busy||!model||!dialog.open)return;
        const chosen=selectable();if(!chosen.length)return;
        if(cardsContainer.classList.contains("hidden")||creatorPage.classList.contains("hidden")){message("Открой редактор обычного набора.","error");return;}
        const existing=Array.from(cardsContainer.querySelectorAll(".card")),nonempty=existing.filter(c=>!emptyCard(c));
        if(nonempty.length+chosen.length>MAX_SET){message("В наборе должно быть не более 1000 карточек. Раздели импорт.","error");return;}
        const srcAssets=new Set();
        for(const r of chosen)for(const t of [...r.term,...r.answer])if(t.kind==="image")srcAssets.add(model.assets.get(t.id));
        const user=currentAuthSession?.user?.id??null,token=epoch;
        if(srcAssets.size&&!user){message("Войди в аккаунт для загрузки картинок или сними выбор с карточек с изображениями.","error");return;}
        const isCurrent=()=>active(token)&&user===(currentAuthSession?.user?.id??null);
        setBusy(true);
        try{
            let n=0;
            for(const a of srcAssets){
                if(!isCurrent())return;
                message("Загружаем изображения: "+(++n)+" из "+srcAssets.size+"…");
                if(!a.uploaded){
                    const url=await uploadCardImage(new File([a.blob],a.name,{type:a.blob.type}));
                    if(!isCurrent())return;
                    if(!url)throw err("Не удалось загрузить картинку. Карточки не добавлены; попробуй ещё раз.");
                    a.uploaded=url;
                }
            }
            if(!isCurrent())return;
            message("Добавляем карточки…");
            // Существующие заполненные поля не изменяем. При ошибке убираем только новые карточки.
            const inserted=[];
            try{
                for(const r of chosen){
                    addCard();
                    const card=cardsContainer.lastElementChild;inserted.push(card);
                    const fields=swap.checked?[r.answer,r.term]:[r.term,r.answer];
                    appendField(card.querySelector(".term-input"),fields[0],true);
                    appendField(card.querySelector(".answer-input"),fields[1],true);
                }
            }catch(e){inserted.forEach(card=>card.remove());updateCardNumbers();throw e;}
            existing.filter(emptyCard).forEach(card=>card.remove());updateCardNumbers();
            dialog.close();
            const note=$("word-import-entry").querySelector("p");note.textContent="Добавлено карточек: "+chosen.length+". Проверь их и сохрани набор.";
        }catch(e){if(isCurrent())message(e.message||"Не удалось импортировать карточки.","error");}
        finally{if(isCurrent())setBusy(false);}
    }
    function showEntry(){entry.classList.toggle("hidden",cardsContainer.classList.contains("hidden"));}
    new MutationObserver(showEntry).observe(cardsContainer,{attributes:true,attributeFilter:["class"]});showEntry();
    $("word-import-open").addEventListener("click",()=>{if(cardsContainer.classList.contains("hidden")||dialog.open)return;reset();dialog.showModal();});
    $("word-import-close").addEventListener("click",()=>{if(!busy)dialog.close();});
    $("word-import-cancel").addEventListener("click",()=>{if(!busy)dialog.close();});
    dialog.addEventListener("cancel",event=>{if(busy)event.preventDefault();});
    dialog.addEventListener("click",event=>{if(event.target===dialog&&!busy)dialog.close();});
    dialog.addEventListener("close",()=>{if(!dialog.open)reset();});
    file.addEventListener("change",()=>void loadFile());
    mode.addEventListener("change",()=>{$("word-import-skip-wrap").classList.toggle("hidden",mode.value!=="alternating");rebuild();});
    skip.addEventListener("change",rebuild);
    swap.addEventListener("change",renderRows);
    all.addEventListener("click",()=>{const valid=rows.filter(r=>r.valid),select=valid.some(r=>!r.selected);for(const r of valid){r.selected=select;r.checkbox.checked=select;}updateCount();});
    add.addEventListener("click",()=>void importSelected());
})();
