const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { weeklySummary: weekly, progressData } = vm.runInNewContext(
  ["plan", "energy", "progress-data", "weekly"]
    .map((name) => fs.readFileSync("public/" + name + ".js", "utf8"))
    .join("\n") + "\n;({weeklySummary,progressData})",
);
const copy = (value) => JSON.parse(JSON.stringify(value));
const set = (reps, load = null, unit = "kg") => ({
  reps,
  load,
  unit,
  effort: "",
});
const move = (id, ...sets) => ({ id, sets });
const workout = (date, moves = [], elapsed = null) => ({
  date,
  moves,
  elapsed,
  mode: elapsed === null ? "manual" : "live",
});
const compute = (events, day, today = day, unit = "kg") =>
  copy(weekly.compute(events, unit, day, today));

// Week boundaries, leap day and both directions of the daylight-saving jump.
assert.equal(weekly.start("2026-01-01"), "2025-12-29");
assert.equal(weekly.start("2026-01-04"), "2025-12-29");
assert.equal(weekly.start("2026-01-05"), "2026-01-05");
assert.equal(weekly.shift("2024-03-01", -1), "2024-02-29");
assert.equal(weekly.shift("2026-01-05", -7), "2025-12-29");
assert.equal(weekly.shift("2026-02-29", 7), null);
assert.equal(weekly.start(null), null);
for (const [sunday, monday] of [
  ["2026-03-08", "2026-03-09"],
  ["2026-11-01", "2026-11-02"],
  ["2026-03-29", "2026-03-30"],
  ["2026-10-25", "2026-10-26"],
]) {
  assert.equal(weekly.shift(sunday, 1), monday);
  assert.equal(weekly.shift(monday, -1), sunday);
  assert.equal(weekly.shift(weekly.start(sunday), 7), monday);
}

assert.deepEqual(compute([], "2026-01-01"), {
  start: "2025-12-29",
  end: "2026-01-04",
  days: [0, 0, 0, 0, 0, 0, 0],
  workouts: 0,
  activeDays: 0,
  sets: 0,
  elapsed: 0,
  timedWorkouts: 0,
  kcal: 0,
  energySessions: 0,
  streak: 0,
  records: [],
});

// The previous best can be older than the previous week. Count each session
// separately, but each active day once, including sessions without any sets.
const archive = [
  workout("2026-01-04", [move("bench", set(10, 56))]),
  workout("2026-01-03"),
  workout("2025-12-30", [move("dbRow", set(14, 30))], 600),
  workout("2025-12-29", [move("bench", set(10, 55)), move("plank")]),
  workout(
    "2025-12-30",
    [
      move("bench", set(9, 55), set(11, 56), set(10, 53)),
      move("sidePlank", set(45)),
    ],
    420,
  ),
  workout("2025-12-28", [move("dbRow", set(8, 60, "lb"))]),
  workout("2025-12-21", [move("bench", set(10, 50))]),
  workout("2025-11-10", [
    move("bench", set(8, 55)),
    move("sidePlank", set(30)),
    move("dbRow", set(12)),
  ]),
  workout(null, [move("bench", set(100, 200))]),
  workout("2026-01-05", [move("bench", set(99, 500))]),
  { ...workout("2025-12-30"), mode: "planned" },
  workout("2025-12-32"),
  null,
];
const before = copy(archive);
const summary = compute(archive, "2025-12-31", "2026-01-18");
assert.deepEqual(summary, {
  start: "2025-12-29",
  end: "2026-01-04",
  days: [1, 2, 0, 0, 0, 1, 1],
  workouts: 5,
  activeDays: 4,
  sets: 7,
  elapsed: 1020,
  timedWorkouts: 2,
  kcal: 0,
  energySessions: 0,
  streak: 3,
  records: [
    {
      id: "bench",
      metric: "load",
      date: "2025-12-30",
      previous: 55,
      value: 56,
      unit: "kg",
    },
    {
      id: "bench",
      metric: "reps",
      date: "2025-12-30",
      previous: 10,
      value: 11,
      unit: "reps",
    },
    {
      id: "dbRow",
      metric: "load",
      date: "2025-12-30",
      previous: 27.22,
      value: 30,
      unit: "kg",
    },
    {
      id: "dbRow",
      metric: "reps",
      date: "2025-12-30",
      previous: 12,
      value: 14,
      unit: "reps",
    },
    {
      id: "sidePlank",
      metric: "reps",
      date: "2025-12-30",
      previous: 30,
      value: 45,
      unit: "s",
    },
  ],
});
assert.deepEqual(archive, before);
assert.deepEqual(compute([...archive].reverse(), "2026-01-04"), summary);
assert.equal(compute(archive, "2026-01-01").workouts, 3);
assert.equal(compute(archive, "2026-01-05", "2026-01-01").workouts, 0);
assert.equal(compute(archive, "2025-12-30", "2025-12-29").records.length, 0);
const pounds = compute(archive, "2026-01-04", "2026-01-04", "lb");
assert.equal(pounds.records[0].previous, 121.25);
assert.equal(pounds.records[0].value, 123.46);

// A new movement is a baseline, not a record. Equal normalized weights,
// missing stats and smaller recent bests don't create extra records.
const same = [
  workout("2026-03-01", [
    move("bench", set(10, 100, "lb")),
    move("push", set(0)),
  ]),
  workout("2026-03-02", [
    move("bench", set(10, 45.36)),
    move("plank", set(20)),
  ]),
  workout("2026-03-03", [
    move("plank", set(35)),
    move("bench", set(8, null)),
    move("push", set(8)),
  ]),
];
for (const unit of ["kg", "lb"]) {
  assert.deepEqual(compute(same, "2026-03-04", "2026-03-04", unit).records, [
    {
      id: "push",
      metric: "reps",
      date: "2026-03-03",
      value: 8,
      previous: 0,
      unit: "reps",
    },
  ]);
}

// Activity-only teen events count toward a streak without assumed duration or sets.
const teen = {
  p: { age: 16, track: "Bodyweight", unit: "kg", days: 3 },
  step: 0,
};
for (const date of ["2026-02-16", "2026-03-08", "2026-03-09", "2026-03-15"]) {
  progressData.record(teen, { moves: [{ id: "push", count: 3 }] }, true, date);
  teen.step++;
}
const activity = compute(teen.archive, "2026-03-15");
assert.equal(activity.workouts, 2);
assert.equal(activity.streak, 2);
assert.equal(activity.elapsed, 0);
assert.equal(activity.timedWorkouts, 0);
assert.equal(activity.sets, 0);
assert.deepEqual(activity.records, []);
assert.equal(compute(teen.archive, "2026-03-16").streak, 2);
assert.equal(compute(teen.archive, "2026-03-22").streak, 2);
assert.equal(compute(teen.archive, "2026-03-16", "2026-03-23").streak, 0);
assert.equal(compute(teen.archive, "2026-03-23").streak, 0);
assert.equal(compute(teen.archive, "2026-03-16", "2026-03-15").streak, 0);
console.log(
  "Weekly calendar, records, mixed units, streaks and youth activity OK",
);
