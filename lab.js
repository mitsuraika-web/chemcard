// Самостоятельная учебная модель качественных реакций. Без внешних запросов.
(function(){
"use strict";
const clear="#d9eff6",blue="#74c9e9",green="#a6c69a",yellow="#e5c267",pink="#ee5da5",purple="#a38acb";
const white="#f9fafc",redbrown="#985233",greyGreen="#829581",dark="#343943";
const reagents=[
["HCl","Соляная кислота","acid",clear,"acid"],
["H2SO4","Серная кислота (разб.)","acid",clear,"acid"],
["HNO3","Азотная кислота (разб.)","acid",clear,"acid"],
["NaOH","Гидроксид натрия","base",clear,"base"],
["KOH","Гидроксид калия","base",clear,"base"],
["Ca(OH)2","Известковая вода","base",clear,"base"],
["CuSO4","Сульфат меди(II)","salt",blue],
["CuCl2","Хлорид меди(II)","salt","#8ccebb"],
["FeSO4","Сульфат железа(II)","salt","#c1d8ab"],
["FeCl3","Хлорид железа(III)","salt","#e9c36b"],
["AlCl3","Хлорид алюминия","salt",clear],
["ZnCl2","Хлорид цинка","salt",clear],
["MgCl2","Хлорид магния","salt",clear],
["AgNO3","Нитрат серебра","salt",clear],
["BaCl2","Хлорид бария","salt",clear],
["CaCl2","Хлорид кальция","salt",clear],
["NaCl","Хлорид натрия","salt",clear,"neutral"],
["NaBr","Бромид натрия","salt",clear,"neutral"],
["KI","Иодид калия","salt",clear,"neutral"],
["Na2SO4","Сульфат натрия","salt",clear,"neutral"],
["Na2CO3","Карбонат натрия","salt",clear,"base"],
["NaHCO3","Гидрокарбонат натрия","salt",clear],
["Na3PO4","Фосфат натрия","salt",clear,"base"],
["NaNO3","Нитрат натрия","salt",clear,"neutral"],
["H2O","Вода","other",clear,"neutral"],
["CaCO3","Карбонат кальция","solid",white],
["CuO","Оксид меди(II)","solid",dark],
["Zn","Цинк","solid","#9ea9b9"],
["Fe","Железо","solid","#a8adb4"],
["phenol","Фенолфталеин","indicator",clear],
["litmus","Лакмус","indicator",purple],
["methyl","Метилоранж","indicator","#ffbc57"]
].map(([id,name,cat,color,ph])=>({id,name,cat,color,ph}));
const R=Object.fromEntries(reagents.map(r=>[r.id,r]));
const categories=[["all","Все"],["salt","Соли"],["acid","Кислоты"],["base","Основания"],["solid","Твёрдые"],["indicator","Индикаторы"],["other","Прочее"]];
const rules=[];
function rule(id,a,b,obs,equation,options={}){rules.push({id,a,b,obs,equation,...options});}
function ppt(id,a,b,solid,color,obs,eq,options={}){rule(id,a,b,obs,eq,{solid,color:clear,precip:color,...options});}
// Осадки гидроксидов (условно стехиометрические количества).
ppt("copper-oh","CuSO4","NaOH","Cu(OH)2","#56b8e6","Выпадение голубого осадка","CuSO4 + 2NaOH → Cu(OH)2↓ + Na2SO4");
ppt("copper-cl","CuCl2","NaOH","Cu(OH)2","#56b8e6","Выпадение голубого осадка","CuCl2 + 2NaOH → Cu(OH)2↓ + 2NaCl");
ppt("iron2-oh","FeSO4","NaOH","Fe(OH)2",greyGreen,"Выпадение серо-зелёного осадка","FeSO4 + 2NaOH → Fe(OH)2↓ + Na2SO4");
ppt("iron3-oh","FeCl3","NaOH","Fe(OH)3",redbrown,"Выпадение бурого осадка","FeCl3 + 3NaOH → Fe(OH)3↓ + 3NaCl");
ppt("al-oh","AlCl3","NaOH","Al(OH)3",white,"Выпадение белого студенистого осадка","AlCl3 + 3NaOH → Al(OH)3↓ + 3NaCl");
ppt("zn-oh","ZnCl2","NaOH","Zn(OH)2",white,"Выпадение белого осадка","ZnCl2 + 2NaOH → Zn(OH)2↓ + 2NaCl");
ppt("mg-oh","MgCl2","NaOH","Mg(OH)2",white,"Выпадение белого осадка","MgCl2 + 2NaOH → Mg(OH)2↓ + 2NaCl");
// Галогениды серебра и другие малорастворимые соли.
ppt("silver-cl","AgNO3","NaCl","AgCl",white,"Выпадение белого творожистого осадка","AgNO3 + NaCl → AgCl↓ + NaNO3");
ppt("silver-hcl","AgNO3","HCl","AgCl",white,"Выпадение белого творожистого осадка","AgNO3 + HCl → AgCl↓ + HNO3");
ppt("silver-br","AgNO3","NaBr","AgBr","#f3e6b0","Выпадение светло-жёлтого осадка","AgNO3 + NaBr → AgBr↓ + NaNO3");
ppt("silver-i","AgNO3","KI","AgI","#eed061","Выпадение жёлтого осадка","AgNO3 + KI → AgI↓ + KNO3");
ppt("silver-p","AgNO3","Na3PO4","Ag3PO4","#e7bd38","Выпадение жёлтого осадка","3AgNO3 + Na3PO4 → Ag3PO4↓ + 3NaNO3");
ppt("barium-sulfate","BaCl2","Na2SO4","BaSO4",white,"Выпадение белого осадка","BaCl2 + Na2SO4 → BaSO4↓ + 2NaCl");
ppt("barium-acid","BaCl2","H2SO4","BaSO4",white,"Выпадение белого осадка","BaCl2 + H2SO4 → BaSO4↓ + 2HCl");
ppt("calcium-carbonate","CaCl2","Na2CO3","CaCO3",white,"Выпадение белого осадка","CaCl2 + Na2CO3 → CaCO3↓ + 2NaCl");
ppt("barium-carbonate","BaCl2","Na2CO3","BaCO3",white,"Выпадение белого осадка","BaCl2 + Na2CO3 → BaCO3↓ + 2NaCl");
ppt("calcium-phosphate","CaCl2","Na3PO4","Ca3(PO4)2",white,"Выпадение белого осадка","3CaCl2 + 2Na3PO4 → Ca3(PO4)2↓ + 6NaCl");
ppt("silver-oh","AgNO3","NaOH","Ag2O","#785449","Выпадение бурого осадка оксида серебра(I)","2AgNO3 + 2NaOH → Ag2O↓ + 2NaNO3 + H2O");
// Аналогичное образование осадков с раствором KOH.
for(const r of rules.filter(x=>x.b==="NaOH")) {
    rules.push({...r,id:r.id+"-koh",b:"KOH",equation:r.equation.replace(/Na/g,"K")});
}
ppt("lime-carbonate","Ca(OH)2","Na2CO3","CaCO3",white,"Выпадение белого осадка","Ca(OH)2 + Na2CO3 → CaCO3↓ + 2NaOH");
function gas(id,a,b,obs,eq,extra={}){rule(id,a,b,obs,eq,{color:clear,gas:true,...extra});}
gas("carbonate-hcl","Na2CO3","HCl","Выделение пузырьков бесцветного газа","Na2CO3 + 2HCl → 2NaCl + H2O + CO2↑",{ph:"neutral"});
gas("bicarb-hcl","NaHCO3","HCl","Выделение пузырьков бесцветного газа","NaHCO3 + HCl → NaCl + H2O + CO2↑",{ph:"neutral"});
gas("carbonate-h2so4","Na2CO3","H2SO4","Выделение пузырьков бесцветного газа","Na2CO3 + H2SO4 → Na2SO4 + H2O + CO2↑",{ph:"neutral"});
gas("chalk-hcl","CaCO3","HCl","Белое вещество растворяется, выделяется бесцветный газ","CaCO3 + 2HCl → CaCl2 + H2O + CO2↑");
gas("zinc-hcl","Zn","HCl","Выделение пузырьков бесцветного газа, металл растворяется","Zn + 2HCl → ZnCl2 + H2↑");
gas("iron-hcl","Fe","HCl","Выделение пузырьков бесцветного газа, металл растворяется","Fe + 2HCl → FeCl2 + H2↑",{color:"#c1d8ab"});
rule("iron-copper","Fe","CuSO4","Выделение красно-бурой меди, раствор становится бледно-зелёным","Fe + CuSO4 → FeSO4 + Cu↓",{color:"#c1d8ab",solid:"Cu",precip:"#be6845"});
rule("copper-oxide","CuO","HCl","Чёрное вещество растворяется, раствор окрашивается в сине-зелёный цвет","CuO + 2HCl → CuCl2 + H2O",{color:"#8ccebb"});
rule("neutral-hcl","HCl","NaOH","Видимых изменений нет. Происходит нейтрализация","HCl + NaOH → NaCl + H2O",{color:clear,ph:"neutral"});
rule("neutral-h2so4","H2SO4","NaOH","Видимых изменений нет. Происходит нейтрализация","H2SO4 + 2NaOH → Na2SO4 + 2H2O",{color:clear,ph:"neutral"});
rule("neutral-hno3","HNO3","KOH","Видимых изменений нет. Происходит нейтрализация","HNO3 + KOH → KNO3 + H2O",{color:clear,ph:"neutral"});
rule("neutral-koh","HCl","KOH","Видимых изменений нет. Происходит нейтрализация","HCl + KOH → KCl + H2O",{color:clear,ph:"neutral"});
rule("neutral-hno3-na","HNO3","NaOH","Нейтрализация","HNO3 + NaOH → NaNO3 + H2O",{color:clear,ph:"neutral"});
rule("neutral-h2so4-k","H2SO4","KOH","Нейтрализация","H2SO4 + 2KOH → K2SO4 + 2H2O",{color:clear,ph:"neutral"});
rule("no-change","NaCl","NaNO3","Видимых изменений нет. Ионный обмен не приводит к образованию осадка, газа или воды","",{color:clear,ph:"neutral"});
rule("no-change2","NaCl","Na2SO4","Видимых изменений нет. Ионный обмен не приводит к образованию осадка, газа или воды","",{color:clear,ph:"neutral"});
// Следующие шаги разрешены только для явно моделируемых состояний.
const dissolve={
"Cu(OH)2":["Cu(OH)2 + 2HCl → CuCl2 + 2H2O","#8ccebb"],
"Fe(OH)2":["Fe(OH)2 + 2HCl → FeCl2 + 2H2O","#c1d8ab"],
"Fe(OH)3":["Fe(OH)3 + 3HCl → FeCl3 + 3H2O","#e9c36b"],
"Al(OH)3":["Al(OH)3 + 3HCl → AlCl3 + 3H2O",clear],
"Zn(OH)2":["Zn(OH)2 + 2HCl → ZnCl2 + 2H2O",clear],
"Mg(OH)2":["Mg(OH)2 + 2HCl → MgCl2 + 2H2O",clear],
"CaCO3":["CaCO3 + 2HCl → CaCl2 + H2O + CO2↑",clear,true],
"BaCO3":["BaCO3 + 2HCl → BaCl2 + H2O + CO2↑",clear,true]
};
const amph={
"Al(OH)3":"Al(OH)3 + NaOH → Na[Al(OH)4]",
"Zn(OH)2":"Zn(OH)2 + 2NaOH → Na2[Zn(OH)4]"
};
const heats={
"Cu(OH)2":["CuO","Cu(OH)2 → CuO + H2O",dark,"Голубой осадок становится чёрным"],
"Fe(OH)3":["Fe2O3","2Fe(OH)3 → Fe2O3 + 3H2O",redbrown,"Бурый осадок превращается в красно-бурый оксид"]
};
// У каждого сосуда независимое состояние. Неподдерживаемые смеси не изменяют его.
function empty(){return {kind:"empty",initial:null,solid:null,color:clear,precip:null,gas:false,ph:null,indicator:null,indicatorColor:null,volume:0,acidBase:null,drops:0,sediment:1,amphDrops:0,gasAt:0,obs:"Пробирка пуста.",equation:"",history:[],event:""};}
function indicatorStyle(id,ph){
    if(id==="litmus")return [ph==="acid"?"#d75b67":ph==="base"?"#5b84d9":purple,"Лакмус "+(ph==="acid"?"краснеет":ph==="base"?"синеет":"остаётся фиолетовым")];
    if(id==="phenol")return [ph==="base"?pink:null,ph==="base"?"Фенолфталеин приобретает малиновый цвет":"Фенолфталеин остаётся бесцветным"];
    // Учебная трёхцветная шкала по запросу преподавателя; реальный переход pH 3,1–4,4.
    return [ph==="acid"?"#e45c53":ph==="neutral"?"#f4a04c":"#e7c94a",ph==="acid"?"Метилоранж краснеет":ph==="neutral"?"Метилоранж оранжевый (учебная шкала)":"Метилоранж становится жёлтым"];
}
function result(s,data,event,id){
    const n={...s,kind:"mixed",solid:null,precip:null,gas:false,ph:null,acidBase:null,indicator:null,indicatorColor:null,sediment:1,amphDrops:0,...data,event,history:[...s.history,id],volume:Math.min(82,Math.max(28,s.volume+7)),drops:s.drops+1};
    if(s.indicator&&n.ph){n.indicator=s.indicator;const [col,desc]=indicatorStyle(s.indicator,n.ph);n.indicatorColor=col;n.obs+=". "+desc+".";}
    if(n.gas)n.gasAt=Date.now();
    return {ok:true,state:n,id};
}
const equivalents={HCl:-1,HNO3:-1,H2SO4:-1,NaOH:1,KOH:1};
const signPhase=v=>v<0?"acid":v>0?"base":"neutral";
const phaseLabel={acid:"Кислая среда",base:"Щелочная среда",neutral:"Нейтральная среда"};
function acidBaseStep(s,id,eq){
    const old=s.acidBase,newBalance=old+eq,ph=signPhase(newBalance);
    const opposite=old!==0&&Math.sign(old)!==Math.sign(eq);
    const pair=opposite&&s.kind==="single"?rules.find(x=>x.id.startsWith("neutral-")&&((x.a===s.initial&&x.b===id)||(x.b===s.initial&&x.a===id))):null;
    const equation=opposite?(pair?.equation||"H⁺ + OH⁻ → H2O"):"";
    const obs=(opposite?"Нейтрализация. ":old===0&&eq!==0&&s.kind==="mixed"?"Добавлен избыток "+(eq>0?"щёлочи. ":"кислоты. "):"")+phaseLabel[ph]+".";
    const fromWater=s.kind==="single"&&s.initial==="H2O";
    const n={...s,kind:fromWater?"single":opposite||s.kind==="mixed"||old===0||id!==s.initial?"mixed":"single",initial:fromWater?id:s.initial,acidBase:newBalance,ph,gas:false,obs,equation,event:"drop",history:[...s.history,id],volume:Math.min(82,s.volume+7),drops:s.drops+1};
    if(s.indicator){const [color,text]=indicatorStyle(s.indicator,ph);n.indicatorColor=color;n.obs+=" "+text+".";}
    const method=opposite&&pair?pair.id:opposite?"neutralize":eq>0?"base-drop":"acid-drop";
    return {ok:true,state:n,id:method};
}
function apply(s,id){
    const r=R[id];if(!r)return {ok:false,reason:"Неизвестный реактив."};
    if(r.cat==="indicator"){
        if(s.kind==="empty")return {ok:false,reason:"Сначала добавь исследуемый раствор."};
        if(!s.ph||s.precip||s.color!==clear)return {ok:false,reason:"Для этой смеси действие индикатора пока не моделируется."};
        const [color,obs]=indicatorStyle(id,s.ph);
        return {ok:true,id:id+"-"+s.ph,state:{...s,indicator:id,indicatorColor:color,gas:false,obs,equation:"",event:"drop",history:[...s.history,id],drops:s.drops+1}};
    }
    if(s.kind==="empty"){
        return {ok:true,id:"start",state:{...empty(),kind:"single",initial:id,solid:r.cat==="solid"?id:null,precip:r.cat==="solid"?r.color:null,color:r.cat==="solid"?clear:r.color,ph:r.ph||null,acidBase:equivalents[id]??(["H2O","NaCl","NaNO3"].includes(id)?0:null),drops:1,volume:r.cat==="solid"?0:29,obs:r.name+": "+(r.cat==="solid"?"твёрдое вещество":"раствор"),history:[id],event:r.cat==="solid"?"solid":"drop"}};
    }
    if(s.acidBase!==null&&Object.prototype.hasOwnProperty.call(equivalents,id)&&!s.precip)return acidBaseStep(s,id,equivalents[id]);
    if(s.acidBase!==null&&id==="H2O"){return {ok:true,id:"dilute",state:{...s,volume:Math.min(82,s.volume+7),drops:s.drops+1,gas:false,obs:"Раствор разбавлен водой. "+phaseLabel[s.ph]+".",equation:"",event:"drop",history:[...s.history,id]}};}
    if(s.kind==="single"){
        const match=rules.find(x=>(x.a===s.initial&&x.b===id)||(x.b===s.initial&&x.a===id));
        if(match){
            const {obs,equation,solid,precip,color,gas,ph}=match;
            return result(s,{obs,equation,solid:solid||null,precip:precip||null,color:color||clear,gas:!!gas,ph:ph||null},"drop",match.id);
        }
        if(s.initial===id && r.cat!=="solid"){return {ok:true,id:"more",state:{...s,gas:false,volume:Math.min(82,s.volume+7),drops:s.drops+1,obs:"Добавлена ещё одна порция.",equation:"",event:"drop",history:[...s.history,id]}};}
        if((s.initial==="H2O"&&r.cat!=="solid")||(id==="H2O"&&R[s.initial].cat!=="solid")){
            const sol=s.initial==="H2O"?r:R[s.initial];const style=s.indicator&&sol.ph?indicatorStyle(s.indicator,sol.ph):null;
            return {ok:true,id:"dilute",state:{...s,initial:sol.id,color:sol.color,ph:sol.ph||null,acidBase:equivalents[sol.id]??(["H2O","NaCl","NaNO3"].includes(sol.id)?0:null),indicator:s.indicator&&sol.ph?s.indicator:null,indicatorColor:style?style[0]:null,volume:Math.min(82,s.volume+7),drops:s.drops+1,obs:"Раствор разбавлен водой."+ (style?" "+style[1]:""),equation:"",event:"drop",history:[...s.history,id]}};
        }
    }
    if(s.kind==="mixed"){
        if(id==="HCl"&&dissolve[s.solid]){
            const [equation,color,gas]=dissolve[s.solid];return result(s,{equation,color,gas:!!gas,obs:gas?"Осадок растворяется, выделяется бесцветный газ":"Осадок растворяется"},"drop","dissolve-"+s.solid);
        }
        if(["NaOH","KOH"].includes(id)&&amph[s.solid]){
            const need=s.solid==="Zn(OH)2"?2:1;
            if((s.amphDrops||0)+1<need)return {ok:true,id:"partial-"+s.solid,state:{...s,gas:false,sediment:.45,amphDrops:(s.amphDrops||0)+1,volume:Math.min(82,s.volume+7),drops:s.drops+1,obs:"Осадок частично растворяется при добавлении щёлочи.",equation:"",event:"drop",history:[...s.history,id]}};
            return result(s,{equation:id==="KOH"?amph[s.solid].replace(/Na/g,"K"):amph[s.solid],color:clear,obs:"Белый осадок растворился в избытке щёлочи",ph:"base"},"drop","excess-"+s.solid);
        }
        if(id==="HCl"&&["AgCl","AgBr","AgI","BaSO4"].includes(s.solid))return {ok:true,id:"insoluble",state:{...s,gas:false,obs:"Осадок не растворяется в соляной кислоте.",equation:"",event:"drop",history:[...s.history,id]}};
    }
    return {ok:false,reason:"Эта комбинация пока не описана в модели. Содержимое пробирки не изменилось."};
}
function heat(s){
    const h=heats[s.solid];if(!h)return {ok:false,reason:"Для содержимого этой пробирки нагревание пока не моделируется."};
    return {ok:true,id:"heat-"+s.solid,state:{...s,kind:"mixed",solid:h[0],equation:h[1],precip:h[2],obs:h[3],event:"heat",gas:false,ph:null,history:[...s.history,"нагревание"]}};
}
const tasks=[
["Голубой осадок","Получи голубой осадок, выбрав соль меди(II) и подходящий реактив.",["copper-oh","copper-cl","copper-oh-koh","copper-cl-koh"]],
["Серо-зелёный осадок","Обнаружь ионы железа(II).",["iron2-oh","iron2-oh-koh"]],
["Бурый осадок","Обнаружь ионы железа(III).",["iron3-oh","iron3-oh-koh"]],
["Белый творожистый осадок","Обнаружь хлорид-ионы.",["silver-cl","silver-hcl"]],
["Сульфат-ионы","Получи белый осадок сульфата бария.",["barium-sulfate","barium-acid"]],
["Бесцветный газ","Обнаружь карбонат-ионы по выделению газа.",["carbonate-hcl","carbonate-h2so4","chalk-hcl","bicarb-hcl"]],
["Амфотерный гидроксид","Получи белый осадок и раствори его в избытке щёлочи.",["excess-Al(OH)3","excess-Zn(OH)2"]],
["Кислотно-основный индикатор","Добейся малиновой окраски фенолфталеина.",["phenol-base"]],
["Нагревание","Получи чёрный оксид из голубого осадка.",["heat-Cu(OH)2"]]
];
const $=id=>document.getElementById(id),dom={page:$("lab-page"),home:$("home-page"),tubes:$("lab-tubes"),reagents:$("lab-reagents"),filters:$("lab-filters"),search:$("lab-search"),obs:$("lab-observation"),eq:$("lab-equation"),eqToggle:$("lab-equation-toggle"),log:$("lab-log"),add:$("lab-add"),heat:$("lab-heat"),empty:$("lab-empty")};
let tubes=Array.from({length:4},empty),active=0,selected=null,category="all",mode="free",taskIndex=0,taskDone=false,log=[],eqShown=false,animation=0,animationToken=0;
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const subs="₀₁₂₃₄₅₆₇₈₉";
const formula=s=>s.replace(/[A-Za-z)\]]\d+/g,m=>m[0]+m.slice(1).replace(/\d/g,d=>subs[Number(d)]));
const display=id=>R[id]?.cat==="indicator"?R[id].name:formula(id);
const show=(el,yes)=>el.classList.toggle("hidden",!yes);
function select(id){if(!R[id])return;selected=id;renderShelf();renderTubes();renderControls();}
function selectTube(i){active=i;eqShown=false;animation=0;animationToken++;render();}
function bottle(r){
    const icon=node("span","lab-bottle");icon.style.setProperty("--liquid",r.color);icon.dataset.kind=r.cat==="solid"?"solid":"liquid";
    icon.append(node("span","lab-bottle-cap"),node("span","lab-bottle-fill"),node("span","lab-bottle-label",r.cat==="indicator"?"◊":display(r.id)));return icon;
}
function renderShelf(){
    const q=dom.search.value.toLowerCase().replace(/[₀-₉]/g,ch=>subs.indexOf(ch)).replace(/\s+/g,"");
    const list=reagents.filter(r=>(category==="all"||r.cat===category)&&(!q||(r.id+" "+r.name).toLowerCase().replace(/\s+/g,"").includes(q)));
    dom.reagents.replaceChildren();$("lab-reagent-count").textContent=list.length+" / "+reagents.length;
    for(const r of list){
        const b=node("button","lab-reagent");b.type="button";b.draggable=true;b.dataset.id=r.id;b.setAttribute("aria-pressed",String(selected===r.id));b.setAttribute("aria-label",r.name+", "+display(r.id));b.title=r.name;
        b.append(bottle(r),node("strong","lab-reagent-formula",display(r.id)),node("small","",r.name));
        b.addEventListener("click",()=>select(r.id));b.addEventListener("dragstart",e=>{e.dataTransfer.setData("text/plain",r.id);e.dataTransfer.effectAllowed="copy";});
        dom.reagents.append(b);
    }
    if(!list.length)dom.reagents.append(node("p","lab-muted","Ничего не найдено."));
}
function renderFilters(){dom.filters.replaceChildren();for(const [id,label] of categories){const b=node("button","",label);b.type="button";b.setAttribute("aria-pressed",String(category===id));b.addEventListener("click",()=>{category=id;renderFilters();renderShelf();});dom.filters.append(b);}}
function renderTubes(){
    dom.tubes.replaceChildren();
    tubes.forEach((s,i)=>{
        const b=node("button","lab-tube-card");b.type="button";b.dataset.selected=String(active===i);b.setAttribute("aria-pressed",String(active===i));b.setAttribute("aria-label","Пробирка "+(i+1)+": "+s.obs);b.dataset.active=String(active===i);
        const scene=node("span","lab-tube-scene"),glass=node("span","lab-glass");
        scene.style.setProperty("--empty-fraction",String(1-s.volume/100));
        glass.style.setProperty("--liquid",s.indicatorColor||s.color);glass.style.setProperty("--level",s.volume+"%");
        if(s.volume)glass.append(node("span","lab-tube-liquid"));
        if(s.precip){
            const p=node("span","lab-precip");p.style.setProperty("--precip",s.precip);p.style.setProperty("--sediment",String(s.sediment??1));
            for(let j=0;j<24;j++){
                const dot=node("i","");dot.style.setProperty("--i",j);
                dot.style.setProperty("--x",(4+(j*37)%89)+"%");dot.style.setProperty("--y",(8+(j*19)%75)+"%");
                dot.style.setProperty("--size",(3+(j*7)%6)+"px");p.append(dot);
            }
            glass.append(p);
        }
        if(s.gas&&Date.now()-s.gasAt<8500){
            const bubbles=node("span","lab-bubbles");
            for(let j=0;j<13;j++){
                const bubble=node("i","");bubble.style.setProperty("--x",(7+Math.random()*82)+"%");bubble.style.setProperty("--size",(3+Math.random()*5)+"px");
                bubble.style.setProperty("--delay",(Math.random()*1.7)+"s");bubble.style.setProperty("--duration",(1.05+Math.random()*1.55)+"s");bubble.style.setProperty("--drift",((Math.random()-.5)*16)+"px");bubbles.append(bubble);
            }
            glass.append(bubbles);
        }
        glass.append(node("span","lab-glass-shine"));scene.append(glass,node("span","lab-rack"));
        if(i===animation-1){if(s.event==="heat"){scene.append(node("span","lab-heat-glow"));}else if(s.event==="drop"){scene.append(node("span","lab-falling-drop"));}else if(s.event==="solid"){scene.append(node("span","lab-solid-drop"));}}
        const label=s.kind==="empty"?"Пусто":s.kind==="single"?display(s.initial):s.solid?formula(s.solid):"Раствор";
        b.append(scene,node("strong","",String(i+1)),node("small","lab-tube-label",label));b.addEventListener("click",()=>selectTube(i));
        b.addEventListener("dragover",e=>{e.preventDefault();e.dataTransfer.dropEffect="copy";b.classList.add("lab-drop-target");});b.addEventListener("dragleave",()=>b.classList.remove("lab-drop-target"));b.addEventListener("drop",e=>{e.preventDefault();b.classList.remove("lab-drop-target");const id=e.dataTransfer.getData("text/plain");if(!R[id])return;active=i;selected=id;renderShelf();perform("add");});
        const holder=node("div","lab-tube-slot");holder.append(b);
        if(active===i&&selected&&R[selected].cat!=="solid"){
            const pip=node("button","lab-pipette-control");pip.type="button";pip.title="Добавить каплю: "+R[selected].name;pip.setAttribute("aria-label",pip.title);
            const drawing=node("span","lab-pipette-drawing");drawing.append(node("i","lab-pipette-bulb"),node("i","lab-pipette-stem"),node("i","lab-pipette-tip"));pip.append(drawing);
            pip.addEventListener("click",()=>perform("add"));holder.append(pip);
        }
        dom.tubes.append(holder);
    });
}
function renderControls(){const s=tubes[active];$("lab-active-label").textContent="Пробирка "+(active+1);
    dom.add.disabled=!selected;dom.add.textContent=selected&&R[selected].cat==="solid"?"Добавить порцию":"Добавить каплю";dom.heat.disabled=!heats[s.solid];dom.empty.disabled=s.kind==="empty";
    $("lab-selection").textContent=selected?"Выбран: "+R[selected].name+(R[selected].cat==="indicator"?"":" · "+display(selected)):"Выбери склянку или перетащи её на пробирку.";
    $("lab-mobile-add").disabled=dom.add.disabled;$("lab-mobile-add").textContent=(selected&&R[selected].cat==="solid"?"Порция":"Капля")+" в пробирку "+(active+1);$("lab-mobile-obs").textContent=s.obs;
    const note=$("lab-indicator-note");note.textContent="Учебная окраска: в действительности метилоранж при pH 7 жёлтый (переход около pH 3,1–4,4).";show(note,s.indicator==="methyl");
    dom.obs.textContent=s.obs;dom.eq.textContent=formula(s.equation);show(dom.eqToggle,!!s.equation);dom.eqToggle.textContent=eqShown?"Скрыть уравнение":"Показать уравнение";dom.eqToggle.setAttribute("aria-expanded",String(eqShown));show(dom.eq,eqShown&&!!s.equation);
}
function renderLog(){
    dom.log.replaceChildren();
    if(!log.length){dom.log.append(node("p","lab-muted","Пока нет опытов."));return;}
    for(const e of log.slice().reverse()){const row=node("div","lab-log-row"),n=node("span","lab-log-number",String(e.tube));const body=node("div","lab-log-body");body.append(node("strong","",e.action),node("p","",e.obs));if(e.eq){const d=node("details","lab-log-eq");d.append(node("summary","","Уравнение"),node("div","",formula(e.eq)));body.append(d);}row.append(n,body);dom.log.append(row);}
}
function renderTask(){
    show($("lab-task-panel"),mode==="task");const [title,text]=tasks[taskIndex];$("lab-task-title").textContent=(taskIndex+1)+"/"+tasks.length+" · "+title;$("lab-task-text").textContent=text;$("lab-task-status").textContent=taskDone?"✓ Задание выполнено!":"";$("lab-task-panel").dataset.done=String(taskDone);
}
function render(){renderTubes();renderControls();renderTask();}
function perform(action){
    const s=tubes[active];let outcome;
    if(action==="heat")outcome=heat(s);else if(!selected)return;else outcome=apply(s,selected);
    if(!outcome.ok){eqShown=false;renderControls();dom.obs.textContent=outcome.reason;$("lab-mobile-obs").textContent=outcome.reason;show(dom.eqToggle,false);return;}
    tubes[active]=outcome.state;eqShown=false;animation=active+1;
    log.push({tube:active+1,action:action==="heat"?"Нагревание":display(selected)+(R[selected].cat==="solid"?" · порция":" · капля"),obs:outcome.state.obs,eq:outcome.state.equation});
    if(log.length>60)log.shift();
    if(mode==="task"&&(tasks[taskIndex][2].includes(outcome.id)||(tasks[taskIndex][2].includes("phenol-base")&&outcome.state.indicator==="phenol"&&outcome.state.ph==="base")))taskDone=true;
    render();renderLog();
    const index=active,marker=++animationToken;
    setTimeout(()=>{if(animationToken!==marker)return;animation=0;const scene=dom.tubes.children[index]?.querySelector(".lab-tube-scene");scene?.querySelector(".lab-falling-drop,.lab-heat-glow,.lab-solid-drop")?.remove();},1050);
}
function resetAll(){animationToken++;tubes=Array.from({length:4},empty);active=0;selected=null;animation=0;eqShown=false;taskDone=false;render();renderShelf();}
$("lab-open").addEventListener("click",()=>{show(dom.home,false);show(dom.page,true);render();window.scrollTo({top:0,behavior:"auto"});});
$("lab-back").addEventListener("click",()=>{show(dom.page,false);show(dom.home,true);window.scrollTo({top:0,behavior:"auto"});});
$("lab-reset").addEventListener("click",resetAll);
dom.add.addEventListener("click",()=>perform("add"));dom.heat.addEventListener("click",()=>perform("heat"));
$("lab-mobile-add").addEventListener("click",()=>perform("add"));
dom.empty.addEventListener("click",()=>{tubes[active]=empty();eqShown=false;animation=0;animationToken++;render();});
dom.eqToggle.addEventListener("click",()=>{eqShown=!eqShown;renderControls();});
$("lab-log-clear").addEventListener("click",()=>{log=[];renderLog();});
$("lab-task-next").addEventListener("click",()=>{taskIndex=(taskIndex+1)%tasks.length;taskDone=false;resetAll();});
document.querySelectorAll("[data-lab-mode]").forEach(b=>b.addEventListener("click",()=>{if(mode===b.dataset.labMode)return;mode=b.dataset.labMode;document.querySelectorAll("[data-lab-mode]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));resetAll();}));
dom.search.addEventListener("input",renderShelf);renderFilters();renderShelf();render();renderLog();
})();
