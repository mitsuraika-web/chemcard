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
// Школьная модель. Единица дозирования раствора — 12 условных единиц заряда.
// Состав хранится в частицах, раздельно для ионов и твёрдой фазы.
const charge={}, label={}, liquids={}, solids={}, thermal={}, reactions=[];
const ions=(q,ids)=>{for(const id of ids.split(" ")){
 charge[id]=q;label[id]=id+(Math.abs(q)===1?"":Math.abs(q)===2?"²":"³")+(q>0?"⁺":"⁻");
}};
ions(1,"H Li Na K NH4 Ag");ions(2,"Ca Sr Ba Mg Zn Fe Cu Pb Mn");ions(3,"Al FeIII Cr");
ions(-1,"OH Cl Br I NO3 HCO3 [Al(OH)4]");ions(-2,"CO3 SO4 [Zn(OH)4]");ions(-3,"PO4 [Cr(OH)6]");
label.FeIII="Fe³⁺";
const tint={Cu:blue,Fe:"#bfdaae",FeIII:"#ebbb55",Cr:"#55aa85","[Cr(OH)6]":"#4fa579",Mn:"#f6d7df"};
const names={Li:"лития",Na:"натрия",K:"калия",NH4:"аммония",Ag:"серебра",Ca:"кальция",Sr:"стронция",Ba:"бария",Mg:"магния",Zn:"цинка",Fe:"железа(II)",FeIII:"железа(III)",Cu:"меди(II)",Pb:"свинца(II)",Mn:"марганца(II)",Al:"алюминия",Cr:"хрома(III)"};
const anions={Cl:"Хлорид",Br:"Бромид",I:"Иодид",NO3:"Нитрат",SO4:"Сульфат",CO3:"Карбонат",PO4:"Фосфат",HCO3:"Гидрокарбонат",OH:"Гидроксид","[Al(OH)4]":"Тетрагидроксоалюминат","[Zn(OH)4]":"Тетрагидроксоцинкат","[Cr(OH)6]":"Гексагидроксохромат(III)"};
function add(id,name,cat,color=clear){
 if(!reagents.some(r=>r.id===id))reagents.push({id,name,cat,color});
}
const gcd=(a,b)=>b?gcd(b,a%b):a;
function pair(c,a){
 const p=charge[c],n=-charge[a],g=gcd(p,n);
 const part=(x,k)=>{if(x==="FeIII")x="Fe";return k===1?x:(/^[A-Z][a-z]?$|^\[/.test(x)?x:"("+x+")")+k};
 return [part(c,n/g)+part(a,p/g),{[c]:n/g,[a]:p/g}];
}
function solution(c,a,name){
 const [id]=pair(c,a);
 liquids[id]={[c]:12/charge[c],[a]:-12/charge[a]};
 add(id,name||anions[a]+" "+names[c],c==="H"?"acid":a==="OH"?"base":a.startsWith("[")?"complex":"salt",tint[c]||tint[a]);
}
for(const [a,name] of Object.entries({Cl:"Соляная кислота",NO3:"Азотная кислота (разб.)",SO4:"Серная кислота (разб.)",Br:"Бромоводородная кислота",I:"Иодоводородная кислота"}))solution("H",a,name);
for(const c of Object.keys(names)){
 for(const a of ["NO3","Cl","Br","I","SO4"]){
  if((["Ag","Pb"].includes(c)&&a!=="NO3")||(a==="I"&&["Cu","FeIII","Cr","Al"].includes(c))||(a==="SO4"&&["Ca","Sr","Ba"].includes(c)))continue;
  solution(c,a);
 }
}
for(const c of ["Li","Na","K","Ba","Ca","Sr"])solution(c,"OH");
for(const c of ["Na","K"])for(const a of ["HCO3","CO3","PO4","[Al(OH)4]","[Zn(OH)4]","[Cr(OH)6]"])solution(c,a);
solution("NH4","HCO3");solution("NH4","CO3");
function solid(id,name,color,dose,kind="solid"){
 solids[id]={color,dose,name};add(id,name,kind,color);
}
function rx(input,output,obs,tag="",extra={}){
 const r={input,output,obs,tag,...extra};reactions.push(r);return r;
}
const aq=x=>label[x]||x.replace(/^@/,"").replace(/!$/,"↑");
const side=(obj,prod)=>Object.entries(obj).map(([x,n])=>(n===1?"":n)+aq(x)+(prod&&x.startsWith("@")?"↓":"")).join(" + ");
const equation=r=>side(r.input,false)+" → "+side(r.output,true);
rx({H:1,OH:1},{H2O:1},"Нейтрализация кислоты и щёлочи.","neutral");
const amp={Al:"[Al(OH)4]",Zn:"[Zn(OH)4]",Cr:"[Cr(OH)6]"};
for(const [c,x] of Object.entries(amp)){
 const n=-charge[x],id=pair(c,"OH")[0];
 rx({[x]:1,H:n},{["@"+id]:1,H2O:n},c==="Cr"?"Выпадает серо-зелёный осадок гидроксида хрома(III).":"Выпадает белый осадок гидроксида "+names[c]+".","return-"+id);
}
function deposit(c,a,color=white,desc="белого",tag=""){
 const [id,stoich]=pair(c,a);
 solid(id,anions[a]+" "+names[c],color,12/(stoich[c]*charge[c]));
 rx(stoich,{["@"+id]:1},"Выпадение "+desc+" осадка",tag||"ppt-"+id);
}
for(const [c,color,desc,tag] of [
 ["Cu","#56b8e6","голубого","copper-oh"],["Fe",greyGreen,"серо-зелёного","iron2-oh"],["FeIII",redbrown,"бурого","iron3-oh"],["Cr","#769887","серо-зелёного"],["Al",white,"белого студенистого"],["Zn"],["Mg"],["Mn","#efe0d8","светлого"],["Pb"]
])deposit(c,"OH",color,desc,tag);
solid("Ag2O","Оксид серебра(I)","#785449",6);
rx({Ag:2,OH:2},{"@Ag2O":1,H2O:1},"Выпадение бурого осадка оксида серебра(I).");
for(const [c,x] of Object.entries(amp)){
 const id=pair(c,"OH")[0];
 rx({["@"+id]:1,OH:-charge[x]},{[x]:1},"Осадок растворяется в избытке щёлочи. Образуется "+(c==="Cr"?"зелёный":"бесцветный")+" раствор гидроксокомплекса.","excess-"+id);
}
for(const [id,s] of Object.entries(solids)){
 const r=reactions.find(r=>r.output["@"+id]&&r.input.OH);
 const c=Object.keys(r.input)[0];
 rx({["@"+id]:1,H:r.input.OH},{[c]:r.input[c],H2O:id==="Ag2O"?1:r.input.OH},"Осадок "+id+" растворяется в кислоте.");
}
rx({H:1,HCO3:1},{H2O:1,"CO2!":1},"Выделяются пузырьки углекислого газа.","bicarb-hcl");
rx({H:1,CO3:1},{HCO3:1},"Образуются гидрокарбонат-ионы.");
rx({OH:1,HCO3:1},{CO3:1,H2O:1},"Образуются карбонат-ионы.");
rx({NH4:1,OH:1},{"NH3!":1,H2O:1},"Образуется аммиак. При нагревании он легче покидает раствор.","ammonia");
for(const c of ["Ca","Sr","Ba","Mg","Zn","Ag","Pb","Fe","Mn"]){
 deposit(c,"CO3",c==="Ag"?"#f4e29b":c==="Fe"?"#b2c4ae":c==="Mn"?"#edd1c6":white,c==="Ag"?"светло-жёлтого":c==="Fe"?"бледно-зелёного":c==="Mn"?"бледно-розового":"белого");
 const [id,ratio]=pair(c,"CO3");
 rx({["@"+id]:1,H:2},{[c]:ratio[c],H2O:1,"CO2!":1},"Карбонат растворяется с выделением углекислого газа.","chalk-hcl");
}
for(const c of ["Ba","Sr","Pb"])deposit(c,"SO4",white,"белого",c==="Ba"?"barium-sulfate":"");
for(const c of ["Ag","Pb"])for(const a of ["Cl","Br","I"]){
 const cream=c==="Ag"&&a==="Br";
 deposit(c,a,a==="I"?"#f6cf45":cream?"#f2e3ac":white,a==="I"?"жёлтого":cream?"светло-жёлтого":c==="Ag"?"белого творожистого":"белого",c==="Ag"&&a==="Cl"?"silver-cl":"");
}
for(const c of ["Ca","Ba","Mg","Zn","Ag","Al"]){
 deposit(c,"PO4",c==="Ag"?"#edc639":white,c==="Ag"?"жёлтого":"белого");
}
for(const c of ["Cu","Zn","Mg","FeIII","Al","Cr"]){
 const [id]=pair(c,"OH");
 const tri=charge[c]===3,oxide=(c==="FeIII"?"Fe":c)+(tri?"2O3":"O");
 const col={Cu:dark,FeIII:redbrown,Cr:"#48754b",Mn:"#7b8965"}[c]||white;
 solid(oxide,"Оксид "+names[c],col,tri?2:6);
 if(c!=="Cr")rx({["@"+oxide]:1,H:tri?6:2},{[c]:tri?2:1,H2O:tri?3:1},"Оксид "+oxide+" растворяется в кислоте.");
 thermal[id]={input:{["@"+id]:tri?2:1},output:{["@"+oxide]:1,H2O:tri?3:1},obs:"При нагревании образуется "+(c==="Cu"?"чёрный ":c==="FeIII"?"красно-бурый ":c==="Cr"?"зелёный ":"белый ")+"оксид "+names[c]+".",tag:"heat-"+id};
}
for(const c of ["Zn","Fe","Mg","Cu","Ag"]){
 solid(c,{Zn:"Цинк",Fe:"Железо",Mg:"Магний",Cu:"Медь",Ag:"Серебро"}[c],c==="Cu"?"#c67348":c==="Fe"?"#848991":"#b9c4cf",12/charge[c],"metal");
 if(c!=="Ag")rx({["@"+c]:1,Ag:2},{[c]:1,"@Ag":2},"На металле выделяется серебро.","metal-Ag");
 if(["Zn","Fe","Mg"].includes(c)){
   rx({["@"+c]:1,Cu:1},{[c]:1,"@Cu":1},"На металле выделяется красно-бурая медь.","metal-Cu");
   rx({["@"+c]:1,H:2},{[c]:1,"H2!":1},"Металл растворяется, выделяется водород.","hydrogen");
 }
}
add("CO2","Углекислый газ","gas");
rx({"CO2*":1,OH:2},{CO3:1,H2O:1},"Углекислый газ поглощается щёлочью.");
rx({"CO2*":1,CO3:1,H2O:1},{HCO3:2},"Образуется гидрокарбонат.");
for(const c of ["Ca","Sr","Ba"])rx({"CO2*":1,["@"+c+"CO3"]:1,H2O:1},{[c]:1,HCO3:2},"В избытке углекислого газа белый осадок растворяется.","lime-clear");
label["CO2*"]="CO2";
const dry=r=>!!solids[r.id];
const categories=[["all","Все"],["salt","Соли"],["acid","Кислоты"],["base","Основания"],["complex","Комплексы"],["solid","Сыпучие"],["metal","Металлы"],["gas","Газы"],["indicator","Индикаторы"],["other","Вода"]];
function empty(){return {kind:"empty",mix:{},initial:null,solid:null,color:clear,precip:null,gas:false,ph:null,indicator:null,indicatorColor:null,volume:0,drops:0,sediment:1,gasAt:0,obs:"Пробирка пуста.",equation:"",event:"",tags:[]};}
for(const c of ["Al","FeIII","Cr"]){
 const id=pair(c,"OH")[0];
 rx({[c]:1,HCO3:3},{["@"+id]:1,"CO2!":3},"Образуется осадок гидроксида, выделяется углекислый газ.","hydrolysis");
 rx({[c]:2,CO3:3,H2O:3},{["@"+id]:2,"CO2!":3},"Выпадает "+(c==="Al"?"белый":c==="Cr"?"серо-зелёный":"бурый")+" осадок, выделяется углекислый газ.","hydrolysis");
}
rx({Cu:2,CO3:2,H2O:1},{"@Cu2(OH)2CO3":1,"CO2!":1},"Выпадает сине-зелёный осадок основной соли меди.");
solid("Cu2(OH)2CO3","Основной карбонат меди(II)","#51b8a2",3);
rx({"@Cu2(OH)2CO3":1,H:4},{Cu:2,H2O:3,"CO2!":1},"Осадок растворяется с выделением газа.");
const R=Object.fromEntries(reagents.map(r=>[r.id,r]));
for(const r of reagents)if(solids[r.id])r.cat=["Fe","Zn","Ag","Mg","Cu"].includes(r.id)?"metal":"solid";

const keys=m=>Object.keys(m).filter(x=>m[x]>1e-7);
const refuse=reason=>({ok:false,reason});
const unknown="Для этой смеси пока нет проверенной модели. Состав пробирки сохранён.";
function run(s,id,hot=false){
 const r=R[id],m={...s.mix},tags=[],observed=[],eq=[],gases=[];
 const change=(x,n)=>{m[x]=(m[x]||0)+n;if(Math.abs(m[x])<1e-7)delete m[x]};
 const hasWater=!!s.volume||(!hot&&!!(liquids[id]||id==="H2O"));
 const event=hot?"heat":dry(r)?"solid":id==="CO2"?"gas":"drop";
 const indicator=!hot&&r.cat==="indicator"?id:s.indicator;
 if(!hot){
  if(r.cat==="indicator"&&!s.volume)return refuse("Сначала добавь исследуемый раствор.");
  if(id==="CO2"&&!s.volume)return refuse("Для пропускания газа нужен раствор.");
  if(dry(r))change("@"+id,solids[id].dose);
  if(liquids[id])for(const [x,n] of Object.entries(liquids[id]))change(x,n);
  if(id==="CO2")change("CO2*",6);
 }
 if((m.H&&m.NO3&&["Fe","Zn","Mg","Cu","Ag"].some(c=>m["@"+c]))||(m.I&&(m.FeIII||m.Cu))||(m.PO4&&m.H)||
 (m.H&&keys(m).some(x=>x.startsWith("@")&&x.includes("PO4")))||
 (m.OH&&m["@Pb(OH)2"])||(m.OH&&m["@ZnO"])||(m.OH&&m["@Al2O3"]))return refuse(unknown);
 function consume(rule){
   const inputs=Object.entries(rule.input);
   const extent=Math.min(...inputs.map(([x,n])=>x==="H2O"?(hasWater?Infinity:0):(m[x]||0)/n));
   if(!(extent>1e-7))return false;
   for(const [x,n] of inputs)if(x!=="H2O")change(x,-n*extent);
   for(const [x,n] of Object.entries(rule.output)){
     if(x.endsWith("!"))gases.push(x.slice(0,-1));
     else if(x!=="H2O")change(x,n*extent);
   }
   tags.push(rule.tag);
   observed.push(rule.obs);
   eq.push(equation(rule));return true;
 }
 if(hot){
   for(const [f,t] of Object.entries(thermal))if(m["@"+f])consume(t);
   if(!eq.length)return refuse("Для этого состава нагревание пока не описано.");
 }
 if(hasWater){
   let steps=0;
   while(reactions.some(consume))if(++steps>48)return refuse(unknown);
 }
 if(m["CO2*"]||m.H&&m.OH||m.I&&(m.Cu||m.FeIII)||m.OH&&(m["@Pb(OH)2"]||m["@Zn"])||m.H&&m.NO3&&m["@Cu"])return refuse(unknown);
 const all=keys(m),sed=all.filter(x=>x.startsWith("@")).map(x=>x.slice(1)),ionsLeft=all.filter(x=>charge[x]);
 const complex=Object.values(amp).find(x=>m[x]);
 const solid=sed[0]||null;
 const color=tint[ionsLeft.find(x=>tint[x])]||clear;
 const ph=!hasWater?null:m.H?"acid":m.OH?"base":complex||m.CO3||m.PO4||m.HCO3?"base":ionsLeft.some(x=>["NH4","FeIII","Cr","Al","Cu","Fe","Zn","Ag","Pb","Mn","Mg"].includes(x))?null:"neutral";
 const volume=hasWater?Math.min(82,s.volume+(event==="drop"&&r.cat!=="indicator"?(s.volume?7:29):0)):0;
 if(!eq.length){
  if(s.kind==="empty")observed.push(r.name+(dry(r)?" · твёрдое вещество":id==="H2O"?"":" · раствор"));
  else if(id==="H2O")observed.push("Добавлена вода.");
  else if(r.cat!=="indicator")observed.push(m.H&&r.cat==="acid"?"Кислота в избытке.":m.OH&&r.cat==="base"?"Щёлочь в избытке.":"Реактив добавлен. В модели нет видимых изменений.");
 }
 if(eq.length&&color!==clear){
   observed.push("Окраска раствора — "+(m.Cu?"голубая":m.Fe?"бледно-зелёная":m.FeIII?"жёлтая":m.Mn?"бледно-розовая":"зелёная")+".");
 }
 if(m.OH&&eq.length)observed.push("В растворе осталась щёлочь.");
 if(m.H&&eq.length)observed.push("В растворе осталась кислота.");
 if(eq.length&&ph==="neutral"&&!sed.length&&tags.includes("neutral"))observed.push("Нейтральная среда.");
 let indicatorColor=null;
 if(indicator){
   if(ph&&color===clear){
    const [col,note]=indicatorStyle(indicator,ph);indicatorColor=col;observed.push(note+".");tags.push(indicator+"-"+ph);
   }else if(id===indicator)return refuse("Для этого раствора окраска индикатора пока не моделируется.");
   else observed.push("Цвет индикатора для этой смеси не показан.");
 }
 const gas=id==="CO2"||gases.some(x=>x!=="NH3");
 const state={kind:s.kind==="empty"?"single":"mixed",initial:s.initial||id,mix:m,ionsLeft,sed,solid,complex,color,ph,volume,gas,gasAt:gas?Date.now():0,indicator,indicatorColor,precip:solid?solids[solid].color:null,sediment:solid?Math.min(1,m["@"+solid]/solids[solid].dose):0,event,tags,drops:s.drops+(hot?0:1),obs:[...new Set(observed)].join(" "),equation:[...new Set(eq)].join("\n")};
 return {ok:true,id:tags[0]||"add",state};
}
function apply(s,id){return R[id]?run(s,id):refuse(unknown)}
function heat(s){return run(s,null,true)}
function indicatorStyle(id,ph){
    if(id==="litmus")return [ph==="acid"?"#d75b67":ph==="base"?"#5b84d9":purple,"Лакмус "+(ph==="acid"?"краснеет":ph==="base"?"синеет":"остаётся фиолетовым")];
    if(id==="phenol")return [ph==="base"?pink:null,ph==="base"?"Фенолфталеин приобретает малиновый цвет":"Фенолфталеин остаётся бесцветным"];
    // Учебная трёхцветная шкала по запросу преподавателя; реальный переход pH 3,1–4,4.
    return [ph==="acid"?"#e45c53":ph==="neutral"?"#f4a04c":"#e7c94a",ph==="acid"?"Метилоранж краснеет":ph==="neutral"?"Метилоранж оранжевый (учебная шкала)":"Метилоранж становится жёлтым"];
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
["Нагревание","Получи чёрный оксид из голубого осадка.",["heat-Cu(OH)2"]],
["Возвращение осадка","Получи гидроксокомплекс алюминия, хрома(III) или цинка и добавь кислоту до повторного выпадения осадка.",["return-Al(OH)3","return-Zn(OH)2","return-Cr(OH)3"]],
["Жёлтый осадок","Получи иодид свинца(II) из двух растворов.",["ppt-PbI2"]],
["Серебро","Выдели серебро из раствора его соли с помощью металла.",["metal-Ag"]],
["Медь","Выдели металлическую медь из раствора соли.",["metal-Cu"]],
["Известковая вода","Пропусти углекислый газ через известковую воду до помутнения, затем продолжи до просветления.",["cycle-lime"]],
["Хром(III)","Получи серо-зелёный гидроксид хрома(III) и раствори его в избытке щёлочи.",["excess-Cr(OH)3"]],
["После нейтрализации","Нейтрализуй соляную кислоту щёлочью и обнаружь хлорид-ионы в полученном растворе.",["cycle-AgCl"]]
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
    const icon=node("span","lab-bottle");icon.style.setProperty("--liquid",r.color);icon.dataset.amber=String(["AgNO3","HNO3","KI"].includes(r.id));icon.dataset.kind=dry(r)?"solid":r.cat==="gas"?"gas":"liquid";
    icon.append(node("span","lab-bottle-cap"),node("span","lab-bottle-fill"),node("span","lab-bottle-label",r.cat==="indicator"?"◊":display(r.id)));return icon;
}
function renderShelf(){
    const q=dom.search.value.toLowerCase().replace(/[₀-₉]/g,ch=>subs.indexOf(ch)).replace(/\s+/g,"");
    const list=reagents.filter(r=>(category==="all"||r.cat===category)&&(!q||(r.id+" "+r.name).toLowerCase().replace(/\s+/g,"").includes(q)));
    dom.reagents.replaceChildren();$("lab-reagent-count").textContent=list.length+" / "+reagents.length;
    for(const r of list){
        const b=node("button","lab-reagent");b.type="button";b.draggable=true;b.dataset.id=r.id;b.setAttribute("aria-pressed",String(selected===r.id));b.setAttribute("aria-label",r.name+", "+display(r.id));b.title=r.name;
        b.append(node("span","lc-kind",dry(r)?"тв.":r.cat==="gas"?"газ":r.cat==="indicator"?"инд.":r.id==="H2O"?"":"р-р"),bottle(r),node("strong","lab-reagent-formula",display(r.id)),node("small","",r.name));
        b.addEventListener("click",()=>select(r.id));b.addEventListener("dragstart",e=>{e.dataTransfer.setData("text/plain",r.id);e.dataTransfer.effectAllowed="copy";});
        dom.reagents.append(b);
    }
    if(!list.length)dom.reagents.append(node("p","lab-muted","Ничего не найдено."));
}
function renderFilters(){dom.filters.replaceChildren();for(const [id,label] of categories){const b=node("button","",label);b.type="button";b.setAttribute("aria-pressed",String(category===id));b.addEventListener("click",()=>{category=id;dom.reagents.scrollTop=0;renderFilters();renderShelf();});dom.filters.append(b);}}
function renderTubes(){
    dom.tubes.replaceChildren();
    tubes.forEach((s,i)=>{
        const b=node("button","lab-tube-card");b.type="button";b.dataset.selected=String(active===i);b.setAttribute("aria-pressed",String(active===i));b.setAttribute("aria-label","Пробирка "+(i+1)+": "+s.obs);b.dataset.active=String(active===i);
        const scene=node("span","lab-tube-scene"),glass=node("span","lab-glass");
        scene.style.setProperty("--empty-fraction",String(1-s.volume/100));
        glass.style.setProperty("--liquid",s.indicatorColor||(s.color===clear?"#b3e5fa48":s.color));glass.style.setProperty("--level",s.volume+"%");
        if(s.volume)glass.append(node("span","lab-tube-liquid"));
        if(s.precip){
            const p=node("span","lab-precip");p.style.setProperty("--precip",s.precip);p.style.setProperty("--sediment",String(s.sediment??1));
            for(let j=0;j<24;j++){
                const dot=node("i","");dot.style.setProperty("--i",j);
                if(s.sed.length>1)dot.style.background=solids[s.sed[j%s.sed.length]].color;
                if(R[s.solid]?.cat==="metal")dot.className="lc-grain";
                dot.style.setProperty("--x",(4+(j*37)%89)+"%");dot.style.setProperty("--y",(8+(j*19)%75)+"%");
                dot.style.setProperty("--size",(3+(j*7)%6)+"px");p.append(dot);
            }
            glass.append(p);
        }
        if(i===animation-1)glass.dataset.fresh="yes";
        if(s.gas&&Date.now()-s.gasAt<8500){
            const bubbles=node("span","lab-bubbles");
            for(let j=0;j<13;j++){
                const bubble=node("i","");bubble.style.setProperty("--x",(7+Math.random()*82)+"%");bubble.style.setProperty("--size",(3+Math.random()*5)+"px");
                bubble.style.setProperty("--delay",(Math.random()*1.7)+"s");bubble.style.setProperty("--duration",(1.05+Math.random()*1.55)+"s");bubble.style.setProperty("--drift",((Math.random()-.5)*16)+"px");bubbles.append(bubble);
            }
            glass.append(bubbles);
        }
        glass.append(node("span","lab-glass-shine"));scene.append(glass,node("span","lab-rim"),node("span","lab-rack"));
        if(i===animation-1){if(s.event==="heat"){scene.append(node("span","lab-heat-glow"));}else if(s.event==="drop"){scene.append(node("span","lab-falling-drop"));}else if(s.event==="solid"){scene.append(node("span","lab-solid-drop"));}}
        const caption=s.kind==="empty"?"Пусто":s.kind==="single"?display(s.initial):s.solid?formula(s.solid)+(s.sed.length>1?" +"+(s.sed.length-1):""):s.complex?formula(label[s.complex]):"Раствор";
        b.append(scene,node("strong","",String(i+1)),node("small","lab-tube-label",caption));b.addEventListener("click",()=>selectTube(i));
        b.addEventListener("dragover",e=>{e.preventDefault();e.dataTransfer.dropEffect="copy";b.classList.add("lab-drop-target");});b.addEventListener("dragleave",()=>b.classList.remove("lab-drop-target"));b.addEventListener("drop",e=>{e.preventDefault();b.classList.remove("lab-drop-target");const id=e.dataTransfer.getData("text/plain");if(!R[id])return;active=i;selected=id;renderShelf();perform("add");});
        const holder=node("div","lab-tube-slot");holder.append(b);
        if(active===i&&selected&&!dry(R[selected])&&selected!=="CO2"){
            const pip=node("button","lab-pipette-control");pip.type="button";pip.title="Добавить каплю: "+R[selected].name;pip.setAttribute("aria-label",pip.title);
            const drawing=node("span","lab-pipette-drawing");drawing.append(node("i","lab-pipette-bulb"),node("i","lab-pipette-stem"),node("i","lab-pipette-tip"));pip.append(drawing);
            pip.addEventListener("click",()=>perform("add"));holder.append(pip);
        }
        dom.tubes.append(holder);
    });
}
function renderControls(){const s=tubes[active];$("lab-active-label").textContent="Пробирка "+(active+1);
    dom.add.disabled=!selected;dom.add.textContent=selected==="CO2"?"Пропустить газ":selected&&dry(R[selected])?"Добавить порцию":"Добавить каплю";dom.heat.disabled=!s.sed?.some(x=>thermal[x]);dom.empty.disabled=s.kind==="empty";
    $("lab-selection").textContent=selected?"Выбран: "+R[selected].name+(R[selected].cat==="indicator"?"":" · "+display(selected)):"Выбери склянку или перетащи её на пробирку.";
    $("lab-mobile-add").disabled=dom.add.disabled;$("lab-mobile-add").textContent=(selected==="CO2"?"Газ":selected&&dry(R[selected])?"Порция":"Капля")+" в пробирку "+(active+1);$("lab-mobile-obs").textContent=formula(s.obs);
    const comp=$("lab-mix");comp.replaceChildren();
    const row=(title,items)=>{
        if(!items.length)return;
        const line=node("div","lc-line");line.append(node("strong","",title));
        for(const item of items)line.append(node("span","lc-chip",formula(item)));
        comp.append(line);
    };
    row("В растворе",(s.ionsLeft||[]).map(x=>label[x]));
    row("На дне",s.sed||[]);
    if(s.indicator)row("Индикатор",[R[s.indicator].name]);
    if(!comp.children.length)comp.append(node("span","",s.volume?"Вода":"Пробирка пуста"));
    const note=$("lab-indicator-note");note.textContent="Учебная окраска: в действительности метилоранж при pH 7 жёлтый (переход около pH 3,1–4,4).";show(note,s.indicator==="methyl");
    dom.obs.textContent=formula(s.obs);dom.eq.textContent=formula(s.equation);show(dom.eqToggle,!!s.equation);dom.eqToggle.textContent=eqShown?"Скрыть уравнение":"Показать уравнение";dom.eqToggle.setAttribute("aria-expanded",String(eqShown));show(dom.eq,eqShown&&!!s.equation);
}
function renderLog(){
    dom.log.replaceChildren();
    if(!log.length){dom.log.append(node("p","lab-muted","Пока нет опытов."));return;}
    for(const e of log.slice().reverse()){const row=node("div","lab-log-row"),n=node("span","lab-log-number",String(e.tube));const body=node("div","lab-log-body");body.append(node("strong","",e.action),node("p","",formula(e.obs)));if(e.eq){const d=node("details","lab-log-eq");d.append(node("summary","","Уравнение"),node("div","",formula(e.eq)));body.append(d);}row.append(n,body);dom.log.append(row);}
}
const picker=$("lab-picker");
tasks.forEach(([title],i)=>{const option=node("option","",(i+1)+" / "+tasks.length+" · "+title);option.value=String(i);picker.append(option)});
picker.addEventListener("change",()=>{taskIndex=Number(picker.value);taskDone=false;resetAll()});
function renderTask(){
    picker.value=String(taskIndex);
    show($("lab-task-panel"),mode==="task");const [title,text]=tasks[taskIndex];$("lab-task-title").textContent=(taskIndex+1)+"/"+tasks.length+" · "+title;$("lab-task-text").textContent=text;$("lab-task-status").textContent=taskDone?"✓ Задание выполнено!":"";$("lab-task-panel").dataset.done=String(taskDone);
}
function render(){renderTubes();renderControls();renderTask();}
function perform(action){
    const s=tubes[active];let outcome;
    if(action==="heat")outcome=heat(s);else if(!selected)return;else outcome=apply(s,selected);
    if(!outcome.ok){renderTubes();eqShown=false;renderControls();dom.obs.textContent=outcome.reason;show(dom.eq,false);$("lab-mobile-obs").textContent=outcome.reason;show(dom.eqToggle,false);return;}
    tubes[active]=outcome.state;eqShown=false;animation=active+1;
    log.push({tube:active+1,action:action==="heat"?"Нагревание":display(selected)+(selected==="CO2"?" · газ":dry(R[selected])?" · порция":" · капля"),obs:outcome.state.obs,eq:outcome.state.equation});
    if(log.length>60)log.shift();
    const next=outcome.state;
    next.lime=!!(s.lime||selected==="CO2"&&next.tags.includes("ppt-CaCO3")&&s.mix.Ca&&s.mix.OH);
    if(s.lime&&next.tags.includes("lime-clear")&&!next.mix["@CaCO3"])next.tags.push("cycle-lime");
    next.hcl=!!(s.hcl||action==="add"&&selected==="HCl");
    next.neutralCl=!!(s.neutralCl||next.hcl&&next.tags.includes("neutral")&&next.mix.Cl&&next.ph==="neutral");
    if(s.neutralCl&&next.tags.includes("silver-cl"))next.tags.push("cycle-AgCl");
    if(mode==="task"&&next.tags.some(x=>tasks[taskIndex][2].includes(x)&&(!x.startsWith("return-")||s.complex)&&(!x.startsWith("excess-")||s.solid)))taskDone=true;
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
