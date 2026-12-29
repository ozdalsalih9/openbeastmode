const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const {
  liveSession: live,
  buildPlan,
  repBounds,
} = vm.runInNewContext(
  fs.readFileSync("public/plan.js", "utf8") +
    "\n" +
    fs.readFileSync("public/session.js", "utf8") +
    "\n;({liveSession,buildPlan,repBounds})",
);
const reload = (value) => JSON.parse(JSON.stringify(value));
const state = { p: { unit: "lb", days: 3 }, step: 3 };
const session = {
  day: "Monday",
  moves: [
    { id: "push", count: 2, reps: "8–12", rest: 60 },
    { id: "dbRow", count: 1, reps: "8–10 / side", rest: 90 },
    { id: "sidePlank", count: 1, reps: "25 s / side", rest: 45 },
    { id: "plank", count: 1, reps: "30 s", rest: 45 },
  ],
};
let draft = live.create(state, session, 0);
const stats = (ms) => live.stats(draft, session, ms);
const valid = () => assert.ok(live.valid(reload(draft), state, session));
valid();
assert.equal(live.valid(undefined, state, session), false);
assert.equal(live.undo(draft, session, 0), false);
assert.equal(live.history(draft, session, state.p), null);
assert.equal(live.pause(draft, 0), true);
assert.equal(live.resume(draft, 5000), true);

for (const input of [
  null,
  {},
  { reps: 0 },
  { reps: 1.5 },
  { reps: 1001 },
  { reps: "12" },
  { reps: 12, load: NaN },
  { reps: 12, load: -1 },
  { reps: 10, load: 2501 },
  { reps: 12, effort: "invalid" },
])
  assert.equal(live.record(draft, session, input, 10000), false);
assert.equal(draft.entries.length, 0);
assert.equal(
  live.record(draft, session, { reps: 12, effort: "easy" }, 10000),
  true,
);
assert.equal(draft.set, 1);
assert.equal(live.record(draft, session, { reps: 12 }, 10000), false);
assert.equal(stats(10500).rest, 60);
assert.ok(live.extendRest(draft, 12000));
assert.equal(stats(12000).rest, 73);
assert.ok(live.pause(draft, 15000));
assert.equal(live.pause(draft, 16000), false);
draft = reload(draft);
valid();
assert.equal(stats(315000).rest, 70);
assert.equal(stats(315000).elapsed, 10);
assert.equal(live.skipRest(draft), false);
assert.equal(live.extendRest(draft, 315000), false);
assert.equal(live.undo(draft, session, 315000), false);
assert.equal(live.record(draft, session, { reps: 10 }, 315000), false);
assert.ok(live.resume(draft, 315000));
assert.equal(live.resume(draft, 315000), false);
assert.equal(stats(316000).rest, 69);
assert.equal(stats(316000).elapsed, 11);
valid();
for (let i = 0; i < 7; i++) assert.ok(live.extendRest(draft, 316000));
assert.equal(live.extendRest(draft, 316000), false);
assert.equal(stats(316000).rest, 174);
valid();
assert.ok(live.skipRest(draft));
assert.equal(stats(316000).rest, 0);
assert.ok(live.record(draft, session, { reps: 10, effort: "hard" }, 335000));
assert.equal(draft.move, 1);
assert.equal(draft.set, 0);
assert.equal(stats(335000).exercises, 1);
assert.equal(stats(335000).rest, 60);
assert.ok(live.undo(draft, session, 336000));
assert.equal(draft.move, 0);
assert.equal(draft.set, 1);
assert.equal(stats(336000).rest, 0);
valid();

// Reject stale plans, partial snapshots and tampering before restoring a cursor.
for (const patch of [
  { day: "Sunday" },
  { move: 2 },
  { set: 0 },
  { step: 4 },
  { unit: "kg" },
  { complete: true },
  { restUntil: 123 },
  { extraRest: -15 },
  { pausedMs: -1 },
  { startedAt: 11000 },
  { pausedAt: 1 },
  { finishedAt: 1 },
  { entries: [null] },
  ...[
    { id: "plank" },
    { reps: 0 },
    { load: "no" },
    { set: 1 },
    { at: 1000 },
  ].map((edit) => ({ entries: [{ ...draft.entries[0], ...edit }] })),
])
  assert.equal(live.valid({ ...draft, ...patch }, state, session), false);
for (const patch of [
  { count: 3 },
  { rest: 75 },
  { reps: "10" },
  { load: 5 },
  { id: "wall" },
]) {
  const changed = reload(session);
  Object.assign(changed.moves[0], patch);
  assert.equal(live.valid(draft, state, changed), false);
}
assert.ok(live.record(draft, session, { reps: 9, effort: "steady" }, 345000));
draft = reload(draft);
assert.equal(live.record(draft, session, { reps: 10 }, 404999), false);
assert.equal(live.extendRest(draft, 405000), false);
assert.ok(live.record(draft, session, { reps: 10, load: 22.5 }, 405000));
assert.equal(stats(405000).rest, 90);
assert.ok(live.pause(draft, 500000));
assert.ok(live.resume(draft, 505000));
assert.equal(stats(505000).rest, 0);
valid();
assert.ok(live.record(draft, session, { reps: 25 }, 515000));
assert.ok(live.record(draft, session, { reps: 30 }, 605000));
assert.equal(draft.complete, true);
assert.equal(live.record(draft, session, { reps: 30 }, 610000), false);
assert.equal(live.pause(draft, 610000), false);
valid();
draft = reload(draft);
assert.deepEqual(reload(stats(1000000)), {
  sets: 5,
  totalSets: 5,
  exercises: 4,
  reps: 41,
  seconds: 80,
  elapsed: 295,
  rest: 0,
});
assert.deepEqual(reload(live.history(draft, session, state.p)), {
  id: "push",
  reps: 9,
  load: null,
  effort: "steady",
  unit: "lb",
  others: [
    { id: "dbRow", reps: 10, load: 22.5, effort: "", unit: "lb" },
    { id: "sidePlank", reps: 25, load: null, effort: "", unit: "lb" },
    { id: "plank", reps: 30, load: null, effort: "", unit: "lb" },
  ],
});
assert.ok(live.undo(draft, session, 1000000));
assert.equal(draft.complete, false);
assert.equal(stats(1000000).elapsed, 295);
assert.ok(live.record(draft, session, { reps: 35 }, 1010000));
assert.equal(stats(1010000).elapsed, 305);
assert.equal(stats(1010000).seconds, 85);
valid();

// Play every set of real planner output, including teen profiles and final week.
for (const age of [16, 23, 67]) {
  const p = {
    age,
    mass: 80,
    unit: "kg",
    gender: "man",
    track: "Bodyweight",
    capacity: 30,
    minutes: 45,
    goal: "muscle",
    days: 3,
    recovery: "normal",
    level: "Advanced",
    bodyVersion: 4,
    emphasis: "all",
    intensity: "standard",
  };
  const plan = buildPlan(p);
  for (let step = 0; step < plan.days * 4; step++) {
    const workout = plan.workouts[step % plan.days];
    const d = live.create({ p, step }, workout, 0);
    let now = 0;
    for (const move of workout.moves) {
      const reps = repBounds(move).low;
      for (let set = 0; set < move.count; set++) {
        now = Math.max(now, d.restUntil) + 30000;
        assert.ok(live.record(d, workout, { reps }, now));
        assert.ok(live.valid(reload(d), { p, step }, workout));
      }
    }
    assert.equal(
      live.history(d, workout, p).others.length,
      workout.moves.length - 1,
    );
  }
}
console.log(
  "Live workout snapshots, timers, set logs, recovery and full blocks OK",
);
