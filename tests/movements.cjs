const assert = require("node:assert/strict");
const fs = require("node:fs");
const paths = require("../scripts/movement-paths.json");
const copy = require("../scripts/movement-copy.json");
const { JSDOM } = require("jsdom");
const ids = Object.keys(paths);
const muscles = require("../scripts/muscles.cjs");
assert.equal(ids.length, 250);
assert.equal(muscles.groups.length, 10);

module.exports = async function verify({
  base,
  languages,
  allUrls,
  xml,
  get,
  live,
  visiting,
}) {
  const entries = [...xml.getElementsByTagName("url")];
  const ns = "http://www.google.com/schemas/sitemap-video/1.1";
  const sitemap = new Map(
    entries.map((el) => [
      el.querySelector("loc").textContent,
      el.getElementsByTagNameNS(ns, "video")[0],
    ]),
  );
  assert.equal(entries.length, allUrls.size);
  assert.equal(
    xml.getElementsByTagNameNS(ns, "video").length,
    (ids.length+10) * languages.length,
  );
  const path = (lang, id) =>
    (lang === "en" ? "/" : "/" + lang + "/") +
    copy[lang].base +
    "/" +
    (id?.startsWith("@")
      ? muscles.path(lang, id.slice(1))
      : id
        ? (paths[id][lang] || paths[id].en) + "/"
        : "");
  const complete = new Set(),
    clips = new Set();
  let checkedLive = 0;
  for (const [i, lang] of languages.entries()) {
    const titles = new Set(),
      descriptions = new Set();
    const localPages = new Set(ids.map((id) => path(lang, id)));
    assert.equal(localPages.size, ids.length);
    const sample = ids[i % ids.length];
    const grouped = new Set();
    for (const id of [null, ...ids, ...muscles.groups.map((g) => "@" + g)]) {
      const group = id?.startsWith("@");
      const route = path(lang, id),
        href = base + route;
      assert(!complete.has(href) && allUrls.has(href), href);
      complete.add(href);
      // All routes are verified against their static output. Also fetch a representative
      // video page and index for every locale when checking the running deployment.
      const source = fs.readFileSync("dist" + route + "index.html", "utf8");
      if (
        live &&
        (!id || id === sample || id === ids[110 + i] || id === "@core")
      ) {
        assert((await get(route)) === source, "Remote HTML differs " + href);
        checkedLive++;
      }
      assert(
        source.includes(
          `<html lang="${lang}" dir="${["ar", "fa"].includes(lang) ? "rtl" : "ltr"}">`,
        ),
        route,
      );
      assert(source.includes(`<link rel="canonical" href="${href}">`), route);
      assert(
        !source.includes("__LANG_") &&
          !source.includes("undefined") &&
          !source.includes("noindex"),
      );
      assert.equal(source.match(/<h1>/g)?.length, 1);
      const translations = [
        ...source.matchAll(
          /<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g,
        ),
      ];
      assert.equal(translations.length, languages.length + 1, route);
      const translated = new Map(translations.map((m) => [m[1], m[2]]));
      for (const code of languages) {
        const sibling = path(code, id);
        assert.equal(translated.get(code), base + sibling);
        assert(
          source.includes(
            `href="${sibling}" hreflang="${code}" data-lang="${code}"`,
          ),
          route,
        );
      }
      assert.equal(translated.get("x-default"), translated.get("en"));
      const graph = JSON.parse(
        source.match(
          /<script id="structured-data" type="application\/ld\+json">(.+?)<\/script>/,
        )[1],
      )["@graph"];
      const [page, trail, video] = graph;
      assert.equal(page.url, href);
      assert.equal(page.inLanguage, lang);
      assert.equal(trail.itemListElement.at(-1).item, href);
      assert(page.name.length && page.description.length);
      titles.add(page.name);
      descriptions.add(page.description);
      const cards = [
        ...source.matchAll(/<a class="mvCard" href="([^"]+)"/g),
      ].map((m) => m[1]);
      if (group) {
        assert(!sitemap.get(href) && !video);
        assert.equal(page["@type"], "CollectionPage");
        assert(source.includes('class="muscleTips"') && cards.length >= 3);
        assert.equal(cards.length, page.mainEntity.numberOfItems);
        assert.deepEqual(
          new Set(page.mainEntity.itemListElement.map((it) => it.url)),
          new Set(cards.map((k) => base + k)),
        );
        for (const url of cards) {
          assert(!grouped.has(url), url);
          grouped.add(url);
        }
      } else assert.equal(new Set(cards).size, id ? 3 : ids.length, route);
      for (const dest of cards)
        assert(localPages.has(dest) && dest !== route, dest);
      for (const a of source.matchAll(/<a [^>]*?href="(\/[^"]*)"/g)) {
        const [p, anchor] = a[1].split("#");
        assert(allUrls.has(base + p), a[1]);
        if (anchor?.startsWith("day-"))
          assert(visiting.get(base + p)?.has(anchor), a[1]);
      }
      if (!id || group) {
        assert.equal(page["@type"], "CollectionPage");
        assert(!sitemap.get(href));
        continue;
      }
      assert(video.keywords && video.inLanguage === lang);
      assert(source.includes('class="musclePill"'));
      const tag = sitemap.get(href);
      const value = (key) => tag.getElementsByTagNameNS(ns, key)[0].textContent;
      assert.equal(page.mainEntity["@id"], video["@id"]);
      assert.equal(video.mainEntityOfPage["@id"], page["@id"]);
      assert.equal(video.thumbnailUrl, page.thumbnailUrl);
      assert(source.includes(`property="og:video" content="${video.contentUrl}"`), href);
      assert(source.includes(`rel="preload" as="image" href="${video.thumbnailUrl}"`), href);
      assert.equal(source.match(/<video /g)?.length, 1, href);
      assert(source.indexOf("<video ") < source.indexOf('<section class="mvInstructions">'), href);
      assert(source.includes('data-step="-0.1"') && source.includes('data-step="0.1"'), href);
      assert.equal(video["@type"], "VideoObject");
      assert.equal(video.contentUrl, base + "/form/" + id + ".mp4?v=12");
      assert.equal(video.thumbnailUrl, base + "/form/" + id + ".webp?v=12");
      assert(!Number.isNaN(Date.parse(video.uploadDate)));
      assert.match(video.duration, /^PT[0-9.]+S$/);
      for (const [key, field] of Object.entries({
        title: "name",
        description: "description",
        content_loc: "contentUrl",
        thumbnail_loc: "thumbnailUrl",
      }))
        assert.equal(value(key), video[field], href);
      clips.add(video.contentUrl);
      const markup = source.match(/<video [^>]+>/)[0];
      assert(markup.includes('preload="metadata"') && markup.includes("playsinline"), href);
      assert(markup.includes("controls") && !markup.includes("hidden"));
      for (const [field, attr] of [
        ["contentUrl", "src"],
        ["thumbnailUrl", "poster"],
      ]) {
        const file = new URL(video[field]);
        assert(
          markup.includes(attr + '="' + file.pathname + file.search + '"'),
        );
        if (lang === "en") assert(fs.statSync("dist" + file.pathname).size > 0);
      }
      assert(
          source.includes('class="exerciseFacts"') && source.includes("<ol><li>"),
      );
        assert(source.includes('class="coachPair"'),href);
        const guide=source.split('<section class="mvInstructions">')[1].split("</section>")[0];
        assert.equal(guide.match(/<li>/g)?.length,3,href);
        assert(guide.includes('class="mvEase"'),href);
        const option=guide.match(/<aside class="mvEase">[\s\S]*?<a href="([^"]+)"/);
        if(option)assert(localPages.has(option[1])&&option[1]!==route,href);
        assert(source.includes('class="mvExamples'),href);
        assert.equal(source.match(/<details><summary>/g)?.length,3,href);
        for (const section of source.matchAll(/<(?:p|section) class="(?:coachLinks|mvExamples coachPlans)">([\s\S]*?)<\/(?:p|section)>/g)) {
          for (const link of section[1].matchAll(/href="([^"]+)"/g)) {
            assert(allUrls.has(base + link[1]),href + ' -> ' + link[1]);
          }
        }
      if (id === sample) {
        const { window } = new JSDOM(source, { url: href });
        const doc = window.document;
        assert.equal(doc.querySelector("video").src, video.contentUrl);
        assert.equal(
          doc.querySelector('meta[name="description"]').content,
          page.description,
        );
        const title=doc.querySelector("#fitCheck summary").textContent;
        assert.equal(title,require("../scripts/start-copy.json")[lang][0]);
        assert.equal(page.hasPart.name,title);
        assert.equal(page.hasPart["@id"],href+"#fitCheck");
        assert.equal(doc.querySelector('meta[property="og:description"]').content,page.description);
        assert([video.description,video.description+" · "+title].includes(page.description));
        assert.equal(doc.querySelectorAll("video").length, 1);
        assert(doc.querySelector(".mvInstructions li").textContent.trim());
        window.close();
      }
    }
    assert.deepEqual(grouped, localPages);
    assert.equal(titles.size, ids.length + 1 + muscles.groups.length, lang);
    assert.equal(
      descriptions.size,
      ids.length + 1 + muscles.groups.length,
      lang,
    );
  }
  assert.equal(clips.size, 250);
  console.log(
    complete.size,
    "library URLs and",
    clips.size,
    "distinct videos checked.",
    checkedLive,
    "live samples.",
  );
};
