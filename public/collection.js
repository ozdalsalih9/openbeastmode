// Separate from the planner snapshot: members can train without creating a plan.
// Only unacknowledged account changes persist locally. Never use the guest key
// as a fallback for a failed member write.
(() => {
  const trialKey = "obm.challenges.v1.guest";
  const marker = "obm.active.v1", guestKey = "obm.quick.v1.guest";
  const favKey = "obm.favorites.v1";
  const standalone = !document.querySelector('script[src^="/member-sync.js"]');
  const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const read = key => { try { return JSON.parse(get(key)); } catch { return null; } };
  const validId = id => typeof id==="string" && /^[a-zA-Z]{1,48}$/.test(id) &&
    !Object.hasOwn(Object.prototype,id) && id!=="prototype" &&
    (typeof exercises==="undefined" || Object.hasOwn(exercises,id));
  const empty = () => ({stars:[],runs:[],trials:[],rev:-1});
  let id = null, base = empty(), state = empty(), status = "guest", pending, pendingAgain;
  const announce = () => window.dispatchEvent(new Event("obm:collection"));
  const statusChange = next => {
    status = next;
    window.dispatchEvent(new Event("obm:collection-status"));
  };
  const active = () => id && get(marker)===id;
  const scoped = () => !!(id || get(marker));
  const prefix = uid => "obm.changes.v1."+uid+".";
  function changes(uid) {
    const start = prefix(uid);
    return Object.keys(localStorage).filter(k=>k.startsWith(start)).sort().map(key=>[key,read(key)]).filter(pair=>pair[1]);
  }
  function rebuild() {
    const stars = new Set(base.stars);
    const runs = new Map(base.runs.map(r=>[r.at,r]));
    const trials = new Map(base.trials.map(r=>[r.at,r]));
    if (active()) for (const [,op] of changes(id)) {
      for (const [key,on] of Object.entries(op.stars||{})) on ? stars.add(key) : stars.delete(key);
      for (const r of op.add||[]) runs.set(r.at,r);
      for (const at of op.remove||[]) runs.delete(at);
      for (const r of op.trials||[]) trials.set(r.at,r);
      for (const at of op.drop||[]) trials.delete(at);
    }
    state = {trials:[...trials.values()],stars:[...stars],runs:[...runs.values()].sort((a,b)=>b.at-a.at)};
    announce();
  }
  const localDay = at => {
    const d = new Date(at);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  };
  function validRuns(list) {
    if (!Array.isArray(list)) return [];
    return list.flatMap(r=>{
      if (!Number.isSafeInteger(r?.at) || r.at<=0 || r.at>=253402300800000 ||
          !Array.isArray(r.ids) || !r.ids.length || r.ids.length>10 || !r.ids.every(validId) ||
          new Set(r.ids).size!==r.ids.length || !Number.isInteger(r.active) || r.active<1 || r.active>9000 ||
          ![1,2,3,4,5].includes(r.rounds) || ![10,15,20,25,30,35,40,45,50,55,60,75,90].includes(r.work) ||
          ![10,15,20,25,30,35,40,45,60,75,90,120].includes(r.rest)) return [];
      const {at,ids,active,rounds,work,rest,counts,skipped} = r;
      const date = typeof r.date==="string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
        Number.isFinite(Date.parse(r.date)) && new Date(r.date).toISOString().startsWith(r.date+"T") ? r.date : localDay(at);
      const run = {at,ids,active,rounds,work,rest,date};
      if (Array.isArray(counts) && counts.length===ids.length && counts.every(n=>Number.isInteger(n)&&n>=0&&n<=2*rounds)
          && counts.reduce((n,v)=>n+v,0)*work<=active && counts.some(Boolean)
          && Number.isInteger(skipped) && skipped>=0 && skipped<=100)
        Object.assign(run,{counts,skipped});
      return [run];
    });
  }
  const guestRuns = () => validRuns(read(guestKey)?.recents);
  const runs = () => scoped() ? (active()?validRuns(state.runs):[]) : guestRuns();
  function queue(op) {
    if (!active()) return false;
    try {
      const key = prefix(id)+Date.now()+"."+crypto.randomUUID();
      localStorage.setItem(key,JSON.stringify(op));
      rebuild();
      return true;
    } catch { statusChange("unavailable"); return false; }
  }
  async function flush(uid) {
    if (id!==uid || !active()) return false;
    try {
      do {
        pendingAgain=false;
        const batch=changes(uid).slice(0,100);
        const controller=new AbortController();
        const abort=setTimeout(()=>controller.abort(),12000);
        let data;
        try {
          const response=await fetch("/api/account/collection",{
            method:"POST", credentials:"same-origin", redirect:"error", cache:"no-store",
            headers:{"Content-Type":"application/json","X-OBM":"1"},
            body:JSON.stringify({id:uid,rev:base.rev,changes:batch.map(p=>p[1])}),signal:controller.signal
          });
          if (response.status===401) throw new Error("expired");
          if (!response.ok) throw new Error("unavailable");
          data=await response.json();
        } finally { clearTimeout(abort); }
        if (id!==uid || !active()) return false;
        if (data.id!==uid || !Number.isSafeInteger(data.rev)) throw new Error("invalid");
        if (data.rev!==base.rev || batch.length) {
          if (!Array.isArray(data.stars) || !Array.isArray(data.runs)) throw new Error("invalid");
          base={stars:data.stars.filter(validId),runs:validRuns(data.runs),trials:cleanTrials(data.trials),rev:data.rev};
          for (const [key] of batch) localStorage.removeItem(key);
          rebuild();
        }
      } while (pendingAgain || changes(uid).length);
      statusChange("synced");
      return true;
    } catch (error) {
      if (uid===id) statusChange(error.message==="expired"?"expired":"unavailable");
      return false;
    }
  }
  function sync() {
    if (!active()) return Promise.resolve(!scoped());
    if (pending) { pendingAgain=true; return pending; }
    const uid=id;
    statusChange("syncing");
    const task=()=>flush(uid);
    const promise=navigator.locks ? navigator.locks.request(prefix(uid),task) : task();
    pending=promise.catch(()=>{ if(id===uid) statusChange("unavailable"); return false; })
      .finally(()=>{if(id===uid) pending=null;});
    return pending;
  }
  function attach(uid) {
    if (uid===id) return sync();
    if (!/^[a-f0-9]{32}$/.test(uid) || get(marker)!==uid) return Promise.resolve(false);
    id=uid;
    pending=null;
    base=empty();
    const key="obm.quick.v1."+id;
    const old=read(key);
    const add=validRuns(old?.recents);
    if (add.length && queue({add})) {
      try { localStorage.setItem(key,JSON.stringify({config:old.config})); } catch {}
    }
    rebuild();
    return sync();
  }
  function detach(deleted=false) {
    if (id) {
      try {
        localStorage.removeItem("obm.challenge.draft."+id);
        if (deleted) for (const [key] of changes(id)) localStorage.removeItem(key);
        if (!read("obm.quick.v1."+id)?.recents?.length || deleted)
          localStorage.removeItem("obm.quick.v1."+id);
      } catch {}
    }
    id=null; pending=null; base=state=empty(); statusChange("guest"); announce();
  }
  function saveRun(run, remove=false) {
    if (scoped()) {
      if (!queue(remove?{remove:[run.at]}:{add:[run]})) return false;
      void sync();
      return true;
    }
    const old=read(guestKey)||{};
    const recents=guestRuns().filter(r=>r.at!==run.at);
    if (!remove) recents.unshift(run);
    try { localStorage.setItem(guestKey,JSON.stringify({...old,recents})); }
    catch { return false; }
    announce();
    return true;
  }
  function cleanTrials(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(r=>Number.isSafeInteger(r?.at) && r.at>0 && r.at<253402300800000 &&
      typeof r.date==="string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && Number.isFinite(Date.parse(r.date)) &&
      new Date(r.date).toISOString().startsWith(r.date+"T") &&
      (r.capacity===undefined || (r.code==="push" && Number.isInteger(r.capacity) && r.capacity>=0 && r.capacity<=150)) &&
      ["titan","zero","core","push"].includes(r.code) && [0,1,2].includes(r.level) &&
      typeof r.light==="boolean" && ["kg","lb"].includes(r.unit) &&
      Number.isInteger(r.elapsed) && r.elapsed>=0 && r.elapsed<=604800 &&
      Array.isArray(r.moves) && r.moves.length && r.moves.length<=7 &&
      r.moves.every(m=>validId(m?.id) && Array.isArray(m.sets) && m.sets.length && m.sets.length<=(r.code==="push" && r.moves.length===1 && m.id==="push" ? 20 : 5) &&
        m.sets.every(s=>Number.isInteger(s?.reps) && s.reps>0 && s.reps<=1000 &&
          (s.load===null || Number.isFinite(s.load) && s.load>=0 && s.load<=2500) &&
          ["easy","steady","hard",""].includes(s.effort)))).sort((a,b)=>b.at-a.at);
  }
  const trials = () => cleanTrials(scoped() ? (active()?state.trials:[]) : read(trialKey));
  function saveTrial(run, remove=false) {
    if (scoped()) {
      if (!queue(remove?{drop:[run.at]}:{trials:[run]})) return false;
      void sync();
      return true;
    }
    const list=trials().filter(r=>r.at!==run.at);
    if (!remove) list.unshift(run);
    try { localStorage.setItem(trialKey,JSON.stringify(list)); }
    catch { return false; }
    announce();
    return true;
  }
  function guestData() {
    const guest=read(favKey);
    const stars=Array.isArray(guest)?guest.filter(validId):[];
    return {stars,add:guestRuns(),trials:cleanTrials(read(trialKey))};
  }
  async function transfer() {
    const raw=get(guestKey), bookmarks=get(favKey);
    const original=get(trialKey), {stars,add,trials}=guestData();
    if (!active() || !queue({stars:Object.fromEntries(stars.map(k=>[k,true])),add,trials}) || !await sync())
      throw {code:"unavailable"};
    if (get(trialKey)===original && trials.length) localStorage.removeItem(trialKey);
    if (get(guestKey)===raw && add.length) localStorage.removeItem(guestKey);
    if (get(favKey)===bookmarks && stars.length) localStorage.removeItem(favKey);
    announce();
  }
  function archive(plan) {
    const challenges=trials().map(trial=>({
      mode:"live",id:"challenge-"+trial.at,track:trial.code==="titan"?"Gym":"Bodyweight",
      trial,date:trial.date,elapsed:trial.elapsed,moves:trial.moves.map(m=>({
        id:m.id, sets:m.sets.map(set=>({...set,unit:trial.unit}))
      }))
    }));
    return [...(plan?.archive||[]),...challenges,...runs().map(run=>({
      mode:"quick",id:"quick-"+run.at,date:run.date,elapsed:run.active,moves:[],run
    }))];
  }
  window.obmCollection={
    attach,detach,sync,archive,saveRun,runs,transfer,guestData,trials,saveTrial,
    hasPending:()=>!!active() && changes(id).length>0,
    get status(){return status;},
    get member(){return scoped();},
    stars:()=>active()?state.stars:[],
    star(key,on) {
      if (!queue({stars:{[key]:on}})) return false;
      void sync();
      return true;
    }
  };
  window.addEventListener("online",()=>sync());
  document.addEventListener("visibilitychange",()=>{if(!document.hidden) void sync();});
  window.addEventListener("pageshow",event=>{if(event.persisted){
    if (get(marker)!==id) location.reload(); else void sync();
  }});
  window.addEventListener("storage",event=>{
    if (event.key===marker || event.key===null) {
      if (standalone && get(marker)!==id) location.reload();
    } else if (active() && event.key.startsWith(prefix(id))) {
      rebuild();
      void sync();
    }
  });
  if (standalone && get(marker)) {
    const uid=get(marker);
    attach(uid).then(()=>{
      if (status==="expired" && get(marker)===uid) {
        localStorage.removeItem(marker);
        detach();
      }
    });
  }
})();
