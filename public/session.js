// The live workout is a JSON snapshot. Deadlines use wall time so a suspended
// tab, a phone screen lock or a reload never needs to replay timer ticks.
const liveSession = (() => {
  const restStep = 15,
    maxExtraRest = 120;
  const timestamp = (n) => Number.isSafeInteger(n) && n >= 0;
  const prescription = (session) =>
    JSON.stringify(
      session.moves.map(({ id, count, reps, rest, load }) => [
        id,
        count,
        reps,
        rest,
        load,
      ]),
    );
  // Include the date and outstanding reps so a draft cannot migrate to a new attempt.
  const signature = (session) => session.repGoal
    ? JSON.stringify([session.localDay, session.repGoal, prescription(session)])
    : prescription(session);
  const totalSets = (session) =>
    session.moves.reduce((sum, m) => sum + m.count, 0);

  function create(state, session, now = Date.now()) {
    return {
      step: state.step,
      day: session.day,
      unit: state.p.unit,
      prescription: signature(session),
      move: 0,
      set: 0,
      entries: [],
      startedAt: now,
      pausedAt: null,
      pausedMs: 0,
      restUntil: 0,
      extraRest: 0,
      finishedAt: null,
      complete: false,
    };
  }

  function validInput({ reps, load, effort }) {
    return (
      Number.isInteger(reps) &&
      reps >= 1 &&
      reps <= 1000 &&
      (load === null || (Number.isFinite(load) && load >= 0 && load <= 2500)) &&
      ["", "easy", "steady", "hard"].includes(effort)
    );
  }

  // Derive the next position from the ordered set log. Do not trust a saved
  // cursor, or apply a draft to a changed prescription after a plan review.
  function valid(draft, state, session) {
    if (
      !draft ||
      !state?.p ||
      !session?.moves?.length ||
      !timestamp(draft.step) ||
      draft.step !== state.step ||
      draft.step >= state.p.days * 4 ||
      draft.day !== session.day ||
      !["kg", "lb"].includes(draft.unit) ||
      draft.unit !== state.p.unit ||
      draft.prescription !== signature(session) ||
      !Array.isArray(draft.entries) ||
      draft.entries.length > totalSets(session) ||
      !timestamp(draft.startedAt) ||
      !timestamp(draft.pausedMs) ||
      !timestamp(draft.restUntil) ||
      !timestamp(draft.extraRest) ||
      draft.extraRest % restStep ||
      draft.extraRest > maxExtraRest ||
      (!draft.restUntil && draft.extraRest)
    )
      return false;

    let move = 0,
      set = 0,
      at = draft.startedAt,
      reps = 0,
      paused = 0;
    for (const entry of draft.entries) {
      const m = session.moves[move];
      if (
        !entry ||
        !m ||
        entry.id !== m.id ||
        entry.move !== move ||
        entry.set !== set ||
        !validInput(entry) ||
        !timestamp(entry.at) ||
        !timestamp(entry.pausedMs) ||
        entry.pausedMs < paused ||
        entry.at - at < entry.pausedMs - paused
      )
        return false;
      at = entry.at;
      paused = entry.pausedMs;
      reps += entry.reps;
      if (++set === m.count || (session.repGoal && reps >= session.repGoal)) {
        move++;
        set = 0;
      }
    }
    const done = move === session.moves.length;
    if (
      draft.move !== move ||
      draft.set !== set ||
      draft.complete !== done ||
      draft.pausedMs < paused ||
      draft.finishedAt !== (done ? at : null)
    )
      return false;
    if (done)
      return (
        !draft.restUntil && draft.pausedAt === null && paused === draft.pausedMs
      );

    const earliest = at + (draft.pausedMs - paused);
    if (
      draft.pausedAt !== null &&
      (!timestamp(draft.pausedAt) || draft.pausedAt < earliest)
    )
      return false;
    const last = draft.entries.at(-1);
    return (
      draft.restUntil === 0 ||
      (!!last &&
        draft.restUntil ===
          earliest + (session.moves[last.move].rest + draft.extraRest) * 1000)
    );
  }

  function running(draft, now) {
    const last = draft.entries.at(-1);
    return (
      !draft.complete &&
      draft.pausedAt === null &&
      timestamp(now) &&
      now >=
        (last?.at ?? draft.startedAt) + (draft.pausedMs - (last?.pausedMs ?? 0))
    );
  }

  function record(draft, session, input, now = Date.now()) {
    const { reps, load = null, effort = "" } = input || {};
    const { move, set } = draft;
    const m = session.moves[move];
    if (
      !m ||
      !running(draft, now) ||
      draft.restUntil > now ||
      draft.prescription !== signature(session) ||
      !validInput({ reps, load, effort })
    )
      return false;
    draft.entries.push({
      move,
      set,
      id: m.id,
      reps,
      load,
      effort,
      at: now,
      pausedMs: draft.pausedMs,
    });
    if (++draft.set === m.count || (session.repGoal && stats(draft,session,now).reps >= session.repGoal)) {
      draft.move++;
      draft.set = 0;
    }
    draft.complete = draft.move === session.moves.length;
    draft.finishedAt = draft.complete ? now : null;
    draft.extraRest = 0;
    draft.restUntil = draft.complete || !m.rest ? 0 : now + m.rest * 1000;
    return true;
  }

  function extendRest(draft, now = Date.now()) {
    if (
      !running(draft, now) ||
      draft.restUntil <= now ||
      draft.extraRest >= maxExtraRest
    )
      return false;
    draft.extraRest += restStep;
    draft.restUntil += restStep * 1000;
    return true;
  }

  function skipRest(draft) {
    if (draft.pausedAt !== null || !draft.restUntil) return false;
    draft.restUntil = 0;
    draft.extraRest = 0;
    return true;
  }

  function pause(draft, now = Date.now()) {
    if (!running(draft, now)) return false;
    if (draft.restUntil <= now) skipRest(draft);
    draft.pausedAt = now;
    return true;
  }

  function resume(draft, now = Date.now()) {
    if (draft.pausedAt === null || !timestamp(now) || now < draft.pausedAt)
      return false;
    const gap = now - draft.pausedAt;
    draft.pausedMs += gap;
    if (draft.restUntil) draft.restUntil += gap;
    draft.pausedAt = null;
    return true;
  }

  function undo(draft, session, now = Date.now()) {
    if (
      !draft.entries.length ||
      draft.pausedAt !== null ||
      draft.prescription !== signature(session) ||
      !timestamp(now) ||
      now < draft.entries.at(-1).at
    )
      return false;
    const { move, set } = draft.entries.pop();
    draft.move = move;
    draft.set = set;
    draft.restUntil = 0;
    draft.extraRest = 0;
    // Time spent looking at the completion screen is not training time.
    if (draft.complete) draft.pausedMs += now - draft.finishedAt;
    draft.complete = false;
    draft.finishedAt = null;
    return true;
  }

  function stats(draft, session, now = Date.now()) {
    const end = draft.finishedAt ?? draft.pausedAt ?? now;
    let reps = 0,
      seconds = 0;
    for (const entry of draft.entries) {
      const total = entry.reps * (unilateral.has(entry.id) ? 2 : 1);
      if (holds.has(entry.id)) seconds += total;
      else reps += total;
    }
    return {
      sets: draft.entries.length,
      totalSets: session.repGoal && draft.complete ? draft.entries.length : totalSets(session),
      exercises: draft.move,
      reps,
      seconds,
      elapsed: Math.max(
        0,
        Math.floor((end - draft.startedAt - draft.pausedMs) / 1000),
      ),
      rest: Math.max(0, Math.ceil((draft.restUntil - end) / 1000)),
    };
  }

  // Keep the existing journal and progression model: one final set per
  // movement, in the prescribed unit and per side for unilateral exercises.
  function history(draft, session, p) {
    if (!draft?.complete || !valid(draft, { p, step: draft.step }, session))
      return null;
    const [first, ...others] = draft.entries
      .filter(({ move, set }, i) => session.repGoal ? i === draft.entries.length-1 : set === session.moves[move].count - 1)
      .map(({ id, reps, load, effort }) => ({
        id,
        reps,
        load,
        effort,
        unit: p.unit,
      }));
    return { ...first, others };
  }

  return Object.freeze({
    create,
    valid,
    record,
    pause,
    resume,
    skipRest,
    extendRest,
    maxExtraRest,
    undo,
    stats,
    history,
  });
})();
