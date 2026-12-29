const assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm");
const e=vm.runInNewContext(["plan","anatomy","library","progress-data","weekly","session","beast-engine"]
 .map(k=>fs.readFileSync("public/"+k+".js","utf8")).join("\n")+";({...beastEngine,exercises,liveSession,library,weeklySummary,progressData})",
 {document:{querySelector:()=>null,querySelectorAll:()=>[]}});
const text=require("../scripts/beast-copy.json");
assert.deepEqual(Object.keys(text).sort(),Object.keys(require("../scripts/pages.json")).sort());
for(const row of Object.values(text)){
  assert.deepEqual(Object.keys(row),Object.keys(text.en));
  for(const s of Object.values(row))assert.equal(typeof s==="string" && !!s.trim(),true);
}
const now="2026-09-12",shift=e.weeklySummary.shift;
const record=(session,date,effort="steady",top=false)=>({
 code:session.code,level:session.level,unit:session.unit,light:session.light,date,
 at:Date.parse(date),moves:session.moves.map(m=>({id:m.id,sets:Array.from({length:m.count},()=>({
   reps:top?m.max:m.target,load:m.loaded?15:null,effort
 }))}))
});
let scenarios=0;
for(const code of Object.keys(e.routes)){
 if(code==="push")continue;
 for(const level of [0,1,2])for(const unit of ["kg","lb"])for(const light of [false,true]){
  const rows=[];
  for(let n=0;n<e.routes[code].goal;n++){
   const day=shift(now,Math.floor(n/3)*7+(n%3)*2);
   assert.equal(e.nextDay(rows,day),day);
   const session=e.session(rows,code,level,unit,light,day);
   const {moves}=session;
   assert.equal(new Set(moves.map(m=>m.id)).size,moves.length);
   assert(moves.length>=3 && moves.length<=7);
   const state={p:{unit,days:1},step:0},d=e.liveSession.create(state,session);
   for(const m of moves) {
     assert(e.exercises[m.id] && m.count>=1 && m.count<=4 && m.rest>=75);
     const meta=e.library.info[m.id];
     assert(meta.level<=level,code+" "+level+" "+m.id);
     if (code!=="titan") assert.equal(meta.equipment,0);
     assert(m.target>=m.min && m.target<=m.max);
     for(let j=0;j<m.count;j++){
       e.liveSession.skipRest(d);
       assert(e.liveSession.record(d,session,{reps:m.target,load:m.load,effort:"steady"}));
     }
   }
   assert(e.liveSession.history(d,session,state.p));
   rows.unshift(record(session,day));
   scenarios++;
   if(e.progress(rows,code).done)break;
  }
  assert(e.progress(rows,code).done);
 }
}
const routine=(rows=[])=>e.session(rows,"titan",1,"kg",false,now);
const a=routine(),one=record(a,shift(now,-2));
assert.equal(routine([one]).moves[0].target,a.moves[0].target+1);
assert(routine([record(a,shift(now,-2),"hard")]).light);
assert(routine([record(a,shift(now,-16))]).light);
assert.equal(routine([record(a,shift(now,-2),"easy",true),record(a,shift(now,-4),"steady",true)]).moves[0].advice,"load");
assert.equal(e.nextDay([one],shift(now,-1)),now);
assert.equal(e.nextDay([{date:shift(now,-2)},{date:shift(now,-4)},{date:shift(now,-6)}],now),shift(now,1));
const trial=(date,reps,id="push")=>({code:"push",date,at:Date.parse(date),moves:[{id,sets:[{reps}]}]});
const day2=shift(now,1);
const split=[trial(now,60),trial(day2,40)];
assert.equal(e.progress(split,"push",day2).score,40);
assert.equal(e.progress(split,"push",day2).best,60);
assert.equal(e.progress(split,"push",day2).done,false);
assert.equal(e.progress(split,"push",shift(now,2)).score,0);
assert.equal(e.progress([trial(now,60),trial(now,40,"pause")],"push",day2).done,true);
for(const id of ["wall","knees","incline","prone"])assert.equal(e.progress([trial(now,100,id)],"push",now).score,0);
assert.equal(e.nextDay([trial(now,25)],now,"push"),now);
assert.equal(e.nextDay([trial(now,25)],now,"core"),shift(now,2));
assert.equal(e.session([trial(now,60)],"push",1,"kg",false,now).repGoal,40);
for(const level of [0,1,2]){
 const s=e.session([],"push",level,"kg",false,now), m=s.moves[0];
 assert.equal(s.moves.length,1);
 assert.equal(m.id,"push");
 assert.equal(m.count*m.target,100);
 const state={p:{unit:"kg",days:1},step:0},live=e.liveSession;
 const draft=live.create(state,s);
 for(let i=0;i<4;i++){
   live.skipRest(draft);
   assert(live.record(draft,s,{reps:25}));
   assert(live.valid(draft,state,s));
   assert(!live.valid(draft,state,e.session([],"push",level,"kg",false,day2)));
 }
 assert(draft.complete);
 assert.equal(live.stats(draft,s).totalSets,4);
 assert.equal(live.history(draft,s,state.p).reps,25);
 assert(live.undo(draft,s));
 assert(!draft.complete);
 assert(live.record(draft,s,{reps:24}));
 assert(!draft.complete);
 live.skipRest(draft);
 assert(live.record(draft,s,{reps:1}));
 assert(draft.complete && live.valid(draft,state,s));
}
const move={id:"push",sets:[{reps:8,load:null},{reps:10,load:null}]};
const data=e.analyze([{date:now,moves:[move]},{date:shift(now,-7),moves:[move]},
 {date:now,mode:"quick",moves:[],run:{counts:[2],ids:["push"],work:30}}],now,7);
assert.equal(data.total,2);assert.equal(data.previous,2);assert.equal(data.groups.chest.direct,2);
assert.equal(data.groups.chest.timed,60);assert.equal(data.groups.triceps.assist,2);
assert.equal(data.groups.triceps.direct,0);
assert.equal(e.compare([{date:now,reps:10,load:5},{date:shift(now,-1),reps:8,load:6}]),undefined);
// Public story data is a projection of the same completion rules as the plan.
const badges=vm.runInNewContext(fs.readFileSync("public/badges.js","utf8")+";beastBadges",{
  beastEngine:e,progressTools:{art:{share:""}},document:{getElementById:()=>({textContent:JSON.stringify(text.en)})}
});
const completed=[];
assert(!badges.ribbon([]).includes("data-story"));
for(const [code,route] of Object.entries(e.routes)){
 const rows=Array.from({length:code==="push"?4:route.goal},(_,i)=>({
   code,date:e.progressData.today(),at:i+1,moves:[{id:"push",sets:[{reps:25}]}],privateName:"never export"
 }));
 const status=list=>badges.standings(list).find(r=>r.code===code);
 assert.equal(status(rows.slice(1)).done,false);
 assert.equal(status(rows).done,true);
 assert.equal(status(rows).percent,100);
 assert.deepEqual(Object.keys(status(rows)),["code","score","goal","percent","done"]);
 completed.push(...rows);
}
assert.equal(badges.standings(completed).filter(r=>r.done).length,4);
assert(!badges.ribbon(completed).includes("never export"));
assert.equal(badges.standings([{code:"push",date:now,at:1,moves:[{id:"push",sets:[{reps:110}]}]}]).at(-1).percent,100);
console.log(scenarios,"challenge sessions, 20 locales, calendar, progression, easing and analytics passed");
