const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const sharp = require("sharp");
const localize = require("./localize.cjs");
const pages = require("./pages.json");
const extraPlans = require("./extra-plans.json");
const guideCopy = require("./guide-copy.json");
const guideSummary = require("./guide-summary.cjs");
// Content revision of the planner and example pages, not the build date.
const revised = "2026-12-20";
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
  starter: { track: "Gym", days: 3, level: "New", bodyVersion: 4, capacity: 0 },
  core: {
    track: "Bodyweight",
    days: 3,
    level: "Regular",
    capacity: 14,
    focus: "core",
    bodyVersion: 4,
    pullups: 0,
  },
  bodyweight: {
    track: "Bodyweight",
    days: 3,
    level: "Regular",
    bodyVersion: 4,
    capacity: 20,
  },
  glutes: {
    track: "Gym",
    days: 3,
    level: "Regular",
    bodyVersion: 4,
    capacity: 0,
    focus: "glutes",
  },
  upper: {
    track: "Dumbbells", days: 3, level: "Regular", bodyVersion: 5,
    catalog: 250, capacity: 0, focus: "upper", emphasis: "all",
  },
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
const extraSlugs = {
  en: [
    "3-day-full-body-gym-workout-for-beginners",
    "home-abs-workout-no-equipment",
  ],
  tr: [
    "yeni-baslayanlar-3-gun-full-body-salon-programi",
    "evde-ekipmansiz-karin-kasi-programi",
  ],
  es: [
    "rutina-full-body-3-dias-principiantes",
    "abdominales-en-casa-sin-material",
  ],
  pt: [
    "treino-de-academia-iniciante-3-dias",
    "treino-abdominal-em-casa-sem-equipamento",
  ],
  fr: ["programme-debutant-salle-3-jours", "abdos-maison-sans-materiel"],
  de: [
    "ganzkoerper-trainingsplan-anfaenger-3-tage",
    "bauchtraining-zuhause-ohne-geraete",
  ],
  it: [
    "scheda-palestra-principianti-3-giorni",
    "addominali-a-casa-senza-attrezzi",
  ],
  nl: [
    "full-body-schema-beginners-3-dagen",
    "buikspieren-thuis-zonder-apparaten",
  ],
  pl: [
    "plan-treningowy-fbw-3-dni-dla-poczatkujacych",
    "trening-brzucha-w-domu-bez-sprzetu",
  ],
  ro: [
    "program-sala-incepatori-3-zile",
    "exercitii-abdomen-acasa-fara-echipament",
  ],
  id: ["latihan-gym-pemula-3-hari", "latihan-otot-perut-di-rumah-tanpa-alat"],
  vi: ["lich-tap-gym-3-buoi-cho-nguoi-moi", "tap-bung-tai-nha-khong-dung-cu"],
  uk: ["programa-trenuvan-u-zali-3-dni", "vpravy-na-pres-vdoma"],
  ru: ["programma-v-zale-dlya-novichkov-3-dnya", "trenirovka-pressa-doma"],
};
const keys = Object.keys(tracks);
function route(lang, key) {
  const base = lang === "en" ? "/" : "/" + lang + "/";
  if (!key) return base;
  const paths = [
    ...(slugs[lang] || slugs.en),
    ...(extraSlugs[lang] || extraSlugs.en),
    ...extraPlans[lang].paths,
  ];
  return base + paths[keys.indexOf(key)] + "/";
}
const url = (lang, key) => host + route(lang, key);
const { buildPlan, exercises } = vm.runInNewContext(
  fs.readFileSync("public/plan.js", "utf8") + ";({buildPlan,exercises})",
);
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const scriptData = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
const sitemap = [];
const programs = Object.fromEntries(
  keys.map((key) => {
    const profile = {
      age: 30,
      goal: "muscle",
      focus: "balanced",
      recovery: "normal",
      minutes: 45,
      unit: "kg",
      ...tracks[key],
    };
    return [key, { profile, plan: buildPlan(profile) }];
  }),
);
// Deliver only the current language's timer labels, alongside the existing catalog.
const quickCopy = vm.runInNewContext(fs.readFileSync("public/quick-copy.js", "utf8"), {window: {}});
const movements = require("./movements.cjs")({
  quickCopy,
  host,
  brand,
  langs,
  route,
  escape,
  scriptData,
  programs,
  revised: "2026-12-19",
});
const guideNames = {
  New: "Beginner",
  Regular: "Intermediate",
  Advanced: "Advanced",
};
function render(lang, key) {
  const labels = guideCopy[lang];
  const copy = { ...pages[lang], ...labels, ...extraPlans[lang] };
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
  const tabs = require("./tabs.json")[lang].split("|");
  for (const label of doc.querySelectorAll("[data-tab]"))
    label.textContent = tabs[Number(label.dataset.tab)];
  const insertJSON = (id, type, data) => {
    const block = doc.createElement("script");
    block.id = id;
    block.type = type;
    block.textContent = scriptData(data);
    doc.head.append(block);
  };
  insertJSON("catalog", "application/json", dict);
  insertJSON("technique", "application/json", require("./technique.cjs").plan(lang));
  insertJSON("soloCopy", "application/json", require("./solo.json")[lang]);
  doc.title = title + " | " + brand;
  $('meta[name="description"]').content = desc;
  $('link[rel="canonical"]').href = canonical;
  const tag = (name, attrs) => {
    const el = doc.createElement(name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    doc.head.append(el);
  };
  if (canonical === host + "/") {
    tag("meta", {name:"msvalidate.01", content:"1400503C5046717ABD7D8B8485418EF4"});
  }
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
    graph.push(
      {
        "@type": "WebSite",
        "@id": siteId,
        url: host + "/",
        name: brand,
        inLanguage: langs,
        publisher: { "@id": host + "/#organization" },
      },
      {
        "@type": "Organization",
        "@id": host + "/#organization",
        name: brand,
        url: host + "/",
        logo: host + "/obm-512.png",
        sameAs: ["https://www.instagram.com/unlocktheb3ast/"],
      },
    );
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
  const directory = `<div class="videoDirectory"><a href="${movements.href(lang)}"><span class="videoIcon" aria-hidden="true"></span>${escape(movements.directory(lang))}<img src="/arrow-right.svg" width="22" height="22" alt=""></a></div>${movements.muscleLinks(lang,html)}`;
  const cards = keys
    .filter((k) => k !== key)
    .map(
      (k) =>
        '<a href="' +
        route(lang, k) +
        '"><picture><img loading="lazy" width="256" height="160" src="/form/' +
        programs[k].plan.workouts[0].moves[0].id +
        '.webp?v=12" alt=""></picture><small>' +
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
  const beast = require("./beast-copy.json")[lang];
  insertJSON("beastCopy", "application/json", beast);
  const quick = quickCopy[lang];
  insertJSON("quickCopy", "application/json", quick);
  if (!key) {
    const duels=require("./duels.cjs");
    sitemap.push(duels.render({lang,langs,host,brand,t,names,escape,scriptData,movements,home,beast}));
    $('script[src^="/members.js"]').src="/members.js?v=32";
    movements.render({ lang, doc, t, html, pageCopy: copy });
    doc.head.insertAdjacentHTML("beforeend",'<link rel="stylesheet" href="/arena-entry.css?v=2">');
    const freshTag='<span class="arenaNew">'+escape(duels.arena[lang].fresh)+'</span>';
    $(".shortcuts").insertAdjacentHTML("beforebegin",
      `<a class="repQuick" href="${duels.path(lang)}"><span class="arenaArt" aria-hidden="true"></span><bdi>Arena</bdi>${freshTag}<img width="20" height="20" alt="" src="/arrow-up-right.svg"></a>`);
    $(".shortcuts").insertAdjacentHTML("beforeend",duels.coffee(lang,"home"));
    $(".pocket").children[1].insertAdjacentHTML("afterend",
      `<a class="arenaDock" href="${duels.path(lang)}">${duels.trophy}<span>Arena</span></a>`);
    $("footer.wrap .ig").insertAdjacentHTML("beforebegin",duels.coffee(lang,"footer"));
    insertJSON("exercisePaths", "application/json", movements.mapping(lang));
    $(".intro h1").textContent = title;
    $(".promise").textContent = beast.promise;
    $("#library").insertAdjacentHTML(
      "beforebegin",
      '<div class="wrap">' + directory + "</div>",
    );
    $("#training .grid").insertAdjacentHTML("afterend",
      `<div class="quickModes">
         <button id="quick" type="button" aria-haspopup="dialog" class="qLaunch">
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
           <circle cx="32" cy="36" r="23" stroke-width="5" opacity=".25"/><path d="M32 13a23 23 0 1 1-22 29" stroke-width="5"/>
           <path d="M26 5h12M32 5v6M49 19l5-5M5 25h10M2 33h9"/>
           <path d="M36 21L21 39h10l-3 12 15-19H33z" stroke="none" fill="currentColor"/>
          </svg>
          <span><strong>${escape(quick.title)}</strong><small>${escape(quick.intro)}</small></span>
          <b aria-hidden="true">↗</b>
         </button>${require("./cardio.cjs").entry(lang,escape)}
       </div>
       <section id="challenges" aria-labelledby="bcTitle">
         <div class="bcHero"><canvas aria-hidden="true"></canvas>
         <div class="bcIntro"><h2 id="bcTitle">Beast Challenges</h2></div>
         <button id="bcMotion" type="button" aria-label="${escape(t("Pause"))}"></button></div>
         <a class="bcAnalysis repEntry" href="${duels.path(lang)}"><span class="mark" aria-hidden="true"></span><strong>Arena ${freshTag}<br><small>${escape(duels.words[lang].title)}</small></strong><b aria-hidden="true">↗</b></a>
         <div id="bcChoices"></div>
         <a id="muscles" class="bcAnalysis" href="#muscles" aria-haspopup="dialog"><span class="mark"></span><strong>${escape(beast.analytics)}</strong><b aria-hidden="true">↗</b></a>
       </section>` + related);
    require("./home.cjs")(doc, lang, t);
  } else {
    const { profile, plan } = programs[key];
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
    tag("link", {
      rel: "preload",
      as: "image",
      href: "/pride-small.webp",
      fetchpriority: "high",
    });

    const crumbs = {
      "@type": "BreadcrumbList",
      "@id": canonical + "#trail",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: t("Training plans"),
          item: url(lang),
        },
        { "@type": "ListItem", position: 2, name: title, item: canonical },
      ],
    };
    graph[0].breadcrumb = { "@id": crumbs["@id"] };
    graph.push(crumbs);
    const dayFormat = new Intl.DateTimeFormat(lang, {
      weekday: "long",
      timeZone: "UTC",
    });
    const dayName = (day) =>
      dayFormat.format(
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
                "Saturday",
                "Sunday",
              ].indexOf(day),
          ),
        ),
      );
    const summary = guideSummary({
      plan,
      lang,
      labels,
      html,
      escape,
      tip: copy[key][2],
      dayName,
    });
    const method = $('#faq a[href*="acsm.org"]').closest("p");
    // Use readable links for the numbered references in translated editions.
    for (const a of method.querySelectorAll("a[title]")) {
      const source = new URL(a.href);
      const name = {
        "acsm.org": "ACSM",
        "sportsmedicine.mayoclinic.org": "Mayo Clinic",
        "cdn.muscleandstrength.com":
          "Muscle & Strength · " +
          (source.pathname.includes("dumbbell")
            ? t("Dumbbells")
            : t("Upper body") + " / " + t("Lower body")) +
          " (PDF)",
        "pubmed.ncbi.nlm.nih.gov": "PubMed · " + t(exercises.push[0]),
      }[source.hostname];
      if (name) a.textContent = name;
    }
    if (key === "upper") {
      const refs = [
        ["ACSM (2026)", "https://pubmed.ncbi.nlm.nih.gov/41843416/"],
        ["Nunes et al. (2021)", "https://pubmed.ncbi.nlm.nih.gov/32077380/"],
        ["ACE", "https://www.acefitness.org/resources/everyone/blog/8650/resistance-training-workouts-for-beginners/?topicScope=workouts"]
      ];
      for(const [name,url] of refs){
        const a = doc.createElement("a");
        a.textContent = name;
        a.href = url;
        method.append(" · ",a);
      }
    }
    function formGuide(id) {
      return `<a class="videoLink" href="${movements.href(lang, id)}">${html("Exercise and technique")} · ${html(exercises[id][0])}</a>`;
    }
    function alternative(move) {
      const other = move.alternatives?.[0];
      if (!other) return "";
      const [name, cue] = exercises[other];
      return `<details class="guideAlt" data-alt="${other}"><summary><span><small>${escape(labels.alternate)}</small>${html(name)}</span></summary><p>${html(cue)}</p>${formGuide(other)}</details>`;
    }
    const sessions = plan.workouts
      .map(({ name, moves, day }, index) => {
        const dayText = dayName(day);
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
              `<details class="movement" data-form="${m.id}"><summary><i class="demoStill" aria-hidden="true"><img loading="lazy" decoding="async" width="256" height="160" alt="" src="/form/${m.id}.webp?v=12"></i><span>` +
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
              "</p>" +
              formGuide(m.id) +
              alternative(m) +
              "</details>",
          )
          .join("");
        return (
          `<section class="dayCard" id="day-${index + 1}"><h3>` +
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
       ${summary}
       <h2>${html("Your week")}</h2>
       <p class="startHint">${html("Rest on unlisted days. Tap any movement for form cues.")} ${html("Warm up for 5–10 minutes. Rest longer if needed. Stop for pain or loss of control.")} ${html("Leave 2–3 clean reps in reserve.")}</p>
       <div class="dayGrid">${sessions}</div>
     </div></section>
     <section class="wrap progression"><h2>${html("Weekly progression")}</h2>
       <ol>${plan.progress.map((step) => "<li>" + html(step) + "</li>").join("")}</ol>
       <p>${html("Seek individual guidance for injuries, medical conditions or pregnancy.")}</p>
       <details class="guideMethod"><summary>${escape(labels.method)}</summary>${method.outerHTML}</details>
       ${directory}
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
  for (const size of [192, 512])
    await sharp("public/claw.webp")
      .resize(size, size, { fit: "contain", background: "#000" })
      .removeAlpha()
      .linear([0.96, 0.15, 0.1], [9, 9, 11])
      .png()
      .toFile("dist/obm-" + size + ".png");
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
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n' +
      sitemap
        .map(
          (s) =>
            "  <url><loc>" +
            s +
            "</loc><lastmod>" +
            (s.endsWith("/duels/") ? "2026-12-25" : langs.some(l=>s===host+route(l)) ? "2026-12-25" : revised) +
            "</lastmod></url>",
        )
        .concat(movements.entries)
        .join("\n") +
      "\n</urlset>\n",
  );
  fs.writeFileSync(
    "dist/robots.txt",
    "User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: " +
      host +
      "/sitemap.xml\n",
  );
  console.log(
    "Built",
    sitemap.length + movements.entries.length,
    "canonical pages",
  );
}
build().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
