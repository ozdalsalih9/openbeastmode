const assert = require("node:assert/strict");
const fs = require("node:fs");
const js = fs.readFileSync("public/rep-motion.js","utf8");
const {motionCounter} = require("node:vm").runInNewContext(js.replace("export {motionCounter};","({motionCounter})"));
function points(coords,ratio) {
  const p=[];
  for(const [j,[x,y]] of Object.entries(coords))p[j]={x:x/ratio,y,visibility:.9};
  return p;
}
function simulate(move, frames, ratio=1) {
  const count=motionCounter(move);
  let ms=0,reps=0;
  for(const frame of frames)for(let i=0;i<2;i++)
    reps+=Number(count(points(frame,ratio),ratio,ms+=140).rep);
  return reps;
}
const plank={11:[.2,.32],13:[.2,.56],15:[.2,.8],23:[.53,.48],25:[.72,.58],27:[.91,.68]};
const low={11:[.21,.6],13:[.34,.71],15:[.2,.8],23:[.53,.64],25:[.72,.66],27:[.91,.68]};
const sagging={...plank,23:[.53,.86]};
const hang={9:[.48,.4],10:[.52,.4],11:[.3,.49],12:[.7,.49],13:[.3,.3],14:[.7,.3],15:[.3,.1],16:[.7,.1],23:[.4,.81],24:[.6,.81]};
const pulled={...hang,9:[.48,.09],10:[.52,.09],11:[.3,.19],12:[.7,.19],13:[.19,.32],14:[.81,.32]};
const swapped={...pulled,11:pulled[12],12:pulled[11],13:pulled[14],14:pulled[13],15:pulled[16],16:pulled[15]};
assert.equal(simulate("pullup",[hang,swapped,hang]),1);
const chestHigh={...pulled,11:[.3,.085],12:[.7,.085]};
const movingHands={...pulled,15:[.3,.31],16:[.7,.31],9:[.48,.29],10:[.52,.29]};
assert.equal(simulate("pullup",[hang,pulled,chestHigh,pulled,hang]),1);
assert.equal(simulate("pullup",[hang,movingHands,hang]),0);
const flat={11:[.15,.7],23:[.5,.7],25:[.69,.44],27:[.88,.7]};
const seated={...flat,11:[.48,.35]};
for(const [move,a,b] of [["push",plank,low],["pullup",hang,pulled],["situp",flat,seated]]){
  assert.equal(simulate(move,[a,b,a]),1,move);
  assert.equal(simulate(move,[a,b,b,b,a,a,b,a],16/9),2,move);
  for(const bad of [[b,a],[a,a,a],[a,b],[a,{},b,a],[a,b,{},a]])assert.equal(simulate(move,bad),0,move);
}
assert.equal(simulate("push",[sagging,low,plank]),0);
assert.equal(simulate("push",[plank,low,sagging,plank]),0);
assert.equal(simulate("pullup",[hang,{...pulled,9:[.48,.21],10:[.52,.21]},hang]),0);
assert.equal(simulate("situp",[flat,{...flat,11:[.28,.52]},flat]),0);
console.log("Three full movement cycles, aspect correction, interrupted and partial reps OK");
// A chest dip alone is not a push-up.
const upper={11:[.34,.22],12:[.66,.22],13:[.3,.49],14:[.70,.49],15:[.26,.76],16:[.74,.76]};
const lowered={...upper,11:[.34,.60],12:[.66,.60],13:[.15,.60],14:[.85,.60]};
assert.equal(simulate("push",[upper,upper,lowered,upper,upper]),0,"arms alone");
for(const bad of [
 {...upper,0:[.5,.8]},
 {...lowered,11:upper[11],13:upper[13]},
 {...lowered,15:[.10,.61],16:[.59,.61]},
 {...lowered,11:[.34,.38],12:[.66,.38]},
 {...upper,13:[.08,.42],14:[.98,.42]}
])assert.equal(simulate("push",[upper,bad,upper]),0);
const croppedUpper={11:upper[11],12:upper[12],13:upper[13],14:upper[14]};
const croppedLow={11:lowered[11],12:lowered[12],13:lowered[13],14:lowered[14]};
assert.equal(simulate("push",[croppedUpper,croppedLow,croppedUpper]),0,"wrists offscreen");
assert.equal(simulate("push",[upper,croppedLow,upper]),0,"wrists leave during descent");
assert.equal(simulate("push",[croppedUpper,{...croppedUpper,0:[.5,.76]},croppedUpper]),0,"head bob");
assert.equal(simulate("push",[croppedUpper,{...croppedLow,13:[.3,.87],14:[.7,.87]},croppedUpper]),0,"camera shift");
assert.equal(simulate("push",[croppedUpper,{11:lowered[11],12:lowered[12],13:lowered[13]},croppedUpper]),0,"single elbow");
const onKnees={...upper,23:[.42,.58],24:[.56,.58],25:[.46,.77],26:[.54,.77]};
assert.equal(simulate("push",[onKnees,lowered,onKnees]),0);
// Check support at the top. Use 2D joint coordinates, with
// deliberately absent / contradictory lower-body data throughout the dip.
const feet={27:[.46,.68],28:[.54,.68]};
const frontHigh={...upper,...feet,23:[.42,.42],24:[.58,.42],25:[.44,.56],26:[.56,.56]};
const half={...upper,11:[.34,.4],12:[.66,.4],13:[.28,.56],14:[.72,.56]};
const earlyBend={...upper,13:[.15,.46],14:[.85,.46]};
const planted={...frontHigh,25:[.44,.755],26:[.56,.755]};
const oneDown={...frontHigh,26:planted[26]};
const oneFoot={...upper,27:feet[27]};
const heels={...upper,29:feet[27],30:feet[28]};
const toes={...upper,31:feet[27],32:feet[28]};
assert.equal(simulate("push",[planted,lowered,planted]),0);
assert.equal(simulate("push",[frontHigh,planted,lowered,frontHigh]),0);
assert.equal(simulate("push",[frontHigh,oneDown,lowered,frontHigh]),0);
assert.equal(simulate("push",[oneFoot,lowered,frontHigh]),1);
assert.equal(simulate("push",[frontHigh,lowered,oneFoot]),1);
assert.equal(simulate("push",[frontHigh,lowered,upper]),1);
assert.equal(simulate("push",[heels,lowered,toes]),1);
assert.equal(simulate("push",[frontHigh,half,frontHigh]),0);
assert.equal(simulate("push",[frontHigh,lowered,frontHigh,lowered,frontHigh]),2);
assert.equal(simulate("push",[frontHigh,lowered,upper,frontHigh]),1,"brief delay in reacquiring feet");
assert.equal(simulate("push",[frontHigh,lowered,upper,upper,upper,upper,frontHigh]),1,"one supported rep despite late feet");
assert.equal(simulate("push",[frontHigh,lowered,{}, {},frontHigh]),0,"lost arms");
assert.equal(simulate("push",[frontHigh,lowered,planted,frontHigh]),0);
for(const bottom of [lowered,croppedLow,{...lowered,25:[.44,.82],26:[.56,.82]},
                     {...lowered,23:[.5,.98],24:[.5,.98],27:[.46,1.4],28:[.54,1.4]}]){
  const count=motionCounter("push");
  let n=0;
  const cycle=[frontHigh,frontHigh,...Array(10).fill(earlyBend),half,half,...Array(18).fill(bottom),half,half,frontHigh,frontHigh];
  cycle.forEach((frame,i)=>{
    const out=count(points(frame,1),1,1+100*i);
    assert(out.visible,"valid cycle must stay green");
    if(i>=2 && i<cycle.length-2){
      assert(out.armsOnly && out.step>0,"only arms tracked below the top");
      assert(!out.rep);
    }
    n+=Number(out.rep);
  });
  assert.equal(n,1);
}
const noFeet={...frontHigh};delete noFeet[27];delete noFeet[28];
const softTop={...oneFoot,11:[.34,.27],12:[.66,.27],13:[.19,.48],14:[.81,.48]};
const near={...lowered,11:[.34,.45],12:[.66,.45],13:[.2,.63],14:[.8,.63]};
assert.equal(simulate("push",[noFeet,lowered,noFeet]),1,"hips and knees visible");
assert.equal(simulate("push",[frontHigh,lowered,softTop]),1,"flexible return");
assert.equal(simulate("push",[softTop,lowered,softTop]),1,"no lockout");
assert.equal(simulate("push",[oneFoot,lowered,oneFoot,lowered,oneFoot]),2);
assert.equal(simulate("push",[frontHigh,lowered,upper,lowered,upper]),1,"support must be renewed");
assert.equal(simulate("push",[frontHigh,...Array(16).fill(lowered),upper]),0,"old support expires");
assert.equal(simulate("push",[frontHigh,lowered,oneDown,frontHigh]),0,"grounded knee wins over visible feet");
assert.equal(simulate("push",[oneFoot,half,oneFoot]),0,"shallow rep");
const series=(frames,ms=100)=>{
  const detect=motionCounter("push");
  return frames.map((f,i)=>detect(f,1,(i+1)*ms)).filter(x=>x.rep);
};
const weakFoot=points(oneFoot,1);weakFoot[27].visibility=.32;
const strong=points(frontHigh,1),down=points(lowered,1);
const dimKnees=points(planted,1).map(p=>({...p,visibility:.46}));
const dimTop=points(oneFoot,1).map(p=>({...p,visibility:.46}));
assert.equal(series([dimTop,dimTop,down,down,dimTop,dimTop],125).length,1);
assert.equal(series([dimKnees,dimKnees,down,down,dimKnees,dimKnees],125).length,0,"both knees planted under weaker tracking");
assert.equal(series([weakFoot,weakFoot,down,down,weakFoot,weakFoot],125).length,1,"low foot confidence");
assert.equal(series([strong,strong,points(planted,1),strong,down,down,strong,strong],125).length,1,"single knee jitter");
const cycle=series([frontHigh,frontHigh,earlyBend,near,lowered,near,softTop,softTop].map(f=>points(f,1)));
assert.equal(cycle.length,1,"single bottom frame with neighbouring movement");
const [begin,dip,end]=cycle[0].cycle;
assert(begin>=0 && dip-begin>=120 && end-dip>=100 && end-begin>=440);
assert.equal(series([strong,strong,down,strong,strong],150).length,0,"isolated bottom spike");
console.log("Front push-ups: one foot, soft elbows, short occlusion, shallow reps and knee checks OK");
const lying={11:[.15,.71],23:[.52,.69]}, raised={11:[.45,.36],23:[.53,.70]};
for(const frames of [[lying,raised,lying],[raised,lying,raised]])assert.equal(simulate("situp",frames),1);
assert.equal(simulate("situp",[lying,{11:[.25,.56],23:[.52,.69]},lying]),0);
assert.equal(simulate("situp",[lying,{11:[.15,.37],23:[.2,.64]},lying]),0);
const knees={...plank,23:[.53,.60],25:[.72,.78],27:[.91,.66]};
const kneeDip={...low,23:[.53,.72],25:[.72,.78],27:[.91,.66]};
const lost={...low};delete lost[27];
const sideArms={11:low[11],13:low[13],15:low[15]};
assert.equal(simulate("push",[plank,sideArms,sideArms,sideArms,plank]),1);
assert.equal(simulate("push",[plank,low,lost,plank]),1);
assert.equal(simulate("push",[plank,low,{...plank,27:[1.15,.68]}]),0);
for(const invalid of [knees,{...low,15:[.4,.82]},{...plank,25:[.72,.92]}]){
  assert.equal(simulate("push",[plank,low,invalid,plank]),0,"invalid frame resets the cycle");
}
assert.equal(simulate("push",[knees,kneeDip,knees]),0);
const withOther={...plank,12:[.218,.32],14:[.218,.56],16:[.218,.8],24:[.54,.6],26:[.74,.78],28:[.915,.62]};
assert.equal(simulate("push",[plank,withOther,plank]),0,"one grounded knee");
assert.equal(simulate("push",[plank,{...low,11:[.21,.43]},plank]),0,"half depth");
assert.equal(simulate("push",[plank,knees,plank,low,plank]),1,"recovers in full plank");
for(const ratio of [1,16/9,9/16]){
 const mirror=f=>Object.fromEntries(Object.entries(f).map(([j,[x,y]])=>[Number(j)+1,[(1-x)*.5,y*.5]]));
 assert.equal(simulate("push",[plank,low,plank].map(mirror),ratio),1,"mirrored plank");
}
const weak=points(low,1);weak[25].visibility=.35;
const track=motionCounter("push");
assert.equal(track(weak,1,1).hint,"framePush");
assert.equal(track(points(knees,1),1,100).hint,"kneesUp");
const fast=motionCounter("push");
assert(![plank,plank,low,low,plank,plank].some((frame,i)=>fast(points(frame,1),1,1000+i*70).rep));
console.log("Full-chain push-up, hidden or grounded knees, partial reps, interruption, recovery and timing OK");
// Squat: shoulder, hip, knee, ankle. A frontal thigh can be vertical
// throughout a rep, so a knee angle is not sufficient.
const stand={11:[.38,.18],12:[.62,.18],23:[.41,.45],24:[.59,.45],
  25:[.4,.66],26:[.6,.66],27:[.39,.9],28:[.61,.9]};
const squat={...stand,11:[.38,.37],12:[.62,.37],23:[.41,.61],24:[.59,.61],
  25:[.34,.65],26:[.66,.65]};
const profile={11:[.48,.17],23:[.5,.46],25:[.5,.67],27:[.49,.91]};
const deep={11:[.52,.43],23:[.38,.66],25:[.58,.65],27:[.49,.91]};
const crop=p=>Object.fromEntries(Object.entries(p).filter(([key])=>+key<27));
const lean={...stand,11:[.38,.34],12:[.62,.34]};
const shallow={...stand,11:[.38,.25],12:[.62,.25],23:[.41,.52],24:[.59,.52]};
const pan=Object.fromEntries(Object.entries(stand).map(([k,[x,y]])=>[k,[x,y+.12]]));
for(const ratio of [1,16/9,9/16]){
 // Centre the subject on the optical axis before normalizing x.
 const center=p=>Object.fromEntries(Object.entries(p).map(([k,[x,y]])=>[k,[x-.5+ratio/2,y]]));
 for(const [from,to] of [[stand,squat],[crop(stand),crop(squat)],[profile,deep]]){
  const a=center(from),b=center(to);
  assert.equal(simulate("squat",[a,b,a],ratio),1);
  assert.equal(simulate("squat",[a,b,b,b,a,a,b,a],ratio),2);
  for(const bad of [[b,a],[a,b],[a,a,a],[a,b,{},{},a]])assert.equal(simulate("squat",bad,ratio),0);
 }
}
for(const b of [lean,shallow,pan,{...squat,27:[.7,.7],28:[.88,.72]}])
  assert.equal(simulate("squat",[stand,b,stand]),0);
const counter=motionCounter("squat");
const events=[stand,stand,shallow,squat,squat,shallow,stand,stand]
 .map((f,i)=>counter(points(f,1),1,i*120+1)).filter(r=>r.rep);
assert.equal(events.length,1);
const [s0,s1,s2]=events[0].cycle;
assert(s1-s0>=120 && s2-s1>=100 && s2-s0>=440);
console.log("Squat front, profile, feet cropped, tilt, depth, camera shift and event timing OK");
