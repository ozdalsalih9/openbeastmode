// Calendar days are local to the workout. Never parse them as UTC timestamps:
// viewing a saved date in a different time zone must not move it to another day.
const progressData = (() => {
  function today(date = new Date()) {
    return [
      String(date.getFullYear()).padStart(4, "0"),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  }

  function isDate(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [year, month, day] = s.split("-").map(Number);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return year > 0 && day > 0 && day <= days[month - 1];
  }

  const exercise = (id) =>
    typeof id === "string" && Object.hasOwn(exercises, id);
  const unitOK = (unit) => unit === "kg" || unit === "lb";
  const nonnegative = (n) => Number.isSafeInteger(n) && n >= 0;
  const loadOK = (n) => Number.isFinite(n) && n >= 0 && n <= 2500;
  const repsOK = (n) => nonnegative(n) && n <= 1000;
  const trackOK = (t) => ["Bodyweight", "Dumbbells", "Gym"].includes(t);

  function readSet(row, unit = row?.unit) {
    if (!row || !unitOK(unit)) return null;
    const { reps, load, effort } = row;
    if (
      (reps !== null && !repsOK(reps)) ||
      (load !== null && !loadOK(load)) ||
      !["easy", "steady", "hard", ""].includes(effort)
    )
      return null;
    return { reps, load, effort, unit };
  }

  // Browser saves are untrusted. Rebuild from allowed fields, including each
  // nested set, and accept only IDs that can be used safely by the calendar.
  function sessionLabel(name) {
    return typeof name === "string" &&
      /^(Upper|Lower|Full body|Session) [A-D]$/.test(name)
      ? { name }
      : {};
  }
  function readEvent(event) {
    if (!event) return null;
    const { id, date, track, mode, elapsed, moves } = event;
    if (
      typeof id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,96}$/.test(id) ||
      Object.hasOwn(Object.prototype, id) ||
      !(date === null || isDate(date)) ||
      !trackOK(track) ||
      !["live", "manual"].includes(mode) ||
      !(elapsed === null || nonnegative(elapsed)) ||
      !Array.isArray(moves) ||
      moves.length > 7
    )
      return null;
    const clean = [];
    let count = 0;
    for (const move of moves) {
      if (!exercise(move?.id) || !Array.isArray(move.sets)) return null;
      count += move.sets.length;
      if (count > 40) return null;
      const sets = [];
      for (const row of move.sets) {
        const set = readSet(row);
        if (!set) return null;
        sets.push(set);
      }
      clean.push({ id: move.id, sets });
    }
    const energy =
      event.energy == null ? null : workoutEnergy.clean(event.energy);
    const consistent =
      energy &&
      ((energy.source === "timer" &&
        mode === "live" &&
        elapsed === energy.seconds) ||
        (energy.source === "plan" && mode === "manual" && elapsed === null) ||
        (energy.source === "entered" &&
          (mode === "live" || elapsed === energy.seconds)));
    return {
      id,
      date,
      track,
      mode,
      elapsed,
      ...(consistent ? { energy } : {}),
      moves: clean,
      ...sessionLabel(event.name),
    };
  }

  // A zero-based set counter restarts for every movement, even when a custom
  // routine uses the same exercise twice. Units come from the matching lift.
  function details(rows, elapsed, lifts) {
    if (
      !nonnegative(elapsed) ||
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > 40
    )
      return null;
    const moves = [];
    for (const row of rows) {
      if (!exercise(row?.id)) return null;
      if (row.set === 0) moves.push({ id: row.id, sets: [] });
      const move = moves.at(-1);
      const lift = lifts[moves.length - 1];
      if (
        !move ||
        !lift ||
        row.id !== move.id ||
        row.id !== lift.id ||
        row.set !== move.sets.length ||
        (row.unit !== undefined && row.unit !== lift.unit)
      )
        return null;
      const set = readSet(row, lift.unit);
      if (!set || !set.reps) return null;
      move.sets.push(set);
    }
    return moves.length === lifts.length ? { moves, elapsed } : null;
  }

  function journal(item) {
    if (
      !item ||
      (item.others !== undefined &&
        (!Array.isArray(item.others) || item.others.length > 6))
    )
      return null;
    const lifts = [item, ...(item.others || [])];
    const moves = [];
    for (const lift of lifts) {
      const set = readSet(lift);
      if (!exercise(lift?.id) || !set) return null;
      moves.push({ id: lift.id, sets: [set] });
    }
    const report = details(item.report?.sets, item.report?.elapsed, lifts);
    return report || { moves, elapsed: null };
  }

  function draftReport(state, session) {
    const d = state.live;
    if (
      !d?.complete ||
      d.step !== state.step ||
      d.unit !== state.p.unit ||
      !nonnegative(d.startedAt) ||
      !nonnegative(d.finishedAt) ||
      !nonnegative(d.pausedMs)
    )
      return null;
    const elapsed = Math.floor(
      (d.finishedAt - d.startedAt - d.pausedMs) / 1000,
    );
    const lifts = session.moves.map(({ id }) => ({ id, unit: d.unit }));
    const report = details(d.entries, elapsed, lifts);
    if (
      !report ||
      !report.moves.every((m, i) => m.sets.length === session.moves[i].count)
    )
      return null;
    return report;
  }

  const activity = (id, date, track, mode) => ({
    id,
    date,
    track,
    mode,
    elapsed: null,
    moves: [],
  });

  function prepare(state) {
    const archive = [];
    const ids = new Set();
    const mapping = [];
    if (state.archive == null) {
      // Original saves only know the last recorded set, sometimes with a
      // complete live report. A missing log or date conveys no other data.
      for (let i = 0; i < Math.min(state.step, 16); i++) {
        const log = journal(state.log?.[i]);
        if (!log || !trackOK(state.p.track)) {
          mapping.push(null);
          continue;
        }
        const event = activity(
          "legacy-" + i,
          null,
          state.p.track,
          log.elapsed === null ? "manual" : "live",
        );
        if (state.p.age >= 18) Object.assign(event, log);
        archive.push(event);
        mapping.push(event.id);
      }
    } else if (Array.isArray(state.archive)) {
      for (const value of state.archive) {
        const event = readEvent(value);
        if (!event || ids.has(event.id)) continue;
        archive.push(event);
        ids.add(event.id);
      }
      // Only the current block has undo mappings. Never guess a link to an
      // older block from its position, its exercise names or its date.
      if (Array.isArray(state.workoutIds)) {
        for (const id of state.workoutIds.slice(
          0,
          Math.min(16, state.step + 1),
        )) {
          mapping.push(ids.delete(id) ? id : null);
        }
      }
    }
    state.archive = archive;
    state.workoutIds = mapping;
    return state;
  }

  function record(state, session, live = false, date = today()) {
    const { p, step } = state;
    if (
      !isDate(date) ||
      !trackOK(p.track) ||
      !nonnegative(step) ||
      step >= 16 ||
      step >= p.days * 4 ||
      !Array.isArray(session?.moves) ||
      session.moves.length > 7 ||
      !session.moves.every((m) => exercise(m?.id))
    )
      return null;
    if (!Array.isArray(state.archive) || !Array.isArray(state.workoutIds))
      prepare(state);
    const existing = state.archive.find((e) => e.id === state.workoutIds[step]);
    if (existing) return existing;
    const id =
      globalThis.crypto?.randomUUID?.() ??
      "w-" +
        Date.now().toString(36) +
        "-" +
        Math.random().toString(36).slice(2);
    const event = {
      ...activity(id, date, p.track, live ? "live" : "manual"),
      ...sessionLabel(session.name),
    };
    if (p.age >= 18) {
      const log = journal(state.log?.[step]);
      const report =
        log?.elapsed != null ? log : live && draftReport(state, session);
      if (report) Object.assign(event, report);
      else {
        const logged = log?.moves.slice() || [];
        event.moves = session.moves.map(({ id }) => {
          const i = logged.findIndex((m) => m.id === id);
          return i < 0 ? { id, sets: [] } : logged.splice(i, 1)[0];
        });
      }
    }
    workoutEnergy.atCompletion(p, event, session);
    state.archive.push(event);
    while (state.workoutIds.length < step) state.workoutIds.push(null);
    state.workoutIds[step] = id;
    return event;
  }

  function undo(state, index) {
    if (!nonnegative(index) || index >= 16) return false;
    if (!Array.isArray(state.archive) || !Array.isArray(state.workoutIds))
      prepare(state);
    const id = state.workoutIds[index];
    if (!id) return false;
    state.workoutIds[index] = null;
    const at = state.archive.findIndex((event) => event.id === id);
    if (at < 0) return false;
    state.archive.splice(at, 1);
    return true;
  }

  function series(archive, exerciseId, metric, unit) {
    const best = new Map();
    if (
      !Array.isArray(archive) ||
      !exercise(exerciseId) ||
      !["load", "reps"].includes(metric) ||
      (metric === "load" && !unitOK(unit))
    )
      return [];
    for (const event of archive) {
      if (!isDate(event?.date) || !Array.isArray(event.moves)) continue;
      for (const move of event.moves) {
        if (move?.id !== exerciseId || !Array.isArray(move.sets)) continue;
        for (const set of move.sets) {
          let value = set?.[metric];
          if (metric === "load") {
            if (!loadOK(value) || !unitOK(set.unit)) continue;
            if (set.unit !== unit)
              value = unit === "kg" ? value * 0.45359237 : value / 0.45359237;
          } else if (!repsOK(value)) continue;
          if (!best.has(event.date) || best.get(event.date) < value)
            best.set(event.date, value);
        }
      }
    }
    return [...best.keys()].sort().map((date) => {
      const n = best.get(date);
      return { date, value: Math.round((n + n * Number.EPSILON) * 100) / 100 };
    });
  }

  return Object.freeze({ today, isDate, prepare, record, undo, series });
})();
