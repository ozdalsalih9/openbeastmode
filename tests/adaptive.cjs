const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
const {
  buildPlan,
  availableMoves,
  duration,
  groupOf,
  patternOf,
  repBounds,
  nextTarget,
  exercises,
} = vm.runInNewContext(
  fs.readFileSync("public/plan.js", "utf8") +
    ";({buildPlan,availableMoves,duration,groupOf,patternOf,repBounds,nextTarget,exercises})",
);

const names = Object.keys(exercises);
for (const key of names) {
  const clip = fs.readFileSync("public/form/" + key + ".mp4");
  const still = fs.readFileSync("public/form/" + key + ".webp");
  assert(clip.length > 4000 && clip.includes("avc1") && clip.includes("mdat"));
  assert(
    clip.indexOf("moov") < clip.indexOf("mdat"),
    "Enable fast start on " + key,
  );
  assert.equal(still.toString("ascii", 8, 12), "WEBP");
}
console.log(names.length + " MP4 and WebP pairs OK");

const base = {
  age: 23,
  mass: 80,
  gender: "man",
  track: "Bodyweight",
  capacity: 30,
  minutes: 45,
  goal: "muscle",
  days: 3,
  recovery: "normal",
  level: "Advanced",
  bodyVersion: 3,
};
const planFor = (options) => buildPlan({ ...base, ...options });
const daysFor = (options) => planFor(options).workouts.map((w) => w.moves);
const sample = daysFor();
assert.equal(sample.map((m) => m[0].id).join(","), "slow,pause,offset");
assert.equal(sample[0][0].count, 4);
assert.equal(sample[0][0].reps, "10–18");
assert.equal(sample.flat().filter((m) => m.id === "towel").length, 1);
assert.equal(daysFor({ minutes: 30 })[0][0].count, 3);
assert(
  daysFor({ recovery: "tired" })
    .flat()
    .every((m) => m.count === 2),
);
assert.equal(
  daysFor({ pullups: 5 })
    .flat()
    .some((m) => m.id === "pullup"),
  false,
);
for (const level of ["Regular", "Advanced"]) {
  const pull = daysFor({ pullups: 10, level })
    .flat()
    .find((m) => m.id === "pullup");
  assert.equal(pull.reps, "4–7");
}
assert.equal(daysFor({ swaps: { "0-0": "barBench" } })[0][0].id, "slow");
assert.equal(
  daysFor({ capacity: 0, swaps: { "0-0": "offset" } })[0][0].id,
  "wall",
);
assert.equal(
  daysFor({ track: "Gym", swaps: { "0-0": "barBench" } })[0][0].id,
  "barBench",
);
const custom = Array.from({ length: 3 }, () => [
  { id: "bird", count: 1, reps: 13, load: null },
]);
assert.equal(daysFor({ custom })[1][0].reps, "13 / side");
assert.equal(daysFor({ custom })[1][0].count, 1);
assert.equal(planFor({ custom, age: 14 }).custom, false);
const lift = sample[0][0];
const record = {
  id: lift.id,
  effort: "easy",
  reps: 13,
  load: null,
  unit: "kg",
};
assert.equal(nextTarget(lift, [record], base).value, 14);
assert.equal(nextTarget(lift, [record], base, "recover").value, 13);
assert.equal(nextTarget(lift, [{ ...record, effort: "hard" }], base).value, 12);
assert.equal(nextTarget(lift, [{ ...record, reps: 6 }], base).kind, "ease");
assert.equal(nextTarget(lift, [record], { ...base, custom }), null);
assert.equal(nextTarget(lift, [record], { ...base, age: 13 }), null);
const max = { ...record, reps: 18 };
assert.equal(nextTarget(lift, [max, max], base).kind, "variation");
const bench = { ...lift, id: "bench" },
  set = { ...max, id: "bench", load: 20 };
assert.equal(nextTarget(bench, [set, set], base).kind, "load");
assert.equal(
  nextTarget(bench, [set, { ...set, load: 10 }], base).kind,
  "match",
);
assert.equal(
  nextTarget(
    { id: "plank", reps: "15–30 s" },
    [{ ...record, id: "plank", reps: 20 }],
    base,
  ).value,
  25,
);
console.log(
  "Block continuity, per-lift targets, progressions and regressions OK",
);

let blocks = 0,
  swaps = 0;
for (const track of ["Gym", "Dumbbells", "Bodyweight"])
  for (const focus of ["balanced", "glutes", "upper", "core"])
    for (const goal of ["strength", "muscle", "endurance"])
      for (const age of [15, 30, 70])
        for (const level of ["New", "Returning", "Regular", "Advanced"])
          for (const days of [2, 3, 4])
            for (const capacity of [0, 8, 16, 24, 40])
              for (const minutes of [30, 45, 60]) {
                const p = {
                  track,
                  focus,
                  goal,
                  age,
                  level,
                  days,
                  capacity,
                  minutes,
                  bodyVersion: 3,
                  recovery: "normal",
                };
                const plan = buildPlan(p);
                const allowed = availableMoves(track, p);
                for (const [day, w] of plan.workouts.entries()) {
                  const ids = w.moves.map((m) => m.id);

                  assert(ids.length >= 3 && ids.length <= 7);
                  assert.equal(new Set(ids).size, ids.length);
                  assert(ids.every((id) => allowed.includes(id)));
                  if (age < 18) {
                    assert(
                      w.moves.every((m) => m.count === 1 && !m.alternatives),
                    );
                    continue;
                  }
                  assert.equal(
                    w.estimatedMinutes,
                    Math.ceil(duration(w.moves) / 60),
                  );
                  assert(
                    w.estimatedMinutes <= minutes && w.estimatedMinutes > 5,
                  );
                  if (plan.days < 4) {
                    const patterns = ids.map((id) => patternOf.get(id));
                    assert(
                      patterns.includes("press") && patterns.includes("back"),
                    );
                    assert(
                      patterns.includes("knee") || patterns.includes("hip"),
                    );
                    if (focus === "core") assert(patterns.includes("core"));
                  } else if (day % 2 && focus === "core")
                    assert(ids.some((id) => groupOf(id) === "core"));
                  for (const [j, m] of w.moves.entries()) {
                    const { low, high } = repBounds(m);
                    assert(
                      low > 0 && high >= low && m.count >= 2 && m.count <= 4,
                    );
                    if (age >= 65 || ["Returning", "New"].includes(level))
                      assert(m.count <= 2);
                    assert(
                      m.alternatives.every(
                        (id) => !ids.includes(id) && allowed.includes(id),
                      ),
                    );
                    if (capacity === 24 && age === 30 && level !== "Returning")
                      for (const alt of m.alternatives) {
                        const changed = buildPlan({
                          ...p,
                          swaps: { [day + "-" + j]: alt },
                        }).workouts[day];
                        assert.equal(changed.moves[j]?.id, alt);
                        assert(changed.estimatedMinutes <= minutes);
                        swaps++;
                      }
                  }
                }
                blocks++;
              }
console.log(blocks + " adaptive blocks, " + swaps + " exercise swaps OK");
