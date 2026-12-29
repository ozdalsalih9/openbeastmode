// Versioned, portable snapshot. A file selected for import has no access to
// storage here. Only the separate, explicit Restore action may replace a save.
const trainingBackup = (() => {
  const format = "openbeastmode.training";
  const maxBytes = 12 * 1024 * 1024;
  const check = (value) => {
    if (!value) throw new TypeError("Invalid workout backup");
  };
  const select = (value, keys) => {
    check(value && typeof value === "object" && !Array.isArray(value));
    return Object.fromEntries(
      keys
        .split(" ")
        .filter((k) => Object.hasOwn(value, k))
        .map((k) => [k, value[k]]),
    );
  };
  // An export may have been made on the other side of the date line.
  function allowedDate(day) {
    return (
      progressData.isDate(day) &&
      day >= "1900-01-01" &&
      day <= progressData.today(new Date(Date.now() + 2 * 86400000))
    );
  }
  const rowKeys = "id reps load effort unit";
  const sameSet = (a, b) =>
    a.reps === b.reps && a.load === b.load && a.effort === b.effort;
  function cleanLog(row) {
    if (row === null) return null;
    const item = select(row, rowKeys);
    if (row.others) item.others = row.others.map((m) => select(m, rowKeys));
    if (row.report !== undefined) {
      const { elapsed, sets } = row.report;
      const lifts = [item, ...(item.others || [])];
      check(
        Number.isSafeInteger(elapsed) &&
          elapsed >= 0 &&
          Array.isArray(sets) &&
          sets.length > 0 &&
          sets.length <= 40,
      );
      let move = -1,
        n = 0;
      const entries = sets.map((s, i) => {
        if (s.set === 0) {
          move++;
          n = 0;
        }
        check(
          s.set === n++ &&
            lifts[move]?.id === s.id &&
            validLift({ ...s, unit: item.unit }) &&
            s.reps > 0,
        );
        const lift = lifts[move];
        check(
          lift.unit === item.unit &&
            (s.unit === undefined || s.unit === item.unit),
        );
        if (i === sets.length - 1 || sets[i + 1].set === 0)
          check(sameSet(s, lift));
        return select(s, "set id reps load effort");
      });
      check(move === lifts.length - 1);
      item.report = { elapsed, sets: entries };
    }
    return item;
  }
  function cleanState(input) {
    const p = select(
      input.p,
      "age level bodyVersion catalog weekdays intensity emphasis focus unit mass gender goal track minutes recovery capacity pullups swaps days custom",
    );
    for (const k of ["focus", "level", "recovery"])
      check(typeof p[k] === "string");
    check(p.emphasis == null || typeof p.emphasis === "string");
    check(validState(input));
    p.bodyVersion ??= 1;
    if (p.age < 18) check(!input.log?.some(Boolean));
    check(p.custom == null || Array.isArray(p.custom));
    if (p.custom)
      p.custom = p.custom.map((day) =>
        day.map((m) => select(m, "id count reps load")),
      );
    if (p.swaps) p.swaps = Object.fromEntries(Object.entries(p.swaps));
    const { step, action, archive, workoutIds } = input;
    check(
      Array.isArray(archive) &&
        Array.isArray(workoutIds) &&
        workoutIds.length <= step + 1,
    );
    check((input.log || []).length <= step);
    const state = {
      p,
      step,
      action,
      log: (input.log || []).map(cleanLog),
      archive,
      workoutIds,
    };
    progressData.prepare(state);
    // prepare() can salvage a damaged local journal. A partial restore must
    // instead leave the current save untouched.
    check(
      state.archive.length === archive.length &&
        state.workoutIds.length === workoutIds.length,
    );
    const byId = new Map();
    const latest = progressData.today(new Date(Date.now() + 2 * 86400000));
    for (const [i, event] of state.archive.entries()) {
      check(event.name === archive[i].name);
      if (archive[i].energy !== undefined) check(!!event.energy);
      check(
        event.date === null ||
          (event.date >= "1900-01-01" && event.date <= latest),
      );
      for (const m of event.moves)
        for (const s of m.sets)
          check(s.reps !== null || s.load !== null || s.effort !== "");
      byId.set(event.id, event);
    }
    // Undo links refer to the logged sets from that block, which may differ
    // from the moves in a subsequently edited plan.
    for (const [i, id] of state.workoutIds.entries()) {
      check(id === workoutIds[i] && (id === null || i < step));
      const log = state.log[i];
      if (!log || !id) continue;
      const event = byId.get(id);
      const logged = event.moves.filter((m) => m.sets.length);
      for (const lift of [log, ...(log.others || [])]) {
        const idx = logged.findIndex(
          (m) =>
            m.id === lift.id &&
            m.sets.at(-1).unit === lift.unit &&
            sameSet(m.sets.at(-1), lift),
        );
        check(idx !== -1);
        logged.splice(idx, 1);
      }
      check(logged.length === 0);
      if (log.report) {
        check(log.report.elapsed === event.elapsed);
        const rows = event.moves.flatMap((m) =>
          m.sets.map((set, i) => ({ ...set, id: m.id, set: i })),
        );
        check(
          rows.length === log.report.sets.length &&
            rows.every((s, j) => {
              const other = log.report.sets[j];
              return (
                s.id === other.id && s.set === other.set && sameSet(s, other)
              );
            }),
        );
      }
    }
    check(validState(state));
    if (input.live != null) {
      const session = sessionPlan({ ...state, live: input.live }).workouts[
        step % p.days
      ];
      const d = select(
        input.live,
        "step day unit prescription move set entries startedAt pausedAt pausedMs restUntil extraRest finishedAt complete",
      );
      check(liveSession.valid(d, state, session));
      d.entries = d.entries.map((e) =>
        select(e, "move set id reps load effort at pausedMs"),
      );
      // Preserve work/rest time across the trip between devices.
      if (!d.complete && d.pausedAt === null) check(liveSession.pause(d));
      check(liveSession.valid(d, state, session));
      check((d.finishedAt ?? d.pausedAt) <= Date.now());
      if (p.age < 18) check(d.entries.every((e) => e.load === null));
      state.live = d;
    }
    return state;
  }
  function encode(state) {
    const copy = JSON.parse(JSON.stringify(state));
    // Undo leaves empty slots at the end until the next reload.
    while (
      copy.workoutIds?.length > copy.step &&
      copy.workoutIds.at(-1) === null
    )
      copy.workoutIds.pop();
    const normalized = cleanState(copy);
    const json = JSON.stringify({
      format,
      version: 1,
      date: progressData.today(),
      state: normalized,
    });
    check(new Blob([json]).size <= maxBytes);
    return json;
  }
  function decode(text) {
    check(
      typeof text === "string" &&
        text.length <= maxBytes &&
        new Blob([text]).size <= maxBytes,
    );
    const file = JSON.parse(text);
    check(
      file?.format === format && file.version === 1 && allowedDate(file.date),
    );
    return { date: file.date, state: cleanState(file.state) };
  }

  // Migrated journals originally used the step number as an ID. Two devices
  // can have different workouts under that number. Keep the original family
  // when a merged backup travels back to either device, even after an undo.
  function legacyKey(event) {
    const root = /^(legacy-\d{1,16})(?:-merge-[a-z0-9]+(?:-\d+)?)?$/.exec(
      event.id,
    )?.[1];
    if (!root) return null;
    const { track, mode, elapsed, moves } = event;
    const key = JSON.stringify(
      [root, track, mode, elapsed, moves],
      ["id", "sets", "reps", "load", "effort", "unit"],
    );
    return { root, key };
  }

  function alternateId({ root, key }, reserved) {
    // FNV-1a only supplies a repeatable suffix. Equality uses the complete
    // record above, and a taken suffix can never overwrite another workout.
    let hash = 2166136261;
    for (let i = 0; i < key.length; i++)
      hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
    const base = root + "-merge-" + (hash >>> 0).toString(36);
    let id = base;
    for (let i = 1; reserved.has(id); i++) id = base + "-" + i;
    return id;
  }

  function additions(current, incoming) {
    const ids = new Set(current.archive.map((event) => event.id));
    const reserved = new Set(incoming.archive.map((event) => event.id));
    const seen = new Set();
    for (const event of current.archive) {
      reserved.add(event.id);
      const legacy = legacyKey(event);
      if (legacy) seen.add(legacy.key);
    }
    const extra = [];
    for (const event of incoming.archive) {
      const legacy = legacyKey(event);
      if (legacy ? seen.has(legacy.key) : ids.has(event.id)) continue;
      if (legacy) seen.add(legacy.key);
      const id = ids.has(event.id) ? alternateId(legacy, reserved) : event.id;
      reserved.add(id);
      ids.add(id);
      extra.push({ ...event, id });
    }
    return extra;
  }

  return Object.freeze({ encode, decode, additions, maxBytes });
})();
