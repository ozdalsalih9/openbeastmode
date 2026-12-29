import {motionCounter} from "./rep-motion.js?v=11";

const $=id=>document.getElementById(id);
const text=(id,value)=>{if($(id).textContent!==String(value)) $(id).textContent=value};
const show=(id,visible)=>{$(id).hidden=!visible};
const w=JSON.parse($("words").textContent);
const home=new URL("../",location.href), root=location.origin+home.pathname+"duels/";
const prefix="obm.race.", read=k=>sessionStorage.getItem(prefix+k),
  save=(k,v)=>v?sessionStorage.setItem(prefix+k,v):sessionStorage.removeItem(prefix+k);
const id=localStorage.getItem("obm.active.v1");
let practice=false, signed=!!id, race=null, invite=read("invite"), preview=false;
let local=0, clockOffset=0, timeout, epoch=0, polling=false, locked=false, lastPost=0, lastTap=0;
let pending=[],ticket=null, warningUntil=0;
let stream, model, raf, loading=false, generation=0, wakeLock;
const now=()=>performance.now()+clockOffset;
const playing=()=>race?.start && !race.result && now()>=race.start && now()<race.end;
const selected=name=>document.querySelector('input[name="'+name+'"]:checked').value;
let ranked=read("mode")!=="private", ratings={}, tiers={}, activeMatch=null, search=null, retrySearch=false;
const number=new Intl.NumberFormat(document.documentElement.lang);
const choice=()=>({move:selected("move"),target:selected("kind")==="goal"?+selected("target"):0,
  seconds:selected("kind")==="time"?+selected("seconds"):60,camera:true});
const friendTargets={push:[10,15,30,50,100],squat:[15,20,30,50,100],situp:[15,20,30,50,100]};
const duration=(phrase,seconds)=>phrase.replace(/60|۶۰/,number.format(seconds||60));
const format=r=>r.target?number.format(r.target)+" "+w.reps:duration(w.timed,r.seconds);
const label=r=>[r.ranked?w.ranked:null,r.ranked?.bot?w.bot:null,w[r.move],format(r),r.camera?w.camera:null].filter(Boolean).join(" · ");
const cue=r=>w[r.move+"Cue"];
const framing=r=>r.move==="push"?w.framePush:r.move==="situp"?w.frameSit:r.move==="squat"?w.frameSquat:w.framing;
const minutes=ms=>{
  const s=Math.max(0,Math.ceil(ms/1000));
  return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");
};
function updateTargets(preferred=+selected("target")){
  const options=friendTargets[selected("move")];
  const target=options.includes(preferred)?preferred:options[0];
  $("targets").querySelectorAll("input").forEach((input,i)=>{
    const n=options[i];
    input.value=String(n);
    input.nextElementSibling.textContent=number.format(n);
    input.checked=n===target;
  });
}
function syncChoice(){
  updateTargets();
  const r=choice();
  $("ranked").setAttribute("aria-pressed",String(ranked));
  $("friendly").setAttribute("aria-pressed",String(!ranked));
  const random=ranked, tier=tiers[r.move];
  show("shuffleInfo",random);
  show("rankTier",random && signed && !invite && !!tier);
  if(random && tier){
    text("tierTarget",format(tier));
    show("tierNext",!!tier.nextRating);
    if(tier.nextRating){
      text("tierNext",w.atRating.replace("{n}",number.format(tier.nextRating))+" · "+format({target:tier.nextTarget}));
    }
  }
  show("modeSwitch",!random);
  show("targets",!random && !!r.target);
  show("durations",!random && !r.target);
  text("modeRule",random?w.drawRule+" "+w.required:r.target?w.goalRule+" "+w.required:duration(w.ladder,r.seconds));
  show("privateSettings",!ranked);
  show("rankInfo",ranked && !invite);
  show("find",ranked && !invite);
  show("create",!ranked || !!invite);
  show("quotaRow",!ranked && !invite);
  show("test",!invite);
  show("stats",signed && ranked && !invite);
  const rating=ratings[r.move]||{rating:1000,played:0,wins:0};
  for(const [key,n] of [["rating",rating.rating],["games",rating.played],["wins",rating.wins]]){
    text("stat-"+key,number.format(n));
  }
  text("choice",invite?w.friends:ranked?"":(r.target?w.goalRule+" ":"")+framing(r)+" "+cue(r));
  const sign=signed?"":w.sign+" · ";
  text("findText",activeMatch?w.resume:sign+w.find);
  text("create",sign+(invite?w.accept:w.create));
  save("mode",ranked?"ranked":"private");
  save("choice",JSON.stringify({move:r.move,kind:selected("kind"),target:+selected("target"),seconds:+selected("seconds")}));
}
function mode(useRanked){
  ranked=useRanked;syncChoice();
  text("alert","");
}
function queueUI(){
  show("lobby",false);show("arena",false);show("queue",true);
  show("recent",false);show("guide",false);
  $("queue").classList.toggle("ended",retrySearch);
  show("cancel",!retrySearch);show("elapsed",!retrySearch);
  show("retry",retrySearch);show("ask",retrySearch);
  text("queueMove",w[choice().move]+" · "+w.shuffle);
  text("pool",retrySearch?"":w.fallback+" "+w.botRule);
  if(retrySearch)text("looking",w.none);
  else tick();
}
function find(){
  if(!signed){account();return}
  if(activeMatch){act("poll",{ref:activeMatch.ref});return}
  if(search || locked)return;
  const request=crypto.randomUUID().replaceAll("-","");
  search={request,entered:performance.now(),move:choice().move};
  retrySearch=false;
  queueUI();window.scrollTo(0,0);
  act("find",{move:search.move,camera:true,request});
}
function cancelSearch(){
  if(!search)return;
  const request=search.request;
  clearTimeout(timeout);
  search=null;
  locked=false;
  act("cancel",{request});
}
function abandon(){
  // Also on pagehide. The server expires disconnected seats independently.
  if(!search)return;
  const request=search.request;
  search=null;
  fetch("/api/account/race",{method:"POST",credentials:"same-origin",keepalive:true,
    headers:{"Content-Type":"application/json","X-OBM":"1"},
    body:JSON.stringify({id,op:"cancel",request})}).catch(()=>{});
  reset();
}
function restoreChoice(){
  let r;
  try {r=JSON.parse(read("choice"))} catch {}
  if(r) for(const input of document.querySelectorAll("#options input")){
    if(input.value===String(r[input.name]))input.checked=true;
  }
  if(r?.target)updateTargets(+r.target);
  syncChoice();
}
function account(){
  save("return",home.pathname);
  location.assign(home.href+"#dashboard");
}
function redrawList(id,items){
  const box=$(id);
  box.replaceChildren();
  if(items.length){
    const h=document.createElement("h3");
    h.textContent=id==="recent"?w.history:w.live;
    box.append(h);
  }
  for(const r of items){
    const b=document.createElement("button"),name=document.createElement("span"),tag=document.createElement("b");
    name.textContent=label(r);
    tag.textContent=r.result ? (r.ranked && r.result==="loss"?w.lost:w[r.result])+" · "+r.me+"–"+r.other : r.paired?w.live:w.waitingPeer;
    b.append(name,tag);
    b.onclick=()=>act("poll",{ref:r.ref});
    box.append(b);
  }
}
function reset(){
  ++epoch;
  search=null;retrySearch=false;
  if($("quit").open)$("quit").close();
  show("queue",false);show("recent",true);
  for(const key of ["readyTime","verdict","clash","drawResult"])show(key,false);
  clearTimeout(timeout);
  releaseCamera(); releaseScreen();
  practice=polling=locked=preview=false;
  invite=race=null;
  save("invite",null); save("ref",null);
  local=0;pending=[];ticket=null;warningUntil=0;
  $("adult").checked=false;
  $("create").disabled=$("find").disabled=false;
  show("options",true);show("arena",false);show("lobby",true);show("guide",true);
  text("alert","");syncChoice();
}
function lobby(){
  reset();
  window.scrollTo(0,0);
  if(signed) act("list");
}
function schedule(ms){
  clearTimeout(timeout);
  if(race && !practice && !race.result && !preview && !locked && !polling){
    timeout=setTimeout(()=>act("poll",{ref:race.ref}),ms);
  }
}
async function act(op,data={}){
  if(locked && op!=="list")return;
  if(!signed){account();return}
  const serial=++epoch, before=performance.now();
  const livePoll=op==="poll" && race?.ref===data.ref;
  clearTimeout(timeout);
  polling=!!livePoll;
  locked=!livePoll && op!=="list";
  $("create").disabled=$("find").disabled=locked;
  if(livePoll){
    lastPost=before;
    data.present=!document.hidden && $("adult").checked && !!model;
    if(playing() && local>race.me){
      if(ticket && pending.length){
        data.motion=race.move==="squat"?6:5;
        data.base=race.me;
        data.ticket=ticket;
        data.events=pending.slice(0,3);
      }
    }
  }
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),5000);
  let retry=0;
  try{
    const response=await fetch("/api/account/race",{method:"POST",credentials:"same-origin",
      headers:{"Content-Type":"application/json","X-OBM":"1"},
      body:JSON.stringify({id,op,...data}),signal:controller.signal});
    const body=await response.json();
    if(serial!==epoch)return;
    if(!response.ok) throw new Error(body.error);
    clockOffset=body.now-(before+performance.now())/2;
    text("alert","");
    const left=body.left ? w.remaining+" "+body.left :
      w.nextInvite+" "+new Date(body.next).toLocaleString(document.documentElement.lang,{dateStyle:"short",timeStyle:"short"});
    text("quota"," · "+left);
    if(op==="list"){
      activeMatch=body.races.find(r=>r.ranked);
      ratings=body.ratings||{};
      tiers=body.tiers||{push:body.pushTier};
      syncChoice();
      redrawList("existing",body.races.filter(r=>!r.ranked));redrawList("recent",body.recent);
      return;
    }
    const r=body.race;
    if(!r && op==="cancel"){lobby();return}
    if(!r && search){
      if(body.queue){
        search.entered=body.queue.entered-clockOffset;
        timeout=setTimeout(()=>{if(search)act("seek",{request:search.request})},Math.max(60,Math.min(1650,body.queue.until-now())));
      }else{
        search=null;retrySearch=true;queueUI();
      }
      return;
    }
    search=null;retrySearch=false;
    show("queue",false);show("recent",false);
    if(!race || race.ref!==r.ref) {
      local=r.me;
      $("adult").checked=false;
      window.scrollTo(0,0);
    }
    if(r.camera){
      if(!race || race.ref!==r.ref || r.result){pending=[];ticket=null}
      if(body.ticket)ticket=body.ticket;
      // A response can be lost after the server commits. Only retire the
      // portion already reflected in the server score, including on retry.
      const advanced=race?.ref===r.ref?Math.max(0,r.me-race.me):0;
      if(body.rejected && !advanced){
        pending.splice(0,data.events?.length||0);
        warningUntil=performance.now()+2400;
      }else if(advanced)pending.splice(0,advanced);
      local=r.me+pending.length;
    }else local=r.me;
    race=r;
    preview=op==="preview" && !r.link;
    if(!preview){
      save("ref",r.ref);save("invite",null);invite=null;
    }
    show("arena",true);show("lobby",false);
    if(r.result) {
      if(r.ranked)activeMatch=null;
      if($("quit").open)$("quit").close();
      releaseCamera();releaseScreen()
    }
    if(r.start && !r.result)holdScreen();
    paint();
  }catch(e){
    if(serial!==epoch)return;
    if(search)abandon();
    else if(op==="cancel") reset();
    if(e.message==="expired"){
      signed=false;releaseCamera();syncChoice();
      if(race) {show("arena",false);show("lobby",true);race=null}
      text("alert",w.sign);
    }else if(e.message==="closed"){
      activeMatch=null;reset();text("alert",w.closed);return;
    }else if(e.message==="daily"||e.message==="full"){
      text("alert",e.message==="daily"?w.limit:w.leave);
    }else{
      text("alert",w.offline);
      retry=2500;
    }
  }finally{
    clearTimeout(timer);
    if(serial===epoch){
      polling=locked=false;$("create").disabled=$("find").disabled=false;
      if(race && !preview && !race.result){
        const interval=race.start?850:race.paired?1200:2500;
        schedule(retry || Math.max(60,interval-(performance.now()-before)));
      }
    }
  }
}
function renderRanked(r){
  const rankedGame=r.ranked;
  const waiting=rankedGame && !r.start && !r.result;
  show("clash",!!rankedGame && (!r.start || !!r.result) && !model && !r.ready);
  show("readyTime",waiting);
  const reveal=waiting && !model && !r.ready;
  show("drawResult",!!reveal);
  if(reveal){
    text("drawType",w.shuffle+" · "+(r.target?w.goalMode:w.timerMode));
    text("drawValue",format(r));
    text("drawRule",r.target?w.goalRule:duration(w.ladder,r.seconds));
  }
  show("verdict",!!rankedGame && r.result && r.result!=="stop");
  $("arena").toggleAttribute("data-bot",!!rankedGame?.bot);
  for(const id of ["rivalName","rivalScoreName"])text(id,rankedGame?.bot?w.bot:w.peer);
  if(!rankedGame)return;
  text("selfRate",number.format(rankedGame.rating+rankedGame.change));
  text("otherRate",number.format(rankedGame.peer-(rankedGame.bot?0:rankedGame.change)));
  if(r.result && r.result!=="stop"){
    const delta=rankedGame.change;
    $("delta").toggleAttribute("data-win",delta>0);
    text("delta",w.rating+" "+number.format(rankedGame.rating+delta)+(delta?" ("+(delta>0?"+":"")+number.format(delta)+")":""));
    text("outcome",rankedGame.forfeited?w.early:"");
  }
  if(!r.start && !r.ready && !r.result)text("status",rankedGame.bot?w.botFound:r.otherReady?w.peer+" ✓":w.found);
  if(r.result==="loss")text("status",w.lost);
  if(r.result || r.start || r.ready)text("cue","");
  else text("cue",framing(r)+(rankedGame.bot?" "+w.botRule:model?"":" "+w.local));
}
function paint(){
  if(!race)return;
  if(practice){
    $("arena").dataset.phase="practice";
    for(const key of ["scores","send","share","accept","again","supportEnd","stop","ready","check","readyTime","clash","verdict","drawResult"])show(key,false);
    for(const key of ["back","cue","clock","arena","guide"])show(key,true);
    show("lobby",false);show("camera",!model);show("cameraBox",!!model);
    text("clock",local);text("format",w[race.move]+" · "+w.reps);
    text("status",w.test);text("cue",framing(race)+" "+cue(race)+" "+w.safety);return;
  }
  const r=race, done=!!r.result, active=!!r.start && !done;
  const paired=!preview && r.paired && !done;
  const waiting=paired && !active, camera=paired && r.camera;
  show("guide",!active && !r.ranked);
  show("back",!active && !r.ready && !r.ranked || done);
  show("scores",active || done && !!r.start);
  show("send",!!r.link && !done);
  show("share",!!navigator.share);
  show("accept",preview);
  show("again",done);
  show("supportEnd",done && r.result!=="stop");
  show("stop",!preview && !done);
  show("check",waiting && !r.ready && !!model);
  show("ready",waiting && (!!model || r.ready));
  show("camera",camera && !model);
  show("cameraBox",camera && !!model);
  show("cue",!done && (!active || camera));
  text("format",label(r));
  text("cue",active && camera ? "" : (r.camera?framing(r)+" ":"")+cue(r)+" "+(!active?w.privacy+" "+w.fair:""));
  text("status",done?w[r.result]:preview?w.friends:active?w.live:
    !r.paired || r.ready?w.waitingPeer:r.otherReady?w.peer+" ✓":w.friends);
  if(r.link) {
    const link=root+"#join-"+r.link;
    if($("link").value!==link)$("link").value=link;
  }
  text("ready",r.ready?"✓ "+w.ready+" · "+w.back:w.ready);
  $("ready").disabled=!r.ready && (!$("adult").checked || (r.camera && !model));
  renderRanked(r);
  const max=r.target || Math.max(1,local,r.other);
  for(const [id,bar,n] of [["me","myBar",local],["other","theirBar",r.other]]){
    if($(id).textContent!==String(n) && active){
      $(id).classList.add("bump");
      $(id).onanimationend=()=>$(id).classList.remove("bump");
    }
    text(id,n);$(bar).max=max;$(bar).value=n;
  }
  tick();
}
function tick(){
  if(search){
    const ms=Math.max(0,performance.now()-search.entered);
    text("looking",ms>=10000?w.wide:w.seeking);
    text("elapsed",minutes(15000-ms));
    return;
  }
  if(!race || practice)return;
  const r=race, active=r.start && !r.result;
  const phase=r.result?"finished":active?(now()<r.start?"countdown":"live"):"ready";
  if($("arena").dataset.phase!==phase)$("arena").dataset.phase=phase;
  if(r.ranked && !active && !r.result)text("until",minutes(r.ranked.deadline-now()));
  show("clock",active);
  if(active){
    const t=now();
    text("clock",t<r.start?Math.ceil((r.start-t)/1000):minutes(r.end-t));
    if(t>=r.end && model)releaseCamera();
  }
}
function addRep(cycle){
  if(!model || !stream?.active || !cycle || !race?.camera)return;
  if(practice){local++;text("clock",local);return}
  const time=performance.now();
  if(!playing() || time-lastTap<400 || now()-race.start<(local+1)*400 || race.target && local>=race.target)return;
  if(!ticket || pending.length>=3){
    warningUntil=time+2400;
    return;
  }
  const elapsed=Math.round(now()-race.start);
  pending.push(cycle.map(t=>Math.max(0,elapsed-Math.round(cycle[2]-t))));
  lastTap=time;local++;paint();
  // Send a finish immediately, otherwise coalesce updates for slow networks.
  if(!polling && !locked) schedule(local===race.target || race.end-now()<1000 ? 0 : Math.max(0,780-(time-lastPost)));
}
async function holdScreen(){
  if(wakeLock || document.hidden || !navigator.wakeLock)return;
  try {
    const lock=await navigator.wakeLock.request("screen");
    if(!race || race.result){lock.release();return}
    wakeLock=lock;lock.onrelease=()=>{if(wakeLock===lock)wakeLock=null};
  }catch{}
}
function releaseScreen(){wakeLock?.release().catch(()=>{});wakeLock=null}
function releaseCamera(){
  ++generation;
  cancelAnimationFrame(raf);
  stream?.getTracks().forEach(track=>track.stop());
  stream=null;
  $("view").srcObject=null;
  model?.close();model=null;
  loading=false;
  show("cameraBox",false);
  $("camera").disabled=false;
  text("tracking","");$("tracking").removeAttribute("data-ok");show("probe",false);
}
function draw(points,{visible,armsOnly}){
  const canvas=$("bones"),ctx=canvas.getContext("2d");
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(!points)return;
  ctx.strokeStyle=visible?"#86f4c4":"#ff6e56";ctx.lineWidth=4;
  for(const i of [11,12]){
    ctx.beginPath();
    const chain=armsOnly?[i+4,i+2,i]:race.move==="situp"?[i,i+12]:race.move==="squat"?[i,i+12,i+14,i+16]:[i+4,i+2,i,i+12,i+14,i+16];
    for(const j of chain){
      const p=points[j];
      if(!p || p.x<0 || p.x>1 || p.y<0 || p.y>1 || p.visibility<(race.move==="pullup" ? .58 : .35)){ctx.stroke();ctx.beginPath();continue}
      if((race.move==="push" || race.move==="squat") && (j===25 || j===26)){
        const x=p.x*canvas.width,y=p.y*canvas.height;
        ctx.fillStyle=ctx.strokeStyle;
        ctx.fillRect(x-8,y-8,16,16);
      }
      if(race.move==="push" && j<=14){
        ctx.fillStyle=ctx.strokeStyle;
        ctx.fillRect(p.x*canvas.width-5,p.y*canvas.height-5,10,10);
      }
      ctx.lineTo(p.x*canvas.width,p.y*canvas.height);
    }
    ctx.stroke();
  }
}
// Keep the entire camera image. A border gives the pose detector room
// for its tracking box when the selfie feed is narrower than 3:4.
function poseReader(detector,video,move){
  const square=document.createElement("canvas");
  square.width=square.height=640;
  const ctx=square.getContext("2d",{alpha:false});
  return time=>{
    const ratio=video.videoWidth/video.videoHeight;
    if(move!=="push" || ratio>=.72 || !ctx){
      const result=detector.detectForVideo(video,time);
      return result.landmarks[0];
    }
    const w=480*ratio, x=(640-w)/2;
    ctx.fillStyle="#202020";ctx.fillRect(0,0,640,640);
    ctx.drawImage(video,x,80,w,480);
    const result=detector.detectForVideo(square,time);
    const pts=result.landmarks[0]?.map(p=>({...p,x:(640*p.x-x)/w,y:(640*p.y-80)/480}));
    return pts;
  };
}
async function camera(){
  if(loading || model || !race?.camera)return;
  const current=++generation,video=$("view");
  loading=true;$("camera").disabled=true;text("tracking",w.camera+" …");
  function failed(){
    if(current!==generation)return;
    releaseCamera();text("tracking",w.error);paint();
    if(race?.ready && !race.start)act("ready",{ref:race.ref,ready:false});
  }
  try{
    const feed=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:"user",width:{ideal:640},height:{ideal:480}}});
    if(current!==generation){feed.getTracks().forEach(t=>t.stop());return}
    stream=feed;
    feed.getVideoTracks()[0].onended=failed;
    video.srcObject=feed;
    await video.play();
    const {FilesetResolver,PoseLandmarker}=await import("/pose/vision.js");
    const files=await FilesetResolver.forVisionTasks("/pose");
    if(current!==generation)return;
    const detector=await PoseLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetPath:"/pose/pose.task"},runningMode:"VIDEO",
      numPoses:1,minPoseDetectionConfidence:race.move==="push" ? .35 : .5,minTrackingConfidence:.45,
      minPosePresenceConfidence:race.move==="push" ? .35 : .5});
    if(current!==generation){detector.close();return}
    const readPose=poseReader(detector,video,race.move);
    model=detector;
    loading=false;paint();
    let last=0, previousFrame=-1, counter=motionCounter(race.move), started=false, previewReps=0;
    let lastGood=-Infinity;
    const frame=time=>{
      if(current!==generation)return;
      try{
        if(time-last>75 && video.readyState>=2 && video.currentTime!==previousFrame &&
           !document.hidden && feed.active && !video.paused){
          last=time;previousFrame=video.currentTime;
          const pts=readPose(time);
          if(!started && (practice || playing())){started=true;counter=motionCounter(race.move)}
          const outcome=counter(pts,video.videoWidth/video.videoHeight,time);
          if($("bones").width!==video.videoWidth || $("bones").height!==video.videoHeight){
            $("bones").width=video.videoWidth;$("bones").height=video.videoHeight;
          }
          // Debounce brief tracking gaps without creating or approving a rep.
          if(outcome.visible && outcome.step>0)lastGood=time;
          const flicker=race.move==="push" && !outcome.visible && time-lastGood<220 &&
            (outcome.hint==="framePush" || outcome.hint==="supportPush");
          if(!flicker)draw(pts,outcome);
          if(outcome.rep && started)addRep(outcome.cycle);
          const testing=!started && !race.start;
          show("probe",testing);
          if(testing){
            if(outcome.rep)previewReps++;
            text("probe",w.trial+" · "+number.format(previewReps));
          }
          const warning=performance.now()<warningUntil;
          const hint=outcome.hint || (race.move==="push" && outcome.visible ?
            (outcome.step===1?"lower":"extend"):null);
          if(!flicker || warning){
            $("tracking").toggleAttribute("data-ok",!warning && outcome.visible && outcome.step>0);
            text("tracking",warning?w.missed:hint?(w[hint]||framing(race)):!outcome.visible?framing(race):
              outcome.step===0?cue(race):outcome.step===1?"● ○ ○":"● ● ○");
          }
        }
        raf=requestAnimationFrame(frame);
      }catch{failed()}
    };
    raf=requestAnimationFrame(frame);
  }catch{failed()}
}
$("ranked").onclick=()=>mode(true);
$("friendly").onclick=()=>mode(false);
$("find").onclick=$("retry").onclick=find;
$("cancel").onclick=cancelSearch;
$("ask").onclick=()=>{lobby();mode(false)};
$("test").onclick=()=>{
  if(locked || invite || search)return;
  ++epoch;
  practice=true;race=choice();local=0;
  show("recent",false);window.scrollTo(0,0);text("alert","");paint();
  camera();
};
$("options").onchange=syncChoice;
$("create").onclick=()=>act("create",choice());
$("adult").onchange=paint;
$("ready").onclick=()=>act("ready",{ref:race.ref,ready:!race.ready});
$("accept").onclick=()=>act("accept",{link:invite});
$("stop").onclick=()=>{
  text("confirmText",race.ranked && race.start?w.resign:w.leave+"?");
  $("quit").showModal();
};
$("stay").onclick=()=>$("quit").close();
$("confirm").onclick=()=>{$("quit").close();act("stop",{ref:race.ref})};
$("back").onclick=$("again").onclick=lobby;
$("camera").onclick=camera;
$("link").onclick=()=> $("link").select();
$("copy").onclick=async()=>{
  try{
    await navigator.clipboard.writeText($("link").value);
    text("copy",w.copied);setTimeout(()=>text("copy",w.copy),1800);
  }catch{$("link").focus();$("link").select()}
};
$("share").onclick=async()=>{
  try{await navigator.share({title:w.title,text:label(race),url:$("link").value})}catch(e){if(e.name!=="AbortError")$("copy").click()}
};
function openPage(){
  restoreChoice();
  if(/^#(push|squat|situp)$/.test(location.hash)){
    reset();
    document.querySelector('[name="move"][value="'+location.hash.slice(1)+'"]').checked=true;
    syncChoice();
    history.replaceState(null,"",location.pathname);
    window.scrollTo(0,0);
  }
  const match=location.hash.match(/^#join-([a-zA-Z0-9_-]{32})$/);
  if(match){
    reset();invite=match[1];save("invite",invite);syncChoice();
    history.replaceState(null,"",location.pathname);
  }
  if(invite){
    syncChoice();
    if(signed)act("preview",{link:invite});
    else {
      show("options",false);text("choice",w.friends);text("create",w.sign+" · "+w.accept);
    }
  }else if(signed && read("ref"))act("poll",{ref:read("ref")});
  else if(signed)act("list");
}
document.addEventListener("visibilitychange",()=>{
  if(document.hidden && stream)releaseCamera();
  if(document.hidden && search)abandon();
  if(race && !race.result){
    if(!document.hidden && race.start)holdScreen();
    paint();schedule(100);
  }
});
window.addEventListener("storage",e=>{if(e.key==="obm.active.v1")location.reload()});
window.addEventListener("hashchange",openPage);
window.addEventListener("pagehide",()=>{abandon();++epoch;clearTimeout(timeout);releaseCamera();releaseScreen()});
window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
setInterval(tick,100);
openPage();
