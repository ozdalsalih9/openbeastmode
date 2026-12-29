// The distance between points reflects elapsed calendar days.
let trendSequence = 0;
const mountedTrends = new WeakMap();
function mountTrend(root, { points, unit, label, selected, onSelect }) {
  mountedTrends.get(root)?.destroy();
  root.replaceChildren();
  if (!points.length) return;

  const id = "obm-trend-" + ++trendSequence;
  const chart = document.createElement("div");
  chart.className = "obmTrend";
  chart.setAttribute("role", "group");
  chart.setAttribute("aria-label", label);
  const arrow =
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5L8 12L15 19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  chart.innerHTML = `
  <div class="trendRead">
    <button type="button" aria-label="${attrText("Back")}">${arrow}</button>
    <div aria-live="polite" aria-atomic="true">
      <time></time>
      <div class="trendValue"><bdi></bdi><bdi></bdi></div>
    </div>
    <button type="button" aria-label="${attrText("Next")}">${arrow}</button>
  </div>
  <div class="trendScrub" role="slider" tabindex="0" aria-orientation="horizontal"
    aria-valuemin="1" aria-valuemax="${points.length}">
    <svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
          <stop stop-color="#ff4838" stop-opacity=".36" />
          <stop offset="1" stop-color="#ff4838" stop-opacity=".018" />
        </linearGradient>
      </defs>
      <g class="trendGrid"></g>
      <path class="trendArea" fill="url(#${id})"/>
      <path class="trendLine"/>
      <g class="trendDots"></g>
      <path class="trendGuide"/>
      <g class="trendMarker">
        <circle r="11" fill="#ff4838" fill-opacity=".24"/>
        <circle r="6" fill="#ff4838" stroke="#191618" stroke-width="1.5"/>
        <circle r="3" fill="#fffaf1"/>
      </g>
    </svg>
  </div>`;
  root.append(chart);

  const one = (selector) => chart.querySelector(selector);
  const [prev, next] = chart.querySelectorAll("button");
  const slider = one(".trendScrub");
  const svg = one(".trendScrub svg");
  const grid = one(".trendGrid");
  const dots = one(".trendDots");
  const time = one("time");
  const [amount, suffix] = chart.querySelectorAll("bdi");
  suffix.textContent = unit;
  slider.setAttribute("aria-label", label);
  const rtl = getComputedStyle(chart).direction === "rtl";
  const last = points.length - 1;
  const values = points.map((p) => p.value);
  // Parse date-only input at UTC midnight so DST and time zone offsets
  // never move a workout to the previous day.
  const days = points.map((p) => Date.parse(p.date + "T00:00:00Z"));
  const span = days[last] - days[0];
  const dateFormat = (opts) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: "UTC",
      calendar: "gregory",
      ...opts,
    });
  const fullDate = dateFormat({ dateStyle: "medium" });
  const dayLabel = dateFormat({
    day: "numeric",
    month: "short",
    ...(span >= 31536000000 ? { year: "numeric" } : {}),
  });
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
  const clamp = (i) => Math.min(last, Math.max(0, Math.round(i)));
  let index = Number.isFinite(selected) ? clamp(selected) : last;
  let coords;
  if (!last) slider.setAttribute("aria-disabled", "true");

  function mark() {
    if (!coords) return;
    const [x, y] = coords.positions[index];
    one(".trendGuide").setAttribute(
      "d",
      `M${x} ${coords.top} V${coords.bottom}`,
    );
    one(".trendMarker").setAttribute("transform", `translate(${x} ${y})`);
  }
  function readout() {
    const point = points[index];
    time.dateTime = point.date;
    time.textContent = fullDate.format(days[index]);
    amount.textContent = number.format(point.value);
    prev.disabled = index === 0;
    next.disabled = index === last;
    slider.setAttribute("aria-valuenow", index + 1);
    slider.setAttribute(
      "aria-valuetext",
      time.textContent + " · " + amount.textContent + " " + unit,
    );
    mark();
  }
  function select(i, notify = false) {
    if (!Number.isFinite(i) || clamp(i) === index) return;
    index = clamp(i);
    readout();
    if (notify) onSelect?.(index);
  }

  function element(parent, tag, attributes, content) {
    const node = document.createElementNS(svg.namespaceURI, tag);
    for (const [name, value] of Object.entries(attributes))
      node.setAttribute(name, value);
    if (content != null) node.textContent = content;
    parent.append(node);
    return node;
  }

  // Use decimal-friendly intervals without turning a flat or zero series
  // into a fabricated change. Integer series use whole-unit intervals.
  function scale() {
    const high = values.reduce((a, b) => Math.max(a, b), 0);
    const low = values.reduce((a, b) => Math.min(a, b), high);
    const start = low === high ? 0 : Math.max(0, low - (high - low) * 0.1);
    const target = (high - start) / 4 || 1;
    const base = 10 ** Math.floor(Math.log10(target));
    const whole = values.every(Number.isInteger);
    const intervals = whole ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10];
    const step = Math.max(
      whole ? 1 : 0,
      intervals.map((n) => base * n).find((n) => n >= target) || 10 * base,
    );
    const floor = Math.floor(start / step) * step;
    const count = Math.max(1, Math.ceil((high - floor) / step - 1e-9));
    const format = new Intl.NumberFormat(locale, {
      // Closely spaced values (e.g. 2,500,000 and 2,500,100) can round
      // to identical abbreviated labels. Keep the full scale in that case.
      notation: high >= 10000 && step >= high / 100 ? "compact" : "standard",
      maximumFractionDigits: Math.min(
        12,
        Math.max(2, 1 - Math.floor(Math.log10(step))),
      ),
    });
    const ticks = Array.from({ length: count + 1 }, (_, i) =>
      format.format(floor + i * step),
    );
    return { ticks, floor, range: count * step };
  }
  const { ticks, floor, range } = scale();

  function draw() {
    const width = svg.clientWidth;
    const height = svg.clientHeight;
    if (!width || !height) return;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const top = 15,
      bottom = height - 34;
    grid.replaceChildren();
    dots.replaceChildren();
    const labels = ticks.map((tick, i) =>
      element(
        grid,
        "text",
        {
          y: bottom - ((bottom - top) * i) / (ticks.length - 1),
        },
        tick,
      ),
    );
    const labelWidth =
      Math.ceil(Math.max(...labels.map((el) => el.getComputedTextLength()))) +
      4;
    const left = rtl ? 13 : labelWidth + 13;
    const right = rtl ? width - labelWidth - 13 : width - 13;
    const x = (i) =>
      !span
        ? (left + right) / 2
        : rtl
          ? right - ((days[i] - days[0]) / span) * (right - left)
          : left + ((days[i] - days[0]) / span) * (right - left);
    labels.forEach((el, i) => {
      el.setAttribute("x", rtl ? width - labelWidth / 2 : labelWidth / 2);
      const y = bottom - ((bottom - top) * i) / (labels.length - 1);
      element(grid, "line", { x1: left, x2: right, y1: y, y2: y });
    });
    // First and last dates always fit. Use actual workout dates for
    // intermediate ticks too, allowing more when the container grows.
    const dates = [];
    function addDate(i) {
      const node = element(
        grid,
        "text",
        { y: height - 11 },
        dayLabel.format(days[i]),
      );
      const half = node.getComputedTextLength() / 2 + 3;
      const center = Math.max(half, Math.min(width - half, x(i)));
      if (
        dates.some(([a, b]) => center + half > a - 8 && center - half < b + 8)
      ) {
        node.remove();
        return;
      }
      node.setAttribute("x", center);
      dates.push([center - half, center + half]);
      element(grid, "line", { x1: x(i), x2: x(i), y1: bottom, y2: bottom + 5 });
    }
    addDate(0);
    if (last) addDate(last);
    const spaces = Math.min(last, Math.max(2, Math.floor((right - left) / 84)));
    for (let n = 1; n < spaces; n++)
      addDate(nearest(days[0] + (span * n) / spaces));

    const positions = values.map((value, i) => [
      x(i),
      bottom - ((value - floor) / range) * (bottom - top),
    ]);
    coords = { left, right, top, bottom, positions };
    const line =
      "M" +
      positions.map(([x, y]) => x.toFixed(2) + " " + y.toFixed(2)).join("L");
    one(".trendLine").setAttribute("d", last ? line : "");
    one(".trendArea").setAttribute(
      "d",
      last ? line + `V${bottom}H${x(0)}Z` : "",
    );
    positions.forEach(([x, y], i) => {
      const separate = ([ax, ay]) => Math.hypot(ax - x, ay - y) > 11;
      if (
        (i === 0 || separate(positions[i - 1])) &&
        (i === last || separate(positions[i + 1])) &&
        positions.length < (right - left) / 6
      )
        element(dots, "circle", { cx: x, cy: y, r: 3 });
    });
    mark();
  }

  function nearest(day) {
    let lo = 0,
      hi = last;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (days[mid] < day) lo = mid + 1;
      else hi = mid;
    }
    return lo > 0 && day - days[lo - 1] < days[lo] - day ? lo - 1 : lo;
  }

  prev.onclick = () => select(index - 1, true);
  next.onclick = () => select(index + 1, true);
  slider.addEventListener("keydown", (event) => {
    const step = Math.max(1, Math.ceil(last / 10));
    const keys = {
      Home: 0,
      End: last,
      ArrowUp: index + 1,
      ArrowDown: index - 1,
      ArrowRight: index + (rtl ? -1 : 1),
      ArrowLeft: index + (rtl ? 1 : -1),
      PageUp: index + step,
      PageDown: index - step,
    };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    select(keys[event.key], true);
  });

  function scrub(event) {
    if (!coords || !last) return;
    const { left, right } = coords;
    const bounds = svg.getBoundingClientRect();
    const local =
      ((event.clientX - bounds.left) * svg.clientWidth) / bounds.width;
    const fraction = (rtl ? right - local : local - left) / (right - left);
    const y = ((event.clientY - bounds.top) * svg.clientHeight) / bounds.height;
    let match = nearest(days[0] + fraction * span);
    // Preserve horizontal scrubbing across the full graph. Near the line,
    // use both axes so closely spaced workouts can be tapped separately.
    let distance = 13;
    const center = match;
    for (const direction of [-1, 1]) {
      for (let i = center; i >= 0 && i <= last; i += direction) {
        const [px, py] = coords.positions[i];
        if (Math.abs(px - local) > distance) break;
        const delta = Math.hypot(px - local, py - y);
        if (delta < distance) {
          distance = delta;
          match = i;
        }
      }
    }
    select(match, true);
  }
  let drag;
  slider.addEventListener("pointerdown", (e) => {
    if (!last || e.button !== 0 || !e.isPrimary) return;
    slider.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      active: e.pointerType === "mouse",
    };
    if (drag.active) scrub(e);
  });
  slider.addEventListener("pointermove", (e) => {
    if (e.pointerId !== drag?.id) return;
    if (!drag.active) {
      // Let vertical gestures scroll without changing the selected day.
      const dx = Math.abs(e.clientX - drag.x);
      if (dx < 4 || dx < Math.abs(e.clientY - drag.y)) return;
      drag.active = true;
    }
    scrub(e);
  });
  slider.addEventListener("pointerup", (e) => {
    if (e.pointerId !== drag?.id) return;
    if (drag.active || Math.abs(e.clientY - drag.y) < 8) scrub(e);
    drag = null;
  });
  for (const type of ["pointercancel", "lostpointercapture"])
    slider.addEventListener(type, (e) => {
      if (e.pointerId === drag?.id) drag = null;
    });

  readout();
  const observer = new ResizeObserver(draw);
  observer.observe(svg);
  const api = {
    select: (i) => select(i),
    destroy() {
      observer.disconnect();
      chart.remove();
      if (mountedTrends.get(root) === api) mountedTrends.delete(root);
    },
  };
  mountedTrends.set(root, api);
  return api;
}
