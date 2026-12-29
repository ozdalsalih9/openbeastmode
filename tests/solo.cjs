const fs=require("node:fs");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const technique=require("../scripts/technique.cjs");
const copy=require("../scripts/solo.json");
const source=name=>fs.readFileSync("public/"+name+".js","utf8");
const keys=Object.keys(copy.en);
const ids=keys.filter(k=>Array.isArray(copy.en[k]));
assert.equal(ids.length,20);
assert.equal(Object.keys(copy).length,20);
const {exercises,movementDifficulty}=vm.runInNewContext(source("plan")+";({exercises,movementDifficulty})");
const {window}=new(require("jsdom").JSDOM)("");
const {info}=vm.runInNewContext(["plan","anatomy","library"].map(source).join("\n")+";library",{window,document:window.document});
for(const [id,item] of Object.entries(info)){
  const easier=technique.alternative(id,info);
  if(item.level===0)assert.equal(easier,undefined,id);
  else assert(easier && info[easier].level<item.level,id);
}
window.close();
for(const [lang,data] of Object.entries(copy)){
  const html=fs.readFileSync("dist/"+(lang==="en"?"":lang+"/")+"index.html","utf8");
  assert(html.includes(JSON.stringify(data)),lang);
  for(const k of keys){
    const lines=[data[k]].flat();
    assert.equal(lines.length,ids.includes(k)?3:1);
    assert(lines.every(v=>typeof v==="string" && v.trim() && !/[<>]/.test(v)),lang+" "+k);
  }
  const packed=technique.plan(lang);
  assert(html.includes(JSON.stringify(packed)));
  const {formGuide,simplerMove,weeklyHelp,simplerPreview}=vm.runInNewContext(
    source("solo")+";({formGuide,simplerMove,weeklyHelp,simplerPreview})",
    {document:{getElementById:key=>({textContent:JSON.stringify(key==="technique"?packed:data)})},exercises,movementDifficulty,t:x=>x});
  for(const id of Object.keys(exercises)){
    assert.equal(formGuide(id).match(/<li>/g).length,3);
    assert(!formGuide(id).includes("undefined"));
    assert(simplerPreview({id},true).includes(data.easy));
  }
  assert.equal(simplerMove({id:"slow",alternatives:["offset","push","wall","incline"]}),"incline");
  assert.equal(simplerMove({id:"slow",alternatives:["offset","push"]}),undefined);
  assert.equal(simplerMove({id:"wall"}),undefined);
  const week={start:"2026-01-05",end:"2026-01-11",activeDays:0,workouts:0,streak:1};
  assert(weeklyHelp(week,[]).includes(data.keep));
  assert(!weeklyHelp(week,[],false).includes(data.keep));
  const item={date:week.start,mode:"manual",moves:[]};
  assert(weeklyHelp({...week,workouts:1,activeDays:1},[item]).includes(data.missing));
}
console.log("20 languages, 5000 strength guides, easier candidates, streak and incomplete sessions OK");
