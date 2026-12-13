// Store language separately. Saved routines and AI requests always use stable IDs.
const languages = {
  en: "English",
  tr: "Türkçe",
  es: "Español",
  pt: "Português",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
  nl: "Nederlands",
  pl: "Polski",
  ro: "Română",
  ru: "Русский",
  uk: "Українська",
  ar: "العربية",
  fa: "فارسی",
  hi: "हिन्दी",
  id: "Bahasa Indonesia",
  vi: "Tiếng Việt",
  zh: "简体中文",
  ja: "日本語",
  ko: "한국어",
};
let locale = "en",
  messages = {};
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
function supported(code) {
  const base = String(code || "")
    .toLowerCase()
    .split("-")[0];
  return Object.hasOwn(languages, base) ? base : null;
}
function initialLocale() {
  const explicit = supported(new URL(location.href).searchParams.get("lang"));
  if (explicit) return explicit;
  try {
    const saved = supported(localStorage.getItem(localeKey));
    if (saved) return saved;
  } catch {}
  return (navigator.languages || []).map(supported).find(Boolean) || "en";
}
// Record source text once so repeated switches never translate a translation.
const localizePage = [];
function indexPage() {
  const clean = (text) => text.replace(/\s+/g, " ").trim();
  for (const el of document.querySelectorAll("#faq p")) {
    const english = clean(el.textContent);
    const original = Array.from(el.childNodes);
    const refs = Array.from(el.querySelectorAll("a"), (a, i) => {
      const link = a.cloneNode(false);
      link.textContent = "[" + (i + 1) + "]";
      link.title = new URL(a.href).hostname;
      return link;
    });
    localizePage.push(() => {
      if (locale === "en") el.replaceChildren(...original);
      else
        el.replaceChildren(t(english), ...refs.flatMap((link) => [" ", link]));
    });
  }
  for (const root of document.querySelectorAll(
    "header,main,footer,#localeBox",
  )) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const node = w.currentNode,
        base = clean(node.data);
      if (
        !base ||
        node.parentElement.closest(
          "#faq p,.brand,.ig,#language,#visits,#resume,#localeList,#localeStatus",
        )
      )
        continue;
      const before = /^\s/.test(node.data) ? " " : "",
        after = /\s$/.test(node.data) ? " " : "";
      localizePage.push(() => (node.data = before + t(base) + after));
    }
  }
  for (const el of document.querySelectorAll(
    "[aria-label],[alt],[title],#languageSearch",
  )) {
    for (const attr of ["aria-label", "alt", "title", "placeholder"]) {
      const src = el.getAttribute(attr);
      if (src && src !== "Instagram" && src !== "Beast mode")
        localizePage.push(() => el.setAttribute(attr, t(src)));
    }
  }
  const title = document.title,
    desc = document.querySelector('meta[name="description"]'),
    description = desc.content;
  localizePage.push(() => {
    document.title = t(title);
    desc.content = t(description);
  });
}
let visitorTotal = null;
function renderVisitors(total) {
  visitorTotal = total;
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
let requestId = 0;
async function useLanguage(code, save = false) {
  const current = ++requestId;
  const catalog =
    code === "en"
      ? {}
      : await fetch("lang/" + code + ".json?v=5").then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        });
  if (current !== requestId) return;
  messages = catalog;
  locale = code;
  document.documentElement.lang = code;
  document.documentElement.dir = ["ar", "fa"].includes(code) ? "rtl" : "ltr";
  langButton.querySelector("b").textContent = code.toUpperCase();
  for (const update of localizePage) update();
  renderVisitors(visitorTotal);
  if (typeof syncResume === "function") syncResume();
  if (save) {
    try {
      localStorage.setItem(localeKey, code);
    } catch {}
    const url = new URL(location.href);
    url.searchParams.set("lang", code);
    history.replaceState(null, "", url);
  }
}
function showLanguages() {
  const fold = (s) =>
    s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const q = fold(searchLang.value);
  const names = (lang) => new Intl.DisplayNames([lang], { type: "language" });
  const local = names(locale),
    english = names("en");
  langList.replaceChildren();
  for (const [code, native] of Object.entries(languages)) {
    const label = local.of(code);
    if (!fold([code, native, label, english.of(code)].join(" ")).includes(q))
      continue;
    const option = document.createElement("button");
    option.setAttribute("aria-pressed", String(code === locale));
    option.dataset.lang = code;
    const name = document.createElement("strong");
    name.lang = code;
    name.dir = "auto";
    name.textContent = native;
    const detail = document.createElement("small");
    detail.textContent =
      code === locale ? "✓" : label === native ? code.toUpperCase() : label;
    option.append(name, detail);
    option.onclick = async () => {
      langStatus.textContent = "…";
      try {
        await useLanguage(code, true);
        picker.close();
      } catch {
        langStatus.textContent = "⚠ " + native + " · " + t("Choose language");
      }
    };
    langList.append(option);
  }
  langStatus.textContent = langList.childElementCount
    ? ""
    : t("No languages found");
}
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
indexPage();
