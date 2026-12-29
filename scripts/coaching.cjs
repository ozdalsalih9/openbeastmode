const {labels,patterns}=require('./coaching.json');
const byId=new Map();
for(const [group,benefit,correction] of patterns){
 const ids=group.split(' ');
 for(const id of ids){
  if(byId.has(id))throw Error('Duplicate pattern '+id);
  byId.set(id,{ids,benefit,correction});
 }
}
const holds=new Set('wallSit plank highPlank bearHold hollow kneeSide sidePlank'.split(' '));
const sides=new Set(('split splitSlow dbSplit freeSplit gobletSplit reverse dbReverse gobletReverse forwardLunge dbForward sideLunge gobletSide kickstand oneRdl balanceHinge barStance oneLegCurl altProneCurl standCurl heelSingle oneBridge dbOneBridge oneThrust staggerBridge bridgeMarch kickback straightKick standKick cableBack hipAbduction hydrant clam standSide singleCalf dbSingleCalf bicycle crossCrunch deadbug heelTap altLower marchCore armBug legBug bird birdArm birdLeg shoulderTap mountain plankReach suitcaseMarch pallof kneeSide sidePlank oneExt freeExt offset staggerPush legPush singleFloor altFloor altBench singleMachine oneFly armSwim oneReach towel selfCurl dbRow singleRow rowPause altRow oneCableRow oneLat oneStraight oneShrug oneReverse altReverse singlePress altPress oneSide altSide altFront oneFront cableFront altCurl oneCurl oneCableCurl altHammer crossHammer singleKick altKick onePressdown singleOver').split(' '));
module.exports=function notes({lang,info,name,href,route,pageCopy,guides,h,e,muscleNames,appearances}){
 const words=lang==='en'?{}:require('./coach-i18n.json')[lang];
 const text=s=>e(lang==='en'?s:words[s]||(()=>{throw Error(lang+' '+s)})());
 const l=i=>text(labels[i]);
 return id=>{
 const {ids,benefit,correction}=byId.get(id);
 const {primary,secondary,level,equipment}=info[id];
 const link=k=>'<a href="'+href(lang,k)+'">'+e(name(k))+'</a>';
 const variation=sign=>{
 const other=sign<0?require("./technique.cjs").alternative(id,info):ids.filter(k=>info[k].primary===primary&&(info[k].level-level)*sign>0&&[0,equipment].includes(info[k].equipment)).sort((a,b)=>Math.abs(info[a].level-level)-Math.abs(info[b].level-level))[0];
 return other?' '+link(other):'';
 };
 const hold=holds.has(id);
 const qa=(q,body)=>'<details><summary>'+l(q)+'</summary><p>'+body+'</p></details>';
 const plans=equipment===4?['gym','starter']:equipment===2?['dumbbells','gym']:equipment===3?['gym','bodyweight']:['home','bodyweight'];
 if(['back','shoulders','chest','biceps','triceps'].includes(primary) && equipment===2)plans.unshift('upper');
 if(primary==='core')plans.unshift('core');
 if(primary==='hips')plans.unshift('glutes');
 const more=plans.filter(key=>!appearances[id].some(a=>a.key===key)).slice(0,2);
 const muscles=[...new Set([primary,...secondary])].map(g=>'<a href="'+guides.link(g)+'">'+h(muscleNames[g])+'</a>').join(' · ');
 return `<section class="coach"><h2>${l(18)}</h2><p class="coachLinks">${muscles}</p>
 <div class="coachPair"><div><h3>${l(0)}</h3><p>${text(benefit)}</p></div><div><h3>${l(1)}</h3><p>${text(correction)}</p></div></div>
 <h3>${l(hold?3:2)}</h3><p>${l(hold?11:level>=2?10:equipment>=2?9:8)} ${sides.has(id)?h('Per side')+(hold?'':'. '+l(12)):''} ${['halfPush','halfSquat','gobletHalf','calfHalf','halfCurl'].includes(id)?l(13):''}</p><small>${l(21)}</small>
 ${qa(4,l(14)+variation(-1))}${qa(5,l(hold?16:15)+variation(1))}${qa(19,l(20))}
 </section>${more.length?'<section class="mvExamples coachPlans"><h2>'+l(6)+'</h2>'+more.map(k=>'<a href="'+route(lang,k)+'"><strong>'+e(pageCopy[k][0])+'</strong> ↗</a>').join('')+'</section>':''}`;
 };
};
