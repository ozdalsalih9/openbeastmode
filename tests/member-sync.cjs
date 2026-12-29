// Keep the storage adapter independent of the browser, API and snapshot
// validation tests. Simulate two separate devices sharing one account.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const source = fs.readFileSync(
  path.join(__dirname, "../public/member-sync.js"),
  "utf8",
);
const guest = "obm.training.v1";
const user = { name: "member", id: "d".repeat(32) };
let record;
function device() {
  const store = new Map();
  const api = { online: true, requests: 0 };
  const localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  const events = {
    addEventListener() {},
    dispatchEvent() {},
    querySelector() {
      return null;
    },
  };
  const trainingBackup = {
    encode: (state) => JSON.stringify({ state }),
    decode: JSON.parse,
    additions: (current, incoming) =>
      incoming.archive.filter(
        (e) => !current.archive.some((old) => old.id === e.id),
      ),
  };
  const reply = (status, body) => ({
    status,
    ok: status === 200,
    json: async () => structuredClone(body),
  });
  const sync = vm.runInNewContext(source + "\nmemberSync", {
    localStorage,
    window: events,
    document: events,
    crypto: require("node:crypto"),
    Blob,
    Event,
    setTimeout,
    clearTimeout,
    AbortController,
    trainingBackup,
    syncResume() {},
    readPlanText: JSON.parse,
    readSave: () => JSON.parse(sync.read()),
    async fetch(url, options) {
      api.requests++;
      if (!api.online) throw Error("offline");
      const action = url.split("/").pop(),
        data = JSON.parse(options.body);
      switch (action) {
        case "register":
          if (record) return reply(409, { error: "taken" });
          record = { ...user, rev: 1, snapshot: data.snapshot };
          return reply(200, record);
        case "session":
        case "login":
          return reply(200, record);
        case "sync":
          assert.equal(data.id, user.id);
          if (data.rev !== record.rev) return reply(409, { error: "conflict" });
          record.snapshot = data.snapshot;
          return reply(200, { ...user, rev: ++record.rev });
        case "logout":
          return reply(200, { ok: true });
        default:
          throw Error("unexpected request");
      }
    },
  });
  return { sync, store, api, read: () => JSON.parse(sync.read()) };
}

(async () => {
  const a = device(),
    b = device();
  await a.sync.start();
  assert.equal(a.api.requests, 0);
  const first = { archive: [{ id: 1 }], plan: "A" };
  a.sync.write(first);
  const original = a.sync.guestRaw();
  const body = { snapshot: a.sync.encode(original) };
  a.api.online = false;
  await assert.rejects(a.sync.connect("register", body, original), {
    code: "unavailable",
  });
  assert.equal(a.sync.guestRaw(), original);
  a.api.online = true;
  await a.sync.connect("register", body, original);
  assert.equal(a.sync.guestRaw(), null);
  assert.deepEqual(a.read(), first);
  b.sync.write({ archive: [{ id: 2 }], plan: "B" });
  const other = b.sync.guestRaw();
  await assert.rejects(b.sync.connect("register", body, other), {
    code: "taken",
  });
  assert.equal(b.sync.guestRaw(), other);
  await b.sync.connect("login", {});
  assert.deepEqual(b.read(), first);
  b.sync.importGuest();
  await b.sync.sync();
  b.sync.importGuest();
  await b.sync.sync();
  assert.equal(record.snapshot.state.archive.length, 2);
  assert.equal(record.snapshot.state.plan, "A");
  a.api.online = false;
  a.sync.write({ archive: [{ id: 1 }, { id: 3 }], plan: "C" });
  assert.equal(await a.sync.sync(), false);
  a.api.online = true;
  assert.equal(await a.sync.sync(), false);
  assert(a.sync.conflict);
  await a.sync.resolve(true);
  assert.deepEqual(
    record.snapshot.state.archive.map((r) => r.id).sort(),
    [1, 2, 3],
  );
  assert.equal(record.snapshot.state.plan, "C");
  await b.sync.sync(true);
  assert.deepEqual(b.read(), a.read());
  await b.sync.leave("logout");
  assert.equal(b.sync.user, null);
  assert.deepEqual([...b.store.keys()], [guest]);
  assert.equal(b.sync.guestRaw(), other);
  console.log(
    "Guest isolation, registration failure, import, offline conflict and logout OK",
  );
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
