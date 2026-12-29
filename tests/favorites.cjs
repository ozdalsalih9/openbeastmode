// Test the same exercise across the planner, guide, and standalone directory.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
const read = name => fs.readFileSync("public/" + name + ".js", "utf8");
const store = "obm.favorites.v1";
const home = '<section id="library"></section>';
const tile = (id, muscle = "chest") =>
  '<a class="mvCard" data-exercise="' + id + '" data-query="' + id +
  '" data-muscles="' + muscle + '" data-gear="0" data-level="0"><strong>' + id + "</strong></a>";
const guide = '<main class="mvMain"><h1>Push-up</h1><div class="mvWatch" data-exercise="push">' +
  '<div class="mvPlayer"><video></video><div class="mvSpeed"></div><p></p></div></div>' +
  '<div class="mvGrid">' + tile("wall") + '</div><div class="mvActions"><a href="/tr/hareketler/"></a></div></main>';
const directory = '<main><form id="mvSearch" data-quick="Hızlı antrenman"><input name="q"><input name="muscles"><input name="gear"><input name="level"><button type="reset"></button></form>' +
  '<div class="mvTotals"><output></output></div><div id="mvResults">' +
  tile("push") + tile("plank", "core") + '</div></main>';
function open(html, lang, start, denyStorage = false) {
  const { window: w } = new JSDOM(html, {url:"https://openbeastmode.com/",runScripts:"outside-only"});
  w.document.documentElement.lang = lang;
  w.locale = lang;
  w.t = w.attrText = k => k;
  w.HTMLElement.prototype.scrollIntoView = () => {};
  if (start) w.localStorage.setItem(store, start);
  if (denyStorage)
    Object.defineProperty(w, "localStorage", {get(){throw new Error("blocked");}});
  const source = html === home ? ["plan", "anatomy", "favorites", "library"] : ["favorites", "exercises"];
  w.eval(source.map(read).join("\n"));
  const q = query => w.document.querySelector(query);
  return { w, q, api:w.obmFavorites };
}

const main = open(home, "en", "not valid JSON");
const {w,q,api} = main;
assert.equal(api.ids().length,0);
assert.equal(api.toggle("__proto__"),false);
assert.equal(api.toggle("missingMove"),false);
assert.equal(api.toggle("push"),true);
let events=0;
w.document.addEventListener("obm:favorites",()=>events++);
for (const id of ["squat","bird","deadbug","chair","bench","lateral","curl","wall"])
  api.toggle(id);
assert.equal(events,8);
assert.equal(q(".favCount").textContent,"9");
q(".favToggle").click();
assert.equal(q(".favToggle").getAttribute("aria-pressed"),"true");
assert.equal(q(".libPages bdi").textContent,"1 / 2");
q(".libPages button:last-child").click();
const last = q(".favMark");
assert(!last.closest("a"));
last.focus();
last.click();
assert.equal(q(".libPages bdi"), null);
assert.equal(q(".favCount").textContent,"8");
assert.equal(w.document.activeElement,q(".favMark"));
q("form").reset();
assert.equal(q(".favToggle").getAttribute("aria-pressed"),"false");
q("form").elements.query.value="wall";
api.show();
assert.equal(q("form").elements.query.value,"");
assert.equal(q(".favToggle").getAttribute("aria-pressed"),"true");
w.localStorage.setItem(store,'["push","push","junk"]');
w.dispatchEvent(new w.StorageEvent("storage",{key:store}));
assert.deepEqual([...api.ids()],["push"]);
assert.equal(q(".libCard").hash,"#form-push");
w.close();

const page = open(guide,"tr",'["push"]');
const btn=page.q(".favSave");
assert.equal(btn.dataset.saved,"true");
assert.equal(btn.textContent,"Favorilerden çıkar");
assert.equal(page.q(".favBrowse").hash,"#favorites");
btn.click();
assert.equal(page.q(".favCount").textContent,"0");
page.q(".favMark").click();
assert.deepEqual(JSON.parse(page.w.localStorage.getItem(store)),["wall"]);
page.w.close();

const dir = open(directory,"tr");
assert.equal(dir.q(".favQuick").hidden,true);
dir.q(".favMark").click();
assert.equal(dir.q(".favQuick").hidden,false);
assert.equal(dir.q(".favQuick").href,"https://openbeastmode.com/tr/#quick");
dir.q(".favToggle").click();
assert.equal(dir.q("output").textContent,"1 / 2");
assert(dir.q('[data-exercise="plank"]').closest(".favTile").hidden);
dir.q("form").elements.muscles.value="core";
dir.q("form").dispatchEvent(new dir.w.Event("change"));
assert.equal(dir.q("output").textContent,"No matching exercises");
dir.q("form").elements.muscles.value="";
dir.q("form").dispatchEvent(new dir.w.Event("change"));
dir.q(".favMark").click();
assert(dir.q(".favEmpty").textContent.includes("tarayıcı"));
assert.equal(dir.q(".favQuick").hidden,true);
dir.w.close();

for(const lang of Object.keys(require("../scripts/pages.json"))){
  const temp=open(guide,lang,null,true);
  temp.q(".favSave").click();
  assert(temp.api.has("push"));
  assert(temp.q(".favStorage").textContent);
  if(lang!=="en")assert.notEqual(temp.q(".favSave").textContent,"Remove from favorites");
  temp.w.close();
}
console.log("Favorites across planner, directory and video guides, 20 languages, filters, storage and focus OK");
