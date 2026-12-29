const fs=require("node:fs");
const words=require("./duel-copy.json");
const path=lang=>(lang==="en"?"/":"/"+lang+"/")+"duels/";
const arena=require("./arena-copy.json");
const icon=(paths)=>'<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths+'"/></svg>';
const cameraIcon=icon("M3 5h12v14H3z M15 10l6-4v12l-6-4");
const clockIcon=icon("M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0M10 2h4M12 14l3-3M19 7l1-1");
const searchIcon=icon("M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5");
const peopleIcon=icon("M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M1 20a8 8 0 0 1 16 0M16 4a4 4 0 0 1 0 8M18 13a8 8 0 0 1 5 7");
const trophy=icon("M6 4h12v5a6 6 0 0 1-12 0zM6 6H2c0 4 1 6 5 6M18 6h4c0 4-1 6-5 6M12 15v5m-4 0h8");
const cup=icon("M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 10h2a3 3 0 0 1 0 6h-2M7 3v2m4-3v3m4-2v2");
function coffee(lang,place){
  const name=arena[lang].support;
  return `<a class="supportLink" ${place==="result"?'id="supportEnd" hidden':""} href="https://buymeacoffee.com/openbeastmode" target="_blank" rel="noopener noreferrer" aria-label="${name} · Buy Me a Coffee" title="Buy Me a Coffee">${cup}<span>${place==="footer"?"Buy Me a Coffee":name}</span></a>`;
}
const sport={
  push:[55,13,"M7 41l4-8 20-8 14-6 1 13 2 9h7M31 25l14-6","M44 20l-9 11 11 8"],
  squat:[38,6,"M34 14L21 29l21 1-5 12h10M34 14l9 6h15","M21 29l12-2-5 14h8M32 14l8 2h12"],
  situp:[19,10,"M22 19l11 20 14-14 8 15h6M23 20l12 1-10-8","M18 14l-4 11 12 1"]
};
function pictogram(id){
  const [x,y,body,extra]=sport[id];
  return `<svg class="exerciseArt" width="64" height="48" viewBox="0 0 64 48" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="${extra}" stroke="currentColor" stroke-width="3" opacity=".6"/>
    <path d="${body}" stroke="currentColor" stroke-width="5"/>
    <circle cx="${x}" cy="${y}" r="5" fill="currentColor"/></svg>`;
}
function scene(label){
  return `<div class="versus" dir="ltr"><div class="fighter left"></div><div class="fighter right"></div>
    <div class="mid">${label}</div></div>`;
}
const moves=["push","squat","situp"];
function render({lang,langs,host,brand,t,names,escape:h,scriptData:json,movements,home,beast}) {
  const url=host+path(lang);
  const seo=require("./arena-search.json")[lang];
  const title=seo.title+" | Arena · "+brand;
  const c={...words[lang],...arena[lang],push:t("Push-up"),pullup:t("Pull-up"),share:t("Share"),
    copied:t("Copied"),sign:t("Sign in"),back:t("Back"),reps:t("Reps"),close:t("Close"),
    safety:t("Warm up for 5–10 minutes. Rest longer if needed. Stop for pain or loss of control.")};
  for(const key of ["friends","live","create","copy","accept","leave","you","closed","ready","adult","limit","nextInvite","offline","waitingPeer","remaining"]) c[key]=beast[key];
  const langLinks=langs.map(l=>'<a lang="'+l+'" hreflang="'+l+'" href="'+path(l)+'">'+h(names[l])+'</a>').join("");
  const alternate=[...langs,"x-default"].map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+host+path(l==="x-default"?"en":l)+'">').join("\n");
  const schema={"@context":"https://schema.org","@graph":[
    {"@type":"WebPage",url,name:title,description:seo.desc,inLanguage:lang,image:host+"/arena-rivals.webp?v=2"},
    {"@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:brand,item:host+home},{"@type":"ListItem",position:2,name:'Arena | '+c.title,item:url}]}]};
  const radio=(group,key,label,checked=false)=>`<label><input type="radio" name="${group}" value="${key}" ${checked?"checked":""}><span>${group==="move"?pictogram(key):""}${h(label)}</span></label>`;
  const html=`<!doctype html>
<html lang="${lang}" dir="${["ar","fa"].includes(lang)?"rtl":"ltr"}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${h(title)}</title><meta name="description" content="${h(seo.desc)}">
<link rel="canonical" href="${url}">
${alternate}
<meta property="og:title" content="${h(title)}"><meta property="og:type" content="website">
<meta property="og:url" content="${url}"><meta property="og:description" content="${h(seo.desc)}">
<meta property="og:image" content="${host}/arena-rivals.webp?v=2"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#000000"><link rel="icon" href="/brand.webp">
<link rel="preload" as="image" href="/arena-rivals.webp?v=2">
<link rel="stylesheet" href="/studio.css?v=1"><link rel="stylesheet" href="/duels.css?v=arena10"><link rel="stylesheet" href="/arena-entry.css?v=2">
<script type="application/ld+json">${json(schema)}</script><script type="application/json" id="words">${json(c)}</script>
<script defer src="/shell.js?v=19"></script>
<script type="module" src="/duels.js?v=arena14"></script></head>
<body class="racePage">
<header><a href="${home}"><img src="/brand.webp" width="32" height="32" alt="">${brand}</a>
${coffee(lang,"header")}<details id="languages"><summary>${h(names[lang])}</summary><nav>${langLinks}</nav></details></header>
<main>
<section id="lobby">
<div class="lead">
${scene('<h1>Arena</h1><span class="ruleMark" aria-hidden="true"></span><bdi>1v1</bdi>')}
<div id="stats" hidden>${["rating","games","wins"].map(k=>'<div><bdi id="stat-'+k+'"></bdi><span>'+h(c[k])+'</span></div>').join("")}</div>
</div>
<div class="setup">
<div id="existing"></div>
<fieldset id="options">
<legend class="sr">${h(c.pick)}</legend>
<div class="tabs"><button type="button" id="ranked" aria-pressed="true">${trophy}${h(c.ranked)}</button><button type="button" id="friendly" aria-pressed="false">${peopleIcon}${h(c.private)}</button></div>
<h2>${h(c.pick)}</h2>
<div class="line moves">${moves.map(m=>radio("move",m,c[m],m==="push")).join("")}</div>
<div id="shuffleInfo">${icon("M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-1 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3")}<strong>${h(c.shuffle)}</strong></div>
<div id="rankTier" hidden><span>${h(c.yourTarget)} <strong><bdi id="tierTarget"></bdi></strong></span><span id="tierNext"></span></div>
<div id="modeSwitch" hidden class="line modeSwitch">${radio("kind","time",c.timerMode,true)}${radio("kind","goal",c.goalMode)}</div>
<div id="durations" hidden class="line">${[30,60,90].map(n=>radio("seconds",n,c.timed.replace(/60|۶۰/,String(n)),n===60)).join("")}</div>
<div id="targets" hidden class="line">${[10,15,30,50,100].map(n=>radio("target",n,n,n===30)).join("")}</div>
<div id="privateSettings" hidden>
<div class="meta"><span>${cameraIcon}${h(c.required)}</span></div>
</div>
</fieldset>
<div id="rankInfo">
<p><span id="modeRule">${h(c.drawRule)} ${h(c.required)}</span> ${h(c.fallback)}</p></div>
<p id="choice"></p>
<button id="find" class="hot">${searchIcon}<span id="findText">${h(c.find)}</span></button>
<button id="create" class="hot" hidden>${h(c.create)}</button>
<p class="quota" id="quotaRow" hidden>${h(c.limit)}<span id="quota"></span></p>
<button id="test">${cameraIcon}${h(c.test)}</button>
</div></section>
<section id="queue" hidden>
<div class="queueKicker"><span>Arena</span> / <bdi id="queueMove"></bdi></div>
${scene('<div class="radar" aria-hidden="true"><i></i><i></i><i></i><b></b></div>')}
<h2 id="looking" role="status">${h(c.seeking)}</h2>
<div id="elapsed" dir="ltr" role="timer">00:00</div>
<p id="pool"></p>
<button id="cancel">${h(c.cancel)}</button>
<button id="retry" hidden class="hot">${h(c.retry)}</button>
<button id="ask" hidden>${h(c.friends)}</button>
</section>
<section id="arena" hidden>
<div class="arenaHead"><button class="small" id="back">${h(c.back)}</button><strong id="format"></strong></div>
<div id="clash" hidden>${scene('<strong class="vsign">VS</strong>')}
<div class="ratings"><span>${h(c.you)} <bdi id="selfRate"></bdi></span><span><span id="rivalName">${h(c.peer)}</span> <bdi id="otherRate"></bdi></span></div></div>
<h2 id="status" role="status"></h2>
<div id="drawResult" hidden aria-live="polite"><span id="drawType"></span><strong id="drawValue"></strong><p id="drawRule"></p></div>
<div id="readyTime" hidden>${h(c.prep)} <bdi id="until" role="timer"></bdi></div>
<div id="verdict" hidden><strong id="delta"></strong><span id="outcome"></span></div>
<div id="clock" dir="ltr" role="timer"></div>
<div class="scores" hidden id="scores">
<div><span>${h(c.you)}</span><strong id="me">0</strong><progress id="myBar"></progress></div>
<div><span id="rivalScoreName">${h(c.peer)}</span><strong id="other">0</strong><progress id="theirBar"></progress></div>
</div>
<div id="send" hidden><input id="link" dir="ltr" readonly aria-label="${h(c.copy)}">
<div class="row"><button id="copy">${h(c.copy)}</button><button class="hot" id="share">${h(c.share)}</button></div></div>
<p id="cue"></p>
<div id="cameraBox" hidden><video id="view" autoplay playsinline muted></video><canvas id="bones" aria-hidden="true"></canvas><span id="probe" hidden></span></div>
<p id="tracking" role="status"></p>
<button id="camera" class="hot" hidden>${cameraIcon}${h(c.enable)}</button>
<div id="check" hidden><p>${h(c.safety)}</p><label><input type="checkbox" id="adult">${h(c.adult)}</label></div>
<button id="ready" class="hot" hidden>${h(c.ready)}</button>
<button id="accept" class="hot" hidden>${h(c.accept)}</button>
<button id="again" class="hot" hidden>${h(c.more)}</button>
${coffee(lang,"result")}
<button id="stop" class="small" hidden>${h(c.leave)}</button>
</section>
<p id="alert" role="alert"></p>
<div id="recent"></div>
<dialog id="quit" aria-labelledby="confirmText"><p id="confirmText"></p><div class="row"><button id="stay">${h(c.back)}</button><button class="hot" id="confirm">${h(c.leave)}</button></div></dialog>
<aside id="guide"><h2>${h(c.title)}</h2><p>${h(c.drawRule)} ${h(c.goalRule)} ${h(c.ladder.replace(/60|۶۰/,"30 / 60 / 90"))}</p>
<h3>${h(seo.count)}</h3><p>${h(c.framePush)} ${h(c.pushCue)} ${h(c.privacy)} ${h(c.fair)}</p>
<h3>${h(seo.opponent)}</h3><p>${h(c.ranked)} · ${h(c.fallback)} ${h(c.botRule)}</p>
<div class="technique">${moves.map(m=>`<article id="${m}"><h3>${m==="situp"?h(c[m]):'<a href="'+movements.href(lang,m)+'">'+h(c[m])+' ↗</a>'}</h3><p>${m==="push"?h(c.kneesUp):h(m==="situp"?c.frameSit:c.frameSquat)+" "+h(c[m+"Cue"])}</p></article>`).join("")}</div>
<p>${h(c.safety)}</p></aside></main>
<footer><a href="${home}#challenges">Beast Challenges</a><a href="${movements.href(lang)}">${h(movements.directory(lang))}</a></footer>
</body></html>`;
  fs.mkdirSync("dist"+path(lang),{recursive:true});
  fs.writeFileSync("dist"+path(lang)+"index.html",html+"\n");
  return url;
}
module.exports={render,path,words,coffee,trophy,arena};
