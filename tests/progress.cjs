const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { progressData: progress, liveSession: live } = vm.runInNewContext(
  ["plan", "session", "energy", "progress-data"]
    .map((name) => fs.readFileSync("public/" + name + ".js", "utf8"))
    .join("\n") + "\n;({progressData,liveSession})",
);
const copy = (obj) => JSON.parse(JSON.stringify(obj));
const p = { age: 23, track: "Gym", unit: "kg", days: 3 };
const session = {
  moves: [
    { id: "bench", count: 2, reps: "8–12", rest: 90 },
    { id: "sidePlank", count: 1, reps: "30 s / side", rest: 75 },
  ],
  day: "Monday",
};
const set = (reps, load, unit = "kg") => ({
  reps,
  load,
  effort: "steady",
  unit,
});
const log = {
  id: "bench",
  ...set(9, 55),
  others: [{ id: "sidePlank", ...set(30, null, "lb") }],
};
const report = {
  elapsed: 600,
  sets: [
    { id: "bench", set: 0, reps: 10, load: 60, effort: "hard" },
    { id: "bench", set: 1, reps: 9, load: 55, effort: "steady" },
    { id: "sidePlank", set: 0, reps: 30, load: null, effort: "steady" },
  ],
};

for (const hour of [0, 23])
  assert.equal(progress.today(new Date(2026, 0, 3, hour, 15)), "2026-01-03");
for (const date of ["2000-02-29", "2024-02-29", "2026-01-01", "2026-12-31"])
  assert.equal(progress.isDate(date), true);
for (const date of [
  null,
  undefined,
  new Date(),
  123,
  ["2026-12-14"],
  "",
  "0000-01-01",
  "2026-12-14Z",
  "2026-12-14\n",
  "2026-1-12",
  "2026-11-31",
  "1900-02-29",
  "2026-02-29",
  "2026-13-01",
  "2026-00-01",
  "2026-01-00",
  "2026-01-32",
])
  assert.equal(progress.isDate(date), false);

const named = progress.prepare({ p, step: 0 });
progress.record(named, { ...session, name: "Full body A" });
named.step++;
assert.equal(progress.prepare(copy(named)).archive[0].name, "Full body A");
named.archive[0].name = "<img onerror='bad'>";
assert.equal(progress.prepare(copy(named)).archive[0].name, undefined);

// Migration never fabricates dates or prescribed sets for a missing log.
const old = { p, step: 4, log: [log, null, { ...log, report }] };
const migrated = progress.prepare(copy(old));
assert.deepEqual(copy(migrated.workoutIds), [
  "legacy-0",
  null,
  "legacy-2",
  null,
]);
assert.equal(migrated.archive.length, 2);
assert.equal(migrated.archive[0].date, null);
assert.equal(migrated.archive[0].mode, "manual");
assert.equal(migrated.archive[0].moves[0].sets.length, 1);
assert.equal(migrated.archive[1].mode, "live");
assert.equal(migrated.archive[1].elapsed, 600);
assert.equal(migrated.archive[1].moves[0].sets.length, 2);
assert.equal(migrated.archive[1].moves[1].sets[0].unit, "lb");
assert.equal(
  progress.series(migrated.archive, "bench", "load", "kg").length,
  0,
);
assert.deepEqual(copy(progress.prepare(copy(old))), copy(migrated));
assert.deepEqual(copy(progress.prepare(copy(migrated))), copy(migrated));
assert.equal(progress.undo(migrated, 3), false);
assert.equal(progress.undo(migrated, 2), true);
assert.equal(migrated.archive.length, 1);
assert.equal(migrated.workoutIds[2], null);
assert.equal(progress.prepare(migrated).archive.length, 1);

// A broken detailed report must not replace the valid final-set journal.
for (const patch of [
  { elapsed: -1 },
  { sets: [] },
  { sets: [null] },
  { sets: report.sets.slice(0, 2) },
  { sets: report.sets.map((r, i) => (i === 1 ? { ...r, set: 2 } : r)) },
  { sets: report.sets.map((r) => ({ ...r, load: "100" })) },
]) {
  const broken = {
    p,
    step: 1,
    log: [{ ...log, report: { ...report, ...patch } }],
  };
  const [event] = progress.prepare(broken).archive;
  assert.equal(event.elapsed, null);
  assert.deepEqual(copy(event.moves[0].sets), [set(9, 55)]);
}

// Partial manual inputs stay on their own exercise, with no invented values.
const state = { p, step: 0, log: [log.others[0]] };
const partial = progress.record(state, session, false, "2026-03-02");
assert.equal(partial.mode, "manual");
assert.equal(partial.elapsed, null);
assert.deepEqual(copy(partial.moves), [
  { id: "bench", sets: [] },
  { id: "sidePlank", sets: [set(30, null, "lb")] },
]);
assert.equal(progress.record(state, session).id, partial.id);
assert.equal(state.archive.length, 1);
state.step++;
assert.equal(progress.record(state, session, false, "2026-02-29"), null);
assert.equal(state.archive.length, 1);
const blank = progress.record(state, session, false, "2026-03-03");
assert.ok(blank.moves.every((move) => move.sets.length === 0));
state.step++;
state.log[state.step] = { ...log, report };
const workout = progress.record(state, session, true, "2026-03-01");
assert.equal(workout.elapsed, 600);
assert.equal(workout.moves[0].sets[0].load, 60);
assert.equal(workout.moves[1].sets[0].unit, "lb");
state.step++;
assert.deepEqual(copy(progress.prepare(copy(state))), copy(state));

// New blocks can reuse step numbers without erasing an earlier block.
state.workoutIds = [];
state.step = 0;
state.log = [];
state.live = live.create(state, session, 1000);
for (const [i, row] of report.sets.entries())
  assert.ok(live.record(state.live, session, row, (i + 1) * 100000));
const fallback = progress.record(state, session, true, "2026-03-05");
assert.equal(fallback.elapsed, 299);
assert.equal(fallback.moves[0].sets.length, 2);
assert.equal(progress.undo(state, 0), true);
assert.equal(progress.undo(state, 0), false);
assert.deepEqual(copy(state.archive), copy([partial, blank, workout]));
const teen = {
  p: { ...p, age: 16 },
  step: 0,
  log: [{ ...log, report }],
  live: state.live,
};
const youth = progress.record(teen, session, true, "2026-03-02");
assert.deepEqual(copy(youth), {
  id: youth.id,
  track: "Gym",
  date: "2026-03-02",
  mode: "live",
  moves: [],
  elapsed: null,
});

// Treat a browser save as untrusted, retaining valid events and their unique links.
const dirty = {
  p,
  step: 5,
  workoutIds: [partial.id, "missing", partial.id, workout.id, "constructor"],
  archive: [
    null,
    { ...partial, extra: "remove" },
    partial,
    workout,
    ...[
      { id: '"><script>' },
      { id: "constructor" },
      { id: "__proto__" },
      { id: "" },
      { date: "2026-11-31" },
      { track: "other" },
      { mode: "test" },
      { elapsed: -1 },
      { moves: [null] },
      { moves: [{ id: "toString", sets: [] }] },
      { moves: [{ id: "bench", sets: Array(41).fill(set(5, 50)) }] },
      ...[
        null,
        { reps: -1 },
        { load: Infinity },
        { load: 2501 },
        { unit: "lbs" },
        { reps: 1.5 },
        { effort: "unknown" },
      ].map((patch) => ({
        moves: [{ id: "bench", sets: [patch && { ...set(4, 55), ...patch }] }],
      })),
    ].map((patch, i) => ({ ...workout, id: "bad-" + i, ...patch })),
  ],
};
progress.prepare(dirty);
assert.deepEqual(copy(dirty.archive), copy([partial, workout]));
assert.deepEqual(copy(dirty.workoutIds), [
  partial.id,
  null,
  null,
  workout.id,
  null,
]);

// Compare actual sets across workouts and units, retaining explicit zero.
const sample = (date, ...sets) => ({ date, moves: [{ id: "bench", sets }] });
const archive = [
  sample("2026-03-04", set(null, 0)),
  sample("2026-03-03", set(0, null)),
  sample("2026-03-02", set(null, 100, "lb"), set(15, null)),
  sample("2026-03-01", set(6, 120, "lb")),
  sample(null, set(300, 500)),
  blank,
  partial,
  workout,
];
const chart = (metric, unit, id = "bench") =>
  copy(progress.series(archive, id, metric, unit));
assert.deepEqual(chart("load", "kg"), [
  { date: "2026-03-01", value: 60 },
  { date: "2026-03-02", value: 45.36 },
  { date: "2026-03-04", value: 0 },
]);
assert.equal(chart("load", "lb")[0].value, 132.28);
assert.deepEqual(chart("reps", "kg"), [
  { date: "2026-03-01", value: 10 },
  { date: "2026-03-02", value: 15 },
  { date: "2026-03-03", value: 0 },
]);
assert.deepEqual(chart("reps", "kg", "sidePlank"), [
  { date: "2026-03-01", value: 30 },
  { date: "2026-03-02", value: 30 },
]);
assert.deepEqual(chart("load", "kg", "sidePlank"), []);
assert.deepEqual(chart("load", "bad"), []);
console.log(
  "Progress archive, dates, migration, live sets, undo and daily bests OK",
);
