// Run with node tests/planner.cjs. No network, browser or production counter required.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const path = require("node:path");
const read = (name) =>
  fs.readFileSync(path.join(__dirname, "../public", name), "utf8");
const planner = vm.runInNewContext(
  read("plan.js") + "\n;({buildPlan,availableMoves,focusFor})",
);
const { buildPlan, availableMoves, focusFor } = planner;
const baseline = {
  age: 30,
  gender: "woman",
  track: "Gym",
  level: "Advanced",
  goal: "muscle",
  days: 3,
  capacity: 40,
  minutes: 45,
  recovery: "normal",
};
assert.equal(focusFor("skip"), "balanced");
assert.equal(buildPlan(baseline).workouts[0].moves[0].id, "hipThrust");
assert.equal(
  buildPlan({ ...baseline, focus: "upper" }).workouts[0].moves[0].id,
  "bench",
);
assert.equal(
  buildPlan({ ...baseline, gender: "man", focus: "glutes" }).workouts[0]
    .moves[0].id,
  "hipThrust",
);
const custom = Array.from({ length: 3 }, () => [
  { id: "barBench", count: 3, reps: 8, load: 60 },
]);
assert.equal(buildPlan({ ...baseline, custom }).workouts[1].moves[0].load, 60);
assert.equal(buildPlan({ ...baseline, age: 15, custom }).custom, false);
let n = 0;
for (const track of ["Gym", "Bodyweight", "Dumbbells"])
  for (const focus of ["balanced", "glutes", "upper", "core"])
    for (const goal of ["strength", "muscle", "endurance"])
      for (const age of [15, 30, 70])
        for (const level of ["New", "Returning", "Regular", "Advanced"])
          for (const days of [2, 3, 4])
            for (const capacity of [0, 8, 16, 24, 40])
              for (const minutes of [30, 45, 60]) {
                const plan = buildPlan({
                  track,
                  focus,
                  goal,
                  age,
                  level,
                  days,
                  capacity,
                  minutes,
                });
                assert.equal(
                  plan.workouts.length,
                  age < 18
                    ? 2
                    : ["New", "Returning"].includes(level)
                      ? Math.min(3, days)
                      : days,
                );
                const equipment = availableMoves(track);
                for (const session of plan.workouts) {
                  const ids = session.moves.map((m) => m.id);
                  assert.equal(new Set(ids).size, ids.length);
                  assert(
                    ids.length <= 7 &&
                      ids.every((id) => equipment.includes(id)),
                  );
                  if (age < 18)
                    assert(session.moves.every((m) => m.count === 1));
                  else if (minutes === 30)
                    assert(
                      ids.length <= 5 &&
                        session.moves.every((m) => m.count <= 2),
                    );
                }
                n++;
              }
console.log(n + " generated blocks OK");
async function testCounter() {
  const app = read("app.js");
  const storage = new Map(),
    methods = [];
  const env = {
    navigator: {},
    renderVisitors() {},
    localStorage: {
      getItem: (key) => storage.get(key),
      setItem: (k, v) => storage.set(k, v),
    },
    document: { querySelector: () => ({ setAttribute() {} }) },
    $: () => ({}),
    fetch: async (url, init) => {
      methods.push(init.method || "GET");
      return { ok: true, json: async () => ({ total: 1 }) };
    },
  };
  const count = vm.runInNewContext(
    app.slice(
      app.indexOf("async function countVisitors"),
      app.indexOf("(navigator.locks"),
    ) + "\ncountVisitors",
    env,
  );
  await count();
  await count();
  await count();
  assert.deepEqual(methods, ["POST", "GET", "GET"]);
  console.log("Counter reloads OK");
}
testCounter();
const packs = fs
  .readdirSync(path.join(__dirname, "../public/lang"))
  .filter((name) => name.endsWith(".json"));
const allExercises = vm.runInNewContext(read("plan.js") + ";exercises");
const reference = Object.keys(JSON.parse(read("lang/tr.json"))).sort();
for (const pack of packs) {
  const messages = JSON.parse(read("lang/" + pack));
  assert.deepEqual(Object.keys(messages).sort(), reference, pack);
  for (const [key, value] of Object.entries(messages))
    assert(
      typeof value === "string" && value.trim() && !/[<>]/.test(value),
      pack + " " + key,
    );
  for (const id of availableMoves("Gym")) {
    for (const text of allExercises[id])
      assert(Object.hasOwn(messages, text), text);
  }
}
console.log(packs.length + " complete translation catalogs");
