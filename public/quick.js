// Timed intervals are logged separately from the strength plan and PRs.
const quickSession = (() => {
  const options = {
    work: [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90],
    rest: [10, 15, 20, 25, 30, 35, 40, 45, 60, 75, 90, 120],
    rounds: [1, 2, 3, 4, 5],
  };
  const defaults = () => ({ ids: [], work: 30, rest: 30, rounds: 2 });
  const limit = 10;
  function parse(raw) {
    if (!Array.isArray(raw?.ids) || raw.ids.length > limit ||
        new Set(raw.ids).size !== raw.ids.length ||
        !raw.ids.every(id => typeof id === "string" && Object.hasOwn(exercises, id)) ||
        !Object.entries(options).every(([key, values]) => values.includes(raw[key]))) return null;
    return { ids: [...raw.ids], work: raw.work, rest: raw.rest, rounds: raw.rounds };
  }
  function schedule(config) {
    const moves = [];
    for (let round = 1; round <= config.rounds; round++) {
      for (const id of config.ids) {
        const sides = unilateral.has(id) ? [1, 2] : [0];
        for (const side of sides) moves.push({ id, round, side });
      }
    }
    if (!moves.length) return [];
    const phases = [];
    for (const [index, move] of moves.entries()) {
      // A recovery always previews the upcoming movement, including the second side.
      phases.push({ ...move, index, type: index ? "rest" : "ready", sec: index ? config.rest : 5 });
      phases.push({ ...move, index, type: "work", sec: config.work });
    }
    return phases;
  }
  const total = phases => phases.reduce((sum, phase) => sum + phase.sec, 0);

  // Absolute phase deadlines avoid drifting when rendering or a timer callback is late.
  function start(phases, now) {
    if (!phases.length) throw Error("Empty quick workout");
    const counts = new Map();
    let index = 0, active = 0, skipped = 0, completed = 0, extra = 0;
    let pausedAt = null, until = now + phases[0].sec * 1000;
    const remaining = at => Math.max(0, until - (pausedAt ?? at));
    function advance(at, skip = false) {
      const phase = phases[index];
      if (!phase) return;
      if (phase.type === "work") {
        active += phase.sec * 1000 - remaining(at);
        if (skip) skipped++;
        else { completed++; counts.set(phase.id,(counts.get(phase.id)||0)+1); }
      }
      index++;
      extra = 0;
      until = at + (phases[index]?.sec || 0) * 1000;
      if (pausedAt !== null) pausedAt = at;
    }
    function update(at) {
      if (pausedAt === null) {
        while (phases[index] && at >= until) advance(until);
      }
    }
    return {
      get phase() { return phases[index]; },
      get next() { return phases[index + 1]; },
      count: id=>counts.get(id)||0,
      get result() { return { active: Math.floor(active / 1000), completed, skipped }; },
      get paused() { return pausedAt !== null; },
      get duration() { return (phases[index]?.sec || 0) + extra; },
      remaining, update,
      pause(at) {
        if (pausedAt !== null) return;
        update(at);
        pausedAt = at;
      },
      resume(at) {
        if (pausedAt === null) return;
        until += at - pausedAt;
        pausedAt = null;
      },
      skip(at) {
        if (pausedAt !== null || at >= until) return update(at);
        advance(at, true);
      },
      extend(at) {
        if (phases[index]?.type !== "rest" || extra >= 120 || !remaining(at)) return;
        extra += 15;
        until += 15000;
      }
    };
  }
  return { options, defaults, limit, parse, schedule, total, start };
})();

(() => {
  const launch = document.getElementById("quick");
  if (!launch) return;
  const w = JSON.parse(document.getElementById("quickCopy").textContent);
  const panel = document.createElement("dialog");
  panel.className = "qPanel";
  panel.setAttribute("aria-label", w.title);
  document.body.append(panel);
  const $q = selector => panel.querySelector(selector);
  const paths = {
    close: "M6 6l12 12M18 6 6 18", play: "M6 4l13 8-13 8z", check: "M4 13l5 5L20 6",
    add:"M12 5v14M5 12h14", up:"M6 14l6-6 6 6", down:"M6 10l6 6 6-6",
    clock:"M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0",
    pause:"M8 5v14M16 5v14", skip:"M5 5l11 7-11 7zM19 5v14",
    star:"M12 2l3 6.5 7 .9-5 5 1.2 7L12 18l-6.2 3.4 1.2-7-5-5 7-.9z",
  };
  const svg = name => '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>';
  const icon = (cmd, name, label, attrs = "") =>
    '<button type="button" class="qIcon" data-q="'+cmd+'" aria-label="'+label+'" title="'+label+'" '+attrs+'>'+svg(name)+'</button>';
  const favIds = () => (window.obmFavorites?.ids() || []).filter(id => Object.hasOwn(exercises,id));
  const esc = text => text.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const title = id => esc(t(exercises[id][0]));
  const clock = sec => '<bdi dir="ltr">'+liveClock(sec)+'</bdi>';
  const poster = id => '<img alt="" src="/form/'+id+'.webp?v=12" width="80" height="50" loading="lazy">';
  const caption = id => {
    const m = library.info[id];
    return '<strong>'+title(id)+'</strong><small>'+t(library.gear[m.equipment])+' · '+t(library.levels[m.level])+
      (unilateral.has(id) ? ' · '+t('Per side')+' ×2' : '')+'</small>';
  };
  const header = (text = w.title, button = "close") => '<div class="qHead"><span aria-hidden="true" class="mark"></span><h2 tabindex="-1">'+text+'</h2>'+
    icon(button,"close",attrText("Close"))+'</div>';
  const fold = str => str.toLocaleLowerCase(locale).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").replace(/[-\s]/g,"");
  const ids = Object.keys(exercises).sort((a,b)=> library.info[a].level-library.info[b].level ||
    library.info[a].equipment-library.info[b].equipment || title(a).localeCompare(title(b),locale));
  const terms = new Map(ids.map(id => [id, fold([t(exercises[id][0]),exercises[id][0],t(muscleNames[library.info[id].primary])].join(" "))]));
  const memory = new Map();
  const owner = () => "obm.quick.v1." + (memberSync.user?.id || "guest");
  let hiddenThrough, config, recents, storage, temporary, mode, tab, query, gear, muscle, level, page, previewId;
  let timer, wake, interval, lastPhase, confirming;
  function load() {
    storage = owner();
    temporary = false;
    let saved = memory.get(storage);
    try { if (!saved) saved = JSON.parse(localStorage.getItem(storage) || "null"); else temporary = true; }
    catch { temporary = true; }
    config = quickSession.parse(saved?.config) || quickSession.defaults();
    hiddenThrough = Number(saved?.hiddenThrough) || 0;
    recents = (temporary && saved?.recents || window.obmCollection?.runs() || saved?.recents || [])
      .filter(entry=>entry.at>hiddenThrough && quickSession.parse(entry)?.ids.length).slice(0,5);
  }
  const saveLabel = () => temporary ? w.temp : !memberSync.user ? w.notice :
    t(window.obmCollection?.status==="synced" ? "Synced" :
      window.obmCollection?.status==="syncing" ? "Syncing…" : "Please try again later.");
  function store() {
    memory.set(storage,{config,recents,hiddenThrough});
    try {
      const old = JSON.parse(localStorage.getItem(storage)||"null");
      const data = {config,hiddenThrough};
      if (!window.obmCollection) data.recents=recents;
      else if (old?.recents) data.recents=old.recents;
      localStorage.setItem(storage,JSON.stringify(data));
      memory.delete(storage);
      temporary = false;
    } catch { temporary = true; }
  }
  function fresh() {
    panel.scrollTop = 0;
    $q("h2")?.focus({preventScroll:true});
  }
  function stopMedia() {
    const video = $q("video");
    if (video) video.pause();
  }
  let journey, workCount;
  function cleanup() {
    journey?.close("stop");
    journey=null;
    stopMedia();
    if (timer) restSound.mute();
    clearInterval(interval);
    wake?.destroy();
    timer = wake = lastPhase = null;
    confirming = false;
  }
  function open(source) {
    if (panel.open || document.querySelector("dialog[open]")) return;
    if (memberSync.booting) return memberReady.then(()=>open(source));
    load();
    const favorites = favIds();
    tab = source === "stars" && favorites.length ? "favorites" : (config.ids.length ? "picks" : "all");
    query = gear = muscle = level = "";
    page = 0;
    editor();
    panel.showModal();
    fresh();
  }
  const close = () => {
    cleanup();
    panel.close();
    panel.replaceChildren();
    if (location.hash === "#quick") history.replaceState(null,"",location.pathname+location.search);
  };
  function filter(key, label, choices) {
    return '<select data-filter="'+key+'" aria-label="'+attrText(label)+'"><option value="">'+t(label)+'</option>'+
      Object.entries(choices).map(([k,v])=>'<option value="'+k+'">'+t(v)+'</option>').join("")+'</select>';
  }
  function clearFilters() {
    query = gear = muscle = level = "";
    page = 0;
    for (const el of panel.querySelectorAll(".qTools input,.qTools select")) el.value = "";
  }
  function editor() {
    cleanup();
    mode = "editor";
    const controls = Object.entries(quickSession.options).map(([key,values]) =>
      '<label><span>'+w[key]+'</span><select data-setting="'+key+'" aria-label="'+esc(w[key]+(key==="rounds"?"":" · "+w.seconds))+'">'+values.map(v=>
        '<option value="'+v+'" '+(v===config[key]?"selected":"")+'>'+(key==="rounds"?v+"×":liveClock(v))+'</option>').join("")+'</select></label>').join("");
    const history = recents.length ? '<details class="qRecent"><summary>'+w.history+' ('+recents.length+')</summary>'+
      recents.map((r,index)=>'<button type="button" data-q="load" data-n="'+index+'"><span><small>'+
        new Date(r.at).toLocaleDateString(locale,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})+
        ' · '+w.time+' '+clock(r.active)+'</small><strong>'+r.ids.map(title).join(" · ")+'</strong></span>'+svg("clock")+'</button>').join("")+
      '<button type="button" data-q="clearRecent">'+w.clearHistory+'</button></details>' : "";
    panel.innerHTML = header()+'<div class="qBody"><div class="qSettings">'+controls+'</div>'+
      '<p class="qHint">'+w.tip+' '+saveLabel()+'</p>'+history+
      '<div class="qTabs" role="group" aria-label="'+esc(w.choose)+'">'+["all","favorites","picks"].map(k=>
        '<button type="button" data-q="tab" data-tab="'+k+'">'+(k==="favorites"?svg("star"):"")+w[k]+' <bdi></bdi></button>').join("")+'</div>'+
      '<div class="qTools"><input type="search" maxlength="90" autocomplete="off" placeholder="'+attrText("Search exercises")+'" aria-label="'+attrText("Search exercises")+'">'+
      filter("gear","Equipment",library.gear)+filter("muscle","Muscle group",muscleNames)+filter("level","Difficulty",library.levels)+'</div>'+
      '<div class="qInfo"></div><div class="qList"></div>'+
      '<p class="qHint">'+t("Warm up for 5–10 minutes. Rest longer if needed. Stop for pain or loss of control.")+'</p></div>'+
      '<div class="qDock"><div><small>'+w.total+'</small><strong id="qTotal"></strong></div>'+
      '<button class="qPrimary" type="button" data-q="start">'+svg("play")+'<span>'+w.start+'</span></button></div>';
    $q(".qTools input").value = query;
    $q('[data-filter="gear"]').value = gear;
    $q('[data-filter="muscle"]').value = muscle;
    $q('[data-filter="level"]').value = level;
    draw();
    fresh();
  }
  function updateTotal() {
    $q(".qHint").textContent = w.tip+" "+saveLabel();
    $q("#qTotal").innerHTML = clock(quickSession.total(quickSession.schedule(config)));
    $q('[data-q="start"]').disabled = !config.ids.length;
  }
  function matches() {
    if (tab === "picks") return config.ids;
    const search = fold(query);
    const results = (tab === "favorites" ? favIds() : ids).filter(id=> terms.get(id).includes(search) &&
      (!gear || String(library.info[id].equipment) === gear) &&
      (!muscle || library.info[id].primary === muscle) && (!level || String(library.info[id].level) === level));
    if (!search) return results;
    // Keep an exact match before its easier or similarly named variations.
    const rank = id => {
      const names = [fold(t(exercises[id][0])),fold(exercises[id][0])];
      return names.includes(search) ? 0 : names.some(name=>name.startsWith(search)) ? 1 : 2;
    };
    return results.sort((a,b)=>rank(a)-rank(b));
  }
  function draw() {
    const picks = tab === "picks", all = matches(), size = 10;
    page = Math.min(Math.max(0,Math.ceil(all.length / size) - 1),Math.max(0,page));
    const full = config.ids.length >= quickSession.limit;
    const count = { all: ids.length, favorites: favIds().length, picks:config.ids.length };
    for (const btn of panel.querySelectorAll("[data-tab]")) {
      const k = btn.dataset.tab;
      btn.setAttribute("aria-pressed",String(tab===k));
      btn.querySelector("bdi").textContent = count[k];
    }
    $q(".qTools").hidden = picks;
    let action = "";
    if (picks && config.ids.length) action = '<button type="button" data-q="reset">'+w.reset+'</button>';
    if (tab==="favorites" && !full && all.some(id=>!config.ids.includes(id)))
      action = '<button type="button" data-q="batch">'+w.quickAdd+'</button>';
    $q(".qInfo").innerHTML = '<small role="status">'+(full&&!picks ? w.full : config.ids.length ?
      w.picks+' · '+config.ids.length+' / 10' : w.empty)+'</small>'+action;
    $q(".qList").innerHTML = all.slice(page*size,page*size+size).map((id,i) => {
      const n=config.ids.indexOf(id), selected=n>=0;
      const controls = picks ? icon("up","up",esc(w.up)+" · "+title(id),i===0?"disabled":"")+
        icon("down","down",esc(w.down)+" · "+title(id),i===all.length-1?"disabled":"")+
        icon("toggle","close",esc(w.remove)+" · "+title(id)) :
        icon("toggle",selected?"check":"add",esc(selected?w.remove:w.add)+" · "+title(id),
          'aria-pressed="'+selected+'"'+(full&&!selected?' disabled':''));
      return '<div class="qRow" data-id="'+id+'"><button type="button" data-q="preview" aria-label="'+esc(w.preview)+' · '+title(id)+'">'+
        '<span class="qThumb">'+poster(id)+svg("play")+'</span><span>'+caption(id)+'</span></button>'+controls+'</div>';
    }).join("") || '<p class="qBlank">'+(picks?w.empty:tab==="favorites"&&!count.favorites?w.noStars:t("No matching exercises"))+'</p>';
    if (all.length>size) $q(".qList").insertAdjacentHTML("beforeend",'<div class="qPager">'+
      '<button type="button" data-q="prev" '+(!page?'disabled':'')+'>'+t("Back")+'</button><bdi>'+(page+1)+' / '+Math.ceil(all.length/size)+'</bdi>'+
      '<button type="button" data-q="next" '+((page+1)*size>=all.length?'disabled':'')+'>'+t("Next")+'</button></div>');
    updateTotal();
  }
  function demo(id, controls=false) {
    return '<video muted playsinline loop '+(controls?'controls ':'')+'aria-label="'+title(id)+'" preload="metadata" poster="/form/'+id+'.webp?v=12" src="/form/'+id+'.mp4?v=12"></video>';
  }
  function playDemo() {
    const video = $q("video");
    if (!video || document.hidden) return;
    video.muted = true;
    video.play().catch(()=>{video.controls = true;});
  }
  let previousScroll = 0;
  function preview(id) {
    previousScroll = panel.scrollTop;
    previewId = id;
    mode = "preview";
    const selected=config.ids.includes(id);
    panel.innerHTML = header(w.preview,"edit")+'<div class="qBody"><h3>'+title(id)+'</h3>'+demo(id,true)+
      formGuide(id)+'<p>'+solo.pain+'</p></div><div class="qDock"><button type="button" data-q="edit">'+t("Back")+'</button>'+
      '<button type="button" class="qPrimary" data-q="pick" '+(!selected&&config.ids.length===quickSession.limit?'disabled':'')+'>'+
      (selected?w.remove:w.add)+'</button></div>';
    window.obmFavorites?.detail($q("video"),id,t(exercises[id][0]));
    fresh();
    if (!reducedMotion.matches) playDemo();
  }

  function backToList(id, command = "preview") {
    editor();
    panel.scrollTop = previousScroll;
    focusRow(id,command);
  }
  function focusRow(id, command) {
    const row = $q('[data-id="'+id+'"]');
    (row?.querySelector('[data-q="'+command+'"]:enabled') || row?.querySelector("button") ||
      $q('[data-tab="'+tab+'"]')).focus({preventScroll:true});
  }
  function toggle(id) {
    if (config.ids.includes(id)) config.ids = config.ids.filter(k=>k!==id);
    else if (config.ids.length < quickSession.limit) config.ids.push(id);
    store();
  }
  const sound = () => {
    const button = $q('[data-q="sound"]');
    button.setAttribute("aria-pressed",String(restSound.enabled));
    button.innerHTML = restSound.icon;
  };
  function start() {
    if (!config.ids.length) return;
    cleanup();
    mode = "timer";
    restSound.unlock();
    const phases = quickSession.schedule(config);
    timer = quickSession.start(phases,performance.now());
    workCount=phases.filter(p=>p.type==="work").length;
    journey=window.obmJourney?.();
    window.obmCount?.("qStart","anyStart");
    panel.innerHTML = '<div class="qHead"><h2 tabindex="-1"></h2>'+
      '<button type="button" class="qIcon" data-q="sound" aria-label="'+attrText("Rest sound")+'"></button>'+
      icon("close","close",attrText("Close"))+'</div>'+
      '<div class="qBody qLive"><div class="qStage" aria-live="polite"></div>'+
      '<bdi dir="ltr" class="qTimer" role="timer"></bdi><progress class="qBar" max="100" value="0"></progress>'+
      '<div class="qDemo"></div><div class="qNext"></div><div class="qDetails"></div></div>'+
      '<div class="qDock"><button class="qPrimary" type="button" data-q="pause"></button>'+
      '<button type="button" data-q="skip">'+svg("skip")+t("Skip")+'</button></div>'+
      '<div class="qExit" hidden><strong>'+w.leave+'</strong><button type="button" data-q="keep" class="qPrimary">'+w.keep+'</button>'+
      '<button type="button" data-q="stop">'+w.stop+'</button></div>';
    sound();
    wake = window.obmWake?.create();
    if (wake) $q("h2").after(wake.button);
    interval = setInterval(tick,125);
    tick();
    updatePause();
    fresh();
  }
  const moveName = phase => title(phase.id)+(phase.side ? ' <span>· '+t("Per side")+' <bdi>'+phase.side+'/2</bdi></span>' : '');
  function stage(phase) {
    const work = phase.type === "work";
    $q("h2").innerHTML = w.round+' <bdi>'+phase.round+' / '+config.rounds+'</bdi>';
    $q(".qLive").dataset.phase = phase.type;
    $q(".qStage").innerHTML = '<small>'+w[phase.type]+'</small><h3>'+(work?"":w.next+" · ")+moveName(phase)+'</h3>';
    const media = $q(".qDemo");
    if (media.dataset.id !== phase.id) {
      stopMedia();
      media.dataset.id = phase.id;
      media.innerHTML = demo(phase.id,reducedMotion.matches);
      $q(".qDetails").innerHTML = '<details><summary>'+t("Exercise and technique")+'</summary>'+formGuide(phase.id)+'</details><p class="qHint">'+solo.pain+'</p>';
      if (!reducedMotion.matches && !timer.paused) playDemo();
    }
    $q(".qNext").innerHTML = work
      ? timer.next ? '<small>'+w.next+'</small><strong>'+moveName(timer.next)+'</strong>' : '<strong>'+w.last+'</strong>'
      : phase.type === "rest" ? '<button type="button" data-q="extend">'+t("Add 15 seconds")+'</button>' : "";
    panel.scrollTop = 0;
  }
  function tick(silent=false) {
    if (!timer || confirming) return;
    const now = performance.now();
    timer.update(now);
    journey?.update(timer.result.completed,workCount);
    if (!timer.phase) return finish(silent);
    if (lastPhase !== timer.phase) {
      if (lastPhase && !silent && !timer.paused) restSound.tick(0);
      lastPhase = timer.phase;
      stage(lastPhase);
    }
    const left = timer.remaining(now);
    if (!timer.paused) restSound.tick(left);
    const time = liveClock(Math.ceil(left/1000)), clock = $q(".qTimer");
    if (clock.textContent !== time) clock.textContent = time;
    $q(".qBar").value = Math.max(0,100-left/(10*timer.duration));
  }
  function updatePause() {
    if (!timer) return;
    const paused = timer.paused;
    $q('[data-q="pause"]').innerHTML = svg(paused?"play":"pause")+t(paused?"Resume":"Pause");
    $q('[data-q="skip"]').disabled = paused;
    $q(".qLive").classList.toggle("paused",paused);
    wake?.setActive(!paused);
    if (paused) { stopMedia(); restSound.mute(); }
    else if (!reducedMotion.matches && $q("video")?.paused) playDemo();
  }
  function pause() {
    timer.pause(performance.now());
    tick(true);
    updatePause();
  }
  function resume() {
    restSound.unlock();
    timer.resume(performance.now());
    updatePause();
    tick(true);
  }
  function finish(silent) {
    const {active,completed,skipped} = timer.result;
    journey?.update(completed,workCount,true);
    journey?.close(completed?null:"stop");
    if(completed) window.obmCount?.("qFinish","anyFinish");
    const counts = config.ids.map(timer.count);
    cleanup();
    mode = "summary";
    if (!silent) restSound.tick(0);
    if (completed) {
      const at = Date.now();
      const run = {...config,ids:[...config.ids],at,active,counts,skipped,
        date:typeof progressData==="undefined" ? new Date(at).toISOString().slice(0,10) : progressData.today(new Date(at))};
      recents = [run,...recents].slice(0,5);
      if (!window.obmCollection) store();
      else if (!window.obmCollection.saveRun(run)) {
        temporary = true;
        memory.set(storage,{config,recents,hiddenThrough});
      } else temporary = false;
    }
    panel.innerHTML = header()+'<div class="qBody qSummary"><span class="mark" aria-hidden="true"></span><h3>'+
      (completed?w.done:w.skipped)+'</h3><small>'+w.time+'</small><strong>'+clock(active)+'</strong>'+
      '<p>'+w.work+' · <bdi>'+completed+' / '+(completed+skipped)+'</bdi> &nbsp; '+w.skipped+' · '+skipped+'</p>'+
      '<p class="qHint" role="status">'+(completed?saveLabel()+" · "+w.tip:"")+'</p>'+
      (completed&&!temporary?'<button class="pgView qCalendar" type="button" data-q="calendar">'+t("Workout calendar")+' ↗</button>':"")+'</div>'+
      '<div class="qDock"><button type="button" data-q="edit">'+w.edit+'</button>'+
      '<button type="button" class="qPrimary" data-q="start">'+svg("play")+w.repeat+'</button></div>';
    fresh();
  }
  let wasRunning = false;
  function requestClose() {
    if (mode === "preview") return backToList(previewId);
    if (!timer) return close();
    if (confirming) return keep();
    wasRunning = !timer.paused;
    pause();
    if (!timer) return;
    confirming = true;
    for (const el of panel.children) if (!el.matches(".qExit")) el.inert = true;
    $q(".qExit").hidden = false;
    $q('[data-q="keep"]').focus();
  }
  function keep() {
    confirming = false;
    for (const el of panel.children) el.inert = false;
    $q(".qExit").hidden = true;
    $q('[data-q="pause"]').focus({preventScroll:true});
    if (wasRunning && !document.hidden) resume();
  }
  panel.addEventListener("cancel",event=>{event.preventDefault();requestClose();});
  panel.addEventListener("input",event=>{
    if (!event.target.matches(".qTools input")) return;
    query = event.target.value;
    page = 0;
    draw();
  });
  panel.addEventListener("change",event=>{
    const target = event.target, key = target.dataset.setting;
    if (key && quickSession.options[key]?.includes(+target.value)) {
      config[key] = +target.value;
      store();
      updateTotal();
    } else if (target.matches(".qTools select")) {
      if (target.dataset.filter === "gear") gear = target.value;
      if (target.dataset.filter === "level") level = target.value;
      if (target.dataset.filter === "muscle") muscle = target.value;
      page = 0;
      draw();
    }
  });
  panel.addEventListener("click",event=>{
    const button = event.target.closest("[data-q]");
    if (!button || button.disabled) return;
    const cmd = button.dataset.q, id = button.closest("[data-id]")?.dataset.id;
    switch (cmd) {
      case "close": return requestClose();
      case "preview": return preview(id);
      case "edit": return mode === "preview" ? backToList(previewId) : editor();
      case "pick": toggle(previewId); return backToList(previewId);
      case "tab":
        tab = button.dataset.tab;
        clearFilters();
        return draw();
      case "up": case "down": {
        const i = config.ids.indexOf(id), j = i+(cmd==="up"?-1:1);
        if (i<0 || j<0 || j>=config.ids.length) return;
        [config.ids[i],config.ids[j]] = [config.ids[j],config.ids[i]];
        store(); draw(); return focusRow(id,cmd);
      }
      case "toggle": toggle(id); draw(); return focusRow(id,cmd);
      case "batch":
        config.ids = [...new Set([...config.ids,...matches()])].slice(0,quickSession.limit);
        tab = "picks";
        store(); return draw();
      case "reset":
        config.ids = [];
        tab = "all";
        clearFilters();
        store(); return draw();
      case "load":
        config = quickSession.parse(recents[+button.dataset.n]);
        tab = "picks";
        store(); return editor();
      case "clearRecent":
        if (window.confirm(w.clearHistory+"?")) {
          hiddenThrough = recents[0]?.at || Date.now();
          recents = [];
          store(); editor();
        }
        return;
      case "prev": case "next":
        page += cmd==="next"?1:-1;
        draw();
        panel.scrollTop += $q(".qTabs").getBoundingClientRect().top - $q(".qHead").getBoundingClientRect().bottom;
        return $q(".qRow button")?.focus({preventScroll:true});
      case "calendar":
        close();
        location.hash = "#progress";
        return;
      case "start": return start();
      case "pause": return timer.paused ? resume() : pause();
      case "skip": restSound.mute(); timer.skip(performance.now()); return tick(true);
      case "extend":
        timer.extend(performance.now());
        button.disabled = timer.duration >= timer.phase.sec+120;
        return tick(true);
      case "sound": restSound.toggle(); return sound();
      case "stop": return close();
      case "keep": return keep();
    }
  });
  function hide() {
    if (!panel.open) return;
    stopMedia();
    if (timer && !timer.paused) pause();
  }
  document.addEventListener("visibilitychange",()=>{
    if (document.hidden) hide();
    else if (panel.open && mode==="preview" && !reducedMotion.matches) playDemo();
  });
  window.addEventListener("pagehide",hide);
  window.addEventListener("obm:membership",()=>{
    if (panel.open && storage !== owner()) close();
  });
  window.addEventListener("obm:collection-status",()=>{
    if (!panel.open || !memberSync.user) return;
    const hint=$q(".qHint");
    if (mode==="editor") hint.textContent=w.tip+" "+saveLabel();
    if (mode==="summary" && $q(".qCalendar")) hint.textContent=saveLabel()+" · "+w.tip;
  });
  document.addEventListener("obm:favorites",()=>{
    if (panel.open && mode==="editor") draw();
  });
  launch.addEventListener("click",()=>open());
  const slot = document.querySelector("#library .favSlot");
  if (slot) {
    const button = document.createElement("button");
    button.className = "favQuick";
    button.type = "button";
    button.setAttribute("aria-haspopup","dialog");
    button.innerHTML = svg("clock")+w.title;
    button.addEventListener("click",()=>open("stars"));
    slot.append(button);
  }
  const fromLink = () => { if (location.hash === "#quick") open("stars"); };
  window.addEventListener("hashchange",fromLink);
  if (location.hash === "#quick") Promise.resolve(memberReady).then(fromLink,fromLink);
})();
