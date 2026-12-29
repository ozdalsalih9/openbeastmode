const assert=require("node:assert/strict");
const fs=require("node:fs");
const { JSDOM }=require("jsdom");
const {window:w}=new JSDOM('<script src="/member-sync.js"></script>',{
  url:"https://openbeastmode.com/",runScripts:"outside-only"
});
const ls=w.localStorage, id="c".repeat(32);
const item=(at)=>({at,ids:["push"],work:15,rest:15,rounds:1,active:15});
const at=Date.now()-10000;
ls.setItem("obm.quick.v1.guest",JSON.stringify({recents:[item(at)]}));
ls.setItem("obm.quick.v1."+id,JSON.stringify({recents:[item(at+1)]}));
ls.setItem("obm.favorites.v1",'["wall"]');
const stars=new Set(["squat"]),runs=new Map();
let rev=1,offline=false;
w.fetch=async(_,opts)=>{
  if(offline) throw Error("offline");
  const data=JSON.parse(opts.body);
  assert.equal(data.id,id);
  for(const op of data.changes) {
    for(const [key,on] of Object.entries(op.stars||{})) on?stars.add(key):stars.delete(key);
    for(const run of op.add||[]) runs.set(run.at,run);
    for(const key of op.remove||[]) runs.delete(key);
    rev++;
  }
  return {ok:true,status:200,json:async()=>({id,rev,stars:[...stars],runs:[...runs.values()]})};
};
w.eval(["plan","progress-data","weekly","collection","favorites"].map(name=>
  fs.readFileSync("public/"+name+".js","utf8")).join("\n")+"\nwindow.week=weeklySummary;");
const c=w.obmCollection;
(async()=>{
  assert.equal(c.runs().length,1);
  ls.setItem("obm.active.v1",id);
  await c.attach(id);
  assert.equal(c.runs()[0].at,at+1);
  assert(!w.obmFavorites.has("wall"));
  assert(w.obmFavorites.has("squat"));
  offline=true;
  w.obmFavorites.toggle("push");
  assert.equal(await c.sync(),false);
  assert(c.hasPending());
  assert(!stars.has("push"));
  offline=false;
  await c.sync();
  assert(stars.has("push"));
  assert(!c.hasPending());
  await c.transfer();
  assert(stars.has("wall"));
  assert.equal(runs.size,2);
  for(let i=2;i<8;i++) c.saveRun(item(at+i));
  await c.sync();
  assert.equal(runs.size,8);
  const archive=c.archive(null);
  const day=archive[0].date;
  const summary=w.week.compute(archive,"kg",day,day);
  assert.equal(summary.workouts,8);
  assert.equal(summary.elapsed,120);
  assert.equal(summary.sets,0);
  assert.equal(summary.records.length,0);
  c.saveRun(item(at+1),true);
  await c.sync();
  assert.equal(runs.size,7);
  ls.removeItem("obm.active.v1");
  c.detach();
  assert.equal(c.runs().length,0);
  assert(!w.obmFavorites.has("push"));
  console.log("Guest isolation, legacy import, offline queue, sync, calendar metrics, delete and logout OK");
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>w.close());
