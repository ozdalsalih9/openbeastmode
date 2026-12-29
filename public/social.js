// A duel URL contains a one-use capability in its fragment. Only the explicit
// accept button can redeem it. An anonymous board request needs no session.
const beastSocial=(()=>{
  const w=beastUI.words, routes=beastEngine.routes, art=progressTools.art;
  const root=document.querySelector("#bcChoices");
  if(!root)return;
  const box=document.createElement("dialog");
  box.className="qPanel vsPanel";
  box.setAttribute("aria-labelledby","vsTitle");
  box.innerHTML='<div class="qHead">'+claw+'<h2 id="vsTitle">Beast Challenges</h2><button class="qIcon" data-vs="close" aria-label="'+attrText("Close")+'">'+art.close+'</button></div>'+
    '<div class="qBody"><div class="vsNav"></div><div class="vsError" role="alert"></div><div class="vsPage"></div></div>';
  document.body.append(box);
  const find=sel=>box.querySelector(sel);
  const pairIcon='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0m3-13v7m-3.5-3.5h7"/></svg>';
  const nav=()=>'<button data-vs="list">'+pairIcon+w.friends+'</button><button data-vs="board">'+art.cup+w.board+'</button>';
  const bar=document.createElement("div");
  bar.className="vsNav vsLaunch";
  bar.innerHTML=nav();
  root.before(bar);
  bar.onclick=e=>{const b=e.target.closest("button");if(b)open(b.dataset.vs);};
  find(".vsNav").innerHTML=nav();
  const page=find(".vsPage"),error=find(".vsError");
  const button=(op,label,cls="")=>'<button type="button" data-vs="'+op+'" class="'+cls+'">'+label+'</button>';
  const guest=()=>button("login",t("Sign in")+" / "+t("Create account"),"vsPrimary");
  const id=()=>memberSync.user?.id;
  const alias=name=>'<bdi dir="ltr">Beast · '+name+'</bdi>';
  const title=k=>'<bdi dir="ltr">'+routes[k].name+'</bdi>';
  let tab,code,invite,revision=0,busy=false,last="",timer,viewer;
  function board(data) {
    const me=data.mine;
    function row(r){
      const mine=r.alias===me?.alias;
      return '<div class="vsRank vsPlace'+r.rank+(mine?' vsMine':'')+'"><bdi>#'+r.rank+'</bdi><strong>'+
        alias(r.alias)+(mine?' <small>'+w.you+'</small>':'')+'</strong><span aria-label="'+w.badges+'">'+
        art.cup+r.badges+'</span><bdi>'+r.points+'</bdi></div>';
    }
    return '<div class="vsWorld"><div>'+art.cup+' '+t("All time")+'</div><strong>'+
      (me?'#'+me.rank:'TOP 50')+'</strong>'+(me?'<bdi>'+me.points+' / 400</bdi>':'')+'</div>'+
      '<p>'+w.ranking+'</p>'+(id()?button(me?"hide":"publish",me?w.hide:w.join,me?"vsMuted":"vsPrimary"):guest())+
      (me&&!data.top.some(r=>r.alias===me.alias)?row(me):"")+
      '<div class="vsLine"><strong>'+w.board+'</strong>'+button("refresh",t("Sync now"))+'</div>'+
      (data.top.length?data.top.map(row).join(""):'<div class="vsBlank">'+w.empty+'</div>');
  }
  function meter(name,value,k){
    const goal=routes[k].goal;
    return '<div class="vsMeter"><div>'+name+'<bdi>'+value+' / '+goal+' · '+Math.floor(value*100/goal)+'%</bdi></div>'+
      '<progress value="'+value+'" max="'+goal+'" aria-label="'+routes[k].name+'"></progress></div>';
  }
  const url=token=>location.origin+(locale==="en"?"/":"/"+locale+"/")+"#duel-"+token;
  const stateName=key=>({work:w.live,rest:t("Rest"),paused:t("Workout paused"),done:t("Workout complete")})[key];
  const formatTime=seconds=>new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short"}).format(seconds*1000);
  const barRow=(person,stats,state)=>'<div class="vsCounter"><span>'+person+'</span><bdi>'+
    (stats?stats.sets+' / '+stats.total:'')+'</bdi><progress max="'+(stats?.total||1)+'" value="'+(stats?.sets||0)+
    '" aria-label="'+attrText("Sets completed")+'"></progress><small>'+state+'</small></div>';

  // A live channel is created only when a member explicitly starts from a
  // particular match. A failed pulse cannot interrupt the local workout.
  function session(pair,key){
    const uid=id();
    let mine,peer,error="",interval,busy=false,queued=false,closed=false,ended=false;
    const node=document.createElement("div");
    node.className="vsCounters";
    function render(){
      node.innerHTML=barRow(w.you,mine,stateName(mine.status))+
        barRow(alias(pair.alias),peer,error||(peer?stateName(peer.status):w.waitingPeer));
    }
    async function transmit(){
      if(busy){queued=true;return;}
      if(ended||!mine||!uid||id()!==uid||document.hidden&&!closed)return;

      busy=true;
      try{
        const reply=await memberSync.social({op:"pulse",id:uid,ref:pair.ref,code:key,...mine});
        error="";peer=reply.peer;
      }catch(e){
        peer=null;
        error=e.code==="closed"?w.closed:w.offline;
        if(e.code==="closed"||e.code==="expired"){ended=true;clearInterval(interval);}
      }finally{
        busy=false;
        if(!closed)render();
        if(queued){queued=false;void transmit();}
      }
    }
    function show(name,stats,frame){
      mine={sets:stats.sets,total:stats.totalSets,status:name};
      if(frame.querySelector(".lvTrack"))frame.querySelector(".lvTrack").after(node);
      else frame.querySelector(".lvCenter h2")?.after(node);
      render();
      if(!interval)interval=setInterval(transmit,2500);
      void transmit();
    }
    function close(){
      clearInterval(interval);
      closed=true;
      if(mine&&mine.status!=="done"){mine.status="exit";void transmit();}
    }
    return {show,close};
  }
  function match(r) {
    const link=r.invite;
    const pending=link?'<p>'+formatTime(r.expires)+'</p>'+
      '<input dir="ltr" readonly aria-label="'+w.copy+'" value="'+url(link)+'">'+
      '<div class="vsLine">'+button("copy",w.copy,"vsPrimary")+(navigator.share?button("share",art.share+t("Share")):"")+'</div>':"";
    const join=link?"":'<div class="vsLive">'+(r.live?'<div class="vsNow">'+stateName(r.live.status)+' · '+t("Sets completed")+' <bdi>'+r.live.sets+' / '+r.live.total+'</bdi></div>':"")+
      '<button data-vs="live" class="vsPrimary" data-code="'+r.code+'" data-alias="'+r.alias+'">'+w.live+'</button></div>';
    return '<section class="vsMatch" data-ref="'+r.ref+'"><div class="vsLine"><strong>'+title(r.code)+
      '</strong><small dir="ltr">VS · '+r.ref.slice(-5).toUpperCase()+'</small></div>'+
      (r.code==="push"?'<p class="vsMuted">'+w.dailyBest+' · '+w.push+'</p>':"")+
      meter(w.you,r.me,r.code)+(link?pending:meter(alias(r.alias),r.peer,r.code))+join+
      '<div class="vsLine"><button data-vs="train" data-code="'+r.code+'">'+t("View workout")+'</button>'+
      button("leave",w.leave,"vsMuted")+'</div></section>';
  }
  let matches=[];
  function inviteControl(){
    const create=find('[data-vs="create"]');
    if(!create)return;
    const previous=matches.find(r=>r.code===code&&r.invite);
    create.disabled=!previous&&create.dataset.left==="0";
    create.innerHTML=previous?w.copy:pairIcon+w.create;
  }
  function friends(data){
    const policy='<p>'+w.policy+'</p>';
    if(!id())return '<div class="vsWorld">'+pairIcon+'<strong>1 VS 1</strong></div>'+policy+guest();
    matches=data.pairs;
    let offer="";
    if(data.offer==="closed")offer='<div class="vsBlank">'+w.closed+'</div>';
    else if(data.offer)offer='<div class="vsMatch vsOffer"><strong>'+title(data.offer.code)+'</strong><p>'+
      alias(data.offer.alias)+'</p>'+policy+button("accept",w.accept,"vsPrimary")+'</div>';
    if(data.offer&&data.offer!=="closed")return offer;
    const limit='<div class="vsQuota">'+w.limit+' · '+w.remaining+' <bdi>'+data.left+'</bdi>'+
      (data.reset?'<br>'+w.nextInvite+' · '+formatTime(data.reset):"")+'</div>';
    const issue='<div class="vsIssue"><select aria-label="Beast Challenges">'+Object.entries(routes).map(([key,r])=>
      '<option value="'+key+'" '+(key===code?'selected':'')+'>'+r.name+'</option>').join("")+'</select>'+
      policy+limit+'<button data-vs="create" data-left="'+data.left+'" class="vsPrimary"></button></div>';
    return offer+'<div class="vsLine"><strong>'+w.you+' · '+alias(data.alias)+'</strong>'+button("refresh",t("Sync now"))+'</div>'+
      (matches.length?'<details class="vsForm"><summary>'+w.create+'</summary>'+issue+'</details>':issue)+
      matches.map(match).join("");
  }
  function message(e){
    error.textContent=e.code==="daily"?w.limit:e.code==="full"?w.full:t(e.code==="wait"?"Try again in a minute.":e.code==="expired"?"Sign in again.":"Please try again later.");
    if(e.code==="expired")error.appendChild(Object.assign(document.createElement("button"),{textContent:t("Sign in"),onclick:()=>location.reload()}));
    else error.insertAdjacentHTML("beforeend",button("refresh",t("Sync now")));
  }
  async function update(op=tab,params={},quiet=false){
    if(!box.open||busy)return;
    const turn=++revision;
    busy=true;
    const who=id();
    viewer=who;
    error.textContent="";
    box.setAttribute("aria-busy","true");
    try{
      if(who && window.obmCollection.status!=="synced" && !quiet && !["leave","hide"].includes(op)) {
        await window.obmCollection.sync();
        if(turn!==revision||!box.open||who!==id())return;
      }
      const data=(!who&&op==="list")?{}:await memberSync.social({id:who,op,...params,
        ...(invite&&["list","accept"].includes(op)?{invite}:{})});
      if(turn!==revision||!box.open||who!==id())return;
      if(who&&window.obmCollection.status!=="synced") error.textContent=t("Account sync")+" · "+t("Please try again later.");
      if(data.offer?.code)code=data.offer.code;
      if(op==="accept"||data.offer==="closed")invite=null;
      const fingerprint=JSON.stringify(data);
      if(!quiet||last!==fingerprint){
        last=fingerprint;
        const y=box.scrollTop;
        page.innerHTML=tab==="board"?board(data):friends(data);
        inviteControl();
        box.scrollTop=y;
        if(data.selected)find('[data-ref="'+data.selected+'"]')?.scrollIntoView({block:"center"});
      }
    }catch(e){
      if(turn!==revision)return;
      page.replaceChildren();last="";
      message(e);
    }finally{
      if(turn===revision){busy=false;box.removeAttribute("aria-busy");}
    }
  }
  function select(next){
    tab=next;last="";
    for(const b of box.querySelectorAll(".vsNav button"))b.setAttribute("aria-pressed",String(b.dataset.vs===tab));
    page.innerHTML=waiting("Syncing…");
    box.scrollTop=0;
    void update();
  }
  async function open(next="list",key="titan",token=null){
    if(memberSync.booting)await memberReady;
    if(box.open)return;
    code=key;invite=token;busy=false;
    box.showModal();
    select(next);
    clearInterval(timer);
    timer=setInterval(()=>{
      if(box.open&&!document.hidden&&!document.querySelector("#memberPanel").open&&
         !error.textContent&&!box.querySelector("select:focus,input:focus,.vsForm[open]")&&(id()||tab==="board"))void update(tab,{},true);
    },5000);
  }
  box.onchange=e=>{if(e.target.matches("select")){code=e.target.value;inviteControl();}};
  box.onclick=async e=>{
    const b=e.target.closest("[data-vs]");
    if(!b)return;
    const op=b.dataset.vs,card=b.closest(".vsMatch");
    if(op==="close"){box.close();return;}
    if(busy)return;
    if(op==="board"||op==="list")return select(op);
    if(op==="refresh")return update();
    if(op==="login"){
      document.querySelector("#memberPanel").addEventListener("close",()=>{if(box.open)select(tab);},{once:true});
      return members.open();
    }
    if(op==="create"){
      const old=matches.find(r=>r.code===code&&r.invite);
      if(old){
        const entry=find('[data-ref="'+old.ref+'"]');
        entry.scrollIntoView({block:"center"});
        entry.querySelector('[data-vs="copy"]').click();
        return;
      }
    }
    if(op==="train"||op==="live"){
      box.close();
      document.querySelector(".bcPanel[open]")?.close();
      beastUI.open(b.dataset.code,op==="live"?{ref:card.dataset.ref,alias:b.dataset.alias}:null);return;
    }
    if(op==="share"||op==="copy"){
      const input=card.querySelector("input");
      try{
        if(op==="share")await navigator.share({title:"Beast Challenges",url:input.value});
        else {await navigator.clipboard.writeText(input.value);b.textContent=t("Copied");}
      }catch(err){if(err.name!=="AbortError"){input.focus();input.select();}}
      return;
    }
    if(op==="leave"&&!confirm(w.leave+"?"))return;
    if(op==="hide"&&!confirm(w.hide+"?"))return;
    if(op==="publish"&&!confirm(w.ranking+"\n\n"+w.join+"?"))return;
    await update(op,op==="leave"?{ref:card.dataset.ref}:op==="create"?{code}:{});
  };
  box.onclose=()=>{if(box.open)return;clearInterval(timer);revision++;busy=false;invite=null;page.replaceChildren();};
  window.addEventListener("obm:membership",()=>{
    if(box.open&&id()!==viewer){revision++;busy=false;select(tab);}
  });
  const hash=()=>{
    const token=/^#duel-([A-Za-z0-9_-]{32})$/.exec(location.hash);
    if(token||location.hash==="#leaderboard"||location.hash==="#friends"){
      const next=location.hash==="#leaderboard"?"board":"list";
      history.replaceState(null,"",location.pathname+location.search+"#challenges");
      if(box.open)box.close();
      void open(next,"titan",token?.[1]);
    }
  };
  window.addEventListener("hashchange",hash);
  memberReady.then(hash);
  return {open,session};
})();
