// Both entry points read the same logged sessions as the calendar.
const beastUI = (() => {
  const words=JSON.parse(document.getElementById("beastCopy").textContent);
  const engine=beastEngine, shelf=window.obmCollection;
  const {routes}=engine;
  const quick=JSON.parse(document.getElementById("quickCopy").textContent);
  const today=()=>progressData.today();
  const dateText=day=>new Intl.DateTimeFormat(locale,{calendar:"gregory",day:"numeric",month:"short"}).format(new Date(day+"T12:00:00"));
  const days=n=>new Intl.NumberFormat(locale,{style:"unit",unit:"day",unitDisplay:"long"}).format(n);
  const signed=n=>n>0?"+"+n:String(n);
  const stat=(label,value)=>'<div><bdi>'+value+'</bdi><small>'+label+'</small></div>';
  const metric=(label,value)=>'<span>'+label+' <bdi>'+value+'</bdi></span>';
  const title=(id)=>t(exercises[id][0]);
  const setsOf=r=>r.moves.reduce((n,m)=>n+m.sets.length,0);
  const unitLabel=id=>t(holds.has(id)?"Seconds":"Reps");
  const icons={
    titan:"M4 6v12M8 4v16M16 4v16M20 6v12M2 12h2m4 0h8m4 0h2",
    core:"M12 2l8 3v6c0 6-5 9-8 11-3-2-8-5-8-11V5zM9 9h6m-6 4h6M12 7v10",
    zero:"M4 6l16 12M20 6 4 18M2 9l5-6m10 0 5 6M2 15l5 6m10 0 5-6",
    push:"M13 2 3 14h8l-1 8 11-13h-9z",
    fire:"M13 2c1 6-5 7-3 11-3-1-3-4-3-4-8 10 3 16 9 12s5-11 1-14c0 3-2 4-2 4s2-6-2-9Z",
    next:"M5 12h14m-6-6 6 6-6 6",close:"M6 6l12 12M18 6 6 18",pause:"M8 5v14M16 5v14",play:"M6 5l12 7-12 7z",done:"M4 12l5 5L20 6"
  };
  const icon=key=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8" aria-hidden="true"><path d="'+icons[key]+'"/></svg>';
  function analytics(root,records,plan) {
    let span=7, group="";
    function render() {
      const {groups,start,total,previous,intervals}=engine.analyze(records,today(),span);
      const sorted=Object.keys(groups).sort((a,b)=>groups[b].direct-groups[a].direct || groups[b].timed-groups[a].timed);
      if (!group) group=sorted[0];
      root.innerHTML=`<div class="baPanel"><h3>${words.analytics}</h3>
        <div class="baRange">${[7,28,90].map(n=>'<button type="button" data-span="'+n+'" aria-pressed="'+(n===span)+'">'+days(n)+'</button>').join("")}</div>
        <div class="baPeriod">${dateText(start)} – ${dateText(today())}</div>
        <div class="bcStats">${stat(words.direct,total)}${stat(words.previous,previous)}${stat(quick.title,liveClock(intervals))}</div>
        <p>${words.note}</p>
        ${!total && !intervals?'<div class="baBlank">'+t("No set details recorded.")+' <a href="#challenges">Beast Challenges</a></div>':""}
        <section class="baMap"></section><div class="baDetail" aria-live="polite"></div>
        <p>${words.previous} · ${dateText(weeklySummary.shift(start,-span))} – ${dateText(weeklySummary.shift(start,-1))}</p>
        <div class="baBreakdown"></div></div>`;
      const detail=root.querySelector(".baDetail");
      function select(key,scroll=false) {
        group=key || sorted[0];
        map.select(group);
        const data=groups[group];
        const ordered=[...data.lifts].sort((a,b)=>b[1].length-a[1].length);
        detail.innerHTML=`<h4>${t(muscleNames[group])} <bdi>${signed(data.direct-data.prev)}</bdi></h4>
          <div class="bcStats">${stat(words.direct,data.direct)}${stat(words.assist,data.assist)}${stat(t("Training days"),data.days.size)}</div>
          <p>${quick.title} · ${liveClock(data.timed)} &nbsp; ${words.previous} · ${data.prev}</p>
          <p>${data.days.size?t("Last time")+" · "+dateText([...data.days].sort().at(-1)):t("No set details recorded.")}</p>`+
          ordered.map(([id,sets])=>{
            const best=engine.compare(sets.filter(s=>library.info[id].equipment<2 || s.load>0));
            const trend=best ? '<small>'+t("Best")+' · '+(best.load!=null?best.load+' '+best.unit+" · ":"")+unitLabel(id)+' <bdi>'+(best.earlier!=null?best.earlier+" → ":"")+best.prior+' → '+best.latest+'</bdi></small>' : "";
            return '<div class="baMove"><img width="60" height="38" alt="" loading="lazy" src="/form/'+id+'.webp?v=12"><div><b>'+title(id)+'</b>'+trend+'</div><bdi>'+sets.length+'</bdi></div>';
          }).join("")+
          '<button class="baFind" type="button">'+t("Exercises by muscle group")+'</button>';
        for(const b of root.querySelectorAll("[data-muscle]")) b.setAttribute("aria-pressed",String(b.dataset.muscle===group));
        detail.querySelector(".baFind").onclick=()=>{
          const lib=document.querySelector("#library [name=region]");
          if (!lib) {location.href=(locale==="en"?"/":"/"+locale+"/")+"#library";return;}
          const box=root.closest("dialog");
          box.close();
          if(dialog.open) dialog.close();
          lib.form.reset();
          requestAnimationFrame(()=>{
            lib.value=group;
            lib.dispatchEvent(new Event("change",{bubbles:true}));
            lib.form.scrollIntoView({block:"start"});
            lib.focus({preventScroll:true});
          });
        };
        if(scroll) detail.scrollIntoView({block:"center",behavior:reducedMotion.matches?"instant":"smooth"});
      }
      const counts=Object.fromEntries(sorted.map(k=>[k,groups[k].direct]));
      const map=mountAnatomy(root.querySelector(".baMap"),{counts,gender:plan?.p.gender,selected:group,
        countLabel:words.direct,onChange:key=>select(key,true)});
      const max=Math.max(1,...Object.values(counts));
      root.querySelector(".baBreakdown").innerHTML=sorted.map(k=>
        '<button type="button" data-muscle="'+k+'"><span>'+t(muscleNames[k])+'</span><progress max="'+max+'" value="'+counts[k]+'"></progress><bdi>'+counts[k]+'</bdi><bdi>'+signed(counts[k]-groups[k].prev)+'</bdi></button>').join("");
      for (const b of root.querySelectorAll("[data-span]")) b.onclick=()=>{span=Number(b.dataset.span); render();};
      for (const b of root.querySelectorAll("[data-muscle]")) b.onclick=()=>select(b.dataset.muscle,true);
      select(group);
    }
    render();
  }
  // Rising embers.
  function flames(canvas,button) {
    const ctx=canvas.getContext("2d");
    if (!ctx) {button.hidden=true;return;}
    canvas.width=800;canvas.height=260;
    const sparks=Array.from({length:62},()=>[Math.random(),Math.random(),.3+Math.random(),.4+Math.random()*1.6]);
    let enabled=!reducedMotion.matches, visible=false, frame, last=0;
    function draw(ms){
      frame=requestAnimationFrame(draw);
      if(ms-last<40)return;
      last=ms;
      const time=ms*.001;
      ctx.clearRect(0,0,800,260);
      for(const [a,b,s,r] of sparks) {
        const y=(time*.19*s+b)%1;
        ctx.fillStyle=s>.8?"#ffb143":"#ff4c17";
        ctx.globalAlpha=Math.sin(Math.PI*y)*.9;
        ctx.beginPath();ctx.ellipse(a*800+28*Math.sin(y*5+a*19),260-260*y,r*.65,r*1.6,.7,0,2*Math.PI);ctx.fill();
      }
    }
    function sync(){
      cancelAnimationFrame(frame);
      button.innerHTML=icon(enabled?"pause":"play");
      button.setAttribute("aria-label",t(enabled?"Pause":"Play"));
      if(visible && enabled && !document.hidden) frame=requestAnimationFrame(draw);
      else ctx.clearRect(0,0,800,260);
    }
    button.onclick=()=>{enabled=!enabled;sync();};
    reducedMotion.addEventListener("change",()=>{enabled=!reducedMotion.matches;sync();});
    document.addEventListener("visibilitychange",sync);
    new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();}).observe(canvas);
    sync();
  }
  const home=document.getElementById("bcChoices");
  const badges=typeof beastBadges==="undefined" ? null : beastBadges;
  const trophyCase=document.createElement("div");
  trophyCase.className="bdShelf";
  const draftKey=()=>"obm.challenge.draft."+(memberSync.user?.id||"guest");
  function getDraft(){
    try{
      const d=JSON.parse(localStorage.getItem(draftKey()));
      if(d?.code==="push" && (d.day!==today() || d.daily!==1))return null;
      return d && Object.hasOwn(routes,d.code) && [0,1,2].includes(d.level) && ["kg","lb"].includes(d.unit) &&
        typeof d.light==="boolean" && progressData.isDate(d.day) && d.live ? d:null;
    }catch{return null;}
  }
  const scoreLabel=(code,p)=>'<bdi>'+p.score+' / '+p.goal+'</bdi> '+t(code==="push"?"Clean reps":"Workouts");
  function drawCards(){
    if(!home)return;
    const records=shelf.trials(), draft=getDraft();
    if(badges)trophyCase.innerHTML=badges.ribbon(records);
    home.innerHTML=Object.entries(routes).map(([code,route],i)=>{
      const p=engine.progress(records,code);
      const label=code==="push"?days(1):"≈ "+days(route.days);
      if(code==="push" && draft?.code===code && Array.isArray(draft.live.entries) && !p.done){
        const logged=draft.live.entries.reduce((n,e)=>n+(Number.isInteger(e?.reps)?e.reps:0),0);
        p.score=Math.min(p.goal,p.score+logged);
        p.percent=p.score;
      }
      const status=draft?.code===code?t("Resume")+(code==="push"?" · "+p.score+"/100":""):p.done?words.done:p.score?scoreLabel(code,p):label;
      return `<button type="button" aria-haspopup="dialog" class="bcCard" data-route="${code}">
        <span class="bcTop"><span class="bcGlyph">${icon(p.done?"done":code)}</span><small>0${i+1}</small></span>
        <strong>${route.name}</strong><span class="bcDesc">${words[code]}</span>
        <span class="bcBottom"><span>${status}</span>${icon("next")}</span>
        <progress value="${p.percent}" max="100"></progress></button>`;
    }).join("");
  }
  const safeTip=t("Warm up for 5–10 minutes. Rest longer if needed. Stop for pain or loss of control.");
  const panel=document.createElement("dialog");
  panel.className="qPanel bcPanel";
  panel.setAttribute("aria-label","Beast Challenges");
  function find(s){return panel.querySelector(s);}
  const header=(code)=>'<div class="qHead">'+claw+'<h2 tabindex="-1">'+routes[code].name+'</h2><button class="qIcon" data-b="close" aria-label="'+attrText("Close")+'">'+icon("close")+'</button></div>';
  let code,level,unit,light,session,draft,history,day;
  const policy=()=>'<details class="bcRules"><summary>'+t("How to progress")+'</summary><p>'+words.rule+'</p><p>'+words.spacing+'</p>'+
    '<small>'+words.research+'</small><div class="bcLinks">'+[["ACSM 2026",41843416],["ACSM 2009",19204579],["Robinson 2024",38970765],["Singer 2024",39205815]].map(([name,id])=>'<a href="https://pubmed.ncbi.nlm.nih.gov/'+id+'/" rel="noopener noreferrer" target="_blank">'+name+' ↗</a>').join("")+'</div></details>';
  function show(){
    if(!panel.open) panel.showModal();
    panel.scrollTop=0;
    find("h2").focus({preventScroll:true});
  }
  function close(){panel.close();panel.replaceChildren();}
  let rival=null;
  function open(key, match=null) {
    if(memberSync.booting){memberReady.then(()=>open(key,match));return;}
    if(dialog.open || panel.open || !Object.hasOwn(routes,key))return;
    const p=readSave()?.p;
    day=today();
    draft=getDraft();
    history=shelf.trials();
    code=draft?.code||key;
    rival=code===key ? match : null;
    const prev=history.find(r=>r.code===code);
    level=draft?.level??prev?.level??(p?.level==="Advanced"&&p.age<65?2:p?.level==="Regular"&&p.age<65?1:0);
    unit=draft?.unit||prev?.unit||p?.unit||"kg";
    light=draft?.light||false;
    render();
    show();
  }
  function optionRow(key,options,value){
    return '<div class="bcSelect">'+options.map((label,i)=>'<button type="button" data-b="'+key+'" data-i="'+i+'" aria-pressed="'+(value===i)+'">'+label+'</button>').join("")+'</div>';
  }
  function splitLabel(total,size) {
    const full=Math.floor(total/size), extra=total%size;
    return !full?"1 × "+total:full+" × "+size+(extra?" + "+extra:"");
  }
  function planRow(m,i) {
    const range=m.min+(m.min===m.max?"":'–'+m.max)+(holds.has(m.id)?" s":"");
    return `<details class="bcRow"><summary><img loading="lazy" alt="" width="72" height="45" src="/form/${m.id}.webp?v=12">
        <span><strong>${t(m.title)}</strong><small>${t("Rest")} ${m.rest}s${m.advice==="start"?"":" · "+words[m.advice]}</small></span>
        <bdi>${code==="push"?splitLabel(session.repGoal,m.target):m.count+" × "+repText(m.reps)}</bdi></summary>
        <p>${t("Next target")} · ${range}${m.load?" · "+m.load+" "+unit:""}</p>
        <video preload="none" muted loop playsinline controls poster="/form/${m.id}.webp?v=12" src="/form/${m.id}.mp4?v=12"></video>
        ${formGuide(m.id)}${code==="push"?"":simplerPreview(m,false)}</details>`;
  }
  function render() {
    const p=engine.progress(history,code,day), route=routes[code];
    const daily=code==="push";
    const next=engine.nextDay(history,day,code);
    const locked=next>day && !draft;
    const base=readSave()?.p;
    const underage=base?.age<18;
    session=engine.session(history,code,level,unit,light,draft?.day||day);
    if(daily && draft && !p.done){
      const state={p:{unit,days:1},step:0};
      if(liveSession.valid(draft.live,state,session)){
        p.score=Math.min(p.goal,p.score+liveSession.stats(draft.live,session).reps);
        p.percent=p.score;
      } else {
        draft=null;
        return render();
      }
    }
    const {moves,n,week,reason,minutes}=session;
    const splits=daily?[...new Set([5,10,20].map(n=>splitLabel(session.repGoal,n)))]:[];
    const selectLevel=optionRow("level",library.levels.map(t),level);
    const selectUnit=code==="titan"?optionRow("unit",["kg","lb"],Number(unit==="lb")):"";
    const switchLight=optionRow("light",[words.ready,words.light],Number(light));
    const rail=Array.from({length:Math.min(12,route.goal)},(_,i)=>'<i class="'+(p.percent>=(i+1)*100/12?"bcHot":"")+'"></i>').join("");
    const started=draft || p.rows.length>0;
    const stage=p.done ? words.done : draft?t("Resume workout"):daily?"":words[reason];
    const cta=draft?t("Resume workout"):t("Start workout");
    const controls=locked||underage ? '<div class="bcWait">'+(underage?t("Qualified adult supervision required. Use light or no resistance. Avoid heavy attempts and failure.")+" · 18+":t("Rest")+" · "+t("Next workout")+" · "+dateText(next))+'</div>':
      `<label class="bcCheck"><input type="checkbox" id="bcReady"><span>${words.adult}</span></label><button type="button" class="qPrimary" data-b="start" disabled>${cta}</button>`;
    panel.innerHTML=header(code)+`<div class="qBody">
      <div class="bcBanner"><span>${daily?days(1)+" · ":"≈ "+days(route.days)+" · "}${code==="titan"?t("Gym"):library.info[moves[0].id].equipment===1?t("Stable support"):t("Bodyweight")}</span>
        <h3>${words[code]}</h3><b>${scoreLabel(code,p)}</b><div class="bcRail">${rail}</div></div>
      ${code==="push"&&!p.done?'<p class="pushRule">'+words.pushRule+' <strong>'+words.remaining+' · '+Math.max(0,p.goal-p.score)+'</strong></p>':""}
      ${rival&&!p.done?'<div class="vsNotice"><strong>'+words.live+' · '+rival.alias+'</strong><p>'+words.liveHint+'</p></div>':""}
      ${badges?.reward(code,p)||""}
      ${!rival&&typeof beastSocial!=="undefined"&&beastSocial?'<button class="vsInvite" data-b="invite">'+progressTools.art.share+words.friends+'</button>':""}
      ${p.done?'<h3 class="bcStage">'+icon("done")+words.done+'</h3>':
      `<div class="bcStats">${daily?stat(t("Reps"),p.goal-p.score):stat(t("Session"),n+1)}${stat(t("Sets"),moves.reduce((s,m)=>s+m.count,0)-(draft?.live.entries?.length||0))}${stat(t("min"),"~"+minutes)}</div>
      ${draft?'<p>'+t("Sets completed")+' · '+(Array.isArray(draft.live.entries)?draft.live.entries.length:0)+'</p><button type="button" class="bcDelete" data-b="drop">'+t("Discard workout")+'</button>':
        '<h4>'+(daily?t("Sets"):t("Difficulty"))+'</h4>'+(daily?optionRow("level",splits,Math.min(level,splits.length-1)):selectLevel+selectUnit+'<h4>'+t("How recovered do you feel?")+'</h4>'+switchLight)}
      ${stage?'<h3 class="bcStage">'+icon("fire")+stage+'</h3>':""}
      <p class="bcCoach">${daily?"":t("Week")+" "+week+" · "+dayCount(3)+" · "}${t("Leave 2–3 clean reps in reserve.")}</p>
      <div class="bcMoves">${moves.map(planRow).join("")}</div>
      ${daily?"":"<p>"+words.spacing+"</p>"}<p>${safeTip}</p>${daily?"":policy()}`}
      ${started?'<button class="bcLink" type="button" data-b="calendar">'+t("Workout calendar")+'</button>':""}
      <div class="bcError" role="alert"></div></div>
      <div class="qDock bcDock">${p.done?'<button type="button" data-b="analytics" class="qPrimary">'+words.analytics+'</button>':controls}</div>`;
    if(find("#bcReady")) find("#bcReady").onchange=e=>find('[data-b="start"]').disabled=!e.target.checked;
    panel.querySelectorAll(".bcRow").forEach(row=>row.ontoggle=()=>{
      const v=row.querySelector("video");
      if(!row.open)v.pause();
      else if(!reducedMotion.matches)v.play().catch(()=>{});
    });
  }
  function launch(){
    if(!find("#bcReady")?.checked || readSave()?.p.age<18)return;
    if(day!==today() || (!draft && engine.nextDay(shelf.trials(),today(),code)>today())) {
      draft=getDraft();
      day=today(); history=shelf.trials();render();return;
    }
    const workout=session;
    const key=draftKey();
    const state={p:{age:readSave()?.p.age||18,unit,days:1,track:code==="titan"?"Gym":"Bodyweight"},step:0,log:[]};
    if(draft) {
      if(!liveSession.valid(draft.live,state,workout)) {
        find(".bcError").textContent=t("Your saved workout changed. Reopen the plan.");
        return;
      }
      state.live=draft.live;
    }
    const meta={code,level,unit,light,day:draft?.day||day,...(code==="push"?{daily:1}:{})};
    let stamp;
    try {stamp=localStorage.getItem(key);} catch {
      find(".bcError").textContent=t("Please try again later.");
      find(".bcError").scrollIntoView({block:"center"});return;
    }
    function persist(){
      try{
        if(key!==draftKey() || localStorage.getItem(key)!==stamp) return false;
        const raw=JSON.stringify({...meta,live:state.live});
        localStorage.setItem(key,raw);
        stamp=raw;
        return true;
      }catch{return false;}
    }
    function clear(){
      if(localStorage.getItem(key)===stamp) localStorage.removeItem(key);
      drawCards();
    }
    function leave(saved,result) {
      dialog.close();
      if(result==="expired"){clear();open(code,rival);return;}
      if(result==="paused"){drawCards();return;}
      if(!result){clear();return;}
      const report=result.report;
      const at=state.live.finishedAt;
      const record={at,code,level,unit,light:workout.light,date:progressData.today(new Date(at)),elapsed:report.elapsed,
        moves:workout.moves.map(m=>({id:m.id,sets:report.sets.filter(s=>s.id===m.id)
          .map(({reps,load,effort})=>({reps,load,effort}))}))};
      if(key!==draftKey() || !shelf.saveTrial(record)){
        drawCards();
        alert(t("Please try again later."));
        return;
      }
      window.obmCount?.("bFinish","anyFinish");
      clear();
      const all=shelf.trials();
      const p=engine.progress(all,code);
      panel.innerHTML=header(code)+'<div class="qBody bcFinish"><div class="bcBanner"><span>BEAST CHALLENGES</span><h3>'+
        (p.done?words.done:t("Workout complete"))+'</h3>'+'<b>'+scoreLabel(code,p)+'</b>'+
        '<progress value="'+p.percent+'" max="100"></progress></div>'+
        (badges?.reward(code,p,p.done)||"")+
        '<div class="bcStats">'+stat(t("Sets completed"),setsOf(record))+stat(t("Logged time"),liveClock(record.elapsed))+stat(t("Progress"),p.percent+"%")+'</div>'+
        (p.done||code==="push"?"":'<p>'+t("Next workout")+" · "+dateText(engine.nextDay(all,today()))+'</p>')+
        (code==="push"?(p.done?"":'<button type="button" class="bcLink" data-b="more">'+t("Continue workout")+" · "+words.remaining+" "+(p.goal-p.score)+'</button>'):'<p>'+words.spacing+'</p>')+'<p id="bcSave" role="status"></p><button class="bcLink" data-b="calendar">'+t("Workout calendar")+'</button></div>'+
        '<div class="qDock"><button class="qPrimary" data-b="analytics">'+words.analytics+'</button></div>';
      updateStatus();
      show();
    }
    close();
    mountWorkout(state,workout,true,persist,leave,{
      title:code==="push"?words.push:routes[code].name+" · "+t("Session")+" "+(workout.n+1),
      expires:code==="push"?()=>meta.day!==today():null,
      duel:rival?beastSocial.session(rival,workout.code):null,
      tip:m=>code==="push"?t("Leave 2–3 clean reps in reserve."):words[m.advice]
    });
  }
  function updateStatus(){
    if(find("#bcSave")) find("#bcSave").textContent=shelf.member ?
      t(shelf.status==="synced"?"Synced":shelf.status==="syncing"?"Syncing…":"Please try again later.") : quick.notice;
  }
  function init(){
    if(!home)return;
    document.body.append(panel);
    if(badges)home.after(trophyCase);
    trophyCase.onclick=e=>{
      const button=e.target.closest("button");
      if(button?.dataset.open) open(button.dataset.open);
      if(button?.dataset.story) beastBadges.preview(button.dataset.story);
    };
    drawCards();
    let lastDay=today();
    const refreshDay=()=>{
      if(lastDay===today())return;
      lastDay=today();
      drawCards();
      if(panel.open && code==="push" && !find("#bcSave")){
        day=lastDay;draft=getDraft();history=shelf.trials();render();
      }
    };
    const midnight=()=>{
      const next=new Date();next.setHours(24,0,0,0);
      setTimeout(()=>{refreshDay();midnight();},Math.max(1000,next-Date.now()+50));
    };
    midnight();
    document.addEventListener("visibilitychange",refreshDay);
    window.addEventListener("obm:collection",drawCards);
    window.addEventListener("obm:collection-status",updateStatus);
    window.addEventListener("obm:membership",drawCards);
    home.onclick=e=>{
      const button=e.target.closest("[data-route]");
      if(button)open(button.dataset.route);
    };
    panel.addEventListener("close",()=>{if(!panel.open)panel.replaceChildren();});
    panel.onclick=e=>{
      const story=e.target.closest("[data-story]");
      if(story)return beastBadges.preview(story.dataset.story);
      const button=e.target.closest("[data-b]");
      if(!button || button.disabled)return;
      const k=button.dataset.b, i=Number(button.dataset.i);
      if(k==="close")return close();
      if(k==="invite")return beastSocial.open("list",code);
      if(k==="start")return launch();
      if(k==="more"){close();open("push",rival);return;}
      if(k==="drop"){
        if(!confirm(t("Discard this workout? Your logged sets for this session will be removed.")))return;
        localStorage.removeItem(draftKey());draft=null;day=today();drawCards();
      }
      if(k==="calendar"||k==="analytics"){
        close();
        location.hash=k==="calendar"?"#progress":"#muscles";
        return;
      }
      if(k==="unit")unit=i?"lb":"kg";
      if(k==="level")level=i;
      if(k==="light")light=!!i;
      const y=panel.scrollTop;
      render();panel.scrollTop=y;
      find('[data-b="'+k+'"][aria-pressed=true]')?.focus({preventScroll:true});
    };
    flames(document.querySelector(".bcHero canvas"),document.getElementById("bcMotion"));
  }
  init();
  return {analytics,words,open};
})();
