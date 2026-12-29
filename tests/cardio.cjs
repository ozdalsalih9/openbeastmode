const assert=require("node:assert/strict");
const plan=require("node:vm").runInNewContext(require("fs").readFileSync("public/cardio.js","utf8")+";cardioPlan");
let count=0;
for(const age of [18,19,30,59,60,65])for(const kg of [55,80,120])
for(const skill of [0,1,2])for(const gentle of [false,true])for(const jump of [false,true])
for(const minutes of [15,20,25,30])for(const goal of [0,100,1000]){
 const p={age,kg,skill,gentle,jump,minutes,goal};
 const b=plan(p);
 assert.equal(b.steps.reduce((s,x)=>s+x.sec,0),60*b.minutes);
 assert.equal(b.steps[0].sec,300);
 assert.equal(b.steps.at(-1).sec,300);
 assert.equal(b.kcal===null,age<19||age>=60);
 if(age>=65||gentle)assert.equal(b.minutes,15);
 assert(b.minutes<=20+5*skill);
 assert.equal(b.steps.some(s=>s.id>=6),jump&&skill>0&&!gentle&&age<65);
 b.steps.forEach((s,i)=>{
   if(s.id>=6)assert(s.sec<=20&&b.steps[i+1].label===11&&!(b.steps[i+2]?.id>=6));
   if(s.label===27)assert.equal(s.sec+b.steps[i+1].sec,60);
 });
 count++;
}
assert.throws(()=>plan({age:17,kg:72,skill:2}));
const profile={age:24,skill:2,goal:110};
assert(plan({...profile,kg:55}).minutes>plan({...profile,kg:110}).minutes);
console.log(count,"cardio profiles passed");
