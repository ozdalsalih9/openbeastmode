// MediaPipe normalized landmark coordinates. Correct for the frame aspect ratio
// before measuring angles. All thresholds are heuristics in the image plane.
function angle(a,b,c) {
  const x=a.x-b.x, y=a.y-b.y, u=c.x-b.x, v=c.y-b.y;
  if (Math.min(Math.hypot(x,y),Math.hypot(u,v))<0.015) return NaN;
  return Math.atan2(Math.abs(x*v-y*u),x*u+y*v)*180/Math.PI;
}
function visible(p) {
  return p && p.visibility>=0.58 && p.x>0.005 && p.x<0.995 && p.y>0.005 && p.y<0.995;
}
function phase(move,points,ratio) {
  const pixel = i=>({x:points[i].x*ratio,y:points[i].y});
  if (move==="pullup") {
    if (![9,10,11,12,13,14,15,16,23,24].every(i=>visible(points[i]))) return -1;
    const arms=[0,1].map(k=>angle(pixel(11+k),pixel(13+k),pixel(15+k)));
    const hands=(points[15].y+points[16].y)/2;
    const shoulders=(points[11].y+points[12].y)/2;
    const torso=(points[23].y+points[24].y)/2-shoulders;
    // A high pull can bring the chest level with the bar. Wrists may then
    // be below the shoulders even while both hands remain on the bar.
    if (torso<.08 || hands>shoulders+torso*.4) return -1;
    if (Math.min(...arms)>150 && points[9].y>hands+0.1) return 0;
    if (Math.max(...arms)<100 && (points[9].y+points[10].y)/2 < hands+0.015) return 1;
    return 2;
  }
  return -1;
}

// A short dropout should not erase a whole rep, but no missing frame can
// confirm an endpoint. Timings match the server's ordered camera events.
const tracked=p=>p && p.visibility>=.40 && p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// The torso can completely hide the lower body during a frontal push-up.
function frontPose(p,ratio){
  if(![11,12].every(i=>tracked(p[i])))return;
  const xy=i=>({x:p[i].x*ratio,y:p[i].y});
  const arms=[0,1].map(i=>{
    const s=xy(11+i),elbow=p[13+i];
    const e=elbow && elbow.visibility>=.35 && elbow.x>=-.08 && elbow.x<=1.08 &&
      elbow.y>=0 && elbow.y<=1?xy(13+i):null;
    const w=tracked(p[15+i])?xy(15+i):null;
    return {s,e,w};
  }).sort((a,b)=>a.s.x-b.s.x);
  const [a,b]=arms,width=b.s.x-a.s.x;
  const sy=(a.s.y+b.s.y)/2,cx=(a.s.x+b.s.x)/2;
  if(width<.10 || Math.abs(a.s.y-b.s.y)>.55*width)return;
  if(!a.e || !b.e)return {missing:true};
  const gap=(a.e.y+b.e.y)/2-sy;
  const hands=a.w && b.w && b.w.x-a.w.x>.5*width &&
    arms.every(({w,s})=>w.y>s.y && Math.abs(w.x-s.x)<1.25*width);
  const wy=hands?(a.w.y+b.w.y)/2:null;
  const h=hands?wy-sy:2*gap;
  // A low phone foreshortens both upper arms. Don't require elbow lockout.
  const raised=gap>.27*width && gap>.045 && arms.every(({s,e})=>e.y>s.y+.12*width) &&
    (!hands || h>.52*width && arms.every(({e,w})=>e.y<w.y+.09*width));
  return {arms,width,sy,cx,gap,hands,wy,h,raised,ratio};
}

// Check support only at the top. From the front, overlapping feet are
// common. Two clearly elevated knees with visible hips also give a usable
// starting position if the detector can't separate the feet.
function plankHint(p,pose){
  const {hands,wy,h,sy,cx,width}=pose;
  let raisedKnees=0,foot=false,lowKnees=0;
  for(const k of [0,1]){
    const hip=p[23+k],knee=p[25+k];
    if(hands && tracked(knee) && (knee.y>=wy-.015*h ||
        (tracked(hip) && hip.y-sy>.54*h && knee.y>=wy-.09*h))){
      if(visible(knee) || ++lowKnees===2)return "kneesUp";
    }
    if(hands && tracked(hip) && tracked(knee) && hip.y>sy-.15*h &&
       knee.y>hip.y-.12*h && knee.y<wy-.14*h)raisedKnees++;
    for(const i of [27+k,29+k,31+k]){
      const q=p[i];
      if(q && q.visibility>=.28 && q.x>=0 && q.x<=1 && q.y>=0 && q.y<=1 &&
         Math.abs(q.x*pose.ratio-cx)<1.6*width && q.y>sy-.2*h)foot=true;
    }
  }
  return foot || raisedKnees===2 ? null : "supportPush";
}

function closePush(){
  let top,start,turn,last,seen,up=0,down=0,missingSince,supportAt,kneeFrames=0;
  const reset=()=>{top=turn=missingSince=supportAt=null;up=down=kneeFrames=0};
  const state=(hint,armsOnly=false)=>({visible:!hint,rep:false,step:turn!=null?2:top?1:0,
    armsOnly,hint:hint || (top && turn==null?"lower":"extend")});
  function invalid(hint){reset();return state(hint)}
  return (pose,now,p)=>{
    if(now<=last || now-last>500 || (top && now-start>12000))reset();
    last=now;
    if(!pose || pose.missing){
      up=down=0;
      if(top && now-seen<=260)return state(null,true);
      return invalid("framePush");
    }
    seen=now;
    const {arms,sy,gap,width,cx,wy}=pose;
    const scale=top?Math.max(.62*top.width,Math.min(top.width,1.1*top.h),.54*top.h):width;
    const travel=top ? sy-top.sy : 0;
    const extended=pose.raised && (!top || (travel<(turn==null ? .16 : .25)*scale && gap>=(turn==null ? .82 : .68)*top.gap &&
      arms.every(({e,s,w},i)=>{
        const prev=top.arms[i];
        if(e.y-s.y<.56*(prev.e.y-prev.s.y))return false;
        // The elbows can start bending before the shoulders begin to drop.
        if(!pose.hands || !top.hands)return true;
        return angle(s,e,w)>=Math.min(turn==null?145:128,angle(prev.s,prev.e,prev.w)-(turn==null?18:32));
      })));
    if(!extended && !top)return invalid("extend");

    // Shoulder travel and compression of BOTH arms establish depth.
    // No leg, foot or hip data is used between the two plank checks.
    if(top && Math.abs(cx-top.cx)>.48*scale)return invalid("steady");
    if(!extended){
      missingSince=null;
      kneeFrames=up=0;
      const low=travel>.42*scale && gap<.74*top.gap && arms.every(({s,e,w},i)=>{
        const prev=top.arms[i];
        const bent=gap<.48*top.gap || (pose.hands && angle(s,e,w)<147) ||
          (!pose.hands && travel>.55*scale && gap<.63*top.gap);
        return bent && s.y-prev.s.y>.27*scale && e.y-s.y<.92*(prev.e.y-prev.s.y);
      });
      // A quick bottom can last just one sample at a phone's frame rate.
      // Confirm it with a neighbouring sample of the descent or ascent.
      const near=travel>.32*scale && gap<.81*top.gap;
      const confirmed=(low && down>0) || (near && down===2);
      down=low?2:near?1:0;
      if(turn==null && confirmed && now-start>=150)turn=now;
      return state(null,true);
    }

    down=0;
    const hint=plankHint(p,pose);
    if(hint==="kneesUp"){
      up=0;
      // A single low knee estimate is noisy when the body overlaps it.
      if(++kneeFrames<2 && top)return state(null,true);
      return invalid(hint);
    }
    kneeFrames=0;
    if(!hint)supportAt=now;
    if(hint){
      // Allow one return using a recent verified top with anchored hands.
      // Never start from arms alone or refresh this evidence on a blind return.
      const recent=top && now-supportAt<=4000 && pose.hands && top.hands;
      if(!recent){
        up=0;
        missingSince??=now;
        if(top && now-missingSince<950)return state(null,true);
        return invalid(hint);
      }
    }
    missingSince=null;
    if(top && pose.hands && top.hands && (Math.abs(wy-top.wy)>.3*scale ||
       arms.some(({w},i)=>dist(w,top.arms[i].w)>.60*scale)))return invalid("steady");
    let cycle=null;
    if(++up>=2){
      if(turn!=null && now-turn>=120 && now-start>=450)cycle=[start,turn,now];
      if(!top || turn!=null || sy<=top.sy)top=pose;
      start=now;turn=null;
      if(cycle && hint){
        // The next rep needs fresh support evidence before descending.
        reset();
        return {visible:true,armsOnly:true,rep:true,cycle,step:1,hint:"lower"};
      }
    }
    return {...state(null,!!hint),rep:!!cycle,cycle};
  };
}

// A sit-up is a torso rotation about a relatively stationary hip. Feet and
// knees are often offscreen or hidden by the arms at the top of the rep.
function sitCounter(){
  let base,turn,origin,start,seen,last,previous,frames;
  const reset=()=>{base=turn=origin=null;frames=0;previous=-1};
  reset();
  return (p,ratio,now)=>{
    if(now<=last || now-last>650 || (base && now-start>12000))reset();
    last=now;
    const samples=[];
    for(const k of [0,1]){
      if(!tracked(p?.[11+k]) || !tracked(p?.[23+k]))continue;
      const shoulder=p[11+k],hip=p[23+k];
      samples.push([shoulder,hip]);
    }
    const missing=()=>{
      if(now-seen>250)reset();
      return {rep:false,visible:false,step:0,hint:"frameSit"};
    };
    if(!samples.length)return missing();
    const mid=i=>({x:ratio*samples.reduce((a,b)=>a+b[i].x,0)/samples.length,
      y:samples.reduce((a,b)=>a+b[i].y,0)/samples.length});
    const s=mid(0),h=mid(1),len=dist(s,h);
    if(len<.09)return missing();
    const tilt=Math.atan2(h.y-s.y,Math.abs(s.x-h.x))*180/Math.PI;
    const pos=tilt>=49?1:tilt>=-31 && tilt<=24?0:2;
    seen=now;
    frames=previous===pos?frames+1:1;previous=pos;
    let cycle=null;
    if(pos!==2 && frames>=2){
      const current={s,h,len,tilt};
      if(!base || (pos===origin && turn==null)){
        base=current;origin=pos;start=now;
      }else{
        const scale=Math.max(len,base.len);
        const stable=dist(base.h,h)<.46*scale && Math.min(len,base.len)>.43*scale;
        if(pos!==origin && turn==null && stable && now-start>=150 &&
           Math.abs(tilt-base.tilt)>=37 && (origin?s.y-base.s.y:base.s.y-s.y)>.40*scale){
          turn=now;
        }else if(pos===origin && turn!=null && now-turn>=120){
          if(stable && now-start>=450 && dist(base.s,s)<.44*scale)cycle=[start,turn,now];
          base=current;turn=null;start=now;
        }
      }
    }
    const atTop=turn==null?origin===1:origin===0;
    return {rep:!!cycle,cycle,visible:true,step:!base?0:turn==null?1:2,
      hint:!base?"frameSit":atTop?"sitDown":"sitUp"};
  };
}

// Check the full side profile only in the extended plank.
function pushPose(points,ratio) {
  const xy=i=>({x:points[i].x*ratio,y:points[i].y});
  const candidates=[];
  for(const k of [0,1]){
    const ids=[11,13,15,23,25,27].map(j=>j+k);
    if(!ids.every(i=>visible(points[i])))continue;
    const [s,e,w,h,n,a]=ids.map(xy);
    const span=Math.abs(s.x-a.x),dir=Math.sign(s.x-a.x);
    if(span<.32 || Math.abs(s.y-a.y)>.94*span || w.y<=s.y ||
       (h.x-n.x)*dir<.12*span || (n.x-a.x)*dir<.12*span)continue;
    const knee=angle(h,n,a),hip=angle(s,h,a),elbow=angle(s,e,w);
    if(![knee,hip,elbow].every(Number.isFinite))continue;
    // Estimate the floor at the knee along the wrist-to-toe line. Using a
    // relative distance accommodates camera pitch and different body sizes.
    let clearance=null;
    if(visible(points[31+k])){
      const toe=xy(31+k);
      if(Math.abs(toe.x-w.x)>.45*span && Math.abs(toe.x-a.x)<.32*span){
        const floor=w.y+(toe.y-w.y)*(n.x-w.x)/(toe.x-w.x);
        clearance=(floor-n.y)/span;
      }
    }
    const below=(n.y-a.y)/span;
    const confidence=Math.min(...ids.map(j=>points[j].visibility));
    candidates.push({k,s,w,a,span,knee,hip,elbow,clearance,below,confidence,dir});
  }
  return candidates.sort((a,b)=>b.confidence-a.confidence);
}
function pushCounter(){
  let top=null,turn=0,start=0,last=0,highs=0,lows=0,missingSince;
  const reset=()=>{top=null;turn=start=highs=lows=0;missingSince=null};
  function invalid(hint){
    reset();
    return {rep:false,visible:false,step:0,hint};
  }
  return (points,ratio,now)=>{
    if(now<=last || now-last>550 || (top && now-start>12000))reset();
    last=now;
    if(top){
      const arm=[11,13,15].map(i=>points?.[i+top.k]);
      if(!arm.every(tracked))return invalid("framePush");
      const [s,e,w]=arm.map(p=>({x:p.x*ratio,y:p.y}));
      const elbow=angle(s,e,w),height=w.y-s.y;
      if(dist(top.w,w)>.20*top.span)return invalid("steady");
      if(elbow<140 || height<.76*top.height){
        highs=0;missingSince=null;
        const low=elbow<=108 && height<top.height*.70 && s.y-top.s.y>.22*top.height;
        lows=low?lows+1:0;
        if(!turn && lows>=2 && now-start>=150)turn=now;
        return {visible:true,armsOnly:true,rep:false,step:turn?2:1,hint:turn?"extend":"lower"};
      }
    }
    const sides=pushPose(points||[],ratio);
    const pose=top?sides.find(p=>p.k===top.k):sides[0];
    if(!pose){
      highs=lows=0;
      missingSince??=now;
      if(top && now-missingSince<750)
        return {visible:true,armsOnly:true,rep:false,step:turn?2:1,hint:"extend"};
      return invalid("framePush");
    }
    missingSince=null;
    // A clearly grounded second knee also invalidates the cycle. Ignore
    // uncertain landmarks on the occluded side of a profile view.
    for(const p of sides){
      if(p!==pose && p.confidence<.80)continue;
      if(p.knee<149 || p.hip<144 || p.below>.115 ||
         (p.clearance!==null && p.clearance<.065))return invalid("kneesUp");
    }
    const {s,w,span,elbow}=pose;
    const height=w.y-s.y;
    const straight=pose.knee>=160 && pose.hip>=153 && pose.below<.045 &&
      (pose.clearance===null || pose.clearance>=.095);
    const extended=elbow>=140 && height>.23*span;
    if(extended && !straight)return invalid("kneesUp");
    if(top && (top.dir!==pose.dir || Math.abs(span-top.span)>.32*top.span ||
       Math.hypot(top.w.x-w.x,top.w.y-w.y)>.20*top.span ||
       Math.hypot(top.a.x-pose.a.x,top.a.y-pose.a.y)>.21*top.span))
      return invalid("steady");
    const high=extended && (!top || height>=top.height*.76);
    highs=high?highs+1:0;
    lows=0;
    let cycle=null;
    if(highs>=2){
      if(turn && now-turn>=120 && now-start>=450)cycle=[start,turn,now];
      top={...pose,height};start=now;turn=0;
    }
    return {visible:true,rep:!!cycle,cycle,step:turn?2:top?1:0,hint:top && !turn?"lower":"extend"};
  };
}

// Calibrate the projected thigh height from a standing pose. Comparing
// hip travel AND hip-to-knee compression also works head-on, where a
// projected knee angle alone can stay nearly straight throughout a squat.
function squatCounter(){
  let base,first,turn,last,seen,start,highs=0,lows=0;
  function clear(){
    base=first=turn=null;
    highs=lows=0;
  }
  const result=(hint,cycle=null)=>({
    visible:!!base,step:base?(turn==null?1:2):0,rep:!!cycle,cycle,
    hint:hint || (base && turn==null?"squatDown":"squatUp")
  });
  return (points,ratio,now)=>{
    if(now<=last || now-last>650 || (base && now-start>12000))clear();
    last=now;
    const sides=[];
    for(const k of [0,1]){
      if(![11,23,25].every(i=>tracked(points?.[i+k])))continue;
      const xy=i=>({x:points[i+k].x*ratio,y:points[i+k].y});
      const s=xy(11),h=xy(23),n=xy(25);
      const a=tracked(points[27+k])?xy(27):null;
      sides.push({k,s,h,n,a,thigh:n.y-h.y,torso:dist(s,h)});
    }
    if(!sides.length){
      highs=lows=0;
      if(base && now-seen<=320)return result();
      clear();return result("frameSquat");
    }
    seen=now;
    const aligned=sides.map(side=>[side,base?.find(b=>b.k===side.k)]).filter(([,b])=>b);
    const standing=({s,h,n,a,thigh,torso})=>torso>.075 && h.y-s.y>.55*torso &&
      thigh>Math.max(.055,.52*torso) && thigh<1.65*torso &&
      (!a || a.y>n.y+.30*thigh);
    if(!base){
      if(!sides.every(standing)){first=null;return result("squatUp");}
      if(!first || !sides.some(p=>first.some(b=>p.k===b.k && dist(p.h,b.h)<.25*b.thigh))){
        first=sides;return result("squatUp");
      }
      base=sides;start=now;return result();
    }
    if(!aligned.length){
      clear();return result("frameSquat");
    }
    const shifted=aligned.some(([p,b])=>{
      const size=b.thigh;
      return Math.abs(p.n.y-b.n.y)>.47*size || Math.abs(p.n.x-b.n.x)>.95*size ||
        p.torso<.44*b.torso || p.torso>1.55*b.torso ||
        (p.a && b.a && dist(p.a,b.a)>.44*size);
    });
    if(shifted){clear();return result("frameSquat");}
    const low=aligned.every(([p,b])=>p.h.y-b.h.y>.47*b.thigh &&
      p.thigh<.57*b.thigh && p.s.y-b.s.y>.30*b.thigh && p.s.y<p.h.y);
    const high=aligned.every(([p,b])=>Math.abs(p.h.y-b.h.y)<.22*b.thigh &&
      p.thigh>.76*b.thigh && Math.abs(p.s.y-b.s.y)<.32*b.thigh);
    lows=low?lows+1:0;
    highs=high?highs+1:0;
    if(turn==null && lows>=2 && now-start>=150)turn=now;
    let cycle=null;
    if(highs>=2){
      if(turn!=null && now-turn>=120 && now-start>=450)cycle=[start,turn,now];
      // Keep the better reference when one side is briefly hidden.
      if(sides.length>=base.length && sides.every(standing))base=sides;
      start=now;turn=null;
    }
    return result(null,cycle);
  };
}

function motionCounter(move) {
  if(move==="squat")return squatCounter();
  if(move==="situp")return sitCounter();
  if(move==="push"){
    const side=pushCounter(),front=closePush();
    let inFront=false,inProfile=false,seen=0;
    return (points,ratio,now)=>{
      if(inProfile){
        const out=side(points,ratio,now);
        inProfile=out.step>0;
        return out;
      }
      const pose=frontPose(points||[],ratio);
      if(pose && !pose.missing && (inFront || pose.raised)){
        if(!inFront)side([],ratio,now);
        inFront=true;seen=now;
        return front(pose,now,points);
      }
      if(inFront){
        const out=front(null,now);
        if(now-seen<=(out.step===2?1350:420))return out;
        inFront=false;
      }
      const out=side(points,ratio,now);
      inProfile=out.step>0;
      return out;
    };
  }
  let turn=0;
  let step=0, previous=-1, frames=0, start=0, last=0, grip=null;
  return (points,ratio,now)=>{
    let pos=phase(move,points||[],ratio);
    if (move==="pullup" && pos!==-1 && step && grip) {
      // Landmark handedness can flip briefly near the top. The centre of
      // the grip and the height of both wrists should stay anchored.
      const a=points[15], b=points[16];
      const drift=Math.max(Math.abs((a.x+b.x)/2-grip.x)*ratio,
        Math.abs(Math.min(a.y,b.y)-grip.top),Math.abs(Math.max(a.y,b.y)-grip.bottom));
      if (drift>grip.limit) pos=-1;
    }
    if (pos===-1 || now-last>650 || now-start>12000) {
      step=0;
      frames=0;
    }
    last=now;
    frames=pos===previous ? frames+1 : 1;
    previous=pos;
    let rep=false, cycle=null;
    // Require two consecutive observations of each endpoint, in order.
    if (pos===0 && frames>=2) {
      rep=step===2 && now-start>=450;
      if(rep)cycle=[start,turn,now];
      if (step!==1) {
        start=now;
        if (move==="pullup") {
          const a=points[15], b=points[16];
          grip={x:(a.x+b.x)/2,top:Math.min(a.y,b.y),bottom:Math.max(a.y,b.y),
            limit:Math.max(.055,Math.abs(points[23].y-points[11].y)*.45)};
        }
      }
      step=1;
    } else if (pos===1 && frames>=2 && step===1) {
      turn=now;
      step=2;
    }
    return {rep,cycle,visible:pos!==-1,step};
  };
}
export {motionCounter};
