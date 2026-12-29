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
    const page=$("balance-page"),home=$("home-page"),levelSelect=$("balance-level"),left=$("balance-left"),right=$("balance-right"),atomGrid=$("balance-atoms"),feedback=$("balance-feedback"),hintBox=$("balance-hint-box"),check=$("balance-check"),solution=$("balance-solution"),reset=$("balance-reset"),next=$("balance-next"),hint=$("balance-hint");
    const completed=new Set(),queues={},levels=["easy","medium","hard"];
    const intro=[["Образование воды",sets.easy[0]],["Образование оксида магния",sets.easy[2]],["Разложение пероксида водорода",sets.easy[6]],["Горение метана",sets.medium[3]]];
    const colors={H:"#e4e8f0",O:"#f47b78",N:"#79a0ef",C:"#69778c",S:"#f4cb69",Cl:"#65bf9c",Na:"#bc99e6",Mg:"#8bd1de",Al:"#b2c1d1",Fe:"#e5a176",Cu:"#e9a279",K:"#c3a6e5",Ca:"#a7cc85",P:"#efb76f",Zn:"#a9b8d4",Ba:"#b2cf90",Mn:"#bd9bc9"};
    let mode="intro",view="particles",level="easy",question=null,controls=[],state="active",game=null,gameLevel="easy",showGameHelp=false;
    function toggle(el,visible){el.classList.toggle("hidden",!visible);}
    function shuffle(a){const x=[...a];for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;}
    function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;}
    function formulaNode(formula){const n=node("span","balance-formula");for(const part of formula.match(/\d+|[^\d]+/g)||[]){n.append(/^\d+$/.test(part)?node("sub","",part):document.createTextNode(part));}return n;}
    function valueOf(input){return /^[1-9]\d?$/.test(input.value)?Number(input.value):null;}
    function readCoefficients(){return controls.map(c=>valueOf(c.input));}
    function setFeedback(text,kind=""){feedback.textContent=text;feedback.dataset.kind=kind;}
    function clearHint(){hintBox.textContent="";toggle(hintBox,false);}
    function updateProgress(){
        if(mode==="game"&&game){$("balance-progress").textContent=game.score+" / 10 баллов";$("balance-position").textContent="· Задание "+(game.index+1)+" из 5";}
        else if(mode==="practice"){$("balance-progress").textContent=sets[level].filter(q=>completed.has(q.id)).length+" / "+sets[level].length;$("balance-position").textContent="решено";}
        else {$("balance-progress").textContent="";$("balance-position").textContent="Изучи реакцию";}
    }
    function setLocked(locked){for(const c of controls){c.input.disabled=locked;c.minus.disabled=locked;c.plus.disabled=locked;}check.disabled=locked;solution.disabled=locked;reset.disabled=locked;}
    function syncActions(){
        const active=state==="active",playing=mode==="game";
        toggle(next,!playing||!active);toggle(hint,!playing);toggle(solution,!playing);toggle(reset,!playing||active);toggle(check,active);toggle($("balance-game-exit"),playing);
        next.textContent=playing&&game.index===4?"Итоги раунда →":"Следующая реакция →";
    }
    function changeCoefficient(input,delta){if(state!=="active")return;input.value=String(Math.max(1,Math.min(99,(valueOf(input)||1)+delta)));setFeedback("");updateCounts();}
    function buildSpecies(sp,index,container){
        const unit=node("div","balance-compound"),coefficient=node("div","balance-coefficient");
        const input=document.createElement("input");input.type="text";input.inputMode="numeric";input.maxLength=2;input.value="1";input.autocomplete="off";input.setAttribute("aria-label","Коэффициент перед "+sp.formula+(index<question.split?", слева":", справа"));
        const minus=node("button","balance-step","−"),plus=node("button","balance-step","+");minus.type=plus.type="button";minus.setAttribute("aria-label","Уменьшить коэффициент "+sp.formula);plus.setAttribute("aria-label","Увеличить коэффициент "+sp.formula);
        minus.addEventListener("click",()=>changeCoefficient(input,-1));plus.addEventListener("click",()=>changeCoefficient(input,1));
        input.addEventListener("input",()=>{input.value=input.value.replace(/[^0-9]/g,"").slice(0,2);setFeedback("");updateCounts();});
        input.addEventListener("keydown",e=>{if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();changeCoefficient(input,e.key==="ArrowUp"?1:-1);}if(e.key==="Enter"){e.preventDefault();checkAnswer();}});
        coefficient.append(minus,input,plus);unit.append(coefficient,formulaNode(sp.formula));container.append(unit);controls.push({input,minus,plus});
    }
    function renderQuestion(){
        left.replaceChildren();right.replaceChildren();controls=[];state="active";showGameHelp=false;clearHint();setFeedback("");
        question.species.forEach((sp,i)=>{const container=i<question.split?left:right;if(container.children.length)container.append(node("span","balance-plus","+"));buildSpecies(sp,i,container);});
        setLocked(false);updateProgress();syncActions();updateCounts();
    }
    function atom(e){const a=node("span","balance-ball",e);a.style.setProperty("--atom",colors[e]||"#b8bfd1");a.title=e;return a;}
    function particleView(coefficients){
        const layout=node("div","balance-particle-layout");
        for(let side=0;side<2;side++){
            const chamber=node("div","balance-chamber");chamber.append(node("h3","",side===0?"Исходные вещества":"Продукты"));
            question.species.forEach((sp,i)=>{
                if((i<question.split?0:1)!==side)return;
                const group=node("div","balance-particle-group"),label=node("div","balance-particle-label");
                label.append(node("strong","",coefficients[i]+" ×"),formulaNode(sp.formula));group.append(label);
                const copies=node("div","balance-particle-copies"),n=Math.min(coefficients[i],6);
                for(let k=0;k<n;k++){
                    const particle=node("div","balance-particle");
                    for(const [e,count] of Object.entries(sp.atoms)){
                        if(count>8){const cluster=node("span","balance-cluster");cluster.append(atom(e),node("small","","×"+count));particle.append(cluster);}
                        else for(let j=0;j<count;j++)particle.append(atom(e));
                    }
                    copies.append(particle);
                }
                if(coefficients[i]>n)copies.append(node("span","balance-more","+"+(coefficients[i]-n)+" частиц"));
                group.append(copies);chamber.append(group);
            });
            layout.append(chamber);
        }
        atomGrid.append(layout,node("p","balance-visual-note","Условные частицы показывают состав вещества, а не строение молекул или кристаллов."));
    }
    // Школьные округлённые относительные атомные массы.
    const atomicMass=Object.freeze({H:1,C:12,N:14,O:16,Na:23,Mg:24,Al:27,P:31,S:32,Cl:35.5,K:39,Ca:40,Mn:55,Fe:56,Cu:64,Zn:65,Ba:137});
    function massTotals(rows){
        return rows.reduce((m,r)=>{
            if(!Number.isFinite(atomicMass[r.element]))throw new Error("Не задана атомная масса: "+r.element);
            m.left+=r.left*atomicMass[r.element];m.right+=r.right*atomicMass[r.element];return m;
        },{left:0,right:0});
    }
    let scaleDisplay=null;
    const massText=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:1})+" а. е. м.";
    function scaleView(rows,coefficients){
        if(!scaleDisplay||scaleDisplay.question!==question||scaleDisplay.root.parentNode!==atomGrid){
            const root=node("div","balance-weighing"),stage=node("div","balance-weighing-stage");
            const pans=node("div","balance-weighing-pans"),parts=[];
            for(let side=0;side<2;side++){
                const pan=node("div","balance-weighing-pan");
                const substances=node("div","balance-weighing-substances"),counts=node("div","balance-weighing-counts"),mass=node("strong","balance-weighing-mass");
                pan.append(node("h3","",side===0?"Реагенты":"Продукты"),substances,counts,mass);
                pans.append(pan);parts.push({substances,counts,mass});
            }
            const support=node("div","balance-weighing-support");
            support.setAttribute("aria-hidden","true");
            support.append(node("div","balance-weighing-pivot"),node("div","balance-weighing-beam"),node("div","balance-weighing-foot"));
            const status=node("p","balance-weighing-status");
            stage.append(pans,support);root.append(stage,status,node("p","balance-visual-note","Весы сравнивают суммарную массу частиц по округлённым атомным массам. Для уравненной реакции должно совпадать и число атомов каждого элемента."));
            atomGrid.replaceChildren(root);scaleDisplay={root,parts,status,question};
        }
        const {root,parts,status}=scaleDisplay,m=massTotals(rows);
        const matched=rows.every(r=>r.left===r.right);
        root.dataset.tilt=m.left===m.right?"level":m.left>m.right?"left":"right";
        root.dataset.equal=String(matched);
        for(let side=0;side<2;side++){
            const {substances,counts,mass}=parts[side];substances.replaceChildren();counts.replaceChildren();
            for(let i=0;i<question.species.length;i++){
                if((i<question.split?0:1)!==side)continue;
                const item=node("span","balance-weighing-formula");
                if(coefficients[i]!==1)item.append(node("strong","balance-weighing-coeff",coefficients[i]));
                item.append(formulaNode(question.species[i].formula));substances.append(item);
            }
            for(const row of rows){
                const chip=node("span","balance-weighing-chip");
                chip.dataset.equal=String(row.left===row.right);
                chip.append(atom(row.element),node("strong","",side===0?row.left:row.right));counts.append(chip);
            }
            mass.textContent=massText(side===0?m.left:m.right);
        }
        status.textContent=matched?"✓ Равновесие: масса и число атомов совпадают":
            m.left===m.right?"Массы совпадают, но число атомов ещё не уравнено.":
            m.left>m.right?"Левая чаша тяжелее — проверь коэффициенты.":"Правая чаша тяжелее — проверь коэффициенты.";
    }
    function barView(rows){
        const grid=node("div","balance-bars-grid");
        for(const row of rows){const card=node("div","balance-bar-card");card.append(atom(row.element));const bars=node("div","balance-bar-pair"),m=Math.max(row.left,row.right,1);
            for(const [label,n] of [["Слева",row.left],["Справа",row.right]]){const col=node("div","balance-bar-col"),track=node("div","balance-bar-track"),fill=node("div","balance-bar-fill");fill.style.height=(100*n/m)+"%";fill.style.background=colors[row.element]||"#9ca9cf";track.append(fill);col.append(node("strong","",n),track,node("small","",label));bars.append(col);}
            card.append(bars);grid.append(card);
        }
        atomGrid.append(grid);
    }
    function countView(rows){
        const grid=node("div","balance-atoms-grid");
        for(const row of rows){const tile=node("div","balance-atom"),ok=row.left===row.right;tile.dataset.equal=String(ok);
            const counts=node("div","balance-atom-values"),l=node("div","balance-atom-side"),r=node("div","balance-atom-side");l.append(node("small","","Слева"),node("strong","",row.left));r.append(node("small","","Справа"),node("strong","",row.right));counts.append(l,node("span","balance-equal-icon",ok?"=":"≠"),r);tile.append(node("strong","balance-element",row.element),counts);grid.append(tile);}
        atomGrid.append(grid);
    }
    function updateCounts(){
        if(!question)return;
        const c=readCoefficients(),a=assess(question,c),visual=mode==="game"?(showGameHelp?"counts":"none"):view;
        if(visual!=="scales"||!a.valid){atomGrid.replaceChildren();scaleDisplay=null;}toggle($("balance-visual-panel"),visual!=="none");$("balance-equal-count").textContent="";
        if(visual!=="none"){
            $("balance-atoms-title").textContent={particles:"Частицы веществ",scales:"Весы реакции",bars:"Сравнение количества атомов",counts:"Баланс атомов"}[visual];
            if(!a.valid)atomGrid.append(node("p","balance-invalid","Введи целые коэффициенты от 1 до 99."));
            else {
                if(visual==="particles")particleView(c);else if(visual==="scales")scaleView(a.rows,c);else if(visual==="bars")barView(a.rows);else countView(a.rows);
                $("balance-equal-count").textContent=a.rows.filter(r=>r.left===r.right).length+" из "+a.rows.length+" совпадают";
            }
        }
        check.disabled=state!=="active"||!a.valid;
        if(mode==="intro"&&a.valid&&a.minimal&&state==="active"){setFeedback("✓ Уравнено! Все атомы сохранены.","success");}
    }
    function nextQuestion(){
        if(mode==="intro"){const s=$("balance-intro-select");s.value=String((Number(s.value)+1)%intro.length);question=intro[Number(s.value)][1];}
        else if(mode==="practice"){const list=sets[level];if(!queues[level]?.length){const rem=list.filter(q=>!completed.has(q.id));queues[level]=shuffle(rem.length?rem:list);}let q=queues[level].shift();if(question?.id===q.id&&queues[level].length){queues[level].push(q);q=queues[level].shift();}question=q;}
        else {if(state==="active")return;if(++game.index>=game.questions.length){finishGame();return;}game.attempts=0;question=game.questions[game.index];}
        renderQuestion();
    }
    function checkAnswer(){
        if(state!=="active"||!question)return;
        const a=assess(question,readCoefficients());if(!a.valid)return;
        if(mode==="game"){
            if(a.minimal){game.score+=game.attempts===0?2:1;state="solved";showGameHelp=true;setLocked(true);setFeedback(game.attempts===0?"Правильно! +2 балла.":"Правильно! +1 балл.","success");}
            else{
                game.attempts++;
                if(game.attempts===1){setFeedback(a.balanced?"Атомы уравнены, но коэффициенты можно сократить. Попробуй ещё раз.":"Пока неверно. Есть ещё одна попытка.","error");return;}
                state="revealed";showGameHelp=true;question.solution.forEach((n,i)=>controls[i].input.value=String(n));setLocked(true);setFeedback("Показано правильное решение. За это задание — 0 баллов.","notice");
            }
            updateProgress();syncActions();updateCounts();return;
        }
        if(!a.balanced){setFeedback("Пока не уравнены: "+a.rows.filter(x=>x.left!==x.right).map(x=>x.element).join(", ")+".","error");return;}
        if(!a.minimal){setFeedback("Атомы совпадают! Сократи коэффициенты на общий делитель.","notice");return;}
        if(mode==="practice")completed.add(question.id);state="solved";setLocked(true);updateProgress();syncActions();updateCounts();setFeedback("Отлично! Реакция уравнена. Коэффициенты наименьшие.","success");
    }
    function reveal(){if(state!=="active"||mode==="game")return;question.solution.forEach((n,i)=>controls[i].input.value=String(n));state="revealed";setLocked(true);updateCounts();syncActions();setFeedback("Правильные коэффициенты показаны. Реакция не засчитана как решённая самостоятельно.","notice");hintBox.textContent=question.hint;toggle(hintBox,true);}
    function gameMenu(){game=null;toggle($("balance-play"),false);toggle($("balance-game-end"),false);toggle($("balance-game-menu"),true);}
    function startGame(l){gameLevel=l;game={questions:shuffle(sets[l]).slice(0,5),index:0,score:0,attempts:0};toggle($("balance-game-menu"),false);toggle($("balance-game-end"),false);toggle($("balance-play"),true);question=game.questions[0];renderQuestion();}
    function finishGame(){toggle($("balance-play"),false);toggle($("balance-game-end"),true);$("balance-game-result").textContent=game.score+" / 10 баллов";toggle($("balance-game-advance"),gameLevel!=="hard");}
    function setMode(m){
        mode=m;document.querySelectorAll("[data-balance-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.balanceMode===m)));
        toggle($("balance-intro-choice"),m==="intro");toggle($("balance-level-choice"),m==="practice");toggle($("balance-visual-controls"),m!=="game");
        toggle($("balance-game-menu"),false);toggle($("balance-game-end"),false);toggle($("balance-play"),m!=="game");
        if(m==="game"){gameMenu();return;}game=null;if(m==="intro"){question=intro[Number($("balance-intro-select").value)||0][1];renderQuestion();}else nextQuestion();
    }
    intro.forEach(([label],i)=>{const o=node("option","",label);o.value=String(i);$("balance-intro-select").append(o);});
    $("balance-intro-select").value="0";
    document.querySelectorAll("[data-balance-mode]").forEach(b=>b.addEventListener("click",()=>{if(mode!==b.dataset.balanceMode)setMode(b.dataset.balanceMode);}));
    document.querySelectorAll("[data-balance-view]").forEach(b=>b.addEventListener("click",()=>{view=b.dataset.balanceView;document.querySelectorAll("[data-balance-view]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));updateCounts();}));
    document.querySelectorAll("[data-balance-game]").forEach(b=>b.addEventListener("click",()=>startGame(b.dataset.balanceGame)));
    $("balance-open").addEventListener("click",()=>{toggle(home,false);toggle(page,true);if(!question)setMode("intro");window.scrollTo({top:0,behavior:"auto"});});
    $("balance-back").addEventListener("click",()=>{toggle(page,false);toggle(home,true);});
    $("balance-intro-select").addEventListener("change",()=>{question=intro[Number($("balance-intro-select").value)][1];renderQuestion();});
    levelSelect.addEventListener("change",()=>{if(sets[levelSelect.value]){level=levelSelect.value;nextQuestion();}});
    check.addEventListener("click",checkAnswer);next.addEventListener("click",nextQuestion);
    reset.addEventListener("click",()=>{if(state==="active"){controls.forEach(c=>c.input.value="1");setFeedback("");clearHint();updateCounts();}});
    hint.addEventListener("click",()=>{if(question&&mode!=="game"){hintBox.textContent=question.hint;toggle(hintBox,true);}});
    solution.addEventListener("click",reveal);
    $("balance-game-exit").addEventListener("click",gameMenu);$("balance-game-menu-back").addEventListener("click",gameMenu);$("balance-game-replay").addEventListener("click",()=>startGame(gameLevel));$("balance-game-advance").addEventListener("click",()=>{const l=levels[levels.indexOf(gameLevel)+1];if(l)startGame(l);});
})();
