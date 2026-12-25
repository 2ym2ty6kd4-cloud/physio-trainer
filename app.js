const state = {
  data: [], category: "vns", mode: "study", questions: [], index: 0,
  answers: [], selected: null, wrongIds: new Set(), stats: {}, sessionWrong: [], sessionSkipped: 0
};
const $ = id => document.getElementById(id);
const categoryNames = {vns:"ВЕГЕТАТИВНАЯ НЕРВНАЯ СИСТЕМА",gvs:"ЖЕЛЕЗЫ ВНУТРЕННЕЙ СЕКРЕЦИИ",extra:"ДОПОЛНИТЕЛЬНЫЕ ВОПРОСЫ"};
const categoryShort = {vns:"ВНС",gvs:"ЖВС",extra:"ДОПОЛНИТЕЛЬНОЕ"};
const letters = ["А","Б","В","Г","Д"];
const shuffle = arr => [...arr].sort(() => Math.random() - .5);
const loadStore = () => { try { return JSON.parse(localStorage.getItem("physioProgress") || "{}"); } catch { return {}; } };
let store = loadStore();
function saveStore(){ localStorage.setItem("physioProgress", JSON.stringify(store)); }
function solvedFor(category){ return Object.keys(store.stats || {}).filter(id => state.data.some(q=>q.id===id && q.category===category)).length; }
function updateHome(){
  const stats = Object.values(store.stats || {});
  $("solvedCount").textContent = stats.length;
  $("accuracyCount").textContent = stats.length ? Math.round(stats.filter(x=>x.correct).length/stats.length*100)+"%" : "—";
  for(const c of ["vns","gvs","extra"]){
    const count = state.data.filter(q=>q.category===c).length;
    const solved = solvedFor(c);
    $(c+"Progress").style.width = (count ? solved/count*100 : 0)+"%";
  }
}
function show(view){ ["homeView","quizView","resultView"].forEach(id=>$(id).classList.toggle("hidden",id!==view)); window.scrollTo({top:0,behavior:"smooth"}); }
function begin(category, mode){
  state.category = category || "all"; state.mode = mode;
  let pool = state.data.filter(q => category==="all" || q.category===category);
  if(mode==="mistakes") pool = pool.filter(q => state.wrongIds.has(q.id));
  if(mode==="exam") pool = shuffle(pool).slice(0, Math.min(30,pool.length));
  else pool = shuffle(pool);
  if(mode==="mistakes" && !pool.length){ alert("Пока нет ошибок для повторения. Сначала пройди тренировку."); return; }
  state.questions=pool; state.index=0; state.answers=[]; state.selected=null; state.sessionWrong=[]; state.sessionSkipped=0;
  $("quizModeLabel").textContent = mode==="exam"?"ЭКЗАМЕН":mode==="mistakes"?"РАБОТА НАД ОШИБКАМИ":"ТРЕНИРОВКА";
  $("quizCategoryLabel").textContent = category==="all"?"ВСЕ РАЗДЕЛЫ":categoryNames[category];
  show("quizView"); renderQuestion();
}
function renderQuestion(){
  const q=state.questions[state.index]; state.selected=null;
  const total=state.questions.length;
  $("quizProgress").style.width=(state.index/total*100)+"%";
  $("questionCounter").textContent=`${state.index+1} / ${total}`;
  $("questionNumber").textContent=`ВОПРОС ${String(state.index+1).padStart(2,"0")}`;
  $("questionSource").textContent=categoryShort[q.category];
  $("questionText").textContent=q.question;
  $("optionsList").innerHTML="";
  $("feedback").className="feedback hidden"; $("feedback").textContent="";
  $("nextQuestion").disabled=true;
  $("nextQuestion").innerHTML=state.index===total-1?'Завершить <span>→</span>':'Следующий вопрос <span>→</span>';
  q.options.forEach((opt,i)=>{
    const b=document.createElement("button"); b.className="option";
    b.innerHTML=`<span class="option-letter">${letters[i]||i+1}</span><span></span>`;
    b.querySelector("span:last-child").textContent=opt.text;
    b.addEventListener("click",()=>choose(i)); $("optionsList").appendChild(b);
  });
}
function choose(index){
  if(state.selected!==null) return;
  state.selected=index;
  const q=state.questions[state.index], correctIndex=q.options.findIndex(o=>o.correct);
  const isCorrect=index===correctIndex;
  state.answers[state.index]={id:q.id,correct:isCorrect,selected:index};
  if(isCorrect) state.wrongIds.delete(q.id); else {state.wrongIds.add(q.id);state.sessionWrong.push(q.id);}
  store.stats=store.stats||{}; store.stats[q.id]={correct:isCorrect,selected:index};
  saveStore(); updateHome();
  [...$("optionsList").children].forEach((el,i)=>{
    el.disabled=true;
    if(state.mode!=="exam"){
      if(i===correctIndex) el.classList.add("correct");
      else if(i===index) el.classList.add("wrong");
    }
  });
  if(state.mode!=="exam"){
    const fb=$("feedback"); fb.classList.remove("hidden"); fb.classList.add(isCorrect?"good":"bad");
    const title=document.createElement("strong"); title.textContent=isCorrect?"Верно":"Не совсем";
    const detail=document.createElement("span"); detail.textContent=isCorrect?"Ответ принят. Закрепи этот результат и переходи дальше.":"Правильный ответ: "+q.options[correctIndex].text;
    fb.append(title,detail);
  }
  $("nextQuestion").disabled=false;
}
function skip(){
  if(state.selected===null){state.sessionSkipped++;state.answers[state.index]={id:state.questions[state.index].id,correct:false,skipped:true};}
  advance();
}
function advance(){
  if(state.index<state.questions.length-1){state.index++;renderQuestion();}
  else finish();
}
function finish(){
  const total=state.questions.length, correct=state.answers.filter(a=>a&&a.correct).length;
  const skipped=state.answers.filter(a=>a&&a.skipped).length;
  const wrong=total-correct-skipped, percent=total?Math.round(correct/total*100):0;
  $("resultPercent").textContent=percent+"%"; $("resultFraction").textContent=`${correct} из ${total} правильных`;
  $("resultCorrect").textContent=correct; $("resultWrong").textContent=wrong; $("resultSkipped").textContent=skipped;
  $("resultBar").style.width=percent+"%";
  $("resultTitle").textContent=percent>=90?"Отличный результат!":percent>=70?"Хорошая работа!":percent>=50?"Есть хорошая база":"Продолжим закреплять";
  $("resultSymbol").textContent=percent>=70?"✦":"↗";
  $("retryWrong").style.display=state.sessionWrong.length?"block":"none";
  show("resultView");
}
function startFromHome(mode){
  if(mode==="study"||mode==="exam"){
    const category=window.pendingCategory || "all"; begin(category,mode);
  } else begin("all","mistakes");
}
async function init(){
  const response=await fetch("questions.json"); const json=await response.json(); state.data=json.questions;
  $("totalCount").textContent=state.data.length; updateHome();
  document.querySelectorAll(".topic-card").forEach(card=>card.addEventListener("click",()=>{window.pendingCategory=card.dataset.category;startFromHome("study");}));
  $("studyMode").addEventListener("click",()=>{window.pendingCategory="all";startFromHome("study");});
  $("examMode").addEventListener("click",()=>{window.pendingCategory="all";startFromHome("exam");});
  $("mistakesMode").addEventListener("click",()=>startFromHome("mistakes"));
  $("backHome").addEventListener("click",()=>show("homeView"));
  $("resultHome").addEventListener("click",()=>show("homeView"));
  $("quitQuiz").addEventListener("click",()=>{if(confirm("Завершить текущую сессию?"))show("homeView");});
  $("skipQuestion").addEventListener("click",skip);
  $("nextQuestion").addEventListener("click",advance);
  $("retryWrong").addEventListener("click",()=>begin("all","mistakes"));
  $("resultAgain").addEventListener("click",()=>begin(state.category==="all"?"all":state.category,state.mode==="exam"?"exam":"study"));
  $("themeToggle").addEventListener("click",()=>{const dark=document.documentElement.dataset.theme!=="dark";document.documentElement.dataset.theme=dark?"dark":"light";localStorage.setItem("physioTheme",dark?"dark":"light");});
  document.documentElement.dataset.theme=localStorage.getItem("physioTheme")||"light";
}
init().catch(err=>{console.error(err);$("questionText").textContent="Не удалось загрузить базу вопросов. Проверь, что questions.json находится рядом с index.html.";});
