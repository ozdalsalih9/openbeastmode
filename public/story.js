// This canvas is the entire exported image. Only dates, activity flags
// and aggregate counts are allowed into its drawing commands.
async function renderWeekStory(week) {
  const width = 1080,
    height = 1920;
  const rtl = ["ar", "fa"].includes(locale);
  const ink = "#0b0a0b",
    paper = "#fff6e7",
    red = "#ff3627";
  const upper = (text) => text.toLocaleUpperCase(locale);
  const day = (date) => new Date(date + "T00:00:00Z");
  const start = day(week.start),
    end = day(week.end);
  const calendar = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    calendar: "gregory",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const range = upper(
    calendar.formatRange
      ? calendar.formatRange(start, end)
      : calendar.format(start) + " – " + calendar.format(end),
  );
  const weekday = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "short",
  });
  const days = Array.from({ length: 7 }, (_, i) => ({
    caption: upper(
      weekday.format(start.getTime() + i * 86400000).replace(/\.$/, ""),
    ),
    trained: week.days[i] > 0,
  }));
  const numerals = new Intl.NumberFormat(locale);
  const count = (n) =>
    numerals.format(Number.isSafeInteger(n) && n > 0 ? n : 0);
  const title = upper(t("My training week"));
  const metrics = [[week.workouts, "Workouts"]];
  if (week.sets > 0) metrics.push([week.sets, "Logged sets"]);
  if (week.records?.length)
    metrics.push([week.records.length, "Personal records"]);
  else metrics.push([week.activeDays, "Training days"]);
  const stats = metrics.map(([n, key]) => [count(n), upper(t(key))]);

  const load = async (name) => {
    const image = new Image();
    image.src = "/" + name + ".webp";
    await image.decode();
    return image;
  };
  const display = "100px Anton, Impact, sans-serif";
  const condensed = "700 100px Barlow, Arial, sans-serif";
  const bold = "900 100px Inter, Arial, sans-serif";
  const copy = [
    title,
    range,
    ...days.map((d) => d.caption),
    ...stats.flat(),
  ].join(" ");
  const [art, paint, claw] = await Promise.all([
    load("pride"),
    load("paint"),
    load("claw"),
    ...[display, condensed, bold].map((font) =>
      document.fonts?.load(font, copy + " OPEN BEAST MODE 123").catch(() => {}),
    ),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d", { alpha: false });

  // The site's brush and claw are white-on-black luminance masks.
  function tint(image, color) {
    const layer = document.createElement("canvas");
    layer.width = image.naturalWidth;
    layer.height = image.naturalHeight;
    const ctx = layer.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, layer.width, layer.height);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4)
      data[i + 3] = (data[i + 3] * data[i]) / 255;
    ctx.putImageData(pixels, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, layer.width, layer.height);
    return layer;
  }
  const brush = tint(paint, red),
    mark = tint(claw, red);
  function place(x, y, angle, draw) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    draw();
    c.restore();
  }
  function streak(x, y, w, h, angle, alpha = 1) {
    place(x, y, angle, () => {
      c.globalAlpha = alpha;
      c.drawImage(brush, -w / 2, -h / 2, w, h);
    });
  }
  function rect(x, y, w, h, fill) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  }
  function shade(x1, y1, x2, y2, stops) {
    const gradient = c.createLinearGradient(x1, y1, x2, y2);
    for (const [at, color] of stops) gradient.addColorStop(at, color);
    return gradient;
  }
  // Fit the ink bounds, including accents and ascenders. Use a heavy
  // system fallback for scripts outside the condensed Latin typeface.
  function typeface(text, font) {
    return /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(
      text,
    )
      ? bold
      : font;
  }
  function label(
    text,
    x,
    y,
    maxWidth,
    maxHeight,
    font,
    color,
    skew = 0,
    direction = rtl,
  ) {
    c.save();
    c.font = typeface(text, font);
    c.direction = direction ? "rtl" : "ltr";
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    const box = c.measureText(text);
    const w =
      box.actualBoundingBoxLeft + box.actualBoundingBoxRight || box.width;
    const h = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent || 100;
    const fit = (maxWidth - maxHeight * Math.abs(skew)) / w;
    const sy = Math.min(maxHeight / h, fit * 1.42);
    c.translate(x, y);
    c.transform(1, 0, -skew, 1, 0, 0);
    c.scale(Math.min(sy, fit), sy);
    c.fillStyle = color;
    c.fillText(
      text,
      (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2,
      (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2,
    );
    c.restore();
  }

  // Balance longer translations across two lines before reducing type.
  function caption(text, x, maxWidth) {
    c.font = typeface(text, condensed);
    const measure = (s) => c.measureText(s).width;
    const words = text.split(/\s+/);
    const full = c.measureText(text);
    const scaled =
      (full.width * 35) /
      (full.actualBoundingBoxAscent + full.actualBoundingBoxDescent);
    if (words.length === 1 || scaled < maxWidth * 1.18) {
      label(text, x, 1213, maxWidth, 35, condensed, paper, 0.045);
      return;
    }
    const lines = words
      .slice(1)
      .map((_, i) => [
        words.slice(0, i + 1).join(" "),
        words.slice(i + 1).join(" "),
      ]);
    const widest = (pair) => Math.max(...pair.map(measure));
    const [a, b] = lines.sort((a, b) => widest(a) - widest(b))[0];
    label(a, x, 1192, maxWidth, 32, condensed, paper, 0.045);
    label(b, x, 1236, maxWidth, 32, condensed, paper, 0.045);
  }

  // Full-bleed artwork leaves the top and bottom free of essential copy
  // under the story viewer's controls.
  rect(0, 0, width, height, ink);
  c.drawImage(art, -216, 0, 1512, 1008);
  rect(
    0,
    0,
    width,
    1020,
    shade(0, 0, 0, 1000, [
      [0, "#0008"],
      [0.2, "#0000"],
      [0.51, "#0000"],
      [0.67, "#09080999"],
      [0.84, ink],
      [1, ink],
    ]),
  );
  rect(
    0,
    850,
    width,
    1070,
    shade(0, 850, 0, 1920, [
      [0, ink],
      [0.42, "#181619"],
      [0.8, "#100e10"],
      [1, ink],
    ]),
  );
  // A screen-print texture in the lower field, fading toward the copy.
  const dots = document.createElement("canvas");
  dots.width = dots.height = 14;
  const dc = dots.getContext("2d");
  dc.fillStyle = "#ffffff0b";
  for (const d of [3, 10]) {
    dc.beginPath();
    dc.arc(d, d, 1.8, 0, Math.PI * 2);
    dc.fill();
  }
  rect(0, 820, width, 1100, c.createPattern(dots, "repeat"));
  streak(-62, 1530, 740, 128, -1.15, 0.26);
  streak(1066, 1140, 590, 87, -1.15, 0.22);
  streak(1130, 1825, 1540, 450, -0.46, 0.58);
  streak(692, 1960, 1410, 132, -0.46);
  streak(220, 2010, 1470, 50, -0.46, 0.79);
  streak(92, 1910, 910, 28, -0.46, 0.75);

  place(540, 708, -0.055, () => {
    c.shadowColor = "#090706cb";
    c.shadowOffsetY = 7;
    c.shadowBlur = 13;
    label(title, 0, 0, 958, 156, display, paper, 0.095);
    streak(0, 157, 754, 156, -0.012);
    c.shadowColor = "transparent";
    label(range, 0, 157, 632, 50, condensed, ink, 0.08);
  });

  const span = 964 / stats.length;
  for (let i = 1; i < stats.length; i++) {
    streak(58 + i * span, 1077, 176, 19, -1.36, 0.96);
  }
  stats.forEach(([n, key], i) => {
    const x = 58 + span * ((rtl ? stats.length - 1 - i : i) + 0.5);
    label(n, x, 1074, span - 70, 156, display, paper, 0.105);
    caption(key, x, span - 26);
  });

  rect(64, 1294, 952, 2, "#ffffff3a");
  days.forEach(({ caption, trained }, i) => {
    const x = 64 + 136 * ((rtl ? 6 - i : i) + 0.5);
    place(x, 1390, 0, () => {
      c.save();
      c.transform(1, 0, -0.13, 1, 0, 0);
      if (trained) rect(-43, -43, 86, 86, red);
      else {
        c.strokeStyle = "#706d6d";
        c.lineWidth = 3;
        c.strokeRect(-41.5, -41.5, 83, 83);
      }
      c.restore();
      c.lineWidth = trained ? 11 : 5;
      c.strokeStyle = trained ? ink : "#797778";
      c.beginPath();
      if (trained) {
        c.moveTo(-22, 0);
        c.lineTo(-6, 16);
        c.lineTo(24, -18);
      } else {
        c.moveTo(-13, 0);
        c.lineTo(13, 0);
      }
      c.stroke();
    });
    label(caption, x, 1483, 118, 29, condensed, trained ? paper : "#c0bcbc");
  });
  rect(64, 1544, 952, 2, "#ffffff3a");
  c.drawImage(mark, 204, 1572, 98, 98);
  label("openbeastmode.com", 600, 1621, 568, 50, bold, paper, 0.14, false);
  return canvas;
}
