const assert = require("node:assert/strict");
const vm = require("node:vm");
const source = (name) =>
  require("node:fs").readFileSync("public/" + name + ".js", "utf8");
const sandbox = vm.createContext({ Date, URL });
const run = (name, expr) => vm.runInContext(source(name) + ";" + expr, sandbox);
run("plan", "schedule");
run("progress-data", "progressData");
const { dates, calendar } = run("reminder-plan", "reminderPlan");
const now = new Date(2026, 11, 14, 8);
const state = { p: { days: 3 }, step: 0 };
// A Thursday time selection on a three-day plan starts on Friday.
assert.equal(
  dates(state, "23:51", new Date(2026, 11, 17, 23, 50))[0].getTime(),
  new Date(2026, 11, 18, 23, 51).getTime(),
);
for (const [days, expected] of [
  [2, [1, 4]],
  [3, [1, 3, 5]],
  [4, [1, 2, 4, 5]],
]) {
  const list = dates({ ...state, p: { days } }, "09:30", now);
  assert.equal(list.length, days * 4);
  list.forEach((d, i) => {
    assert.equal(d.getDay(), expected[i % days]);
    assert.equal(d.getHours(), 9);
    assert.equal(d.getMinutes(), 30);
  });
}
assert.equal(
  dates(
    { ...state, archive: [{ date: "2026-12-14" }] },
    "10:00",
    now,
  )[0].getDay(),
  3,
);
assert.equal(dates({ ...state, live: {} }, "10:00", now)[0].getDay(), 3);
assert.equal(dates(state, "07:59", now)[0].getDay(), 3);
assert.equal(dates({ ...state, step: 11 }, "12:00", now).length, 1);
assert.equal(dates({ ...state, step: 12 }, "12:00", now).length, 0);
assert.equal(dates(state, "24:15", now).length, 0);
const ics = calendar(
  dates(state, "10:00", now),
  "Training",
  "https://openbeastmode.com/",
  45,
  now,
);
assert.equal(ics.match(/BEGIN:VALARM/g).length, 12);
assert.equal(new Set(ics.match(/UID:.+/g)).size, 12);
assert(ics.endsWith("END:VCALENDAR\r\n"));
let tones = [],
  prefs = {};
sandbox.localStorage = {
  getItem: (k) => prefs[k],
  setItem: (k, v) => (prefs[k] = v),
};
sandbox.Event = Event;
sandbox.window = {
  dispatchEvent() {},
  AudioContext: class {
    state = "running";
    currentTime = 0;
    createOscillator() {
      return {
        frequency: {},
        connect: (g) => g,
        start() {
          tones.push(this.frequency.value);
        },
        stop() {},
      };
    }
    createGain() {
      return {
        connect() {},
        gain: {
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
      };
    }
  },
};
const sound = run("rest-sound", "restSound");
sound.unlock();
[3500, 2990, 2800, 1999, 500, 0].forEach(sound.tick);
assert.deepEqual(tones, [554, 740, 988]);
[20000, 2900, 18000, 3000, -3000].forEach(sound.tick);
assert.equal(tones.length, 5);
sound.toggle();
[15000, 2900, 0].forEach(sound.tick);
assert.equal(tones.length, 5);
assert.equal(prefs["obm.restAudio.v1"], "off");
async function worker() {
  const events = {};
  let opened, shown, receipt;
  sandbox.self = {
    addEventListener: (name, fn) => (events[name] = fn),
    registration: { showNotification: (title, data) => (shown = data) },
    clients: {
      matchAll: async () => [{ postMessage: (msg) => (receipt = msg) }],
      openWindow: (path) => (opened = path),
    },
  };
  sandbox.caches = {
    open: async () => ({
      match: async () => ({
        json: async () => ({ lang: "tr", body: "Antrenman zamanı" }),
      }),
    }),
  };
  run("reminder-worker", "true");
  let pending;
  const waitUntil = (p) => (pending = p);
  events.push({ waitUntil });
  await pending;
  assert.equal(shown.body, "Antrenman zamanı");
  assert.equal(shown.renotify, true);
  assert.equal(receipt, "obm:push-shown");
  sandbox.self.clients.matchAll = async () => [];
  events.notificationclick({
    waitUntil,
    notification: { data: shown.data, close() {} },
  });
  await pending;
  assert.equal(opened, "/tr/#dashboard");
  console.log(
    "Rest tones, schedules, calendar, localized push and workout link passed",
  );
}
worker().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
