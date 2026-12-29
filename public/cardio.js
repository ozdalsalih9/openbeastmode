// One interval per minute. The recovery window always remains available.
// MET categories approximate gross expenditure, not a measured heart rate.
function cardioPlan(p) {
  if(!Number.isInteger(p.age)||p.age<18||p.age>120||!(p.kg>=15&&p.kg<=500)||![0,1,2].includes(p.skill)) throw RangeError();
  const gentle=p.gentle||p.age>=65;
  const tier=gentle?0:p.skill;
  const jump=p.jump&&tier>0;
  const choices=[15,20,25,30].slice(0,gentle?1:tier+2);
  const cycle=jump?(tier===2?[1,6,4,8,5,7,3,9,2,4]:[1,6,3,5,7,4,2,3]):tier?[1,3,4,5,2,1,4,3]:[0,2,3,0,1];
  function build(minutes){
    const steps=[{label:9,id:0,sec:300,met:2.8}];
    for(let i=0;i<minutes-10;i++){
      const id=cycle[i%cycle.length];
      const sec=id===9?10:id>=6?(tier===1?15:20):gentle?15:[20,30,40][tier];
      steps.push({label:27,id,sec,met:id>=6?7.5:tier?3.8:2.8,round:i+1},
        {label:11,id:0,sec:60-sec,met:2.8,round:i+1});
    }
    steps.push({label:10,id:0,sec:300,met:2.8});
    const kcal=p.age>=19&&p.age<60?Math.round(steps.reduce((s,v)=>s+v.sec*v.met,0)*3.5*p.kg/12000):null;
    return {minutes,steps,kcal,jump};
  }
  if(p.goal>0&&p.age>=19&&p.age<60)
    return choices.map(build).reduce((a,b)=>Math.abs(a.kcal-p.goal)<=Math.abs(b.kcal-p.goal)?a:b);
  return build(choices.includes(p.minutes)?p.minutes:choices[0]);
}
if(typeof document!=="undefined") (()=>{
  const {words:w,ids,links,guide,pain}=JSON.parse(document.getElementById("cdData").textContent);
  const form=document.getElementById("cdForm"), f=form.elements;
  const plan=document.getElementById("cdPlan"), live=document.getElementById("cdLive");
  const goal=document.getElementById("cdGoal");
  const text=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const l=i=>text(w[i]), name=i=>l(32+2*i);
  const time=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
  const url=i=>"/form/"+ids[i]+".mp4?v=12";
  const field=n=>f.namedItem(n);
  const length=field("length");
  let journey, worked, totalWork;
  let block, timer, pos, remaining, end, paused, audio, wake;
  function update(){
    plan.hidden=true;
    const age=+f.age.value, skill=+f.skill.value;
    const gentle=f.gentle.checked||age>=65;
    f.jump.disabled=age<18||gentle||skill===0;
    if(f.jump.disabled) f.jump.checked=false;
    for(const o of length.options)o.disabled=+o.value>(gentle?0:skill+1);
    if(length.selectedOptions[0].disabled)length.value="0";
    goal.hidden=age<19||age>=60;
    if(goal.hidden)f.goal.value="";
    length.disabled=!!f.goal.value;
  }
  f.unit.onchange=()=>{
    const lb=f.unit.value==="lb";
    if(f.weight.value)f.weight.value=Math.round(+f.weight.value*(lb?2.20462262:1/2.20462262)*10)/10;
    f.weight.min=lb?33.1:15;f.weight.max=lb?1102.3:500;
  };
  let fromTest=false;
  try{
    const preset=JSON.parse(sessionStorage.getItem("obm.cardioCheck"));
    sessionStorage.removeItem("obm.cardioCheck");
    if(location.hash==="#cdForm" && preset && [0,1,2].includes(preset.skill) &&
       Date.now()>=preset.at && Date.now()-preset.at<180000){
      f.skill.value=String(preset.skill);
      f.gentle.checked=preset.gentle===true;
      fromTest=true;
      window.obmCount?.("testBuilder");
    }
  }catch{}
  form.oninput=update;
  update();
  const labels={"en":["Next up","Time left","Skip","Edit plan","Paused","Recovery","Warm-up","Cool-down","Elapsed"],
    "tr":["Sıradaki hareket","Kalan süre","Atla","Planı düzenle","Duraklatıldı","Dinlenme","Isınma","Soğuma","Geçen süre"],
    "de":["Als Nächstes","Restzeit","Überspringen","Plan ändern","Pausiert","Erholung","Aufwärmen","Abwärmen","Vergangen"],
    "es":["A continuación","Tiempo restante","Saltar","Editar plan","En pausa","Descanso","Calentamiento","Vuelta a la calma","Tiempo transcurrido"],
    "fr":["À suivre","Temps restant","Passer","Modifier le programme","En pause","Repos","Échauffement","Retour au calme","Temps écoulé"],
    "it":["Prossimo esercizio","Tempo rimasto","Salta","Modifica piano","In pausa","Recupero","Riscaldamento","Defaticamento","Tempo trascorso"],
    "pt":["A seguir","Tempo restante","Pular","Editar plano","Em pausa","Descanso","Aquecimento","Volta à calma","Tempo decorrido"],
    "nl":["Hierna","Resterend","Overslaan","Plan wijzigen","Gepauzeerd","Herstel","Warming-up","Cooling-down","Verstreken"],
    "ru":["Далее","Осталось","Пропустить","Изменить план","Пауза","Отдых","Разминка","Заминка","Прошло"],
    "uk":["Далі","Залишилось","Пропустити","Змінити план","Пауза","Відпочинок","Розминка","Заминка","Минуло"],
    "pl":["Następnie","Pozostało","Pomiń","Edytuj plan","Pauza","Odpoczynek","Rozgrzewka","Wyciszenie","Upłynęło"],
    "ro":["Urmează","Timp rămas","Sari peste","Modifică planul","Pauză","Recuperare","Încălzire","Revenire","Timp scurs"],
    "ar":["التمرين التالي","الوقت المتبقي","تخطّ","تعديل الخطة","متوقف مؤقتًا","راحة","إحماء","تهدئة","الوقت المنقضي"],
    "fa":["حرکت بعدی","زمان باقی‌مانده","رد کردن","ویرایش برنامه","متوقف شد","استراحت","گرم کردن","سرد کردن","زمان سپری‌شده"],
    "vi":["Tiếp theo","Còn lại","Bỏ qua","Sửa kế hoạch","Đã tạm dừng","Nghỉ","Khởi động","Thả lỏng","Đã qua"],
    "id":["Selanjutnya","Sisa waktu","Lewati","Ubah program","Dijeda","Istirahat","Pemanasan","Pendinginan","Waktu berlalu"],
    "hi":["अगला व्यायाम","शेष समय","छोड़ें","योजना बदलें","रुका हुआ","आराम","वार्म-अप","कूल-डाउन","बीता समय"],
    "zh":["下一个动作","剩余时间","跳过","编辑计划","已暂停","休息","热身","放松","已用时间"],
    "ja":["次の種目","残り時間","スキップ","プランを編集","一時停止中","休憩","ウォームアップ","クールダウン","経過時間"],
    "ko":["다음 동작","남은 시간","건너뛰기","계획 수정","일시 정지","휴식","준비 운동","마무리 운동","경과 시간"]};
  const [next,left,skip,edit,hold,rest,warm,cool,elapsed]=labels[document.documentElement.lang.split('-')[0]]||labels.en;
  const dialog=document.createElement("dialog");
  dialog.className="cdScreen";
  dialog.setAttribute("aria-label",w[0]);
  live.before(dialog);dialog.append(live);
  const clock=s=>time(Math.max(0,Math.ceil(s))).padStart(5,"0");
  const thumb=id=>'<img src="/form/'+ids[id]+'.webp?v=12" width="96" height="60" alt="">';
  const get=id=>document.getElementById("cd"+id);
  let spent=0;
  function preview(done=false){
    const steps=block.steps.filter(s=>s.label===27);
    form.hidden=true;
    plan.innerHTML=`
    <div class="cdSummary">
      <div class="cdFlex"><b>${l(0)} / ${l(block.jump?5:4)}</b><button id="cdEdit">${edit}</button></div>
      ${done?'<h3>✓ '+l(26)+'</h3><p>'+elapsed+' · <bdi>'+clock(spent)+'</bdi></p>':''}
      <div class="cdNumbers"><strong dir="ltr">${clock(block.minutes*60)}</strong><span>${l(16)} <b>${steps.length}</b></span>
      ${block.kcal===null?'':'<span><bdi>≈ '+block.kcal+' kcal</bdi></span>'}</div>
      <button id="cdStart" class="cdHot">▶　${l(12)}</button>
    </div>
    <div class="cdSegment"><b>${l(9)}</b><bdi>05:00</bdi></div>
    <div class="cdLegend">${l(27)} / ${rest}</div>
    ${steps.map(s=>'<a class="cdRow" href="'+links[s.id]+'"><i>'+s.round+'</i>'+thumb(s.id)+'<span>'+name(s.id)+'</span><bdi>'+clock(s.sec)+' / '+clock(60-s.sec)+'</bdi></a>').join("")}
    <div class="cdSegment"><b>${l(10)}</b><bdi>05:00</bdi></div>
    <p>${l(19)}</p>${block.kcal===null?'':'<small>'+l(17)+' · '+l(22)+'</small>'}`;
    plan.hidden=false;
    plan.scrollIntoView({block:"start"});
    get("Edit").onclick=()=>{plan.hidden=true;form.hidden=false;form.scrollIntoView({block:"center"})};
    get("Start").onclick=()=>{
      try{audio??=new AudioContext();audio.resume().catch(()=>{});}catch{}
      live.hidden=false;pos=0;spent=0;
      dialog.showModal();
      wake=window.obmWake?.create();
      worked=0;totalWork=steps.length;
      journey=window.obmJourney?.();
      start();window.obmCount?.("cStart","anyStart");
    };
  }
  form.onsubmit=e=>{
    e.preventDefault();
    block=cardioPlan({age:+f.age.value,kg:+f.weight.value*(f.unit.value==="lb" ? .45359237:1),skill:+f.skill.value,minutes:15+5*+length.value,goal:+f.goal.value,jump:f.jump.checked,gentle:f.gentle.checked});
    preview();
    window.obmCount?.("cardio","anyPlan",...(fromTest?["testPlan"]:[]));
  };
  function beep(){
    if(audio?.state!=="running")return;
    const tone=audio.createOscillator(),gain=audio.createGain();
    tone.frequency.value=740;gain.gain.value=.05;tone.connect(gain);gain.connect(audio.destination);
    tone.start();tone.stop(audio.currentTime+.15);
  }
  function finish(done){
    clearInterval(timer);
    wake?.destroy();wake=null;
    dialog.close();live.replaceChildren();live.hidden=true;
    journey?.update(worked,totalWork,done);
    done=done && worked>0;
    journey?.close(done?null:"stop");
    preview(done);
    if(done)window.obmCount?.("cFinish","anyFinish");
  }
  dialog.addEventListener("close",()=>{if(!dialog.open&&wake){wake.destroy();wake=null}});
  dialog.oncancel=e=>{e.preventDefault();if(paused)finish(false);else toggle()};
  const phase=s=>s.label===9?warm:s.label===10?cool:s.label===11?rest:l(27);
  function instructions(s){
    if(!guide||s.label===11)return "";
    const i=s.id, [start,check]=guide.steps[i], alt=guide.options[i];
    const steps=[text(start),l(33+2*i),text(check)];
    return `<details id="cdTechnique"><summary>${l(31)}</summary>
      <ol>${steps.map((v,k)=>'<li><b>'+text(guide.labels[k])+'</b>'+v+'</li>').join("")}</ol>
      <div class="cdEase"><b>${text(guide.easy)}</b>
      ${alt==null?text(guide.slow):'<button type="button" id="cdEasier">'+name(alt)+' →</button>'}</div>
    </details>`;
  }
  function paint(){
    const s=block.steps[pos], upcoming=block.steps.slice(pos+1).find(x=>x.label!==11);
    const recovery=block.steps[pos+1]?.label===11?block.steps[pos+1]:null;
    const title=s.label===27?name(s.id):l(s.label);
    live.dataset.phase=s.label;
    live.innerHTML=`
    <div class="cdFlex cdTop"><b>${l(0)} ${s.round?' · '+l(16)+' <bdi>'+s.round+'/'+(block.minutes-10)+'</bdi>':''}</b>
      <span>${left} <bdi id="cdTotal"></bdi></span></div>
    <progress id="cdProgress" max="${block.minutes*60}" aria-label="${l(0)}"></progress>
    <div class="cdStage">
    <div class="cdDial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56"/><circle cx="60" cy="60" r="56" pathLength="100" id="cdRing"/></svg>
      <b id="cdPhase">${phase(s)}</b><strong role="timer" dir="ltr" id="cdTime"></strong>${recovery?'<small>'+rest+' <bdi>'+clock(recovery.sec)+'</bdi></small>':''}</div>
    <video muted loop playsinline autoplay src="${url(s.id)}" poster="/form/${ids[s.id]}.webp?v=12" aria-label="${title}"></video></div>
    <div aria-live="polite" class="cdCue"><h3>${title}</h3><p>${s.label===11?l(19):l(33+2*s.id)}</p></div>
    ${instructions(s)}
    ${upcoming?`<div class="cdNext">${thumb(upcoming.id)}<div><small>${next}</small><b>${upcoming.label===10?l(10):name(upcoming.id)}</b></div><bdi>${clock(upcoming.sec)}</bdi></div>`:''}
    <div class="cdControls"><div class="cdSafety">${text(pain)}</div><div class="cdPair"><button class="cdHot" id="cdPause"></button>
    ${pos+1<block.steps.length?'<button id="cdSkip">'+skip+' ⏭</button>':''}</div>
    <div class="cdPair">${block.jump?'<button id="cdLow">'+l(23)+'</button>':''}
    <button id="cdStop">${l(15)}</button></div></div>`;
    if(wake)live.querySelector(".cdTop").append(wake.button);
    const panel=get("Technique");
    if(panel)panel.ontoggle=()=>{
      if(panel.isConnected&&panel.open){
        if(!paused)toggle();
        panel.scrollIntoView({block:"nearest"});
      }
    };
    if(get("Easier"))get("Easier").onclick=()=>{
      const old=s.id, alt=guide.options[old];
      for(const step of block.steps.slice(pos)){
        if(step.label===27&&step.id===old){step.id=alt;step.met=alt===0?2.8:3.8;}
      }
      block.kcal=null;
      paint();
    };
    get("Pause").onclick=toggle;
    get("Stop").onclick=()=>finish(false);
    if(get("Skip"))get("Skip").onclick=()=>advance(true);
    if(block.jump)get("Low").onclick=()=>{
      for(const step of block.steps)if(step.id>=6){step.id=[3,0,4,0][step.id-6];step.met=3.8;}
      block.jump=false;block.kcal=null;f.jump.checked=false;
      paint();
    };
    dialog.scrollTop=0;sync();displayTime();
  }
  function sync(){
    wake?.setActive(!paused);
    const v=live.querySelector("video");
    get("Pause").textContent=(paused?"▶  ":"Ⅱ  ")+w[paused?14:13];
    get("Phase").textContent=paused?hold:phase(block.steps[pos]);
    if(paused)v.pause();else v.play().catch(()=>{v.controls=true});
  }
  function displayTime(){
    const sec=remaining/1000;
    const total=block.steps.slice(pos+1).reduce((n,s)=>n+s.sec,sec);
    get("Total").textContent=clock(total);
    get("Time").textContent=clock(sec);
    get("Progress").value=block.minutes*60-total;
    get("Ring").setAttribute("stroke-dasharray",(100*sec/block.steps[pos].sec)+" 100");
    live.classList.toggle("cdLast",sec<=3&&!paused);
  }
  function advance(skipped){
    clearInterval(timer);
    spent+=block.steps[pos].sec-(skipped?remaining/1000:0);
    if(!skipped && block.steps[pos].label===27){worked++;journey?.update(worked,totalWork);} 
    if(!skipped)beep();
    if(++pos>=block.steps.length)finish(true);else start();
  }
  function tick(){
    remaining=Math.max(0,end-performance.now());
    if(!remaining)advance(false);else displayTime();
  }
  function toggle(){
    if(!paused){remaining=Math.max(0,end-performance.now());clearInterval(timer);paused=true;}
    else {if(get("Technique"))get("Technique").open=false;dialog.scrollTop=0;paused=false;end=performance.now()+remaining;timer=setInterval(tick,125);}
    sync();displayTime();
  }
  function start(){
    paused=false;remaining=block.steps[pos].sec*1000;end=performance.now()+remaining;
    paint();timer=setInterval(tick,125);
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&dialog.open&&!paused)toggle()});
})();
