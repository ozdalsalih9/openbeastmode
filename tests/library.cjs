const fs = require("node:fs");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const read = (file) => fs.readFileSync("public/" + file, "utf8");
const { document } = new JSDOM('<section id="library"></section>').window;
const ctx = {
  document,
  window: document.defaultView,
  t: (k) => k,
  attrText: (k) => k,
  locale: "en",
  dayName: (d) => d,
};
const { library, exercises } = vm.runInNewContext(
  read("plan.js") +
    "\n" +
    read("anatomy.js") +
    "\n" +
    read("library.js") +
    ";({library,exercises})",
  ctx,
);
assert.deepEqual(
  Object.keys(library.info).sort(),
  Object.keys(exercises).sort(),
);
for (const id of Object.keys(exercises)) {
  assert(!library.facts(id).includes("undefined"), id);
}
const form = document.querySelector("form");
form.elements.query.value = "incline push up";
form.oninput();
assert.equal(document.querySelector(".libCard").hash, "#form-incline");
assert.equal(library.info.incline.primary, "chest");
form.elements.query.value = "";
form.elements.region.value = "core";
form.elements.difficulty.value = "0";
form.oninput();
assert(document.querySelector('a[href="#form-crunch"]'));
const panel = document.querySelector("#anatomy");
const find = (s) => panel.querySelector(s);
assert.equal(
  find("button[data-region=core]").getAttribute("aria-pressed"),
  "true",
);
form.elements.difficulty.value = "";
find("button[data-sex=woman]").click();
for (const key of new Set(Object.values(library.info).map((m) => m.primary))) {
  const button = find("button[data-region=" + key + "]");
  assert(button, key);
  const path = find("g[data-region=" + key + "] path");
  assert(path, key);
  path.dispatchEvent(new ctx.window.MouseEvent("click", { bubbles: true }));
  assert.equal(form.elements.region.value, key);
  assert.equal(button.getAttribute("aria-pressed"), "true");
  assert(panel.querySelector(".am-selected[data-region=" + key + "]"));
  const cards = document.querySelectorAll(".libCard");
  assert(cards.length > 0);
  for (const card of cards)
    assert.equal(library.info[card.hash.slice(6)].primary, key);
  button.click();
  assert.equal(form.elements.region.value, "");
}

const week = document.createElement("details");
week.innerHTML = '<div class="mapStage"></div><div class="mapList"></div>';
const move = (id, count) => ({ id, count, title: exercises[id][0] });
library.week(
  week,
  {
    workouts: [
      { day: "Monday", moves: [move("push", 3), move("crunch", 2)] },
      { day: "Friday", moves: [move("incline", 4), move("calf", 3)] },
    ],
  },
  "woman",
);
week.open = true;
week.dispatchEvent(new ctx.window.Event("toggle"));
const row = (region) =>
  week.querySelector("button[data-region=" + region + "]");
assert.equal(
  week.querySelector("button[data-sex=woman]").getAttribute("aria-pressed"),
  "true",
);
assert.equal(row("chest").lastElementChild.textContent, "7");
assert.equal(row("core").lastElementChild.textContent, "2");
assert.equal(row("triceps").lastElementChild.textContent, "0");
row("chest").click();
assert.equal(week.querySelectorAll(".mapList button").length, 2);
row("calf").click();
assert.equal(week.querySelector(".mapList button").dataset.day, "1");
console.log(
  "Exercise metadata, anatomy, weekly direct sets, search and filters OK",
);
