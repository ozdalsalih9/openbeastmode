// Store language separately. Saved routines and AI requests always use stable IDs.
const locale = document.documentElement.lang;
const messages = JSON.parse(
  document.getElementById("catalog")?.textContent || "{}",
);
const t = (key) => (Object.hasOwn(messages, key) ? messages[key] : key);
const attrText = (key) =>
  t(key).replaceAll("&", "&amp;").replaceAll('"', "&quot;");
function dayName(day, short = false) {
  const i = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(
    day.slice(0, 3),
  );
  if (i < 0) return day;
  const get = (weekday) =>
    new Intl.DateTimeFormat(locale, { weekday, timeZone: "UTC" }).format(
      new Date(Date.UTC(2025, 0, 6 + i)),
    );
  const text = get(short ? "short" : "long");
  return short && text.length > 5 ? get("narrow") : text;
}
function workoutName(name) {
  const label = name.slice(0, -2);
  return (
    t({ Upper: "Upper body", Lower: "Lower body" }[label] || label) +
    " " +
    name.slice(-1)
  );
}
function isolateNumbers(text) {
  return ["ar", "fa"].includes(locale)
    ? String(text).replace(
        /\d+(?:[–\-./]\d+)*(?: s)?/g,
        (match) => "\u2066" + match + "\u2069",
      )
    : text;
}
function repText(reps) {
  return isolateNumbers(reps.replace(" / side", " / " + t("Per side")));
}
function dayCount(days) {
  return t("Sessions per week") + " · " + days;
}
const picker = document.querySelector("#localeBox"),
  langButton = document.querySelector("#language");
const searchLang = document.querySelector("#languageSearch"),
  langList = document.querySelector("#localeList"),
  langStatus = document.querySelector("#localeStatus");
const localeKey = "obm.language";
const options = Array.from(langList.querySelectorAll("a[data-lang]"));
// Local preferences only. Never request coordinates or send an IP to a lookup service.
function suggestLanguage() {
  if (location.pathname !== "/" || location.hash || window.top !== window) return;
  if (new URLSearchParams(location.search).has("lang")) return;
  try {
    if (document.referrer && new URL(document.referrer).origin === location.origin) return;
    if (performance.getEntriesByType("navigation")[0]?.type === "back_forward") return;
  } catch {}
  let preferred;
  try { preferred = localStorage.getItem(localeKey); } catch {}
  const supported = code => options.find(a => a.dataset.lang === code);
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || "en"];
  const region = {
    TR:"tr",DE:"de",AT:"de",IT:"it",FR:"fr",PL:"pl",NL:"nl",RO:"ro",
    PT:"pt",BR:"pt",ES:"es",AR:"es",MX:"es",CL:"es",CO:"es",UA:"uk",RU:"ru",
    IR:"fa",EG:"ar",SA:"ar",JP:"ja",KR:"ko",CN:"zh",TW:"zh",ID:"id",VN:"vi"
  };
  const zone = {
    "Europe/Istanbul":"tr","Europe/Berlin":"de","Europe/Paris":"fr",
    "America/Sao_Paulo":"pt","Europe/Madrid":"es","Asia/Tokyo":"ja",
    "Asia/Seoul":"ko","Asia/Shanghai":"zh","Europe/Rome":"it","Asia/Tehran":"fa",
    "Europe/Warsaw":"pl","Europe/Amsterdam":"nl","Asia/Jakarta":"id",
    "Asia/Ho_Chi_Minh":"vi","Europe/Bucharest":"ro","Europe/Kyiv":"uk","Europe/Kiev":"uk"
  };
  const codes=langs.map(code=>code.toLowerCase().split("-")[0]);
  let target = supported(preferred) || codes.map(supported).find(Boolean);
  if (!target) {
    const country=langs[0].split("-").slice(1).find(part=>part.length===2);
    target=supported(region[country?.toUpperCase()]) || supported(zone[Intl.DateTimeFormat().resolvedOptions().timeZone]);
  }
  if (!target || target.dataset.lang===locale) return;
  const dest = new URL(target.href);
  if(dest.origin!==location.origin || dest.pathname!=="/"+target.dataset.lang+"/")return;
  dest.search=location.search;
  location.replace(dest.href);
}
function savePreference(code) {
  try {
    localStorage.setItem(localeKey, code);
  } catch {}
}

function renderVisitors(total) {
  if (total === null) return;
  const badge = document.querySelector("#visits");
  badge.hidden = false;
  badge.querySelector("b").textContent = new Intl.NumberFormat(locale, {
    notation: total >= 10000 ? "compact" : "standard",
  }).format(total);
  badge.querySelector("span").textContent = t(
    total === 1 ? "Visitor" : "Visitors",
  );
  badge.setAttribute("aria-label", total + " " + t("Visitors"));
}
function showLanguages() {
  const fold = (s) =>
    s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const q = fold(searchLang.value);
  let count = 0;
  for (const a of options) {
    a.hidden = !fold(a.dataset.search).includes(q);
    if (!a.hidden) count++;
  }
  langStatus.textContent = count ? "" : t("No languages found");
}
for (const a of options)
  a.addEventListener("click", () => {
    savePreference(a.dataset.lang);
    picker.close();
  });
langButton.onclick = () => {
  toggleMenu(false);
  searchLang.value = "";
  showLanguages();
  picker.showModal();
  picker.scrollTop = 0;
};
searchLang.oninput = showLanguages;
document.querySelector("#localeClose").onclick = () => picker.close();
picker.onclick = (e) => {
  const r = picker.getBoundingClientRect();
  if (
    e.target === picker &&
    (e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom)
  )
    picker.close();
};
suggestLanguage();
