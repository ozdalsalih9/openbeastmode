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
  const urls = new Set(
    Array.from(
      map.window.document.querySelectorAll("loc"),
      (n) => n.textContent,
    ),
  );
  assert.equal(urls.size, languages.length * 4);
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
      assert(doc.querySelectorAll(".dayCard details").length >= 12);
      assert($("#samplePDF"));
    } else {
      assert.equal(doc.querySelectorAll(".examples a").length, 3);
      if (lang !== "en")
        assert.equal(
          $(".home strong").textContent,
          JSON.parse($("#catalog").textContent)["At home"],
        );
    }
    for (const el of doc.querySelectorAll("a[href]")) {
      const target = new URL(el.href);
      if (target.origin !== base) continue;
      assert(urls.has(target.origin + target.pathname), el.href);
      if (target.hash && target.pathname === page.pathname)
        assert($(target.hash), el.href);
    }
    for (const n of doc.querySelectorAll(
      "img[src],script[src],link[rel=stylesheet]",
    )) {
      const asset = new URL(n.src || n.href);
      assert(fs.existsSync("dist" + asset.pathname), asset.href);
    }
    window.close();
  }
  assert.equal(titles.size, urls.size);
  assert.equal(descriptions.size, urls.size);
  for (const [href, alts] of clusters)
    for (const translated of Object.values(alts))
      assert.deepEqual(clusters.get(translated), alts, href);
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
