// Derive suggestions only from this account's validated local archive.
// Do not store a second copy of its log, or mutate the active training block.
const trainingAdvice = (() => {
  const stamp = day => Date.parse(day + "T00:00:00Z") / 86400000;
  const weekday = day => (stamp(day)+3)%7;
  function dated(state, today) {
    return state.archive.filter(e => e.date && e.date <= today)
      .slice().reverse().sort((a,b)=> b.date.localeCompare(a.date));
  }

  function history(events, id, today) {
    const seen = new Set(), out = [];
    for (const event of events) {
      if (stamp(today)-stamp(event.date)>28) break;
      if (seen.has(event.date)) continue;
      const move = event.moves.find(m=>m.id===id);
      if (!move) continue;
      seen.add(event.date);
      const rows = move.sets;
      const last = rows.at(-1);
      if (!last || !(last.reps>0)) break;
      // A good final set must not mask a missed target in an earlier set.
      const reps = Math.min(...rows.map(row=>row.reps ?? 0));
      const effort = rows.some(r=>r.effort==="hard") ? "hard"
        : rows.every(r=>r.effort==="easy" && r.load===last.load && r.unit===last.unit && r.reps>0)
          ? "easy" : "steady";
      out.push({id,...last,effort,reps:reps||last.reps});
      if (out.length===2) break;
    }
    return out;
  }

  function suggest(state,today) {
    if (!state || state.live || state.p.age < 18 || !state.archive?.length) return null;
    const events=dated(state,today);
    if (!events.length) return null;
    const dates=[...new Set(events.map(e=>e.date))];
    const recent=dates.filter(d=>stamp(today)-stamp(d)<28);
    const gap=stamp(today)-stamp(dates[0])>=14;
    const p={...state.p,bodyVersion:5,catalog:250,custom:null,swaps:{}};
    delete p.weekdays;
    const requested=p.days;
    // Wait for at least three weeks of observations before reducing frequency.
    if(gap) p.days=2;
    else if (stamp(today)-stamp(dates.at(-1))>=20) {
      const weeks=Math.min(4,Math.ceil((stamp(today)-stamp(dates.at(-1))+1)/7));
      p.days=Math.max(2,Math.min(requested,Math.round(recent.length/weeks)));
    }
    // Reuse a recurring weekly pattern only if it preserves recovery days.
    const counts=Array(7).fill(0);
    for (const date of recent) counts[weekday(date)]++;
    const days=counts.map((_,i)=>i).sort((a,b)=>counts[b]-counts[a])
      .slice(0,p.days).sort((a,b)=>a-b);
    if(!gap && days.every(i=>counts[i]>=2) && validWeek(days,p.days))
      p.weekdays=days;

    const difficult = date => {
      const rows=events.filter(e=>e.date===date).flatMap(e=>e.moves)
        .flatMap(m=>m.sets).filter(r=>r.effort);
      return rows.length && rows.filter(r=>r.effort==="hard").length*2>=rows.length;
    };
    const fatigue=recent.length>=2 && recent.slice(0,2).every(difficult);
    if(gap || fatigue){
      p.intensity="standard";
      p.recovery="tired";
      if(gap) {
        p.level="Returning";
        p.capacity=0;
        p.pullups=0;
      }
    }
    let plan=buildPlan(p);
    let changed=0;
    for(let i=0;i<plan.days && !gap;i++){
      const moves=plan.workouts[i].moves;
      for(let j=0;j<moves.length;j++){
        const m=moves[j];
        const past=history(events,m.id,today);
        const target=nextTarget(m,past,p,null);
        const ease=target?.kind==="ease" || (past.length===2 && past.every(r=>r.effort==="hard"));
        if(!ease && target?.kind!=="variation")continue;
        const delta= ease?-1:1;
        const alt=m.alternatives.find(id=>movementDifficulty[id]===movementDifficulty[m.id]+delta &&
          holds.has(id)===holds.has(m.id) && library.info[id].primary===library.info[m.id].primary);
        if(!alt)continue;
        const key=i+"-"+j;
        const swaps={...p.swaps,[key]:alt};
        const trial=buildPlan({...p,swaps});
        const updated=trial.workouts[i].moves;
        if(updated.length!==moves.length || updated[j]?.id!==alt ||
           updated.some((v,k)=>k!==j && v.id!==moves[k].id))continue;
        p.swaps=swaps;
        plan=trial;
        changed++;
      }
    }
    const reason=gap?"A lighter return after a break. Check your current strength before training."
      :fatigue?"Your recent sets suggest a lighter week."
      :p.days<requested?"Fewer weekly sessions to match your recent attendance."
      :"Keep your schedule and build on your recent results.";
    return {p,plan,reason,changed,days:recent.length,last:dates[0]};
  }
  return {suggest,history,dated};
})();
