const {patterns}=require("./coaching.json");
const base=require("./solo.json");
const translations=require("./technique-text.json");
const {setup,ease,cardio,check}=require("./technique-rules.json");

// The plan already carries the localized movement cue. Share setup, check
// and regression phrases across related variations instead of duplicating them.
const parts={};
const family={};
patterns.forEach(([group],index)=>{
  for(const id of group.split(" ")){
    const fields=[setup[id],check[id]??check[index],ease[id]??ease[index]];
    if(id in parts || fields.some(n=>!Number.isInteger(n)))throw Error("Incomplete exercise "+id);
    parts[id]=fields;
    family[id]=index;
  }
});
function plan(lang){return {parts,words:translations[lang]}}
function guide(lang,id,cue){
  const [start,control,easy]=parts[id],w=translations[lang];
  return {steps:base[lang][id]??[w[start],cue,w[control]],ease:w[easy]};
}
// Explicit regressions across exercise families. The directory can suggest
// a wall or fixed support, but never requires a new machine or free weight.
// The live planner still only selects from the current slot's approved pool.
const regressions={};
for(const [target,group] of [
  ["knees","push pause slow handRelease widePress halfPush"],
  ["push","staggerPush offset legPush"],
  ["wallTriceps","closeKnees narrowPush overhead seatOver singleOver floorExt kickTriceps singleKick altKick"],
  ["chest","bench inclineBench neutralBench"],
  ["floor","squeeze floorFly"],
  ["triceps","benchExt closeBar"],
  ["towel","dbRow singleRow rowPause bentRow altRow wideRow"],
  ["row","barRow underRow wideBarRow"],
  ["reach","straightPull oneStraight pullover dbLatPull scapPull"],
  ["proneT","reverseFly oneReverse altReverse rearCable facePull"],
  ["slide","pike pikePause scapPush"],
  ["scaption","ohp seatedPress singlePress altPress"],
  ["slide","cableLateral cableFront barFront"],
  ["cableCurl","ropeCurl"],
  ["prone","barShrug"],
  ["split","dbSplit freeSplit gobletSplit reverse dbReverse gobletReverse forwardLunge dbForward"],
  ["squat","sideLunge gobletSide"],
  ["hinge","deadlift"],
  ["bridge","ham longBridge staggerBridge"],
  ["crunch","bicycle crossCrunch"],
  ["deadbug","suitcaseMarch pallof"]
])for(const id of group.split(" ")) regressions[id]=target;
function alternative(id,info){
  const a=info[id];
  const preferred={slow:"incline",push:"incline",widePress:"wideKnees",pikePause:"pike",
    highPlank:"plank",sidePlank:"kneeSide",hollow:"deadbug",bearHold:"plank",
    shoulderTap:"plank",mountain:"plank",plankReach:"plank",legLower:"heelTap",
    diamond:"knees",narrowPush:"closeKnees",pullup:"prone",narrowPull:"prone",
    splitSlow:"split",oneRdl:"hinge",oneBridge:"bridge",dbOneBridge:"bridge",
    reverseCrunch:"crunch",tuckCrunch:"crunch",oneThrust:"bridge",bridgeMarch:"bridge"};
  const fallback=regressions[id];
  return [preferred[id],fallback,...patterns[family[id]][0].split(" ")].filter(k=>{
    const b=info[k];
    return b && b.level<a.level &&
      (b.primary===a.primary || (k===fallback && (b.secondary.includes(a.primary)||a.secondary.includes(b.primary)))) &&
      (b.equipment===0 || b.equipment===a.equipment || (k===fallback && b.equipment===1));
  })[0];
}
function cardioGuide(lang){
  const w=translations[lang],l=base[lang];
  const pick=k=>w[cardio[k]];
  return {labels:[l.setup,l.move,l.check],easy:l.easy,slow:pick("easy"),
    options:[null,0,0,0,1,1,3,0,4,0],
    steps:Array.from({length:10},(_,i)=>[pick(i),pick("c"+i)])};
}
module.exports={plan,guide,alternative,cardioGuide};
