const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const sharp = require("sharp");
const localize = require("./localize.cjs");
const pages = require("./pages.json");
const host = "https://openbeastmode.com";
const brand = "Open Beast Mode";
const template = fs.readFileSync("public/index.html", "utf8");
const langs = Object.keys(pages);
const names = {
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
const tracks = {
  home: { track: "Bodyweight", days: 2, level: "New", capacity: 4 },
  dumbbells: { track: "Dumbbells", days: 3, level: "Regular" },
  gym: { track: "Gym", days: 4, level: "Advanced" },
};
const slugs = {
  en: [
    "home-workout-without-equipment",
    "3-day-dumbbell-workout",
    "4-day-upper-lower-split",
  ],
  tr: [
    "evde-ekipmansiz-antrenman-programi",
    "3-gunluk-dambil-programi",
    "4-gunluk-alt-ust-vucut-programi",
  ],
  es: [
    "rutina-en-casa-sin-pesas",
    "rutina-mancuernas-3-dias",
    "rutina-torso-pierna-4-dias",
  ],
  pt: [
    "treino-em-casa-sem-pesos",
    "treino-com-halteres-3-dias",
    "treino-superior-inferior-4-dias",
  ],
  de: [
    "training-ohne-geraete",
    "kurzhantel-trainingsplan-3-tage",
    "oberkoerper-unterkoerper-4-tage",
  ],
  fr: [
    "musculation-maison-sans-materiel",
    "programme-halteres-3-jours",
    "programme-haut-bas-4-jours",
  ],
  it: [
    "allenamento-casa-senza-attrezzi",
    "scheda-manubri-3-giorni",
    "scheda-palestra-4-giorni",
  ],
  nl: [
    "thuis-trainen-zonder-gewichten",
    "dumbbell-schema-3-dagen",
    "trainingsschema-4-dagen",
  ],
  pl: [
    "trening-w-domu-bez-sprzetu",
    "plan-z-hantlami-3-dni",
    "trening-gora-dol-4-dni",
  ],
  ro: ["antrenament-acasa", "gantere-3-zile", "antrenament-sala-4-zile"],
  id: [
    "latihan-rumah-tanpa-alat",
    "latihan-dumbbell-3-hari",
    "latihan-gym-4-hari",
  ],
  vi: [
    "tap-tai-nha-khong-dung-cu",
    "lich-tap-ta-don-3-buoi",
    "lich-tap-gym-4-buoi",
  ],
};
const keys = Object.keys(tracks);
function route(lang, key) {
  const base = lang === "en" ? "/" : "/" + lang + "/";
  return key ? base + (slugs[lang] || slugs.en)[keys.indexOf(key)] + "/" : base;
}
const url = (lang, key) => host + route(lang, key);
const { buildPlan } = vm.runInNewContext(
  fs.readFileSync("public/plan.js", "utf8") + ";({buildPlan})",
);
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const scriptData = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
const sitemap = [];
const guideNames = {
  New: "Beginner",
  Regular: "Intermediate",
  Advanced: "Advanced",
};
function render(lang, key) {
  const copy = pages[lang];
  const [title, desc] = key ? copy[key] : [copy.title, copy.desc];
  const dict = lang === "en" ? {} : require("../public/lang/" + lang + ".json");
  const t = (s) => (Object.hasOwn(dict, s) ? dict[s] : s);
  const html = (s) => escape(t(s));
  const dom = new JSDOM(template);
  const doc = dom.window.document;
  const $ = (s) => doc.querySelector(s);
  const canonical = url(lang, key);
  const home = route(lang);
  const rtl = ["ar", "fa"].includes(lang);
  doc.documentElement.lang = lang;
  doc.documentElement.dir = rtl ? "rtl" : "ltr";
  localize(doc, t, lang);
  const insertJSON = (id, type, data) => {
    const block = doc.createElement("script");
    block.id = id;
    block.type = type;
    block.textContent = scriptData(data);
    doc.head.append(block);
  };
  insertJSON("catalog", "application/json", dict);
  doc.title = title + " | " + brand;
  $('meta[name="description"]').content = desc;
  $('link[rel="canonical"]').href = canonical;
  const tag = (name, attrs) => {
    const el = doc.createElement(name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    doc.head.append(el);
  };
  for (const code of [...langs, "x-default"])
    tag("link", {
      rel: "alternate",
      hreflang: code,
      href: url(code === "x-default" ? "en" : code, key),
    });
  for (const [property, content] of Object.entries({
    "og:title": doc.title,
    "og:description": desc,
    "og:url": canonical,
    "og:type": "website",
    "og:site_name": brand,
  }))
    tag("meta", { property, content });
  tag("meta", { name: "twitter:card", content: "summary_large_image" });
  const siteId = host + "/#website";
  const graph = [
    {
      "@type": "WebPage",
      "@id": canonical + "#page",
      url: canonical,
      name: title,
      description: desc,
      inLanguage: lang,
      isPartOf: { "@id": siteId },
    },
  ];
  if (!key && lang === "en")
    graph.push({
      "@type": "WebSite",
      "@id": siteId,
      url: host + "/",
      name: brand,
      inLanguage: langs,
    });
  $("#language b").textContent = lang.toUpperCase();
  const native = new Intl.DisplayNames([lang], { type: "language" });
  const english = new Intl.DisplayNames(["en"], { type: "language" });
  for (const code of langs) {
    const a = doc.createElement("a");
    a.href = route(code, key);
    a.hreflang = code;
    a.dataset.lang = code;
    const label = native.of(code);
    a.dataset.search = [code, names[code], label, english.of(code)].join(" ");
    if (lang === code) a.setAttribute("aria-current", "page");
    a.innerHTML =
      '<strong dir="auto" lang="' +
      code +
      '">' +
      escape(names[code]) +
      "</strong><small>" +
      escape(
        code === lang
          ? "✓"
          : label === names[code]
            ? code.toUpperCase()
            : label,
      ) +
      "</small>";
    $("#localeList").append(a);
  }
  const cards = keys
    .filter((k) => k !== key)
    .map(
      (k) =>
        '<a href="' +
        route(lang, k) +
        '"><small>' +
        html(guideNames[tracks[k].level]) +
        "</small><strong>" +
        escape(copy[k][0]) +
        '</strong><img width="19" height="19" alt="" src="/arrow-up-right.svg"></a>',
    )
    .join("");
  const related =
    '<section class="examples"><h2>' +
    escape(copy.samples) +
    '</h2><div class="exampleLinks">' +
    cards +
    "</div></section>";
  if (!key) {
    $(".intro h1").textContent = title;
    $("#training .grid").insertAdjacentHTML("afterend", related);
  } else {
    const profile = {
      age: 30,
      goal: "muscle",
      focus: "balanced",
      recovery: "normal",
      minutes: 45,
      unit: "kg",
      ...tracks[key],
    };
    const plan = buildPlan(profile);
    insertJSON("sampleProfile", "application/json", profile);
    for (const a of doc.querySelectorAll(
      "header a[href^='#'],footer a[href^='#']",
    ))
      a.href = home + a.getAttribute("href");
    $("#localeBox").classList.add("guideLocale");
    doc.body.classList.add("guide");
    for (const preload of doc.querySelectorAll(
      'link[rel="preload"][as="image"]',
    ))
      preload.remove();
    const crumbs = {
      "@type": "BreadcrumbList",
      "@id": canonical + "#trail",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: html("Training plans"),
          item: url(lang),
        },
        { "@type": "ListItem", position: 2, name: title, item: canonical },
      ],
    };
    graph[0].breadcrumb = { "@id": crumbs["@id"] };
    graph.push(crumbs);
    const sessions = plan.workouts
      .map(({ name, moves, day }) => {
        const dayText = new Intl.DateTimeFormat(lang, {
          weekday: "long",
          timeZone: "UTC",
        }).format(
          new Date(
            Date.UTC(
              2025,
              0,
              6 +
                [
                  "Monday",
                  "Tuesday",
                  "Wednesday",
                  "Thursday",
                  "Friday",
                ].indexOf(day),
            ),
          ),
        );
        const workout =
          html(
            { Upper: "Upper body", Lower: "Lower body" }[name.slice(0, -2)] ||
              name.slice(0, -2),
          ) +
          " " +
          name.slice(-1);
        const rows = moves
          .map(
            (m) =>
              "<details><summary><span>" +
              html(m.title) +
              "<small>" +
              html("Rest") +
              ' · <bdi dir="ltr">' +
              m.rest +
              ' s</bdi></small></span><strong><bdi dir="ltr">' +
              m.count +
              " × " +
              escape(m.reps.split(" /")[0]) +
              "</bdi>" +
              (m.reps.includes(" /") ? " / " + html("Per side") : "") +
              "</strong></summary><p>" +
              html(m.cue) +
              "</p></details>",
          )
          .join("");
        return (
          '<section class="dayCard"><h3>' +
          escape(dayText) +
          "<span>" +
          workout +
          "</span></h3>" +
          rows +
          "</section>"
        );
      })
      .join("");
    $("main").innerHTML = `
     <section class="sampleTop"><div class="wrap">
     <div class="trail"><a href="${home}#training">${html("Training plans")}</a> / ${html(guideNames[profile.level])}</div>
     <h1>${escape(title)}</h1><p>${escape(desc)}</p>
     <div class="sampleActions"><button class="cta" id="samplePDF">${html("Download PDF")}</button><button class="secondary" id="adapt">${html("Build my plan")}</button></div>
     <small id="sampleError" role="alert"></small></div></section>
     <section class="paper"><div class="wrap">
       <h2>${html("Your week")}</h2>
       <p class="startHint">${html("Rest on unlisted days. Tap any movement for form cues.")} ${html("Warm up for 5–10 minutes. Rest longer if needed. Stop for pain or loss of control.")} ${html("Leave 2–3 clean reps in reserve.")}</p>
       <div class="dayGrid">${sessions}</div>
     </div></section>
     <section class="wrap progression"><h2>${html("Weekly progression")}</h2>
       <ol>${plan.progress.map((step) => "<li>" + html(step) + "</li>").join("")}</ol>
       <p>${html("Seek individual guidance for injuries, medical conditions or pregnancy.")}</p>
       <a href="${home}#faq">${html("What is the training guidance based on?")}</a>
       ${related}
     </section>`;
  }
  insertJSON("structured-data", "application/ld+json", {
    "@context": "https://schema.org",
    "@graph": graph,
  });
  const dir = path.join("dist", route(lang, key));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), dom.serialize() + "\n");
  sitemap.push(canonical);
  dom.window.close();
}
async function build() {
  fs.cpSync("public", "dist", { recursive: true });
  for (const [name, width] of [
    ["pride", 800],
    ["title", 640],
  ])
    await sharp("public/" + name + ".webp")
      .resize(width)
      .webp({ quality: 85 })
      .toFile("dist/" + name + "-small.webp");
  for (const lang of langs)
    for (const key of [null, ...keys]) render(lang, key);
  fs.writeFileSync(
    "dist/sitemap.xml",
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      sitemap.map((s) => "  <url><loc>" + s + "</loc></url>").join("\n") +
      "\n</urlset>\n",
  );
  fs.writeFileSync(
    "dist/robots.txt",
    "User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: " +
      host +
      "/sitemap.xml\n",
  );
  console.log("Built", sitemap.length, "canonical pages");
}
build().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
