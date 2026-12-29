const fs = require("node:fs");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const {
  workoutEnergy: energy,
  progressData: data,
  weeklySummary: weekly,
  buildPlan,
  duration,
} = vm.runInNewContext(
  ["plan", "energy", "progress-data", "weekly"]
    .map((name) => fs.readFileSync("public/" + name + ".js", "utf8"))
    .join("\n") +
    ";({workoutEnergy,progressData,weeklySummary,buildPlan,duration})",
);
const p = {
  age: 23,
  level: "Advanced",
  gender: "man",
  bodyVersion: 4,
  track: "Bodyweight",
  unit: "kg",
  mass: 80,
  goal: "muscle",
  days: 3,
  focus: "balanced",
  capacity: 30,
  minutes: 45,
  recovery: "normal",
};
const estimate = (changes = {}, vigorous = false) =>
  energy.estimate({ ...p, ...changes }, 2700, "timer", vigorous)?.kcal;
assert.equal(estimate(), 189);
assert.equal(estimate({ unit: "lb", mass: 176.37 }), 189);
assert.equal(estimate({ track: "Gym" }), 221);
assert.equal(estimate({ track: "Dumbbells" }), 221);
assert.equal(estimate({ intensity: "hardcore" }), 189);
assert.equal(estimate({}, true), 410);
assert.equal(estimate({ track: "Gym" }, true), 378);
assert.equal(estimate({ age: 60 }), 170);
assert.equal(estimate({ age: 72, track: "Dumbbells" }), 209);
assert.equal(estimate({ age: 60 }, true), undefined);
for (const age of [13, 17, 18, null, undefined, NaN])
  assert.equal(estimate({ age }), undefined);
for (const seconds of [undefined, null, 0, -1, NaN, 30000, 500.4])
  assert.equal(energy.estimate(p, seconds, "timer"), null);
for (const mass of [null, -1, 501, Infinity, NaN, "80"])
  assert.equal(estimate({ mass }), undefined);
const day = "2026-12-17";
const state = { p, step: 0 };
const session = buildPlan(p).workouts[0];
const event = data.record(state, session, false, day);
assert.equal(event.elapsed, null);
assert.equal(event.energy.source, "plan");
assert.equal(
  event.energy.seconds,
  Math.ceil(duration(session.moves) / 60) * 60,
);
const rollup = () => weekly.compute(state.archive, p.unit, day, day);
assert.equal(rollup().kcal, 0);
assert.equal(rollup().timedWorkouts, 0);
assert.equal(energy.revise(event, p, 45, false), true);
assert.equal(rollup().energySessions, 1);
assert.equal(rollup().kcal, 189);
assert.equal(rollup().elapsed, 2700);
for (const minutes of [0, 241, "12", 10.2, -1])
  assert.equal(energy.revise(event, p, minutes, false), false);
assert.equal(energy.revise(event, p, null, true), true);
assert.equal(rollup().kcal, 410);
const restored = data.prepare(JSON.parse(JSON.stringify(state)));
restored.p.mass = 90;
assert.equal(restored.archive[0].energy.kcal, 410);
assert.equal(data.undo(state, 0), true);
assert.equal(rollup().energySessions, 0);
const recorded = { track: "Gym", mode: "live", elapsed: 2400 };
energy.atCompletion(p, recorded, session);
assert.equal(energy.revise(recorded, p, 30, false), true);
assert.equal(recorded.elapsed, 2400);
assert.equal(recorded.energy.seconds, 1800);
assert.equal(recorded.energy.kcal, 147);

let variants = 0,
  shortened = 0;
for (const track of ["Gym", "Bodyweight", "Dumbbells"])
  for (const age of [16, 23, 65])
    for (const goal of ["muscle", "strength", "endurance"])
      for (const level of ["New", "Advanced"])
        for (const recovery of ["tired", "normal"])
          for (const bodyVersion of [1, 3, 4]) {
            const profile = {
              ...p,
              age,
              track,
              level,
              goal,
              recovery,
              bodyVersion,
              days: 2,
            };
            const old = buildPlan(profile, true),
              next = buildPlan(profile);
            const eligible =
              age === 23 && recovery === "normal" && goal !== "strength";
            for (const [i, workout] of next.workouts.entries()) {
              const previous = old.workouts[i];
              assert.equal(workout.moves.length, previous.moves.length);
              if (workout.estimatedMinutes)
                assert.equal(
                  workout.estimatedMinutes,
                  Math.ceil(duration(workout.moves) / 60),
                );
              for (const [j, move] of workout.moves.entries()) {
                const before = previous.moves[j];
                const change = eligible && before.rest === 120;
                assert.equal(move.rest, change ? 90 : before.rest);
                assert.deepEqual({ ...move, rest: before.rest }, { ...before });
                if (change) shortened++;
              }
            }
            variants++;
          }
assert(shortened > 0);
console.log(
  "Session energy, weekly totals, estimate correction, units, rest policy and unchanged movement prescriptions OK",
  variants,
  shortened,
);
