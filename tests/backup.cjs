const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = (file) => fs.readFileSync("public/" + file + ".js", "utf8");
const app = read("app");
function section(from, to) {
  const start = app.indexOf(from);
  const end = app.indexOf(to, start);
  assert.ok(start >= 0 && end > start, "Missing app section " + from);
  return app.slice(start, end);
}

// No storage or browser UI in the sandbox. Simulate the delay between devices
// with a controlled clock, including a trip across midnight.
let now = new Date(2026, 11, 16, 12).getTime();
class Clock extends Date {
  constructor(...args) {
    super(...(args.length ? args : [now]));
  }
  static now() {
    return now;
  }
}
const {
  trainingBackup: backup,
  progressData: progress,
  liveSession: live,
  sessionPlan,
} = vm.runInNewContext(
  [
    read("plan"),
    read("session"),
    read("energy"),
    read("progress-data"),
    section("const levels =", "const newHistory ="),
    section("function sessionPlan(", "function entriesFor("),
    read("backup"),
    ";({trainingBackup, progressData, liveSession, sessionPlan})",
  ].join("\n"),
  { Blob, Date: Clock, t: (x) => x },
);

const copy = (x) => JSON.parse(JSON.stringify(x));
function roundTrip(state) {
  const before = copy(state);
  const file = backup.encode(state);
  const restored = backup.decode(file);
  assert.equal(restored.date, progress.today());
  assert.deepEqual(copy(state), before);
  assert.deepEqual(copy(restored.state), before);
  return restored.state;
}
function invalidChanges(json, edits) {
  for (const edit of edits) {
    const file = JSON.parse(json);
    edit(file.state, file);
    assert.throws(() => backup.decode(JSON.stringify(file)), edit.toString());
  }
}
const fresh = (profile = {}) => ({
  p: {
    age: 23,
    level: "Advanced",
    bodyVersion: 4,
    intensity: "standard",
    emphasis: "all",
    focus: "upper",
    unit: "kg",
    mass: 80,
    gender: "man",
    goal: "muscle",
    track: "Gym",
    minutes: 45,
    recovery: "normal",
    capacity: 30,
    pullups: 10,
    days: 2,
    ...profile,
  },
  step: 0,
  action: null,
  log: [],
  archive: [],
  workoutIds: [],
});
roundTrip(fresh({ track: "Bodyweight", swaps: { "0-1": "towel" } }));
roundTrip(fresh({ unit: "lb", mass: 185, track: "Dumbbells", days: 4 }));
roundTrip(fresh({bodyVersion:5,catalog:250,weekdays:[1,4]}));
const undone = fresh();
undone.workoutIds = [null, null, null];
const normalized = copy(backup.decode(backup.encode(undone)).state);
assert.deepEqual(normalized.workoutIds, []);
assert.equal(undone.workoutIds.length, 3);
const oldProfile = fresh();
delete oldProfile.p.bodyVersion;
assert.equal(backup.decode(backup.encode(oldProfile)).state.p.bodyVersion, 1);
const noJournal = fresh();
delete noJournal.log;
assert.deepEqual(copy(backup.decode(backup.encode(noJournal)).state.log), []);
const custom = [
  [
    { id: "barBench", count: 2, reps: 8, load: 62.5 },
    { id: "plank", count: 1, reps: 45, load: null },
  ],
  [{ id: "backSquat", count: 3, reps: 10, load: 75 }],
];
// A saved session may predate the switch from 120s to 90s. Revalidate
// its original plan without changing the current countdown or future defaults.
for (const action of [null, "rest"]) {
  const paused = fresh({ custom });
  paused.action = action;
  const prior = sessionPlan(paused, true).workouts[0];
  const previous = action === "rest" ? 150 : 120;
  assert.equal(prior.moves[0].rest, previous);
  assert.equal(sessionPlan(paused).workouts[0].moves[0].rest, previous - 30);
  paused.live = live.create(paused, prior, now - 55000);
  assert.ok(
    live.record(
      paused.live,
      prior,
      { reps: 8, load: 62.5, effort: "steady" },
      now - 10000,
    ),
  );
  assert.ok(live.pause(paused.live, now));
  const checked = roundTrip(paused);
  const restored = sessionPlan(checked).workouts[0];
  assert.equal(restored.moves[0].rest, previous);
  assert.equal(live.stats(checked.live, restored, now).rest, previous - 10);
  delete checked.live;
  assert.equal(sessionPlan(checked).workouts[0].moves[0].rest, previous - 30);
}
const state = roundTrip(fresh({ custom }));
state.action = "rest";
const session = sessionPlan(state).workouts[0];
assert.equal(session.moves[0].load, 62.5);
state.live = live.create(state, session);
now += 30000;
assert.ok(
  live.record(state.live, session, { reps: 9, load: 62.5, effort: "steady" }),
);
assert.ok(live.extendRest(state.live));
now += 8000;
const before = copy(live.stats(state.live, session));
const portable = backup.encode(state);
assert.equal(state.live.pausedAt, null);
const exportedAt = now;
const raw = JSON.parse(portable);
raw.state.live.pausedAt = null;
assert.equal(
  backup.decode(JSON.stringify(raw)).state.live.pausedAt,
  exportedAt,
);
now += 86400000;
const { date, state: resumed } = backup.decode(portable);
assert.equal(date, "2026-12-16");
assert.equal(resumed.live.pausedAt, exportedAt);
assert.ok(live.valid(resumed.live, resumed, session));
assert.deepEqual(copy(live.stats(resumed.live, session)), before);
roundTrip(resumed);
assert.ok(live.resume(resumed.live));
assert.deepEqual(copy(live.stats(resumed.live, session)), before);
for (const input of [{ reps: 8, load: 62.5, effort: "hard" }, { reps: 45 }]) {
  now = resumed.live.restUntil + 45000;
  assert.ok(live.record(resumed.live, session, input));
}
assert.ok(resumed.live.complete);
roundTrip(resumed);

// Complete the session via the real journal and archive paths, then exercise
// the undo mapping on an independent restored copy.
const row = live.history(resumed.live, session, resumed.p);
row.report = {
  elapsed: live.stats(resumed.live, session).elapsed,
  sets: resumed.live.entries.map(({ id, set, reps, load, effort }) => ({
    id,
    set,
    reps,
    load,
    effort,
  })),
};
resumed.log.push(row);
progress.record(resumed, session, true);
resumed.step++;
resumed.action = null;
delete resumed.live;
const saved = roundTrip(resumed);
assert.equal(saved.archive[0].energy.source, "timer");
assert.equal(saved.archive[0].energy.seconds, saved.archive[0].elapsed);
assert.equal(saved.archive[0].moves[0].sets.length, 2);
assert.equal(saved.archive[0].moves[1].sets[0].reps, 45);
assert.ok(progress.undo(saved, 0));
assert.equal(saved.archive.length, 0);
assert.equal(resumed.archive.length, 1);

const legacy = fresh({ bodyVersion: 1 });
delete legacy.archive;
delete legacy.workoutIds;
legacy.step = 3;
legacy.log = [
  null,
  { id: "bench", reps: null, load: 155, unit: "lb", effort: "" },
  null,
];
const old = roundTrip(progress.prepare(legacy));
assert.equal(old.archive[0].date, null);
assert.equal(old.archive[0].moves[0].sets[0].unit, "lb");
const youth = fresh({ age: 16, level: "New", track: "Bodyweight" });
progress.record(youth, sessionPlan(youth).workouts[0], true);
youth.step++;
assert.deepEqual(copy(roundTrip(youth).archive[0].moves), []);
const complete = fresh();
complete.step = 4 * complete.p.days;
complete.archive = resumed.archive;
roundTrip(complete);

// Append only archived results. The two devices have different plans and
// paused drafts, plus a shared workout that was re-dated on this device.
const local = copy(resumed);
local.archive[0].date = "2026-12-12";
local.action = "recover";
const next = sessionPlan(local).workouts[local.step];
local.live = live.create(local, next, now - 24000);
assert.ok(live.record(local.live, next, { reps: 6, load: 75 }, now - 8000));
assert.ok(live.pause(local.live));
const remote = fresh({ track: "Bodyweight", unit: "lb", mass: 180 });
remote.live = live.create(remote, sessionPlan(remote).workouts[0]);
assert.ok(live.pause(remote.live));
remote.archive = [
  copy(resumed.archive[0]),
  { ...copy(resumed.archive[0]), id: "second" },
  { ...copy(resumed.archive[0]), id: "third" },
];
const incoming = roundTrip(remote);
const localBefore = copy(local),
  remoteBefore = copy(incoming);
const extraWorkouts = backup.additions(local, incoming);
assert.deepEqual(copy(extraWorkouts), remoteBefore.archive.slice(1));
assert.deepEqual(copy(local), localBefore);
assert.deepEqual(copy(incoming), remoteBefore);
const merged = roundTrip({
  ...local,
  archive: local.archive.concat(extraWorkouts),
});
assert.deepEqual(copy(merged.archive[0]), localBefore.archive[0]);
assert.deepEqual(copy({ ...merged, archive: local.archive }), localBefore);
assert.ok(live.valid(merged.live, merged, next));
assert.equal(backup.additions(merged, incoming).length, 0);
assert.equal(backup.additions(merged, merged).length, 0);
assert.equal(backup.additions(local, fresh()).length, 0);
const edited = copy(incoming);
edited.archive[0].moves[0].sets[0].reps++;
assert.equal(backup.additions(merged, edited).length, 0);
// Undo still targets the local block's mapped session, not the last import.
const undoCopy = copy(merged);
delete undoCopy.live;
assert.ok(progress.undo(undoCopy, 0));
undoCopy.step = 0;
undoCopy.log = [];
undoCopy.workoutIds = [];
assert.deepEqual(
  copy(roundTrip(undoCopy).archive),
  remoteBefore.archive.slice(1),
);

// Two old journals migrated the same step number on different browsers.
const dated = copy(old);
dated.archive[0].date = "2026-12-09";
assert.equal(backup.additions(old, dated).length, 0);
dated.log[1].load = 160;
dated.archive[0].moves[0].sets[0].load = 160;
const foreign = roundTrip(dated);
const [alias] = backup.additions(old, foreign);
assert.notEqual(alias.id, foreign.archive[0].id);
assert.match(alias.id, /^[A-Za-z0-9_-]{1,96}$/);
assert.deepEqual(copy(alias.moves), dated.archive[0].moves);
assert.equal(backup.additions(old, foreign)[0].id, alias.id);
assert.equal(foreign.archive[0].id, "legacy-1");
const both = roundTrip({ ...old, archive: [...old.archive, alias] });
both.archive[1].date = "2026-12-08";
assert.equal(backup.additions(both, foreign).length, 0);
const returned = backup.additions(foreign, both);
assert.equal(returned.length, 1);
assert.deepEqual(copy(returned[0].moves), copy(old.archive[0].moves));
assert.ok(progress.undo(both, 1));
assert.equal(backup.additions(both, foreign).length, 0);
assert.equal(backup.additions(both, old)[0].id, "legacy-1");

// Even an occupied deterministic alias must not overwrite or hide a session.
const occupied = copy(alias);
occupied.moves[0].sets[0].load = 170;
const conflict = roundTrip({ ...old, archive: [...old.archive, occupied] });
const [another] = backup.additions(conflict, foreign);
assert.notEqual(another.id, occupied.id);
assert.notEqual(another.id, old.archive[0].id);
const three = roundTrip({
  ...conflict,
  archive: [...conflict.archive, another],
});
assert.equal(backup.additions(three, foreign).length, 0);
assert.deepEqual(
  copy(three.archive.map((e) => e.moves[0].sets[0].load)),
  [155, 170, 160],
);

const journal = backup.encode(resumed);
const extra = JSON.parse(journal);
extra.state.unrelated = true;
extra.state.p.notes = "local only";
extra.state.p.custom[0][0].html = "extra";
extra.state.log[0].report.sets[0].comment = "extra";
extra.state.archive[0].moves[0].sets[0].extra = {};
assert.deepEqual(
  copy(backup.decode(JSON.stringify(extra)).state),
  copy(resumed),
);
invalidChanges(journal, [
  (_, f) => f.version++,
  (_, f) => (f.format = "unrelated"),
  (_, f) => (f.date = "2026-02-29"),
  (_, f) => delete f.state,
  (s) => (s.p.mass = -1),
  (s) => (s.p.level = ["Advanced"]),
  (s) => (s.p.age = 15),
  (s) => (s.p.custom[0][0].count = 0),
  (s) => (s.p.custom[0][0].id = "not-a-lift"),
  (s) => (s.p.custom[1][0].load = 2501),
  (s) => (s.step = 0),
  (s) => (s.action = "unknown"),
  (s) => (s.log[0].others[0].unit = "oz"),
  (s) => (s.log[0].report.sets[1].reps = 999),
  (s) => (s.log[0].report.sets[1].unit = "lb"),
  (s) => (s.log[0].report.sets[1].set = 3),
  (s) => (s.archive[0].moves[0].sets[0].reps = 998),
  (s) => (s.archive[0].energy.kcal = "<script>"),
  (s) => s.archive[0].energy.seconds++,
  (s) => (s.archive[0].energy.source = "plan"),
  (s) => (s.archive[0].date = "9999-12-31"),
  (_, f) => (f.date = "9999-12-31"),
  (s) => s.log[0].report.sets.pop(),
  (s) => (s.log[0].report.elapsed = -1),
  (s) => delete s.archive,
  (s) => s.archive.push(s.archive[0]),
  (s) => (s.archive[0].date = "2026-09-31"),
  (s) => (s.archive[0].name = "<script>"),
  (s) => (s.archive[0].id = "__proto__"),
  (s) => (s.archive[0].moves[0].sets[0].load = "heavy"),
  (s) => (s.workoutIds[0] = "missing"),
  (s) => s.workoutIds.unshift(null),
]);
invalidChanges(portable, [
  (s) => (s.action = null),
  (s) => (s.live.prescription = "other routine"),
  (s) => s.live.set++,
  (s) => (s.live.entries[0].reps = -1),
  (s) => (s.live.pausedAt = s.live.startedAt - 1),
  (s) => (s.live.pausedAt = Number.MAX_SAFE_INTEGER),
  (s) => s.live.restUntil++,
  (s) => (s.live.complete = true),
]);
for (const text of ["", "{", "null", "[]", "{}", null, 123])
  assert.throws(() => backup.decode(text));
// JSON whitespace and non-ASCII metadata can make otherwise valid files too big.
assert.throws(() => backup.decode(journal.padEnd(backup.maxBytes + 1)));
const bulky = JSON.stringify({
  ...JSON.parse(journal),
  note: "界".repeat(Math.ceil(backup.maxBytes / 3)),
});
assert.ok(
  bulky.length < backup.maxBytes && Buffer.byteLength(bulky) > backup.maxBytes,
);
assert.throws(() => backup.decode(bulky));
console.log(
  "Portable plans, live timers, history imports, journal round trips and invalid backups OK",
);
