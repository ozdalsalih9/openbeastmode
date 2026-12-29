const fs = require("node:fs"),
  vm = require("node:vm");
const {
  buildPlan,
  availableMoves,
  groupOf,
  focusNames,
  emphasisOptions,
  flexion,
  exercises,
  isHardcore,
  repBounds,
  focusedSets,
  duration,
} = vm.runInNewContext(
  fs.readFileSync("public/plan.js", "utf8") +
    ";({buildPlan,availableMoves,groupOf,focusNames,emphasisOptions,flexion,exercises,isHardcore,repBounds,focusedSets,duration})",
);
let total = 0,
  swaps = 0,
  seen = new Set();
const errors = {};
function report(key, p, day, detail) {
  if (!errors[key])
    console.log(
      key,
      p.track,
      p.goal,
      p.focus,
      p.emphasis,
      p.level,
      p.minutes,
      p.days,
      p.capacity,
      p.intensity,
      day.moves.map((m) => m.id + m.count).join(" "),
      detail || "",
    );
  errors[key] = (errors[key] || 0) + 1;
}
for (let track of ["Gym", "Dumbbells", "Bodyweight"]) {
  const gear = new Set(availableMoves(track));
  for (let focus in focusNames)
    for (let emphasis of focus === "balanced"
      ? ["all"]
      : Object.keys(emphasisOptions[focus]))
      for (let days of [2, 3, 4])
        for (let goal of ["muscle", "strength", "endurance"])
          for (let minutes of [30, 45, 60])
            for (let [level, age] of [
              ["New", 23],
              ["Regular", 23],
              ["Advanced", 23],
              ["Advanced", 67],
            ])
              for (let capacity of track === "Bodyweight" ? [0, 12, 30] : [0])
                for (let intensity of ["standard", "hardcore"]) {
                  const p = {
                    bodyVersion: 4,
                    catalog: 250,
                    focus,
                    emphasis,
                    level,
                    age,
                    capacity,
                    track,
                    goal,
                    minutes,
                    days,
                    intensity,
                    recovery: "normal",
                  };
                  const plan = buildPlan(p);
                  const a = plan.workouts;
                  if ((plan.intensity === "hardcore") !== isHardcore(p))
                    report("intensity", p, a[0]);
                  if (focus !== "balanced" && !focusedSets(a))
                    report("noFocus", p, a[0]);
                  if (
                    focus === "core" &&
                    emphasis === "mixed" &&
                    !a.some((w) => w.moves.some((m) => flexion.has(m.id)))
                  )
                    report("missing crunch", p, a[0]);
                  for (const [i, w] of a.entries()) {
                    let ids = w.moves.map((m) => m.id),
                      roles = w.moves.map((m) => m.role);
                    if (
                      w.estimatedMinutes !==
                        Math.ceil(duration(w.moves) / 60) ||
                      w.estimatedMinutes > minutes
                    )
                      report("budget", p, w);
                    if (
                      w.moves.length < 3 ||
                      w.moves.length > 7 ||
                      new Set(ids).size !== ids.length
                    )
                      report("length", p, w);
                    if (focus === "core" && !w.moves.some((m) => m.priority))
                      report("missingCore", p, w);
                    if (
                      plan.days !== 4 &&
                      (!roles.includes("press") ||
                        !roles.includes("back") ||
                        !roles.some((r) => ["knee", "hip"].includes(r)))
                    )
                      report("missingPattern", p, w);
                    if (
                      plan.days === 4 &&
                      i % 2 === 0 &&
                      (!roles.includes("press") || !roles.includes("back"))
                    )
                      report("splitUpper", p, w);
                    if (
                      plan.days === 4 &&
                      i % 2 === 1 &&
                      (!roles.includes("knee") || !roles.includes("hip"))
                    )
                      report("splitLower", p, w);
                    for (const [j, m] of w.moves.entries()) {
                      seen.add(m.id);
                      const { low, high } = repBounds(m);
                      if (
                        !gear.has(m.id) ||
                        low <= 0 ||
                        !(high >= low) ||
                        m.count < 2 ||
                        m.count > 4
                      )
                        report("dose", p, w, m.id);
                      for (let id of [m.id, ...m.alternatives]) {
                        seen.add(id);
                        if (!gear.has(id) || !exercises[id])
                          report("gear", p, w, id);
                        if (
                          emphasis === "stable" &&
                          (flexion.has(id) || id === "hollow")
                        )
                          report("flexInStable", p, w, id);
                        if (id === m.id) continue;
                        if (ids.includes(id)) report("swapDup", p, w, id);
                        if (
                          goal === "strength" &&
                          level === "Advanced" &&
                          age === 23 &&
                          capacity === (track === "Bodyweight" ? 30 : 0) &&
                          days === 3
                        ) {
                          const after = buildPlan({
                            ...p,
                            swaps: { [i + "-" + j]: id },
                          }).workouts[i];
                          if (
                            after.moves[j]?.id !== id ||
                            after.estimatedMinutes > minutes
                          )
                            report("swapLost", p, w, id);
                          swaps++;
                        }
                      }
                    }
                  }
                  total++;
                }
}
console.log(total, swaps, errors);
if (Object.keys(errors).length) throw Error("Priority regression");
const assert = require("node:assert/strict");
const athlete = {
  track: "Bodyweight",
  level: "Advanced",
  age: 23,
  mass: 80,
  capacity: 30,
  goal: "muscle",
  days: 3,
  focus: "core",
  minutes: 45,
  bodyVersion: 4,
  recovery: "normal",
};
const standard = buildPlan(athlete),
  hard = buildPlan({ ...athlete, intensity: "hardcore" });
assert.equal(focusedSets(standard.workouts), 11);
assert.equal(focusedSets(hard.workouts), 14);
assert.equal(
  standard.workouts
    .map((w) => w.moves.find((m) => flexion.has(m.id)).id)
    .join(),
  "crunch,reverseCrunch,bicycle",
);
for (const day of hard.workouts)
  assert(day.moves.some((m) => m.priority && m.count === 4));
const tired = buildPlan({
  ...athlete,
  intensity: "hardcore",
  recovery: "tired",
});
assert.equal(tired.intensity, "standard");
assert(tired.workouts.every((w) => w.moves.every((m) => m.count <= 2)));
for (const p of [
  { age: 16 },
  { age: 70 },
  { level: "Returning" },
  { level: "New" },
])
  assert.equal(
    buildPlan({ ...athlete, ...p, intensity: "hardcore" }).intensity,
    "standard",
  );
const routine = Array.from({ length: 3 }, () => [
  { id: "bearHold", count: 1, reps: 22, load: null },
]);
const manual = buildPlan({
  ...athlete,
  custom: routine,
  intensity: "hardcore",
});
assert.equal(manual.workouts[0].moves[0].reps, "22 s");
assert.equal(manual.intensity, "standard");
assert.equal(
  buildPlan({ ...athlete, bodyVersion: 3 }).workouts.some((w) =>
    w.moves.some((m) => flexion.has(m.id)),
  ),
  false,
);
const withBar = buildPlan({ ...athlete, pullups: 10 });
assert(withBar.workouts.some((w) => w.moves.some((m) => m.id === "pullup")));
for (const w of withBar.workouts)
  for (const m of w.moves)
    for (const id of [m.id, ...m.alternatives]) seen.add(id);
if (seen.size !== Object.keys(exercises).length)
  console.log(
    "Not reached",
    Object.keys(exercises).filter((k) => !seen.has(k)),
  );
assert.equal(seen.size, Object.keys(exercises).length);
console.log(
  "Priority volume, stability, Hardcore, supervised and legacy plans OK",
);
