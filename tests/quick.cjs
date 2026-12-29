const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = name => fs.readFileSync("public/" + name + ".js", "utf8");
const engine = read("quick").split(/^\(\(\) => \{/m)[0];
const { quickSession: q, ids } = vm.runInNewContext(
  read("plan") + "\n" + engine + "\n;({ quickSession, ids: Object.keys(exercises) })"
);

const config = { ids: ["push", "kickback"], work: 10, rest: 15, rounds: 2 };
assert.deepEqual(structuredClone(q.parse({ ...config, junk: 1 })), config);
assert.equal(q.limit, 10);
assert(q.parse({ ...config, ids: ids.slice(0, 10) }));
for (const patch of [
  { ids: null }, { ids: ["push", "push"] }, { ids: ["__proto__"] },
  { ids: ["unknown"] }, { ids: ids.slice(0, 11) }, { work: "10" },
  { work: 0 }, { rest: -1 }, { rounds: 6 }, { rounds: 1.5 }
]) assert.equal(q.parse({ ...config, ...patch }), null);
assert.equal(q.parse(null), null);
assert.throws(() => q.start(q.schedule(q.defaults()), 0), /Empty/);

// Each rest previews the correct side, even across rounds. No final rest.
const phases = q.schedule(config);
assert.equal(phases.length, 12);
assert.equal(q.total(phases), 5 + 6 * 10 + 5 * 15);
for (let index = 0; index < 6; index++) {
  const side = index % 3;
  const move = { index, side, id: side ? "kickback" : "push", round: 1 + Math.floor(index / 3) };
  assert.deepEqual({ ...phases[2 * index] }, { ...move, type: index ? "rest" : "ready", sec: index ? 15 : 5 });
  assert.deepEqual({ ...phases[2 * index + 1] }, { ...move, type: "work", sec: 10 });
}

// A late callback must process every expired phase against its original deadline.
const delayed = q.start(phases, 500);
delayed.update(39800);
assert.equal(delayed.phase, phases[3]);
assert.equal(delayed.remaining(39800), 700);
delayed.update(140499);
assert.equal(delayed.remaining(140499), 1);
delayed.update(140500);
assert.equal(delayed.phase, undefined);
delayed.update(200000);
assert.deepEqual({ ...delayed.result }, { active: 60, completed: 6, skipped: 0 });

const timer = q.start(phases, 0);
timer.skip(1000); // Skip ready, then pause after 3s of work.
timer.pause(4000);
timer.skip(5000);
timer.update(20000);
assert(timer.paused);
assert.equal(timer.remaining(20000), 7000);
timer.resume(20000);
timer.extend(20500); // Recovery only.
assert.equal(timer.remaining(20500), 6500);
timer.skip(22000);
assert.equal(timer.phase, phases[2]);
assert.equal(timer.next, phases[3]);
assert.deepEqual({ ...timer.result }, { active: 5, completed: 0, skipped: 1 });
timer.extend(23000);
assert.equal(timer.remaining(23000), 29000);
for (let i = 0; i < 10; i++) timer.extend(24000);
assert.equal(timer.duration, 15 + 120);
timer.skip(25000);
assert.equal(timer.duration, 10);
timer.skip(35000); // At the deadline, don't skip the next interval too.
assert.equal(timer.phase, phases[4]);
assert.equal(timer.duration, 15);
timer.update(150000);
assert.deepEqual({ ...timer.result }, { active: 55, completed: 5, skipped: 1 });

const copy = vm.runInNewContext(read("quick-copy"), { window: {} });
const langs = Object.keys(require("../scripts/pages.json")).sort();
assert.equal(langs.length, 20);
assert.deepEqual(Object.keys(copy).sort(), langs);
for (const lang of langs) {
  assert.deepEqual(Object.keys(copy[lang]).sort(), Object.keys(copy.en).sort(), lang);
  for (const [key, value] of Object.entries(copy[lang]))
    assert(typeof value === "string" && value.trim(), lang + "." + key);
}
console.log("Quick workout scheduling, timer and 20 locales passed");

// Smoke test the translated controls against a generated page, including a full
// interval and reloading the local routine without mutating a planner save.
const { JSDOM } = require("jsdom");
const { window: w } = new JSDOM(fs.readFileSync("dist/tr/index.html","utf8"), {
  url: "https://openbeastmode.com/tr/", runScripts:"outside-only", pretendToBeVisual:true
});
const $ = selector => w.document.querySelector(selector);
const hit = command => $(".qPanel [data-q="+command+"]").click();
const change = (selector,value,type="change") => {
  const el = $(".qPanel "+selector);
  el.value = value;
  el.dispatchEvent(new w.Event(type,{bubbles:true}));
};
let at = 0, tick;
w.setInterval = fn => {tick = fn; return 1;};
w.clearInterval = () => {tick = null;};
w.performance.now = () => at;
w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; };
w.HTMLDialogElement.prototype.close = function(){ this.open = false; };
w.HTMLMediaElement.prototype.pause = () => {};
w.t = w.attrText = label => dict[label] || label;
const dict = JSON.parse($("#catalog").textContent);
w.locale = "tr";
w.reducedMotion = {matches:true};
w.memberSync = {user:null};
const counters=[];w.obmCount=(...keys)=>counters.push(...keys);
w.localStorage.setItem("obm.training.v1","leave me alone");
w.eval(["plan","anatomy","favorites","library","solo","rest-sound","live","quick"].map(read).join("\n"));
$("#quick").click();
assert($(".qPanel [data-q=start]").disabled);
change(".qTools input","sinav","input");
assert.equal($(".qPanel .qRow").dataset.id,"push");
hit("preview");
assert.equal(w.document.querySelectorAll(".qPanel .soloSteps li").length,3);
$(".qPanel .favSave").click();
hit("edit");
$(".qPanel [data-tab=favorites]").click();
hit("batch");
change("[data-setting=rounds]","1");
change("[data-setting=work]","10");
assert.equal($("#qTotal").textContent,"00:15");
hit("start");
at=5000; tick();
assert.equal($(".qLive").dataset.phase,"work");
hit("pause");
at=30000; tick();
assert.equal($(".qTimer").textContent,"00:10");
hit("pause");
at=40000; tick();
assert.equal($(".qSummary strong").textContent,"00:10");
assert.deepEqual(counters,["qStart","anyStart","qFinish","anyFinish"]);
hit("close");
$("#quick").click();
hit("load");
assert.equal($("#qTotal").textContent,"00:15");
assert.equal(w.localStorage.getItem("obm.training.v1"),"leave me alone");
w.memberSync.user={id:"test-account"};
w.dispatchEvent(new w.Event("obm:membership"));
assert(!$(".qPanel").open);
$("#quick").click();
assert.equal($("#qTotal").textContent,"00:00");
assert.equal($(".qRecent"),null);
w.close();
console.log("Quick workout preview, saved picks, completion and account boundary OK");
