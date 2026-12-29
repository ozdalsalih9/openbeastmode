const { JSDOM } = require("jsdom");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const source = name => fs.readFileSync("public/" + name + ".js", "utf8");
const flush = () => new Promise(resolve => setImmediate(resolve));

function fixture(html = '<html lang="tr"><body></body></html>') {
  const { window: w } = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true });
  w.eval(source("wake"));
  assert.equal(w.obmWake.create(), null);
  const sentinels = [];
  const request = async type => {
    assert.equal(type, "screen");
    const lock = new w.EventTarget();
    lock.released = false;
    lock.release = async () => {
      assert(!lock.released);
      lock.released = true;
      lock.dispatchEvent(new w.Event("release"));
    };
    sentinels.push(lock);
    return lock;
  };
  w.navigator.wakeLock = { request };
  const hide = hidden => {
    Object.defineProperty(w.document, "hidden", { value: hidden, configurable: true });
    w.document.dispatchEvent(new w.Event("visibilitychange"));
  };
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.HTMLMediaElement.prototype.play = async () => {};
  w.HTMLMediaElement.prototype.pause = () => {};
  return { w, request, sentinels, hide };
}

async function lifecycle() {
  const { w, request, hide, sentinels } = fixture();
  const names = new Set();
  for (const lang of Object.keys(require("../scripts/pages.json"))) {
    w.document.documentElement.lang = lang;
    const instance = w.obmWake.create();
    names.add(instance.button.getAttribute("aria-label"));
    instance.destroy();
  }
  assert.equal(names.size, 20);
  w.document.documentElement.lang = "tr";
  const wake = w.obmWake.create();
  const b = wake.button;
  const pressed = () => b.getAttribute("aria-pressed");
  w.document.body.append(b);
  wake.setActive(true);
  assert.equal(b.getAttribute("aria-label"), "Ekranı açık tut");
  assert.equal(sentinels.length, 0);
  b.click();
  await flush();
  assert.equal(pressed(), "true");
  hide(true);
  assert(sentinels[0].released);
  hide(false);
  await flush();
  assert.equal(pressed(), "true");
  assert.equal(sentinels.length, 2);
  w.dispatchEvent(new w.Event("pagehide"));
  assert(sentinels[1].released);
  w.dispatchEvent(new w.Event("pageshow"));
  await flush();
  assert.equal(pressed(), "true");
  // Browser releases the lock while visible (for instance low battery).
  await sentinels[2].release();
  assert.equal(pressed(), "false");
  assert.match(b.title, /Kullanılamıyor/);
  w.navigator.wakeLock.request = async () => { throw new Error("denied"); };
  b.click();
  await flush();
  assert.equal(pressed(), "false");
  assert.match(b.title, /Kullanılamıyor/);
  // Releasing a stale request must not disable a newer lock.
  let resolve;
  w.navigator.wakeLock.request = () => new Promise(r => { resolve = r; });
  b.click();
  wake.setActive(false);
  w.navigator.wakeLock.request = request;
  wake.setActive(true);
  await flush();
  resolve(await request("screen"));
  await flush();
  assert.equal(pressed(), "true");
  assert(!sentinels[3].released && sentinels[4].released);
  b.click();
  assert(sentinels[3].released);
  w.navigator.wakeLock.request = () => new Promise(r => { resolve = r; });
  b.click();
  wake.destroy();
  resolve(await request("screen"));
  await flush();
  assert(sentinels.every(lock => lock.released));
  hide(true);
  hide(false);
  assert(!b.isConnected);
  w.close();
}

async function strength() {
  const { w, sentinels } = fixture('<dialog open><div id="content"></div></dialog>');
  const select = q => w.document.querySelector(q);
  const noop = () => {};
  const text = x => x;
  Object.assign(w, {
    dialog: select("dialog"), content: select("#content"), $: select,
    dayName: text, workoutName: text, attrText: text, t: text, repText: text,
    topOfDialog: noop, stopDemos: noop, restore: noop, reducedMotion: { matches: true },
    unilateral: new Set(), holds: new Set(), exercises: { push: ["Push-up"] },
    solo: {}, claw: "", locale:"en", restSound: { unlock:noop, tick:noop, mute:noop },
    library: { facts:noop }, formGuide:noop, simplerPreview:noop, liftHistory:()=>[],
    nextTarget:noop, repBounds:()=>({low:8}), workoutEnergy:{estimate:noop}, energyBadge:noop,
    attachDemo(node) {
      node.innerHTML='<div class="demo"><div class="transport"></div><video></video></div>';
      return select("video");
    },
  });
  w.eval(source("session") + "\n" + source("live") + "\nwindow.startTest = mountWorkout;");
  w.startTest({ step:0, p:{unit:"kg",days:2,age:26} },
    { day:"Monday", name:"Full A", moves:[{id:"push",title:"Push-up",reps:"8",count:2,rest:60}] },
    true, ()=>true, noop);
  assert.equal(sentinels.length, 0);
  select(".obmWake").click();
  await flush();
  select("#lvRecord").click();
  assert(select("#lvCountdown"));
  assert(!sentinels[0].released);
  select("#lvPause").click();
  assert(sentinels[0].released);
  select("#lvContinue").click();
  await flush();
  select("#lvSkip").click();
  assert.equal(select(".obmWake").getAttribute("aria-pressed"),"true");
  select("#lvRecord").click();
  assert(sentinels[1].released);
  select("#lvFinish").click();
  assert(!w.dialog.classList.contains("trainingLive"));
  w.close();
}

async function cardio() {
  const { w, sentinels, hide } = fixture(fs.readFileSync("dist/tr/kardiyo/index.html", "utf8"));
  const get = id => w.document.getElementById("cd" + id);
  w.HTMLDialogElement.prototype.showModal = function() { this.open = true; };
  w.HTMLDialogElement.prototype.close = function() { this.open = false; };
  w.eval(source("cardio"));
  for (const [key,value] of Object.entries({age:24,weight:74,skill:1,length:0}))
    get("Form").elements.namedItem(key).value = String(value);
  get("Form").dispatchEvent(new w.Event("submit", { cancelable:true }));
  get("Start").click();
  const button = w.document.querySelector(".obmWake");
  button.click();
  await flush();
  get("Skip").click();
  assert.equal(button, w.document.querySelector(".obmWake"));
  assert(!sentinels[0].released);
  hide(true);
  hide(false);
  assert(sentinels[0].released);
  assert(button.disabled);
  assert.equal(sentinels.length, 1);
  get("Pause").click();
  await flush();
  assert(!sentinels[1].released);
  get("Stop").click();
  assert(sentinels[1].released);
  get("Start").click();
  assert.equal(sentinels.length, 2);
  get("Stop").click();
  w.close();
}
lifecycle().then(strength).then(cardio).then(() => {
  console.log("Screen wake lock, 20 locales, strength, cardio, visibility, denial and race conditions OK");
}).catch(err => { console.error(err); process.exit(1); });
