// Convert *each* local workout time to UTC separately, including across DST.
const reminderPlan = (() => {
  function dates(state, time, now = new Date()) {
    if (!state || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return [];
    const weekdays = trainingWeek(state.p);
    if (!weekdays) return [];
    const remaining = 4 * state.p.days - state.step;
    const [h, m] = time.split(":").map(Number);
    const today = progressData.today(now);
    const skipToday =
      state.live || state.archive?.some((e) => e.date === today);
    const result = [];
    for (let i = skipToday ? 1 : 0; i < 28 && result.length < remaining; i++) {
      const d = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + i,
        h,
        m,
      );
      const day = [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ][d.getDay()];
      if (weekdays.includes(day) && d > now) result.push(d);
    }
    return result;
  }
  function calendar(dates, summary, url, duration, now = new Date()) {
    const stamp = (d) =>
      d
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d+Z$/, "Z");
    const clean = (s) =>
      s.replace(/([\\,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Open Beast Mode//Training//EN",
      "CALSCALE:GREGORIAN",
    ];
    for (const date of dates) {
      lines.push(
        "BEGIN:VEVENT",
        "UID:training-" + stamp(date) + "@openbeastmode.com",
        "DTSTAMP:" + stamp(now),
        "DTSTART:" + stamp(date),
        "DTEND:" + stamp(new Date(date.getTime() + duration * 60000)),
        "SUMMARY:" + clean(summary),
        "URL:" + url,
        "BEGIN:VALARM",
        "TRIGGER:PT0S",
        "ACTION:DISPLAY",
        "DESCRIPTION:" + clean(summary),
        "END:VALARM",
        "END:VEVENT",
      );
    }
    return [...lines, "END:VCALENDAR", ""].join("\r\n");
  }
  return { dates, calendar };
})();
