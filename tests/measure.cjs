const {JSDOM}=require("jsdom"),fs=require("fs"),assert=require("node:assert");
const src=fs.readFileSync("public/shell.js","utf8");
for(const [file,expected] of [["index","lang.en"],["duels/index","lang.en"],["tr/duels/index","lang.tr"],["tr/index","lang.tr"],["tr/kardiyo/index","lang.tr"],["tr/hareketler/agirliksiz-good-morning/index","move.bodyweight-good-morning"],["cardio/high-knees/index","move.high-knees"]]){
 const {window:w}=new JSDOM(fs.readFileSync('dist/'+file+'.html','utf8'),{url:"https://openbeastmode.com/",runScripts:'outside-only',referrer:'https://l.instagram.com/'});
 const events=[];
 w.document.fonts={ready:Promise.resolve()};
 w.fetch=async(url,options)=>{
    if(url==="/api/measure") {
      assert(options.keepalive);
      events.push(JSON.parse(options.body));
      return {ok:true};
    }
    return {ok:false};
  };
 w.navigator.sendBeacon=(url,data)=>{assert.equal(url,"/api/measure");events.push(JSON.parse(data));return true};
 w.eval(src);w.obmCount('anyPlan');w.obmCount('anyPlan');
 assert.deepEqual(events[1],[['anyPlan',1,1,1]]);assert.deepEqual(events[2],[['anyPlan',0,0,0]]);
 assert(events[0].some(a=>a[0]===expected));
 const flow=[];
 w.obmCount=(...keys)=>flow.push(...keys);
 const run=w.obmJourney();
 run.update(1,4);run.update(2,4);run.update(1,4);run.update(2,4);
 run.update(4,4,true);run.update(4,4,true);run.close();
 w.dispatchEvent(new w.Event("pagehide"));
 assert.deepEqual(flow,["firstWork","halfWork","endWork"]);
 const again=w.obmJourney(.5);again.update(3,4);again.close("stop");again.close("stop");
 w.obmJourney().close("stop");w.obmJourney(.25).close("stop");w.obmJourney(.25).close("save");
 assert.deepEqual(flow.slice(3),["dropLate","dropZero","dropEarly","savedExit"]);
 assert(events[0].some(a=>a[0]==='src.Instagram'));
}
console.log('Measurement tests passed');
const pageHTML = fs.readFileSync('dist/index.html','utf8');
const backend = fs.readFileSync("measure.py","utf8").split("sources = {")[1].split("}")[0];
function simulate(referrer='',params='',prior='',age=0,privacy=false) {
  const {window:w}=new JSDOM(pageHTML,{url:"https://openbeastmode.com/"+params,runScripts:"outside-only",referrer:referrer||undefined});
  w.document.fonts={ready:Promise.resolve()};
  w.fetch=async(url,options)=>{
    if(url==="/api/measure") {
      assert(options.keepalive);
      events.push(JSON.parse(options.body));
      return {ok:true};
    }
    return {ok:false};
  };
  if(prior) {
    w.sessionStorage.setItem("obm.source",prior);
    w.sessionStorage.setItem("obm.sourceAt",String(Date.now()-age));
  }
  const events=[];
  if(privacy)Object.defineProperty(w.navigator,"globalPrivacyControl",{value:true});
  w.navigator.sendBeacon=(url,data)=>{events.push(JSON.parse(data));return true};
  w.eval(src);
  return events;
}
for(const [url,expected] of [
 ["https://www.bing.com/search?q=private","Bing"],
 ["https://yandex.com.tr/","Yandex"],["https://ya.ru/","Yandex"],
 ["https://tr.search.yahoo.com/","Yahoo"],["https://search.yahoo.co.jp/","Yahoo"],
 ["https://www.google.com.tr/","Google"],["https://duckduckgo.com/","DuckDuckGo"],
 ["https://m.search.naver.com/","Naver"],["https://m.baidu.com/","Baidu"],
 ["https://chatgpt.com/","ChatGPT"],["https://copilot.microsoft.com/","Copilot"],
 ["https://www.perplexity.ai/","Perplexity"],["https://mail.google.com/","Email"],
 ["https://l.instagram.com/","Instagram"],["https://l.facebook.com/","Facebook"],
 ["https://www.tiktok.com/","TikTok"],["https://youtu.be/","YouTube"],["https://t.co/","X"],
 ["https://www.reddit.com/","Reddit"],["https://pin.it/","Pinterest"],["https://t.me/","Telegram"],
 ["https://web.whatsapp.com/","WhatsApp"],["https://evilbing.com/","Other"],
 ["https://www.google.com.private.example/","Other"],["","Direct"]
]){
 const events=simulate(url);
 assert(backend.includes("'"+expected+"':"),expected);
 assert(events[0].some(([key])=>key==="src."+expected),url);
 assert(!JSON.stringify(events).includes("private"));
}
for(const [ref,params,prior,age,expected] of [
 ["","?utm_source=IG","Bing",0,"Instagram"],["","?utm_source=private","",0,"Other"],
 ["https://yandex.ru/","?utm_source=YouTube","Google",0,"YouTube"],
 ["https://openbeastmode.com/tr/","","Google",2000,"Google"],
 ["","","Bing",4000,"Bing"],["","","Yandex",1801000,"Direct"],
 ["","","private",0,"Direct"],["https://bing.com/","","Google",0,"Bing"]
]){
 const events=simulate(ref,params,prior,age);
 assert(events[0].some(([key])=>key==="src."+expected),expected);
 assert(!JSON.stringify(events).includes("private"));
}
assert.deepEqual(simulate("https://yandex.com/","","",0,true),[]);
console.log('Source grouping, campaign precedence, expiry and opt-out passed');
