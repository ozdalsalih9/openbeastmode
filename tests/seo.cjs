const fs = require("node:fs"),
  assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const base = "https://openbeastmode.com";
const languages = Object.keys(require("../scripts/pages.json"));
const live = process.argv.includes("--live");
async function get(route) {
  if (!live)
    return fs.readFileSync(
      "dist" + route + (route.endsWith("/") ? "index.html" : ""),
      "utf8",
    );
  const res = await fetch(base + route, { redirect: "manual" });
  assert.equal(res.status, 200, route);
  assert(!res.headers.get("x-robots-tag")?.includes("noindex"));
  return res.text();
}
async function test() {
  const xml = await get("/sitemap.xml");
  const robots = await get("/robots.txt");
  assert(robots.includes("Sitemap: " + base + "/sitemap.xml"));
  const map = new JSDOM(xml, { contentType: "application/xml" });
  const allUrls = new Set(
    Array.from(
      map.window.document.querySelectorAll("loc"),
      (n) => n.textContent,
    ),
  );
  const plansPerLanguage = 8;
  const library = require("../scripts/movement-copy.json");
  const directories = languages.map(
    (code) =>
      base +
      (code === "en" ? "/" : "/" + code + "/") +
      library[code].base +
      "/",
  );
  const cardio=require("../scripts/cardio.cjs");
  const aerobic=new Set();
  for(const lang of languages)for(let i=-1;i<10;i++){
    const route=cardio.path(lang,i),url=base+route;
    assert(allUrls.has(url));aerobic.add(url);
    const html=fs.readFileSync("dist"+route+"index.html","utf8");
    assert(html.includes('<link rel="canonical" href="'+url+'">'));
    assert(!html.includes("undefined"));
    for(const code of languages)assert(html.includes('hreflang="'+code+'" href="'+base+cardio.path(code,i)+'"'));
    if(i<0)assert(html.includes('id="cdForm"'));
    else {
        assert(html.includes('VideoObject')&&html.includes('<video controls'));
        const [page, , video] = JSON.parse(html.match(/<script id="structured-data"[^>]*>(.+?)<\/script>/)[1])["@graph"];
        assert.equal(video.mainEntityOfPage["@id"], page["@id"]);
        assert.equal(page.mainEntity["@id"], video["@id"]);
        assert(html.includes('property="og:video" content="'+video.contentUrl+'"'),url);
        assert(html.includes('data-step="-0.1"') && html.includes('data-step="0.1"'),url);
        const guide=html.split('<section class="mvInstructions">')[1].split("</section>")[0];
        assert.equal(guide.match(/<li>/g)?.length,3,url);
        assert(guide.includes('class="mvEase"'),url);
        if(i>0)assert(guide.includes('class="cdAlt"'),url);
      }
    if(live&&(i===-1||i===6))assert.equal(await get(route),html);
  }
  assert.equal(aerobic.size,220);
  const duels=require("../scripts/duels.cjs");
  const races=new Set();
  for(const lang of languages) {
    const path=duels.path(lang),url=base+path;
    assert.equal((fs.readFileSync("dist"+path+"index.html","utf8").match(/src="\/shell\.js\?/g)||[]).length,1);
    races.add(url);
    assert(allUrls.has(url));
    const html=await get(path);
    const doc=new JSDOM(html,{url}).window.document;
    assert(!html.includes("undefined"));
    assert.equal(doc.querySelector("link[rel=canonical]").href,url);
    assert.equal(doc.querySelectorAll("link[hreflang]").length,21);
    for(const l of languages)assert.equal(doc.querySelector("link[hreflang="+l+"]").href,base+duels.path(l));
    const coffee="https://buymeacoffee.com/openbeastmode";
    for(const a of doc.links) {
      if(a.classList.contains("supportLink")){
        assert.equal(a.href,coffee);
        assert.equal(a.target,"_blank");
        assert(a.relList.contains("noopener") && a.relList.contains("noreferrer"));
      }else assert(allUrls.has(a.href.split("#")[0]),a.href);
    }
    assert(doc.querySelector("header .supportLink"));
    assert(doc.querySelector("#supportEnd[hidden]"));
    assert.deepEqual([...doc.querySelectorAll("input[name=move]")].map(n=>n.value),["push","squat","situp"]);
    assert(doc.querySelector("#squat a"));
    assert(!doc.querySelector("#pullup"));
    assert.equal(doc.querySelectorAll("input[name=target]").length,5);
    assert.deepEqual([...doc.querySelectorAll("input[name=seconds]")].map(x=>x.value),["30","60","90"]);
    assert(!doc.querySelector('input[name=method],#tap,[value=manual]'));
    assert(doc.querySelector("#privateSettings .meta").textContent.includes(duels.words[lang].required));
    const homePage=await get(path.slice(0,-6));
    assert(homePage.includes('href="'+path+'"'));
    assert(homePage.includes('<bdi>Arena</bdi><span class="arenaNew">'+duels.arena[lang].fresh+'</span>'));
    assert(homePage.includes('class="arenaDock" href="'+path+'"'));
    assert.equal(homePage.split('href="'+coffee+'"').length,3);
    assert.equal(doc.querySelector("h1").textContent,"Arena");
    const seo=require("../scripts/arena-search.json")[lang];
    assert(doc.title.includes(seo.title));
    assert.equal(doc.querySelector("meta[name=description]").content,seo.desc);
    assert.equal(doc.querySelector('meta[property="og:description"]').content,seo.desc);
    assert(doc.querySelector("#guide").textContent.includes(seo.count));
    const copy=JSON.parse(doc.querySelector("#words").textContent);
    for(const key of ["ranked","private","seeking","wide","cancel","found","none","resign","prep","local","enable","fresh","support","bot","botFound","botRule","fallback","shuffle","drawRule","kneesUp","framePush","frameSit","sitUp","sitDown","squat","squatCue","squatUp","squatDown","frameSquat","trial","required"])
      assert(copy[key]?.length,lang+" "+key);
    assert.equal(doc.getElementById("findText").textContent,copy.find);
    JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent);
  }
  const urls = new Set(
    [...allUrls].filter(
      (href) => !races.has(href) && !aerobic.has(href) && !directories.some((prefix) => href.startsWith(prefix)),
    ),
  );
  assert.equal(
    allUrls.size,
    languages.length * (plansPerLanguage + 1 + 251 + 10 + 11 + 1),
  );
  assert.equal(urls.size, languages.length * (plansPerLanguage + 1));
  assert.equal(
    map.window.document.querySelectorAll("url > lastmod").length,
    allUrls.size,
  );
  for (const d of map.window.document.querySelectorAll("lastmod")) {
    assert(/^\d{4}-\d{2}-\d{2}$/.test(d.textContent));
    assert(Number.isFinite(Date.parse(d.textContent)));
  }
  const locales = require("../scripts/guide-copy.json");
  const { buildPlan } = require("node:vm").runInNewContext(
    fs.readFileSync("public/plan.js", "utf8") + ";({buildPlan})",
  );
  const visiting = new Map(),
    homeLinks = new Set();
  const anchorChecks = [];
  const titles = new Set(),
    descriptions = new Set(),
    clusters = new Map();
  for (const href of urls) {
    const page = new URL(href);
    assert.equal(page.origin, base);
    const source = await get(page.pathname);
    const { window } = new JSDOM(source, { url: href });
    const doc = window.document;
    const $ = (selector) => doc.querySelector(selector);
    const lang = doc.documentElement.lang;
    assert(languages.includes(lang));
    assert.equal(
      doc.documentElement.dir,
      ["ar", "fa"].includes(lang) ? "rtl" : "ltr",
    );
    assert.equal($("link[rel=canonical]").href, href);
    assert.equal($('meta[property="og:url"]').content, href);
    assert.equal(doc.querySelectorAll("h1").length, 1);
    const shortcuts = [...doc.querySelectorAll(".pocket a")];
    assert.deepEqual(
      shortcuts.map((a) => a.hash || a.pathname),
      ["#training", "#library", ...(page.pathname===(lang==="en"?"/":"/"+lang+"/")?[duels.path(lang)]:[]), "#progress", "#dashboard"],
    );
    assert(shortcuts.every((a) => a.textContent.trim()));
    assert($("#dashboard #memberEntry"));
    assert($('link[rel="stylesheet"][href*="arena.css"]'));
    assert($('script[src*="arena.js"]'));
    assert(
      [...doc.querySelectorAll(".exampleLinks a")].every((a) =>
        a.querySelector('picture img[src^="/form/"]'),
      ),
    );
    visiting.set(
      href,
      new Set(Array.from(doc.querySelectorAll("[id]"), (el) => el.id)),
    );
    assert.equal($('meta[property="og:title"]').content, doc.title);
    assert.equal(
      $('meta[property="og:description"]').content,
      $("meta[name=description]").content,
    );
    assert($('link[rel="stylesheet"][href*="guide.css"]'));
    assert.equal(
      $(".videoDirectory a").href,
      directories[languages.indexOf(lang)],
    );
    const links = [...doc.querySelectorAll(".examples .exampleLinks a")];
    assert.equal(new Set(links.map((a) => a.href)).size, links.length);
    assert(
      links.every((a) => a.href !== href && a.textContent.trim().length > 5),
    );
    assert($("h1").textContent.length > 5);
    assert(doc.title.startsWith($("h1").textContent));
    assert(!$("meta[name=robots][content*=noindex]"));
    titles.add(doc.title);
    descriptions.add($("meta[name=description]").content);
    const graph = JSON.parse($("#structured-data").textContent)["@graph"];
    assert.equal(graph[0].url, href);
    const alternates = Object.fromEntries(
      Array.from(doc.querySelectorAll("link[hreflang]"), (el) => [
        el.hreflang,
        el.href,
      ]),
    );
    assert.equal(Object.keys(alternates).length, languages.length + 1);
    for (const code of languages) {
      assert(urls.has(alternates[code]));
      assert.equal(
        $('#localeList a[data-lang="' + code + '"]').href,
        alternates[code],
      );
    }
    assert.equal(alternates[lang], href);
    assert.equal(alternates["x-default"], alternates.en);
    clusters.set(href, alternates);
    if ($("#sampleProfile")) {
      assert.equal(
        doc.querySelectorAll(".dayCard").length,
        JSON.parse($("#sampleProfile").textContent).days,
      );
      assert(graph.some((node) => node["@type"] === "BreadcrumbList"));
      const profile = JSON.parse($("#sampleProfile").textContent);
      const week = buildPlan(profile).workouts;
      const days = doc.querySelectorAll(".dayCard");
      const summaries = doc.querySelectorAll(".guideDay");
      const labels = locales[lang];
      assert.equal(links.length, plansPerLanguage - 1);
      assert.equal(summaries.length, week.length);
      assert(doc.querySelectorAll(".dayCard .movement").length >= 12);
      assert($(".guideMethod a[href*='acsm.org']"));
      assert.equal($("#guideOverview").textContent, labels.atAGlance);
      const number = (n) => new Intl.NumberFormat(lang).format(n);
      let total = 0;
      for (const [index, workout] of week.entries()) {
        const day = days[index],
          summary = summaries[index];
        assert.equal(summary.hash, "#" + day.id);
        const sets = workout.moves.reduce((sum, m) => sum + m.count, 0);
        total += sets;
        assert.equal(
          summary.querySelector(".guideSets bdi").textContent,
          number(sets),
        );
        const rows = day.querySelectorAll(".movement");
        assert.equal(rows.length, workout.moves.length);
        for (const [i, row] of rows.entries()) {
          const m = workout.moves[i];
          assert.equal(m.id, row.dataset.form);
          assert(
            row
              .querySelector(":scope > .videoLink")
              .href.startsWith(directories[languages.indexOf(lang)]),
          );
          const alt = row.querySelector(".guideAlt");
          if (m.alternatives?.length) {
            assert.equal(alt.dataset.alt, m.alternatives[0]);
            assert(alt.querySelector("p").textContent.trim());
          }
        }
      }
      assert.equal($(".guideHeading bdi").textContent, number(total));
      if (
        profile.focus === "core" ||
        (profile.level === "New" && profile.track === "Gym")
      ) {
        const [title, description, tip] =
          labels[profile.focus === "core" ? "core" : "starter"];
        assert.equal($("h1").textContent, title);
        assert.equal($("meta[name=description]").content, description);
        assert.equal($(".guideSummary p").textContent, tip);
        assert.equal(week.length, 3);
        const required =
          profile.focus === "core"
            ? ["crunch", "reverseCrunch", "tabletopCrunch"]
            : ["leg", "pulldown", "leg"];
        week.forEach((day, i) =>
          assert(day.moves.some((m) => m.id === required[i])),
        );
      }
      const extra = require("../scripts/extra-plans.json")[lang];
      for (const [index, key] of ["bodyweight", "glutes","upper"].entries()) {
        if (!page.pathname.endsWith("/" + extra.paths[index] + "/")) continue;
        const [title, description, tip] = extra[key];
        assert.equal($("h1").textContent, title);
        assert.equal($("meta[name=description]").content, description);
        assert.equal($(".guideSummary p").textContent, tip);
        assert.equal(week.length, 3);
        if(key==="upper"){
          assert.equal(profile.bodyVersion,5);
          for(const day of week){
            assert.equal(day.moves.filter(m=>["hip","knee"].includes(m.role)).length,1);
            assert(day.moves[0].priority);
          }
          continue;
        }
        const expected = index
          ? ["hipThrust", "hipThrust", "dbReverse"]
          : ["pause", "push", "narrowPush"];
        week.forEach(({ moves }, i) =>
          assert(
            moves.some((m) => m.id === expected[i]),
            key + " " + i,
          ),
        );
      }
      assert($("#samplePDF"));
    } else {
      assert.equal(links.length, plansPerLanguage);
      for (const a of links) homeLinks.add(a.href);
      if (lang !== "en")
        assert.equal(
          $(".home strong").textContent,
          JSON.parse($("#catalog").textContent)["At home"],
        );
    }
    for (const el of doc.querySelectorAll("a[href]")) {
      const target = new URL(el.href);
      if (target.origin !== base) continue;
      assert(allUrls.has(target.origin + target.pathname), el.href);
      if (target.hash) anchorChecks.push(target);
    }
    for (const n of doc.querySelectorAll(
      "img[src],script[src],link[rel=stylesheet]",
    )) {
      const asset = new URL(n.src || n.href);
      assert(fs.existsSync("dist" + asset.pathname), asset.href);
    }
    window.close();
  }
  assert.equal(homeLinks.size, languages.length * plansPerLanguage);
  for (const target of anchorChecks)
    assert(
      visiting.get(target.origin + target.pathname).has(target.hash.slice(1)),
      target.href,
    );
  assert.equal(titles.size, urls.size);
  assert.equal(descriptions.size, urls.size);
  for (const [href, alts] of clusters)
    for (const translated of Object.values(alts))
      assert.deepEqual(clusters.get(translated), alts, href);
  await require("./movements.cjs")({
    base,
    languages,
    allUrls,
    xml: map.window.document,
    get,
    live,
    visiting,
  });
  map.window.close();
  if (live)
    for (const code of languages) {
      const response = await fetch(base + "/?lang=" + code, {
        redirect: "manual",
      });
      assert([301, 308].includes(response.status));
      assert.equal(
        new URL(response.headers.get("location"), base).href,
        clusters.get(base + "/")[code],
      );
    }
  console.log(
    live ? "LIVE" : "LOCAL",
    urls.size,
    "unique pages, links, sitemap, structured data and all reciprocal hreflang sets OK",
  );
}
test().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
