// Уравнивание реакций — локальный учебный тренажёр, без запросов к Supabase.
(function () {
    "use strict";
    const BANK = {
        easy: [
            ["H2+O2","H2O",[2,1,2],"В молекуле кислорода два атома O. Начни с коэффициента перед водой."],
            ["N2+H2","NH3",[1,3,2],"Сначала уравняй азот: в молекуле N₂ два атома азота."],
            ["Mg+O2","MgO",[2,1,2],"В MgO один атом кислорода, в O₂ — два."],
            ["Al+O2","Al2O3",[4,3,2],"Наименьшее общее кратное 2 и 3 для атомов кислорода — 6."],
            ["Na+Cl2","NaCl",[2,1,2],"Вспомни, что молекула хлора двухатомная."],
            ["KClO3","KCl+O2",[2,2,3],"Уравняй кислород: слева по 3, справа по 2 атома."],
            ["H2O2","H2O+O2",[2,2,1],"Сначала уравняй водород, затем рассмотри оставшийся кислород."],
            ["Na2O+H2O","NaOH",[1,1,2],"Слева в оксиде натрия два атома Na."],
            ["Zn+HCl","ZnCl2+H2",[1,2,1,1],"Уравняй хлор: в ZnCl₂ два атома Cl."],
            ["Ca+H2O","Ca(OH)2+H2",[1,2,1,1],"В гидроксиде кальция две группы OH, это два атома O и два H."],
        ],
        medium: [
            ["NaOH+H2SO4","Na2SO4+H2O",[2,1,1,2],"Начни с натрия, затем уравняй количество атомов водорода."],
            ["Al+HCl","AlCl3+H2",[2,6,2,3],"У хлорида алюминия три Cl, а водород справа двухатомный."],
            ["Fe2O3+CO","Fe+CO2",[1,3,2,3],"Уравняй Fe, затем сравни число атомов C и O."],
            ["CH4+O2","CO2+H2O",[1,2,1,2],"При горении сначала уравняй C, затем H, а кислород — последним."],
            ["C2H6+O2","CO2+H2O",[2,7,4,6],"Уравняй углерод и водород. Если кислорода получится нечётное число, удвой коэффициенты."],
            ["Na2CO3+HCl","NaCl+CO2+H2O",[1,2,2,1,1],"Начни с Na, потом уравняй Cl и H."],
            ["Ca(OH)2+HCl","CaCl2+H2O",[1,2,1,2],"В Ca(OH)₂ две гидроксильные группы."],
            ["Al2(SO4)3+NaOH","Al(OH)3+Na2SO4",[1,6,2,3],"Сульфатная группа сохраняется. Сначала уравняй Al и SO₄."],
            ["FeCl3+NaOH","Fe(OH)3+NaCl",[1,3,1,3],"В обеих солях железа сравни количество Cl и OH."],
            ["BaCl2+Na2SO4","BaSO4+NaCl",[1,1,1,2],"В BaCl₂ два атома Cl, а в Na₂SO₄ два Na."],
            ["Na3PO4+CaCl2","Ca3(PO4)2+NaCl",[2,3,1,6],"Рассматривай фосфатную группу PO₄ как единое целое."],
            ["NaHCO3","Na2CO3+CO2+H2O",[2,1,1,1],"Справа в карбонате натрия два атома Na."],
        ],
        hard: [
            ["FeS2+O2","Fe2O3+SO2",[4,11,2,8],"Начни с железа и серы, затем уравняй O. Если нужно, удвой все коэффициенты."],
            ["C3H8+O2","CO2+H2O",[1,5,3,4],"Уравняй C и H, посчитай все атомы кислорода в продуктах."],
            ["C4H10+O2","CO2+H2O",[2,13,8,10],"Уравняй C и H; для нечётного числа атомов O удвой коэффициенты."],
            ["NH3+O2","NO+H2O",[4,5,4,6],"Сначала уравняй N и H. Кислород оставь на конец."],
            ["KMnO4+HCl","KCl+MnCl2+Cl2+H2O",[2,16,2,2,5,8],"Уравняй K и Mn, затем O в воде, H и суммарное количество Cl."],
            ["Cu+HNO3","Cu(NO3)2+NO2+H2O",[1,4,1,2,2],"Следи за азотом одновременно в соли и в оксиде азота."],
            ["Fe3O4+H2","Fe+H2O",[1,4,3,4],"Начни с Fe и O, затем уравняй H."],
            ["C2H5OH+O2","CO2+H2O",[1,3,2,3],"Кислород уже есть в молекуле спирта, учти его отдельно."],
            ["Al+CuCl2","AlCl3+Cu",[2,3,2,3],"Наименьшее общее кратное 2 и 3 атомов хлора — 6."],
            ["P4+O2","P4O10",[1,5,1],"Фосфор уже уравнен. Сколько молекул O₂ дадут 10 атомов O?"],
        ]
    };
    // Формулы разбираются рекурсивно: элементы, числа, круглые скобки.
    function parseFormula(formula) {
        let i=0;
        function number(){
            const m=/^\d+/.exec(formula.slice(i));
            if(!m)return 1;
            i+=m[0].length;
            const n=Number(m[0]);if(!Number.isSafeInteger(n)||n<1||n>999)throw new Error("Некорректный индекс");
            return n;
        }
        function group(depth=0){
            if(depth>12)throw new Error("Слишком глубокие скобки");
            const result={};
            while(i<formula.length&&formula[i]!==")"){
                if(formula[i]==="("){
                    i++;const nested=group(depth+1);
                    if(formula[i]!==")")throw new Error("Не закрыта скобка");
                    i++;const n=number();for(const [e,c] of Object.entries(nested))result[e]=(result[e]||0)+c*n;
                }else{
                    const m=/^[A-Z][a-z]?/.exec(formula.slice(i));
                    if(!m)throw new Error("Некорректная формула: "+formula);
                    i+=m[0].length;result[m[0]]=(result[m[0]]||0)+number();
                }
            }
            if(!Object.keys(result).length)throw new Error("Пустая формула");
            return result;
        }
        const result=group();
        if(i!==formula.length)throw new Error("Лишняя скобка");
        return result;
    }
    function makeQuestion(raw,level,index){
        const [left,right,solution,hint]=raw,L=left.split("+"),R=right.split("+");
        const species=[...L,...R].map(formula=>({formula,atoms:parseFormula(formula)}));
        return {id:level+index,left:L,right:R,species,split:L.length,solution,hint,elements:[...new Set(species.flatMap(x=>Object.keys(x.atoms)))]};
    }
    function totals(q,coefficients){
        const l={},r={};
        q.species.forEach((sp,i)=>{
            const side=i<q.split?l:r;
            for(const [e,n] of Object.entries(sp.atoms))side[e]=(side[e]||0)+n*coefficients[i];
        });
        return q.elements.map(e=>({element:e,left:l[e]||0,right:r[e]||0}));
    }
    const gcd=(a,b)=>b?gcd(b,a%b):a;
    const isCoefficient=v=>typeof v==="number"&&Number.isInteger(v)&&v>=1&&v<=99;
    function assess(q,c){
        if(c.length!==q.species.length||!c.every(isCoefficient))return {valid:false,balanced:false,minimal:false,rows:[]};
        const rows=totals(q,c),balanced=rows.every(x=>x.left===x.right);
        return {valid:true,balanced,minimal:balanced&&c.reduce(gcd)===1,rows};
    }
    const sets=Object.fromEntries(Object.entries(BANK).map(([level,data])=>[level,data.map((raw,i)=>makeQuestion(raw,level,i))]));
    // Проверяем банк при запуске, чтобы в тренажёр не попала ошибочная реакция.
    for(const list of Object.values(sets))for(const q of list){
        if(!assess(q,q.solution).minimal)throw new Error("Ошибка в банке уравнений: "+q.id);
    }

    const $=id=>document.getElementById(id);
    const page=$("balance-page"),home=$("home-page"),levelSelect=$("balance-level"),
        left=$("balance-left"),right=$("balance-right"),atomGrid=$("balance-atoms"),
        feedback=$("balance-feedback"),hintBox=$("balance-hint-box"),check=$("balance-check"),
        solution=$("balance-solution"),reset=$("balance-reset"),next=$("balance-next");
    const completed=new Set(),queues={};
    let level="easy",question=null,controls=[],state="active";
    function shuffle(a){
        const x=[...a];for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;
    }
    function nextQuestion(){
        const list=sets[level];
        if(!queues[level]?.length){
            const remaining=list.filter(q=>!completed.has(q.id));
            queues[level]=shuffle(remaining.length?remaining:list);
        }
        let q=queues[level].shift();
        if(question?.id===q.id&&queues[level].length){queues[level].push(q);q=queues[level].shift();}
        question=q;renderQuestion();
    }
    function textNode(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;}
    function formulaNode(formula){
        const n=textNode("span","balance-formula");
        for(const part of formula.match(/\d+|[^\d]+/g)||[]){
            if(/^\d+$/.test(part))n.append(textNode("sub","",part));else n.append(document.createTextNode(part));
        }
        return n;
    }
    function valueOf(input){return /^[1-9]\d?$/.test(input.value)?Number(input.value):null;}
    function readCoefficients(){return controls.map(c=>valueOf(c.input));}
    function setFeedback(text,kind=""){feedback.textContent=text;feedback.dataset.kind=kind;}
    function clearHint(){hintBox.textContent="";hintBox.classList.add("hidden");}
    function updateProgress(){
        const list=sets[level],done=list.filter(q=>completed.has(q.id)).length;
        $("balance-progress").textContent=done+" / "+list.length;
        $("balance-position").textContent=(done===list.length?"Все реакции уровня решены":"Реакций на уровне: "+list.length);
    }
    function setLocked(locked){
        for(const c of controls){c.input.disabled=locked;c.minus.disabled=locked;c.plus.disabled=locked;}
        check.disabled=locked;solution.disabled=locked;reset.disabled=locked;
    }
    function changeCoefficient(input,delta){
        if(state!=="active")return;
        input.value=String(Math.max(1,Math.min(99,(valueOf(input)||1)+delta)));
        updateCounts();setFeedback("");
    }
    function buildSpecies(sp,index,container){
        const unit=textNode("div","balance-compound");
        const coefficient=textNode("div","balance-coefficient");
        const input=document.createElement("input");input.type="text";input.inputMode="numeric";input.maxLength=2;
        input.value="1";input.autocomplete="off";input.setAttribute("aria-label","Коэффициент перед "+sp.formula+(index<question.split?", слева":", справа"));
        const minus=textNode("button","balance-step","−"),plus=textNode("button","balance-step","+");
        minus.type=plus.type="button";minus.setAttribute("aria-label","Уменьшить коэффициент "+sp.formula);
        plus.setAttribute("aria-label","Увеличить коэффициент "+sp.formula);
        minus.addEventListener("click",()=>changeCoefficient(input,-1));
        plus.addEventListener("click",()=>changeCoefficient(input,1));
        input.addEventListener("input",()=>{input.value=input.value.replace(/[^0-9]/g,"").slice(0,2);updateCounts();setFeedback("");});
        input.addEventListener("keydown",e=>{if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();changeCoefficient(input,e.key==="ArrowUp"?1:-1);}if(e.key==="Enter"){e.preventDefault();checkAnswer();}});
        coefficient.append(minus,input,plus);
        unit.append(coefficient,formulaNode(sp.formula));
        container.append(unit);controls.push({input,minus,plus});
    }
    function renderQuestion(){
        left.replaceChildren();right.replaceChildren();controls=[];state="active";clearHint();setFeedback("");
        question.species.forEach((sp,i)=>{
            const container=i<question.split?left:right;
            if(container.children.length)container.append(textNode("span","balance-plus","+"));
            buildSpecies(sp,i,container);
        });
        setLocked(false);updateProgress();updateCounts();check.disabled=false;
    }
    function updateCounts(){
        if(!question)return;
        const result=assess(question,readCoefficients());
        atomGrid.replaceChildren();
        let equal=0;
        if(result.valid)for(const row of result.rows){
            const tile=textNode("div","balance-atom");
            const ok=row.left===row.right;if(ok)equal++;
            tile.dataset.equal=String(ok);
            const heading=textNode("strong","balance-element",row.element);
            const counts=textNode("div","balance-atom-values");
            const l=textNode("div","balance-atom-side");l.append(textNode("small","","Слева"),textNode("strong","",row.left));
            const r=textNode("div","balance-atom-side");r.append(textNode("small","","Справа"),textNode("strong","",row.right));
            counts.append(l,textNode("span","balance-equal-icon",ok?"=":"≠"),r);
            tile.append(heading,counts);atomGrid.append(tile);
        } else atomGrid.append(textNode("p","balance-invalid","Введи целые коэффициенты от 1 до 99."));
        $("balance-equal-count").textContent=result.valid?equal+" из "+question.elements.length+" совпадают":"";
        check.disabled=state!=="active"||!result.valid;
    }
    function checkAnswer(){
        if(state!=="active"||!question)return;
        const a=assess(question,readCoefficients());
        if(!a.valid){setFeedback("Все коэффициенты должны быть целыми числами от 1 до 99.","error");return;}
        if(!a.balanced){
            const bad=a.rows.filter(x=>x.left!==x.right).map(x=>x.element);
            setFeedback("Пока не уравнены: "+bad.join(", ")+".","error");return;
        }
        if(!a.minimal){setFeedback("Атомы совпадают! Теперь сократи все коэффициенты на общий делитель.","notice");return;}
        completed.add(question.id);state="solved";setLocked(true);updateProgress();
        setFeedback("Отлично! Реакция уравнена. Коэффициенты наименьшие.","success");
    }
    function reveal(){
        if(state!=="active")return;
        question.solution.forEach((n,i)=>controls[i].input.value=String(n));
        state="revealed";setLocked(true);updateCounts();
        setFeedback("Правильные коэффициенты показаны. Эта реакция не засчитана как решённая самостоятельно.","notice");
        hintBox.textContent=question.hint;hintBox.classList.remove("hidden");
    }
    $("balance-open").addEventListener("click",()=>{
        home.classList.add("hidden");page.classList.remove("hidden");
        if(!question)nextQuestion();
        window.scrollTo({top:0,behavior:"auto"});
    });
    $("balance-back").addEventListener("click",()=>{page.classList.add("hidden");home.classList.remove("hidden");});
    levelSelect.addEventListener("change",()=>{if(sets[levelSelect.value]){level=levelSelect.value;nextQuestion();}});
    check.addEventListener("click",checkAnswer);
    next.addEventListener("click",nextQuestion);
    reset.addEventListener("click",()=>{if(state==="active"){controls.forEach(c=>c.input.value="1");setFeedback("");clearHint();updateCounts();}});
    $("balance-hint").addEventListener("click",()=>{if(question){hintBox.textContent=question.hint;hintBox.classList.remove("hidden");}});
    solution.addEventListener("click",reveal);
})();
