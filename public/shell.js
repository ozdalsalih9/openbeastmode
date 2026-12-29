const menu = document.querySelector(".menu");
const links = document.querySelector("nav");

function toggleMenu(open) {
  links.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
  if (open) {
    links.scrollTop = 0;
    menu.focus({ preventScroll: true });
  }
}
// Keep long translated labels out of the account controls on compact screens.
const mastBar = menu?.closest(".bar");
function measureNav() {
  if (window.innerWidth < 1100) {
    mastBar.classList.add("compactNav");
    return;
  }
  mastBar.classList.remove("compactNav");
  if (mastBar.scrollWidth > mastBar.clientWidth + 1)
    mastBar.classList.add("compactNav");
  else if (links.classList.contains("open")) toggleMenu(false);
}
// Arena has a standalone header. It shares the anonymous counters below.
if (mastBar && links) {
  document.addEventListener("keydown", (event) => {
    if (!links.classList.contains("open")) return;
    if (event.key === "Tab") {
      const items = [menu, ...links.querySelectorAll("a[href]")].filter((item) => item.getClientRects().length);
      const step = event.shiftKey ? -1 : 1;
      const next = items.indexOf(document.activeElement) + step;
      event.preventDefault();
      items[(next + items.length) % items.length]?.focus();
    }
    if (event.key === "Escape") {
      toggleMenu(false);
      menu.focus();
    }
  });
  menu.onclick = () => toggleMenu(!links.classList.contains("open"));
  links.onclick = () => toggleMenu(false);
  Array.from(links.children).forEach((link, i) => link.style.setProperty("--position", i));
  measureNav();
  window.addEventListener("resize", measureNav);
  document.fonts.ready.then(measureNav);
  document.addEventListener("pointerdown", (e) => {
    if (links.classList.contains("open") && !e.target.closest("#links,.menu"))
      toggleMenu(false);
  });
  mastBar.addEventListener("focusout", (e) => {
    if (e.relatedTarget && !mastBar.contains(e.relatedTarget)) toggleMenu(false);
  });
  const dock = document.querySelector(".pocket");
  if (dock && document.querySelector(".mvMain")) {
    dock.children[1].setAttribute("aria-current", "page");
  } else if (dock && document.body.classList.contains("guide")) {
    dock.children[0].setAttribute("aria-current", "page");
  }
}
// A flagged entry may reach both counters. Ask only once, outside the storage locks.
let visitCheck;
function checkVisit(response) {
  if (response.status !== 429 || response.headers?.get("X-OBM-Check") !== "1") return null;
  return visitCheck ??= import("/visitor-check.js?v=1")
    .then(module => module.checkVisitor())
    .catch(() => false);
}

async function countVisitors(retry = false) {
  const flag = "obm.visited";
  let first = false;
  try {
    first = !navigator.webdriver && !localStorage.getItem(flag);
    if (first) localStorage.setItem(flag, "");
  } catch {
    first = false;
  }
  const response = await fetch(
    "/api/visitors",
    first
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        }
      : {},
  );
  if (!response.ok) {
    if (!retry && response.status === 429) checkVisit(response)?.then(ok => {
      if (ok) countVisitors(true).catch(() => {});
    });
    return;
  }
  const { total } = await response.json();
  if (!Number.isSafeInteger(total)) return;
  if (first) {
    try {
      localStorage.setItem(flag, "1");
    } catch {}
  }
  renderVisitors(total);
  if (typeof measureNav === "function") measureNav();
}
if (mastBar) (navigator.locks
  ? navigator.locks.request("obm.visit", () => countVisitors())
  : countVisitors()
).catch(() => {});

// First-party counters. Only category names and calendar-first flags leave the browser.
(() => {
  if (navigator.webdriver || navigator.doNotTrack === "1" || navigator.globalPrivacyControl) return;
  window.obmCount = (...keys) => {
    try {
      const today = new Date(Date.now()+10800000);
      const day = today.toISOString().slice(0,10);
      today.setUTCDate(today.getUTCDate()-(today.getUTCDay()+6)%7);
      const periods = [day,today.toISOString().slice(0,10),day.slice(0,7)];
      const submit = (retry = false) => {
        const state = JSON.parse(localStorage.getItem("obm.counts") || "[]");
        const lists = periods.map((date,i)=>state[i]?.date===date ? state[i] : {date,seen:[]});
        const rows = keys.map(key=>[key,...lists.map(({seen})=>{
          if(seen.includes(key))return 0;
          seen.push(key);return 1;
        })]);
        const body=JSON.stringify(rows);
        if (keys[0] === "view") {
          return fetch("/api/measure", {method:"POST", body, keepalive:true}).then(response => {
            if (response.ok) {
              // Do not overwrite a simultaneous workout event from another tab.
              const latest = JSON.parse(localStorage.getItem("obm.counts") || "[]");
              lists.forEach((list, i) => {
                if (latest[i]?.date === list.date)
                  list.seen = [...new Set([...list.seen, ...latest[i].seen])];
              });
              localStorage.setItem("obm.counts",JSON.stringify(lists));
            } else if (!retry) {
              checkVisit(response)?.then(ok => { if (ok) schedule(true); });
            }
          }).catch(() => {});
        }
        if(navigator.sendBeacon?.("/api/measure",body)) localStorage.setItem("obm.counts",JSON.stringify(lists));
        else fetch("/api/measure",{method:"POST",body,keepalive:true}).then(response=>{
          if(response.ok)localStorage.setItem("obm.counts",JSON.stringify(lists));
        }).catch(()=>{});
      };
      const schedule = retry => {
        if (keys[0]==="pageAway") submit(retry);
        else if (navigator.locks) navigator.locks.request("obm.counts", () => submit(retry)).catch(()=>{});
        else submit(retry);
      };
      schedule(false);
    } catch {}
  };
  // Group referrers locally. Neither incoming URLs nor arbitrary campaign values
  // are sent to the server. Keep attribution across internal, no-referrer pages.
  const sources = {
    Google: ["google", "google.com", "googleweblight.com", "com.google.android.googlequicksearchbox"],
    Bing: ["bing", "bing.com", "bing.net", "bing.cn", "bingj.com"],
    Yandex: ["yandex", "ya", "ya.ru", "yandex.ru", "yandex.com", "yandex.com.tr", "yandex.kz", "yandex.by", "yandex.uz", "yandex.az", "yandex.eu", "yandex.fr"],
    Yahoo: ["yahoo", "yahoo.com", "yahoo.co.jp", "yahoo.co.uk", "yahoo.fr", "yahoo.de", "yahoo.co.in"],
    DuckDuckGo: ["duckduckgo", "ddg", "duckduckgo.com", "duck.com"],
    Naver: ["naver", "naver.com", "naver.me"],
    Baidu: ["baidu", "baidu.com"],
    Instagram: ["instagram", "ig", "instagram.com", "instagr.am", "ig.me", "com.instagram.android"],
    Facebook: ["facebook", "fb", "facebook.com", "fb.com", "fb.me", "messenger.com"],
    TikTok: ["tiktok", "tiktok.com"],
    YouTube: ["youtube", "youtube.com", "youtu.be"],
    X: ["x", "twitter", "x.com", "twitter.com", "t.co"],
    Reddit: ["reddit", "reddit.com", "redd.it"],
    Pinterest: ["pinterest", "pinterest.com", "pin.it"],
    WhatsApp: ["whatsapp", "wa", "whatsapp.com", "wa.me"],
    Telegram: ["telegram", "telegram.org", "t.me"],
    ChatGPT: ["chatgpt", "chatgpt.com", "chat.openai.com"],
    Copilot: ["copilot", "copilot.microsoft.com"],
    Perplexity: ["perplexity", "perplexity.ai"],
    Email: ["email", "newsletter", "mail", "mail.google.com", "outlook.live.com", "mail.yahoo.com"],
  };
  function identify(value, campaign) {
    if (/^(?:www\.|m\.)?google\.(?:[a-z]{2,3}|(?:com|co)\.[a-z]{2})$/.test(value)) return "Google";
    // Match specific hosts before parent domains (mail.google.com, mail.yahoo.com).
    for (const [source, aliases] of Object.entries(sources)) {
      if (aliases.includes(value) && (campaign || value.includes("."))) return source;
    }
    for (const [source, aliases] of Object.entries(sources)) {
      if (aliases.some(host => host.includes(".") && value.endsWith("." + host))) return source;
    }
    return "Other";
  }
  function trafficSource() {
    const hint = new URLSearchParams(location.search).get("utm_source")?.trim().toLowerCase();
    let ref = "";
    try { ref = new URL(document.referrer).hostname.toLowerCase().replace(/\.$/, ""); } catch {}
    const external = ref && ref !== location.hostname && ref !== "www.openbeastmode.com";
    let source = hint ? identify(hint, true) : external ? identify(ref, false) : "Direct";
    try {
      const prior = sessionStorage.getItem("obm.source");
      const age = Date.now() - Number(sessionStorage.getItem("obm.sourceAt"));
      if (!hint && !external && age >= 0 && age < 30 * 60 * 1000 &&
          (Object.prototype.hasOwnProperty.call(sources, prior) || prior === "Other" || prior === "Direct")) source = prior;
      sessionStorage.setItem("obm.source", source);
      sessionStorage.setItem("obm.sourceAt", String(Date.now()));
    } catch {}
    return source;
  }
  try {
    const source = trafficSource();
    const keys=["view","src."+source,"lang."+document.documentElement.lang.split("-")[0],
      "device."+(navigator.userAgentData?.mobile ?? /Android|iPhone|Mobile/i.test(navigator.userAgent)?"Mobile":"Desktop")];
    const path=new URL(document.querySelector('link[hreflang="en"]')?.href || location.href).pathname;
    const move=path?.match(/^\/(?:exercises|cardio)\/([a-z0-9-]+)\/$/);
    if(move)keys.push("move."+move[1]);
    const today=new Date(Date.now()+10800000).toISOString().slice(0,10);
    const first=localStorage.getItem("obm.firstDay");
    if(!first)localStorage.setItem("obm.firstDay",today);
    else if(first<today)keys.push("return");
    keys.push("zone."+Intl.DateTimeFormat().resolvedOptions().timeZone);
    window.obmCount(...keys);
  } catch {}
})();
// One observer per active session. Never transmit times, weights or repetitions.
window.obmJourney = (initial=0,alreadyDone=false) => {
  let highest=initial, ended=alreadyDone, closed=false;
  const away=()=>{if(!ended) window.obmCount?.("pageAway");};
  window.addEventListener("pagehide",away);
  return {
    update(done,total,end=false){
      if(closed || !total) return;
      const ratio=done/total, events=[];
      if(!highest && done) events.push("firstWork");
      if(highest<.5 && ratio>=.5) events.push("halfWork");
      if(end && !ended) events.push("endWork");
      highest=Math.max(highest,ratio);
      ended ||= end;
      if(events.length) window.obmCount?.(...events);
    },
    close(reason){
      if(closed)return;
      closed=true;
      window.removeEventListener("pagehide",away);
      if(reason==="stop")window.obmCount?.(!highest?"dropZero":highest<.5?"dropEarly":"dropLate");
      if(reason==="save")window.obmCount?.("savedExit");
    }
  };
};
