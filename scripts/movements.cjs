const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const technique = require("./technique.cjs");
const cardio = require("./cardio.cjs");
const muscles = require("./muscles.cjs");
const copy = require("./movement-copy.json");
const searchGuides = require("./search-guides.json");
// Keep public slugs and the original video release dates independent of caption edits.
const paths = require("./movement-paths.json");
const poster = (id) => "/form/" + id + ".webp?v=12";
const src = (id) => "/form/" + id + ".mp4?v=12";
function duration(id) {
  const bytes = fs.readFileSync("public/form/" + id + ".mp4");
  const at = bytes.indexOf("mvhd");
  if (at < 0 || bytes[at + 4] !== 0)
    throw Error("Expected MP4 movie header v0 for " + id);
  const seconds = bytes.readUInt32BE(at + 20) / bytes.readUInt32BE(at + 16);
  if (!(seconds > 0 && Number.isFinite(seconds)))
    throw Error("Invalid clip duration " + id);
  return "PT" + seconds + "S";
}

module.exports = ({
  host,
  brand,
  langs,
  route,
  escape: e,
  scriptData,
  quickCopy,
  programs,
  revised,
}) => {
  // Use the same form, difficulty and equipment data as the interactive planner.
  const { window } = new JSDOM("");
  const ctx = { window, document: window.document };
  const { exercises, library, muscleNames, pool4 } = vm.runInNewContext(
    ["plan", "anatomy", "library"]
      .map((name) => fs.readFileSync("public/" + name + ".js", "utf8"))
      .join("\n") + ";({exercises,library,muscleNames,pool4})",
    ctx,
  );
  const { info, levels, gear } = library;
  const ids = Object.keys(exercises);
  const lengths = Object.fromEntries(ids.map((id) => [id, duration(id)]));
  const href = (lang, id) =>
    route(lang) +
    copy[lang].base +
    "/" +
    (id?.startsWith("@")
      ? muscles.path(lang, id.slice(1))
      : id
        ? (paths[id][lang] || paths[id].en) + "/"
        : "");
  const entries = [];
  // Prefer the same movement pattern, then equipment and comparable difficulty.
  function similar(id) {
    const a = info[id],
      groups = Object.values(pool4).filter((g) => g.includes(id));
    const score = (k) => {
      const b = info[k];
      return (
        (groups.some((g) => g.includes(k)) ? 12 : 0) +
        (b.primary === a.primary ? 10 : 0) +
        (b.equipment === a.equipment ? 5 : 0) +
        b.secondary.filter((m) => a.secondary.includes(m)).length -
        Math.abs(a.level - b.level)
      );
    };
    return ids
      .filter(
        (k) =>
          k !== id &&
          (info[k].primary === a.primary || groups.some((g) => g.includes(k))),
      )
      .sort((x, y) => score(y) - score(x))
      .slice(0, 3);
  }
  const related = Object.fromEntries(ids.map((id) => [id, similar(id)]));
  const appearances = Object.fromEntries(ids.map((id) => [id, []]));
  for (const [key, { plan }] of Object.entries(programs))
    plan.workouts.forEach(({ moves, day }, index) => {
      for (const m of moves)
        if (!appearances[m.id].some((item) => item.key === key))
          appearances[m.id].push({ key, day, index, m });
    });
  function render({ lang, doc, t, html: h, pageCopy }) {
    ctx.t = h;
    const home = route(lang),
      root = href(lang),
      c = copy[lang];
    const header = doc.querySelector("header").cloneNode(true);
    const footer = doc.querySelector("footer").cloneNode(true);
    for (const a of header.querySelectorAll('a[href^="#"]')) {
      const link = a.getAttribute("href");
      a.href = link === "#library" ? root : home + link;
    }
    for (const a of footer.querySelectorAll('.pocket a[href^="#"]')) {
      a.href = a.hash === "#library" ? root : home + a.hash;
    }
    const picker = doc.getElementById("localeBox").cloneNode(true);
    for (const a of picker.querySelectorAll("[data-lang]"))
      a.href = "__LANG_" + a.dataset.lang + "__";
    const shell = header.outerHTML,
      chooser = picker.outerHTML,
      end = footer.outerHTML;
    const catalog = Object.fromEntries(
      [
        "Visitor",
        "Visitors",
        "No languages found",
        "No matching exercises",
      ].map((k) => [k, t(k)]),
    );
    const name = (id) => t(exercises[id][0]);
    const num = new Intl.NumberFormat(lang);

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
    function card(id) {
      const { primary, secondary, equipment, level } = info[id];
      return `<a class="mvCard" href="${href(lang, id)}" data-exercise="${id}" data-muscles="${[primary, ...secondary].join(" ")}" data-gear="${equipment}" data-level="${level}" data-query="${e(exercises[id][0])}">
        <span class="mvThumb"><img loading="lazy" decoding="async" width="256" height="160" alt="" src="${poster(id)}"></span>
        <span><small>${h(muscleNames[primary])} · ${h(levels[level])}</small><strong>${e(name(id))}</strong><span>${h(gear[equipment])}</span></span></a>`;
    }
    const guides = muscles.sections({
      lang,
      h,
      root,
      ids,
      info,
      card,
      muscleNames,
      num,
    });
    const index = () => {
      const select = (key, label, data) =>
        `<label>${h(label)}<select name="${key}"><option value="">${h("All")}</option>${Object.entries(
          data,
        )
          .map(([k, v]) => `<option value="${k}">${h(v)}</option>`)
          .join("")}</select></label>`;
      const sorted = [...ids].sort((a, b) =>
        name(a).localeCompare(name(b), lang),
      );
      return `<p class="mvIntro">${e(c.intro)}</p>
      ${cardio.entry(lang,e)}${guides.links()}
      <form hidden class="libFilters" id="mvSearch" role="search" data-quick="${e(quickCopy[lang].title)}">
        <label>${h("Search exercises")}<input type="search" name="q" autocomplete="off" placeholder="${e(name("pullup"))}"></label>
        ${select("muscles", "Muscle group", muscleNames)}${select("gear", "Equipment", gear)}${select("level", "Difficulty", levels)}
        <button type="reset">${h("Reset")}</button>
      </form>
      <div class="mvTotals"><h2>${h("Movements")}</h2><output aria-live="polite">${num.format(ids.length)}</output></div>
      <div class="mvGrid" id="mvResults">${sorted.map(card).join("")}</div>`;
    };
    function samplePlans(id) {
      if (!appearances[id].length) return "";
      return `<section class="mvExamples"><h2>${e(c.plans)}</h2>${appearances[
        id
      ]
        .map(
          ({ key, index, day, m }) =>
            `<a href="${route(lang, key)}#day-${index + 1}"><strong>${e(pageCopy[key][0])}</strong>
      <span>${e(dayName(day))} · <bdi dir="ltr">${m.count} × ${e(m.reps.split(" /")[0])}</bdi>${m.reps.includes(" /") ? " / " + h("Per side") : ""}</span></a>`,
        )
        .join("")}</section>`;
    }
    const notes = require("./coaching.cjs")({lang,info,name,href,route,pageCopy,guides,h,e,muscleNames,appearances});
    const { player, badge } = require("./watch.cjs")({ lang, e, h, src, poster });
    const presses = [0,3,8,16,22,35].map(n=>[n,name(ctx.pushPrescription(n,"muscle")[0])]);
    const check = id=>require("./start.cjs")({lang,h,e,home,cardio,presses,region:info[id]?.primary});
    function watch(id, feature) {
      const copy = require("./solo.json")[lang];
      const guide = technique.guide(lang, id, t(exercises[id][1]));
      const steps = feature?.[2] || guide.steps, ease = guide.ease;
      const other=technique.alternative(id,info);
      return `<div class="mvWatch" data-exercise="${id}">
      ${player(id, name(id))}
      <section class="mvInstructions">
        <a class="musclePill" href="${guides.link(info[id].primary)}">${h(muscleNames[info[id].primary])} · ${h(gear[info[id].equipment])} ↗</a>
        ${lang !== "en" && name(id) !== exercises[id][0] ? `<p class="movementEnglish" lang="en" dir="ltr">${e(exercises[id][0])}</p>` : ""}
        <h2>${e(c.technique)}</h2>
        <ol>${steps.map((s, i) => `<li><bdi aria-hidden="true">${num.format(i + 1)}</bdi><span><strong>${e([copy.setup,copy.move,copy.check][i])}</strong><br>${e(s)}</span></li>`).join("")}</ol>
        <aside class="mvEase"><strong>${e(copy.easy)}</strong><p>${e(ease)}</p>
          ${other?'<a href="'+href(lang,other)+'">'+e(name(other))+' ↗</a>':''}</aside>
        <p>${e(copy.pain)}</p>
        ${library.facts(id)}${["push","squat"].includes(id)?'<p><a class="musclePill" href="'+home+'duels/#'+id+'">'+e(name(id))+' · '+e(require("./beast-copy.json")[lang].friends)+' ↗</a></p>':""}
      </section></div>
      ${notes(id)}${samplePlans(id)}
      <section class="mvRelated"><h2>${h(muscles.copy.labels[5])}</h2><div class="mvGrid">${related[id].map(card).join("")}</div></section>`;
    }

    for (const item of [null, ...ids, ...cardio.items, ...muscles.groups.map((g) => "@" + g)]) {
      const group = item?.startsWith("@") ? item.slice(1) : null;
      const cd = item?.startsWith("~") ? cardio.render({lang,item,h,e,levels,host,scriptData,duration,poster,src,root,player}) : null;
      const id = group || cd ? null : item;
      const target = cd ? cd.alt(lang) : href(lang, item),
        canonical = host + target;
      const feature = id && searchGuides[lang]?.[id];
      const title = feature ? feature[0] : cd ? cd.title : group
        ? t(muscles.copy[group][0])
        : id
          ? c.pattern.replace("@", name(id))
          : c.title;
      const desc = feature ? feature[1] : cd ? cd.desc : group
        ? t(muscles.copy[group][1])
        : id
          ? [
              name(id),
              t(muscleNames[info[id].primary]),
              t(gear[info[id].equipment]),
            ].join(" · ") +
            " — " +
            t(exercises[id][1])
          : c.intro;
      const heading = cd ? cd.heading : feature ? title : id ? name(id) : title;
      const crumbs = [
        [brand, home],
        [c.title, root],
        ...(cd?.id ? [[cardio.copy[lang][0],cardio.path(lang)]] : []),
        ...(id
          ? [[t(muscleNames[info[id].primary]), guides.link(info[id].primary)]]
          : []),
        ...(item ? [[heading, target]] : []),
      ];
      const trail = {
        "@type": "BreadcrumbList",
        "@id": canonical + "#trail",
        itemListElement: crumbs.map(([label, url], i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: label,
          item: host + url,
        })),
      };
      const page = {
        "@type": id || cd?.id ? "WebPage" : "CollectionPage",
        "@id": canonical + "#page",
        url: canonical,
        name: title,
        description: desc,
        inLanguage: lang,
        isPartOf: { "@id": host + "/#website" },
        breadcrumb: { "@id": trail["@id"] },
      };
      if(id || cd?.id) page.hasPart={"@type":"WebPageElement","@id":canonical+"#fitCheck",name:require("./start-copy.json")[lang][0]};
      const graph = [page, trail];
      if (group) {
        const elements = ids.filter((k) => info[k].primary === group);
        page.mainEntity = {
          "@type": "ItemList",
          itemListOrder: "https://schema.org/ItemListUnordered",
          numberOfItems: elements.length,
          itemListElement: elements.map((k, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: host + href(lang, k),
            name: name(k),
          })),
        };
      }
      let videoXml = "", watchMeta = "";
      if (id || cd?.video) {
        const video = cd?.video || {
          "@type": "VideoObject",
          "@id": canonical + "#video",
          name: title,
          inLanguage: lang,
          keywords: [
            ...new Set([
              name(id),
              exercises[id][0],
              t(muscleNames[info[id].primary]),
              t(gear[info[id].equipment]),
              ...info[id].secondary.map((g) => t(muscleNames[g])),
            ]),
          ].join(", "),
          description: desc,
          thumbnailUrl: host + poster(id),
          contentUrl: host + src(id),
          uploadDate: paths[id].released,
          duration: lengths[id],
        };
        page.mainEntity = { "@id": video["@id"] };
        page.thumbnailUrl = video.thumbnailUrl;
        video.mainEntityOfPage = { "@id": page["@id"] };
        video.isAccessibleForFree = true;
        video.encodingFormat = "video/mp4";
        watchMeta = `<meta name="robots" content="max-image-preview:large, max-video-preview:2">
<link rel="preload" as="image" href="${e(video.thumbnailUrl)}" fetchpriority="high">
<meta property="og:video" content="${e(video.contentUrl)}">
<meta property="og:video:type" content="video/mp4">
<meta property="og:video:width" content="800"><meta property="og:video:height" content="500">
<meta property="og:image:alt" content="${e(title)}">`;
        graph.push(video);
        videoXml = `<video:video><video:thumbnail_loc>${e(video.thumbnailUrl)}</video:thumbnail_loc><video:title>${e(title)}</video:title><video:description>${e(desc)}</video:description><video:content_loc>${e(video.contentUrl)}</video:content_loc><video:duration>${Math.max(1, Math.round(Number(video.duration.slice(2, -1))))}</video:duration><video:publication_date>${e(video.uploadDate)}</video:publication_date></video:video>`;
      }
      // Keep the video description specific to its technique. Only expand short page snippets.
      const extra = videoXml && !feature ? require("./start-copy.json")[lang][0] : "";
      const snippet=extra && (desc.length+extra.length<154) ? desc+" · "+extra : desc;
      page.description=snippet;
      const fullTitle = (feature || videoXml) && title.length > 43 ? title : title + " | " + brand;
      const alt = (code) => cd ? cd.alt(code==="x-default"?"en":code) : href(code === "x-default" ? "en" : code, item);
      const html = `<!doctype html>
<html lang="${lang}" dir="${doc.documentElement.dir}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(fullTitle)}</title>
<meta name="description" content="${e(snippet)}">
<meta name="theme-color" content="#090909"><link rel="icon" href="/brand.webp">
<link rel="canonical" href="${canonical}">
${[...langs, "x-default"].map((code) => `<link rel="alternate" hreflang="${code}" href="${host + alt(code)}">`).join("\n")}
<meta property="og:title" content="${e(fullTitle)}"><meta property="og:description" content="${e(snippet)}">
<meta property="og:url" content="${canonical}"><meta property="og:type" content="${videoXml ? "video.other" : "website"}">${watchMeta}
<meta property="og:site_name" content="${brand}"><meta property="og:image" content="${host + (cd ? poster(cd.id || "jumpingJack") : id ? poster(id) : "/pride.webp")}">
<link rel="stylesheet" href="/style.css?v=10"><link rel="stylesheet" href="/coach.css?v=1"><link rel="stylesheet" href="/exercises.css?v=${videoXml ? 24 : 22}"><link rel="stylesheet" href="/members.css?v=17"><link rel="stylesheet" href="/arena.css?v=18"><link rel="stylesheet" href="/alerts.css?v=20"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/obm-192.png"><link rel="stylesheet" href="/library-polish.css?v=18">
<script id="catalog" type="application/json">${scriptData(catalog)}</script>
<script id="structured-data" type="application/ld+json">${scriptData({ "@context": "https://schema.org", "@graph": graph })}</script>
<script defer src="/i18n.js?v=9"></script><script defer src="/shell.js?v=${cd && !cd.id ? 19 : 18}"></script>${!cd ? '<link rel="stylesheet" href="/favorites.css?v=1"><script defer src="/collection.js?v=1"></script><script defer src="/favorites.js?v=2"></script>' : ''}<script defer src="/exercises.js?v=${videoXml ? 24 : 22}"></script>
${cd || !item ? '<link rel="stylesheet" href="/cardio.css?v='+(cd&&!cd.id?4:1)+'">' : ''}${cd && !cd.id ? '<link rel="stylesheet" href="/wake.css?v=1"><script defer src="/wake.js?v=1"></script><script defer src="/cardio.js?v=6"></script>' : ''}
</head><body id="top">${shell}
<main class="wrap mvMain${videoXml ? " mvFilm" : ""}">
<div class="mvTrail">${crumbs
        .slice(0, -1)
        .map(([label, url]) => `<a href="${url}">${e(label)}</a>`)
        .join('<i aria-hidden="true">/</i>')}${videoXml ? badge : ""}</div>
<h1>${e(heading)}</h1>
${videoXml ? (cd ? cd.html : watch(id,feature)).replace('<section class="mvInstructions">',tag=>tag+check(id)) : cd ? cd.html : group ? guides.render(group) : index()}
${cd ? "" : `<div class="mvActions"><a data-train="${id ? info[id].primary : group || ""}" href="${home}#training">${h("Build my plan")}<img src="/arrow-right.svg" width="22" height="22" alt=""></a>
<a href="${item ? root : home + "#anatomy"}">${item ? h("All exercises") : h("Muscle map")}</a></div>`}
</main>${end}${chooser.replace(/__LANG_([a-z]+)__/g, (_, code) => alt(code))}
</body></html>\n`;
      const dir = path.join("dist", target);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "index.html"), html);
      entries.push(
        `  <url><loc>${canonical}</loc><lastmod>${videoXml ? "2026-12-29" : cd ? "2026-12-20" : revised}</lastmod>${videoXml}</url>`,
      );
    }
  }
  return {
    render,
    href,
    entries,
    muscleLinks: (lang,h) => '<nav class="coachNav" aria-label="'+h(muscles.copy.labels[9])+'">'+muscles.groups.map(g=>'<a href="'+href(lang,'@'+g)+'">'+h(muscleNames[g])+'</a>').join('')+'</nav>',
    directory: (lang) => copy[lang].title,
    mapping: (lang) =>
      Object.fromEntries(ids.map((id) => [id, href(lang, id)])),
  };
};
