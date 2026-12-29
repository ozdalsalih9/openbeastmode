const weeklySummary = (() => {
  // Calendar arithmetic on a UTC axis keeps local dates stable over both DST
  // transitions. The caller supplies the user's actual local "today".
  function shift(date, days) {
    if (!progressData.isDate(date) || !Number.isSafeInteger(days)) return null;
    const d = new Date(date + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + days);
    const year = d.getUTCFullYear();
    return year >= 1 && year <= 9999 ? d.toISOString().slice(0, 10) : null;
  }

  function weekday(date) {
    return (new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7;
  }

  function start(date) {
    return progressData.isDate(date) ? shift(date, -weekday(date)) : null;
  }

  function personalRecords(history, ids, monday, unit) {
    const records = [];
    for (const id of ids) {
      for (const metric of ["load", "reps"]) {
        // The chart already normalizes units, rounds to two decimals and
        // returns daily bests in date order. Keep the first day of a tie.
        const points = progressData.series(history.get(id), id, metric, unit);
        let previous = null;
        let best = null;
        for (const point of points) {
          if (point.date < monday) {
            if (previous === null || point.value > previous)
              previous = point.value;
          } else if (point.value > (best?.value ?? 0)) {
            best = point;
          }
        }
        if (!best || previous === null || best.value <= previous) continue;
        records.push({
          id,
          metric,
          date: best.date,
          value: best.value,
          previous,
          unit: metric === "load" ? unit : holds.has(id) ? "s" : "reps",
        });
      }
    }
    return records.sort(
      (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
    );
  }

  function compute(archive, unit, date, today = progressData.today()) {
    const current = start(today);
    const monday = start(date) ?? current;
    const end = shift(monday, 6) ?? "9999-12-31";
    const days = Array(7).fill(0);
    const active = new Set();
    const ids = new Set();
    const history = new Map();
    let sets = 0,
      elapsed = 0,
      timedWorkouts = 0,
      kcal = 0,
      energySessions = 0;

    for (const event of Array.isArray(archive) ? archive : []) {
      if (
        !progressData.isDate(event?.date) ||
        event.date > today ||
        event.date > end ||
        !["manual", "live", "quick"].includes(event.mode) ||
        !Array.isArray(event.moves)
      )
        continue;
      const index = weekday(event.date);
      active.add(shift(event.date, -index));
      const selected = event.date >= monday;
      if (selected) {
        days[index]++;
        // Do not count a time-budget preview as observed training.
        if (
          event.energy &&
          event.energy.source !== "plan" &&
          Number.isSafeInteger(event.energy.kcal) &&
          event.energy.kcal >= 0
        ) {
          kcal += event.energy.kcal;
          energySessions++;
        }
        if (Number.isSafeInteger(event.elapsed) && event.elapsed >= 0) {
          elapsed += event.elapsed;
          timedWorkouts++;
        }
      }
      for (const move of event.moves) {
        if (!Array.isArray(move?.sets) || !move.sets.length) continue;
        // Index references once, so each chart only scans relevant sessions.
        if (!history.has(move.id)) history.set(move.id, []);
        const events = history.get(move.id);
        if (events.at(-1) !== event) events.push(event);
        if (!selected) continue;
        ids.add(move.id);
        sets += move.sets.length;
      }
    }

    // Only an unfinished current week gets a grace period.
    let week =
      monday === current && !active.has(monday) ? shift(monday, -7) : monday;
    let streak = 0;
    while (active.has(week)) {
      streak++;
      week = shift(week, -7);
    }
    return {
      start: monday,
      end,
      days,
      workouts: days.reduce((sum, n) => sum + n, 0),
      activeDays: days.filter(Boolean).length,
      sets,
      elapsed,
      timedWorkouts,
      kcal,
      energySessions,
      streak,
      records: personalRecords(history, ids, monday, unit),
    };
  }

  return Object.freeze({ start, shift, compute });
})();
