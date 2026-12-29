// Use one fixed A4 sheet per session so browser print headers and dialog scroll
// positions cannot hide exercises. All assets are served from this site.
// One tap from a PDF opens the same localized demo as the planner. Only the
// exercise ID and locale are shared. No training history is part of the URL.
function linkDemo(doc, page, m, top, height, iconTop, rtl = false) {
  const { PDFString, PDFHexString, rgb } = PDFLib;
  const route = locale === "en" ? "/" : "/" + locale + "/";
  const url = "https://openbeastmode.com" + route + "#form-" + m.id;
  const x = rtl ? page.getWidth() - 46 : 46;
  const y = page.getHeight() - iconTop;
  page.drawCircle({ x, y, size: 5.4, color: rgb(0.82, 0.09, 0.065) });
  page.drawSvgPath("M0 0 L4.5 2.8 L0 5.6 Z", {
    x: x - 1.6,
    y: y + 2.8,
    color: rgb(1, 1, 1),
  });
  const annotation = doc.context.obj({
    Type: "Annot",
    Subtype: "Link",
    Border: [0, 0, 0],
    Rect: [30, page.getHeight() - top - height, 565, page.getHeight() - top],
    Contents: PDFHexString.fromText(t("Play") + " · " + t(m.title)),
    A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
  });
  page.node.addAnnot(doc.context.register(annotation));
}

async function downloadPlan(plan) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  if (locale !== "en") {
    await localizedSheets(doc, plan);
    return savePlanFile(doc, plan);
  }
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
        priorityName(plan).toUpperCase() +
        (plan.intensity === "hardcore" ? "  /  HARDCORE" : ""),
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
      linkDemo(doc, page, move, y, row, y + 11.8);
      text(move.title, 57, y + 5, 11, bold);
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
  return savePlanFile(doc, plan);
}
async function savePlanFile(doc, plan) {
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
    "day-" +
    locale +
    ".pdf";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

// Browser shaping handles Arabic joining, Indic clusters and CJK glyph fallback.
// Render one page at a time to keep mobile memory use bounded.
async function localizedSheets(doc, plan) {
  const cover = new Image();
  cover.src = "/plan-cover.jpg";
  await Promise.all([cover.decode(), document.fonts.ready]);
  const rtl = document.documentElement.dir === "rtl";
  const W = 595,
    H = 842,
    scale = 3;
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.scale(scale, scale);
  const ink = "#111115",
    white = "#fff",
    grey = "#414149",
    red = "#c01912",
    paper = "#f2f3f4";
  const pos = (x, w) => (rtl ? W - x - w : x);
  function box(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(pos(x, w), y, w, h);
  }
  function linesFor(text, width) {
    const lines = [];
    let line = "";
    for (const chunk of text.split(/(\s+|[\u3000-\u9fff])/u)) {
      if (!chunk) continue;
      if (
        (line + chunk).trim() &&
        ctx.measureText((line + chunk).trim()).width > width
      ) {
        if (line.trim()) lines.push(line.trim());
        line = "";
      }
      line += chunk;
    }
    if (line.trim()) lines.push(line.trim());
    return lines;
  }
  function label(
    value,
    x,
    y,
    w,
    h,
    size = 10,
    bold = false,
    color = ink,
    align = "start",
    single = false,
  ) {
    const str = rtl
      ? isolateNumbers(String(value).replace(/[\u2066\u2069]/g, ""))
      : String(value);
    let lines;
    do {
      ctx.font = (bold ? "700 " : "400 ") + size + "px Arial, sans-serif";
      lines = single ? [str] : linesFor(str, w);
      if (
        lines.length * size * 1.31 <= h &&
        lines.every((l) => ctx.measureText(l).width <= w)
      )
        break;
      size -= 0.25;
    } while (size >= 5.5);
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    const start = pos(x, w) + (align === "center" ? w / 2 : rtl ? w : 0);
    lines.forEach((line, i) =>
      ctx.fillText(
        line,
        start,
        y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.31,
        w,
      ),
    );
  }
  doc.setTitle("Open Beast Mode | " + t(goals[plan.goal]));
  doc.setLanguage(locale);
  for (const [index, session] of plan.workouts.entries()) {
    box(0, 0, W, H, white);
    box(0, 0, W, 119, ink);
    ctx.drawImage(cover, pos(390, 205), 0, 205, 136);
    box(0, 119, W, 17, white);
    box(0, 119, W, 4, red);
    box(30, 18, 4, 12, red);
    label("OPEN BEAST MODE", 42, 13, 270, 22, 13, true, white);
    label(
      dayName(session.day) + "  /  " + workoutName(session.name),
      29,
      38,
      354,
      39,
      24,
      true,
      white,
      "start",
      true,
    );
    label(
      [
        t(goals[plan.goal]),
        t(plan.track),
        plan.teen ? t("Youth") : t(levels[plan.level]),
        dayCount(plan.days),
      ].join("   •   "),
      30,
      79,
      354,
      30,
      10,
      true,
      white,
    );
    label(
      t(plan.custom ? "My routine" : "4-week block") +
        "   /   " +
        priorityName(plan) +
        (plan.intensity === "hardcore" ? "  /  HARDCORE" : ""),
      30,
      129,
      355,
      22,
      11,
      true,
      red,
    );
    label(
      plan.workouts.map((w) => dayName(w.day, true)).join(" / "),
      391,
      129,
      174,
      22,
      10,
      true,
      ink,
      "center",
      true,
    );
    label(
      t(
        plan.teen
          ? "Train with a qualified adult coach. Use light or no resistance. Never attempt max lifts."
          : "Leave 2–3 clean reps in reserve. Adjust resistance or leverage to match each target.",
      ),
      30,
      152,
      535,
      22,
      10,
      true,
    );
    label(
      t(
        "Warm up for 5–10 min. Stop for pain or loss of control. Rest on unlisted days. Extend rest as needed.",
      ),
      30,
      175,
      535,
      24,
      9.5,
      false,
      grey,
    );
    box(30, 205, 535, 24, ink);
    label(t("Exercise and technique"), 40, 205, 267, 24, 9, true, white);
    const cols = [
      [321, 64],
      [389, 103],
      [496, 65],
    ];
    ["Sets", "Reps", "Rest"].forEach((key, i) =>
      label(t(key), cols[i][0], 205, cols[i][1], 24, 9, true, white, "center"),
    );
    const height = 322 / session.moves.length;
    session.moves.forEach((m, i) => {
      const y = 229 + i * height;
      if (i % 2 === 0) box(30, y, 535, height, paper);
      const top = y + Math.max(1, (height - 53) / 2);
      label(
        t(m.title) +
          (m.load != null ? "   ·   " + m.load + " " + plan.unit : ""),
        57,
        top,
        256,
        16,
        11,
        true,
        ink,
        "start",
        true,
      );
      label(
        t(m.cue),
        40,
        top + 16,
        273,
        Math.min(36, height - 18),
        9,
        false,
        grey,
      );
      [m.count, repText(m.reps), m.rest + " s"].forEach((v, j) =>
        label(
          v,
          cols[j][0],
          y,
          cols[j][1],
          height,
          j ? 10 : 12,
          true,
          j ? ink : red,
          "center",
        ),
      );
    });
    box(30, 551, 535, 1, ink);
    label(t("Weekly progression"), 30, 556, 351, 26, 12, true);
    label(t("Log · load and reps"), 402, 556, 163, 26, 10, true, red);
    plan.progress.forEach((step, i) => {
      const y = 587 + i * 40;
      box(30, y + 3, 3, 24, red);
      label(i + 1, 37, y, 19, 30, 12, true, ink, "center");
      label(t(step), 62, y, 323, 31, 9.8, false, grey);
      box(402, y + 23, 163, 0.75, "#c9c9c9");
    });
    box(30, 751, 535, 46, paper);
    const tip = plan.teen
      ? "Let your coach decide when to progress. Prioritize steady, controlled movement."
      : plan.custom
        ? "Use your own routine with controlled form. Last loads are for reference. Do not chase old numbers if your capacity has changed."
        : plan.track === "Bodyweight"
          ? "Too easy? Increase the pause or use a harder angle. Too hard? Raise your hands for push-ups or use support. For more pulling resistance, add dumbbells."
          : "Track the same lift with the same setup each week. For dumbbells, record the combined weight. Increase load only when all reps are controlled.";
    label(
      session.adjustment
        ? t("Next session only") +
            " · " +
            session.adjustment +
            " " +
            t("Return to your usual targets after this session.")
        : t(tip),
      40,
      753,
      515,
      42,
      9.5,
      false,
      grey,
    );
    label("OPENBEASTMODE.COM", 30, 803, 240, 21, 9, true);
    label(
      t("Session") + "   " + (index + 1) + " / " + plan.days,
      418,
      803,
      147,
      21,
      9,
      true,
      grey,
      "center",
    );
    const image = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.94),
    );
    const jpg = await doc.embedJpg(await image.arrayBuffer());
    const page = doc.addPage([W, H]);
    page.drawImage(jpg, { x: 0, y: 0, width: W, height: H });
    session.moves.forEach((m, i) => {
      const y = 229 + i * height;
      linkDemo(
        doc,
        page,
        m,
        y,
        height,
        y + Math.max(1, (height - 53) / 2) + 8,
        rtl,
      );
    });
  }
  canvas.width = canvas.height = 1;
}
