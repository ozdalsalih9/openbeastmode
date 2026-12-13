// Use one fixed A4 sheet per session so browser print headers and dialog scroll
// positions cannot hide exercises. All assets are served from this site.
async function downloadPlan(plan) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  const [regular, bold, heading, cover] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
    doc.embedFont(StandardFonts.HelveticaBoldOblique),
    fetch("/plan-cover.jpg")
      .then((res) => res.arrayBuffer())
      .then((bytes) => doc.embedJpg(bytes)),
  ]);
  doc.setTitle(
    "Open Beast Mode | " + goals[plan.goal] + " | " + plan.days + " days",
  );
  const ink = rgb(0.065, 0.067, 0.08),
    red = rgb(0.87, 0.095, 0.085),
    light = rgb(0.946, 0.95, 0.956);
  const white = rgb(1, 1, 1),
    grey = rgb(0.3, 0.32, 0.36),
    line = rgb(0.81, 0.82, 0.84);
  const width = 595,
    height = 842;

  for (const [index, session] of plan.workouts.entries()) {
    const page = doc.addPage([width, height]);
    function box(x, top, w, h, color) {
      page.drawRectangle({
        x,
        y: height - top - h,
        width: w,
        height: h,
        color,
      });
    }
    function text(value, x, top, size, font = regular, color = ink) {
      page.drawText(String(value), {
        x,
        y: height - top - size,
        size,
        font,
        color,
      });
    }
    function wrap(value, x, top, max, size = 9.5) {
      let current = "";
      for (const word of value.split(" ")) {
        const next = current ? current + " " + word : word;
        if (regular.widthOfTextAtSize(next, size) > max) {
          text(current, x, top, size, regular, grey);
          top += size + 2;
          current = word;
        } else current = next;
      }
      text(current, x, top, size, regular, grey);
    }
    box(0, 0, width, 120, ink);
    page.drawImage(cover, { x: 390, y: height - 132, width: 205, height: 136 });
    box(0, 120, width, 13, white);
    box(0, 119, width, 4, red);
    box(30, 19, 5, 12, red);
    text("OPEN BEAST MODE", 42, 16, 13, heading, white);
    text(
      session.day.toUpperCase() + "   /   " + session.name.toUpperCase(),
      28,
      41,
      session.day === "Wednesday" ? 22 : 25,
      heading,
      white,
    );
    text(
      [
        goals[plan.goal],
        plan.track,
        plan.teen ? "Youth" : plan.level,
        plan.days + " days per week",
      ].join("   •   "),
      30,
      88,
      10,
      bold,
      white,
    );
    text(
      (plan.custom ? "MY ROUTINE" : "4-WEEK BLOCK") +
        "  /  " +
        focusNames[plan.focus].toUpperCase(),
      30,
      138,
      10,
      bold,
      red,
    );
    text(
      plan.workouts
        .map((w) => w.day.slice(0, 3))
        .join("   /   ")
        .toUpperCase(),
      373,
      138,
      10,
      bold,
    );
    const guidance = plan.teen
      ? "Train with a qualified adult coach. Use light or no resistance. Never attempt max lifts."
      : "Leave 2–3 clean reps in reserve. Adjust resistance or leverage to match each target.";
    text(guidance, 30, 157, 10, bold);
    text(
      "Warm up for 5–10 min. Stop for pain or loss of control. Rest on unlisted days. Extend rest as needed.",
      30,
      173,
      10,
      regular,
      grey,
    );
    box(30, 198, 535, 23, ink);
    for (const [label, x] of [
      ["EXERCISE  /  FORM CUE", 40],
      ["SETS", 372],
      ["REPS", 424],
      ["REST", 521],
    ]) {
      text(label, x, 205, 8, bold, white);
    }
    const row = 314 / session.moves.length;
    session.moves.forEach((move, i) => {
      const y = 221 + row * i;
      if (i % 2 === 0) box(30, y, 535, row, light);
      text(move.title, 40, y + 5, 11, bold);
      if (move.load != null)
        text("Last " + move.load + " " + plan.unit, 274, y + 6, 9, bold, grey);
      wrap(move.cue, 40, y + 20, 315, 9);
      text(move.count, 378, y + row / 2 - 6, 12, bold, red);
      text(move.reps, 424, y + row / 2 - 6, 10, bold);
      text(move.rest + "s", 521, y + row / 2 - 6, 10, bold);
    });
    box(30, 535, 535, 1, line);
    text("PROGRESSION", 30, 551, 13, heading);
    text("LOG  /  LOAD & REPS", 401, 553, 9, bold, red);
    plan.progress.forEach((step, i) => {
      const y = 577 + i * 43;
      box(30, y, 4, 26, red);
      text("W" + (i + 1), 41, y + 5, 12, bold);
      wrap(step, 76, y + 2, 306, 10);
      box(400, y + 22, 165, 0.7, line);
    });
    box(30, 755, 535, 36, light);
    const tip = plan.teen
      ? "Let your coach decide when to progress. Prioritize steady, controlled movement."
      : plan.track === "Bodyweight"
        ? "Too easy? Increase the pause or use a harder angle. Too hard? Raise your hands for push-ups or use support. For more pulling resistance, add dumbbells."
        : "Track the same lift with the same setup each week. For dumbbells, record the combined weight. Increase load only when all reps are controlled.";
    wrap(
      session.adjustment
        ? "NEXT SESSION ONLY  /  " +
            session.adjustment +
            " Return to your usual targets after this session."
        : plan.custom
          ? "Use your own routine with controlled form. Last loads are for reference. Do not chase old numbers if your capacity has changed."
          : tip,
      40,
      761,
      510,
      9.5,
    );
    text("OPENBEASTMODE.COM", 30, 807, 9, bold);
    text(
      "SESSION   " + (index + 1) + "  /  " + plan.days,
      480,
      807,
      9,
      bold,
      grey,
    );
  }
  const link = document.createElement("a");
  const bytes = await doc.save();
  link.href = URL.createObjectURL(
    new Blob([bytes], { type: "application/pdf" }),
  );
  link.download =
    "OpenBeastMode-" +
    plan.goal +
    "-" +
    plan.track +
    "-" +
    plan.days +
    "day.pdf";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
