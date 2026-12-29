// Calendar spacing and dose rules below are product choices, not clinical thresholds.
const beastEngine = (() => {
  const routes = {
    titan: {name:"Project Titan",days:90,goal:36},
    core: {name:"Iron Core",days:30,goal:12},
    zero: {name:"Zero Equipment",days:60,goal:24},
    push: {name:"100 Push-ups",days:1,goal:100},
  };
  const templates = {
    titan:[
      ["leg chest row legCurl pulldown machineCalf crunch","leg chest pulldown legCurl row triceps cableCurl"],
      ["leg chest row legCurl cableLateral machineCalf cableCrunch","leg inclineBench pulldown hipThrust legCurl facePull cableCurl"],
      ["leg bench row legCurl cableLateral machineCalf cableCrunch","leg inclineBench pulldown hipThrust legCurl facePull cableCurl"]
    ],
    core:[
      ["deadbug crunch kneeSide","deadbug bird heelTap"],
      ["reverseCrunch deadbug sidePlank","reverseCrunch shoulderTap bird"],
      ["hollow reverseCrunch sidePlank","hollow plankReach bicycle"]
    ],
    zero:[
      ["squat knees towel bridge prone freeCalf deadbug","squat wideKnees towel proneCurl proneT freeCalf crunch"],
      ["pauseSquat push elbowRow oneBridge proneY freeCalf sidePlank","pauseSquat reverse towel pause ham scapPush reverseCrunch"],
      ["freeSplit slow elbowRow heelSingle pike freeCalf hollow","freeSplit halfPush towel walkout proneY freeCalf plankReach"]
    ],
  };
  // The active attempt resets at local midnight. A completed day stays earned.
  // Historical standings use the best single day, never a sum across days.
  const byCode = (list,code) => list.filter(r=>r.code===code).sort((a,b)=>a.at-b.at);
  function progress(list,code,today=progressData.today()) {
    const rows=byCode(list,code), goal=routes[code].goal;
    let score=rows.length, best=score;
    if (code==="push") {
      const daily=new Map();
      for (const row of rows) {
        if(!row.date)continue;
        const reps=row.moves.filter(m=>m.id==="push"||m.id==="pause")
          .reduce((total,m)=>total+m.sets.reduce((n,s)=>n+s.reps,0),0);
        daily.set(row.date,(daily.get(row.date)||0)+reps);
      }
      best=0;
      for(const reps of daily.values()) best=Math.min(goal,Math.max(best,reps));
      score=best===goal?goal:daily.get(today)||0;
    }
    return {rows,score,best,goal,done:score>=goal,percent:Math.min(100,Math.floor(100*score/goal))};
  }
  // Don't compress a missed week into back-to-back sessions, even when switching routes.
  function nextDay(list,today,code) {
    const dates=list.filter(r=>!(code==="push"&&r.code==="push"&&r.date===today)).map(r=>r.date).filter(d=>d<=today).sort().reverse();
    return [today, dates[0] && weeklySummary.shift(dates[0],2),dates[2] && weeklySummary.shift(dates[2],7)]
      .filter(Boolean).sort().at(-1);
  }
  function bounds(id,code,level,index) {
    if (holds.has(id)) return [10+level*5,30+level*5];
    if (code==="titan") return index<3 ? [[8,12],[8,12],[6,10]][level] : [10,15];
    if (["pike","walkout","halfPush","hollow","elbowRow","legLower"].includes(id)) return [5,10];
    if (["knees","pause","slow","reverseCrunch","freeSplit","push"].includes(id)) return [6,12];
    return [8,15];
  }
  function session(list,code,level,unit,light,today) {
    const {rows,goal,score}=progress(list,code,today);
    if(code==="push") {
      const remaining=Math.max(0,goal-score);
      const target=Math.min(remaining,[5,10,20][level]);
      const count=target?Math.ceil(remaining/target):0;
      const move={id:"push",title:exercises.push[0],cue:exercises.push[1],count,
        target,min:target,max:target,reps:String(target),rest:120,load:null,loaded:false,
        advice:"start",alternatives:[]};
      return {code,day:"Mon",name:routes.push.name,moves:[move],level,unit,
        light:false,reason:"start",week:1,n:0,minutes:count?Math.ceil(duration([move])/60):0,
        repGoal:remaining,localDay:today};
    }
    const n=rows.length, last=rows.at(-1);
    const day=n%2, week=Math.floor(n/3)+1;
    const recent=last?.moves.flatMap(m=>m.sets)||[];
    const tired=recent.length>0 && recent.filter(s=>s.effort==="hard").length>=recent.length/2;
    const gap=last && weeklySummary.shift(last.date,14)<=today;
    const planned=week%4===0 && week*3<routes[code].goal;
    const easy=!!(light||tired||gap||planned);
    const reason=gap?"gap":tired?"tired":planned?"deload":light?"light":n===0?"start":"build";
    const ids=templates[code][level][day].split(" ");
    const moves=ids.map((id,i)=>{
      const timed=holds.has(id), loaded=library.info[id].equipment>=2;
      const [min,max]=bounds(id,code,level,i), step=timed?5:1;
      const previous=rows.slice().reverse().filter(r=>r.level===level && r.unit===unit && !r.light)
        .flatMap(r=>r.moves.filter(m=>m.id===id));
      const prior=previous[0]?.sets;
      const minimum=sets=>Math.min(...sets.map(s=>s.reps));
      const allGood=sets=>sets.every(s=>["easy","steady"].includes(s.effort));
      const hard=prior?.some(s=>s.effort==="hard");
      const low=prior && minimum(prior)<min;
      const loads=prior?.map(s=>s.load)||[];
      const consistent=sets=>!loaded || sets.every(s=>s.load>0 && s.load===loads[0]);
      const top=previous.length>=2 && previous.slice(0,2).every(m=>allGood(m.sets) &&
        minimum(m.sets)>=max && consistent(m.sets));
      let target=min, advice="start";
      if (prior) {
        target=minimum(prior);
        advice="hold";
        if (hard || low) {target-=step; advice="ease";}
        else if (top && loaded) {target=min; advice="load";}
        else if (allGood(prior) && consistent(prior) && target<max) {target+=step; advice="plus";}
      }
      if (easy) {target=min;advice="light";}
      target=Math.min(max,Math.max(min,target));
      const main=code==="core"?i<2:i<4;
      let count=main && (level>0 || n>=3)?3:2;
      if (easy||hard||low) count=Math.max(1,count-1);
      const rest=(code==="titan" && i<3 ? (level===2?150:120) :
        main?90:75)+(easy||hard?30:0);
      const load=loaded && !easy && !hard && !low && consistent(prior||[]) ? loads[0]??null : null;
      const reps=target+(timed?" s":"")+(unilateral.has(id)?" / side":"");
      return {id,title:exercises[id][0],cue:exercises[id][1],reps,count,rest,load,loaded,
        advice,target,min,max,previous:prior?.at(-1),alternatives:[]};
    });
    const seconds=duration(moves)+moves.slice(0,-1).reduce((v,m)=>v+m.rest,0);
    return {code,day:day?"Wed":"Mon",name:"Session "+(day?"B":"A"),moves,level,unit,
      light:easy,reason,week,n,minutes:Math.ceil(seconds/60)};
  }
  function analyze(archive,today,span) {
    const start=weeklySummary.shift(today,1-span), prior=weeklySummary.shift(start,-span);
    const groups=Object.fromEntries(Object.keys(muscleNames).map(id=>[id,{
      direct:0, assist:0, prev:0, timed:0, days:new Set(), lifts:new Map()
    }]));
    let total=0,previous=0,intervals=0;
    for (const event of archive) {
      if (!event.date || event.date>today || event.date<prior) continue;
      const recent=event.date>=start;
      if (event.mode==="quick" && recent && event.run.counts) {
        event.run.ids.forEach((id,i)=>{
          const meta=library.info[id];
          if (!meta) return;
          const seconds=event.run.counts[i]*event.run.work;
          groups[meta.primary].timed+=seconds;
          intervals+=seconds;
        });
      }
      for (const move of event.moves) {
        const meta=library.info[move.id];
        if (!meta || !move.sets.length) continue;
        const g=groups[meta.primary], n=move.sets.length;
        if (!recent) {g.prev+=n;previous+=n;continue;}
        g.direct+=n; total+=n; g.days.add(event.date);
        for(const region of meta.secondary) if (groups[region] && region!==meta.primary) groups[region].assist+=n;
        if (!g.lifts.has(move.id)) g.lifts.set(move.id,[]);
        g.lifts.get(move.id).push(...move.sets.map(s=>({...s,date:event.date})));
      }
    }
    return {groups,start,prior,total,previous,intervals};
  }
  // Only compare performances at the same resistance in the same exercise.
  function compare(sets) {
    const measured=sets.filter(s=>s.reps>0).sort((a,b)=>b.date.localeCompare(a.date));
    for (const newest of measured) {
      const group=measured.filter(s=>s.load===newest.load && (s.load==null || s.unit===newest.unit));
      const prev=group.find(s=>s.date<newest.date);
      if (!prev || newest.date!==measured[0].date) continue;
      const best=date=>Math.max(...group.filter(s=>s.date===date).map(s=>s.reps));
      const before=group.find(s=>s.date<prev.date);
      return {...newest,earlier:before?best(before.date):null,prior:best(prev.date),latest:best(newest.date)};
    }
  }
  return {routes,progress,nextDay,session,analyze,compare};
})();
