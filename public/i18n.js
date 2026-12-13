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
function suggestLanguage() {
  if (location.pathname !== "/") return;
  let preferred;
  try {
    preferred = localStorage.getItem(localeKey);
  } catch {}
  const codes = preferred ? [preferred] : navigator.languages || [];
  for (const code of codes) {
    const base = code.toLowerCase().split("-")[0];
    if (base === locale) break;
    const match = options.find((a) => a.dataset.lang === base);
    if (match) {
      const hint = document.querySelector("#preferred");
      hint.textContent = match.querySelector("strong").textContent;
      hint.href = match.href;
      hint.lang = base;
      hint.hidden = false;
      hint.onclick = () => savePreference(base);
      break;
    }
  }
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
