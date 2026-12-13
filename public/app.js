const dialog = document.querySelector("dialog");
const content = document.querySelector("#content");
const menu = document.querySelector(".menu");
const links = document.querySelector("nav");

const opening = document.querySelector(".opening");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const claw = '<span class="mark" aria-hidden="true"></span>';
const waiting = (label) =>
  `<span class="waiting" role="status">${claw}${t(label)}</span>`;

const artwork = [...document.querySelectorAll(".art, .wordmark img")];
Promise.race([
  Promise.allSettled([
    ...artwork.map((image) => image.decode()),
    ...opening
      .getAnimations({ subtree: true })
      .filter((effect) => effect.animationName === "fill")
      .map((effect) => effect.finished),
    document.fonts.ready,
  ]),
  wait(2400),
]).then(() => opening.classList.add("ready"));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && links.classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});

function toggleMenu(open) {
  links.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.onclick = () => toggleMenu(!links.classList.contains("open"));
links.onclick = () => toggleMenu(false);
document.querySelector("#close").onclick = () => dialog.close();

// Keep the PDF library off the landing page's critical path.
let pdfReady;
function loadPdfLibrary() {
  if (!pdfReady) {
    pdfReady = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/pdf-lib.min.js";
      script.onload = resolve;
      script.onerror = () => {
        pdfReady = undefined;
        script.remove();
        reject(new Error("PDF library could not load"));
      };
      document.head.append(script);
    });
  }
  return pdfReady;
}

const $ = (selector, root = content) => root.querySelector(selector);
const resume = document.querySelector("#resume");
const storageKey = "obm.training.v1";

async function countVisitors() {
  const flag = "obm.visited";
  let first = false;
  try {
    first = !navigator.webdriver && !localStorage.getItem(flag);
    if (first) localStorage.setItem(flag, "");
  } catch {
    first = false;
  }
  const response = await fetch(
    "/api/visitors",
    first
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        }
      : {},
  );
  if (!response.ok) return;
  const { total } = await response.json();
  if (!Number.isSafeInteger(total)) return;
  if (first) {
    try {
      localStorage.setItem(flag, "1");
    } catch {}
  }
  renderVisitors(total);
}
(navigator.locks
  ? navigator.locks.request("obm.visit", countVisitors)
  : countVisitors()
).catch(() => {});

const levels = {
  New: "Beginner",
  Returning: "Returning",
  Regular: "Intermediate",
  Advanced: "Advanced",
};
const descriptions = {
  New: "Under 6 months",
  Returning: "After a long break",
  Regular: "6–23 months",
  Advanced: "2+ years",
};
const recoveryNames = { fresh: "Fresh", normal: "Normal", tired: "Worn out" };
const changes = {
  recover: "One fewer set per exercise, minimum one.",
  short: "One fewer set on the last two moves, minimum one.",
  rest: "30 seconds more rest between sets.",
  consolidate: "Repeat your last difficulty. Match your last clean set.",
  progress:
    "On the first lift, add a clean rep only if still within range and you have 2–3 reps left.",
  pace: "Pause for one second in a comfortable position on the first lift. Stay in range.",
};
const maxDays = (p) =>
  p.age < 18 ? 2 : ["New", "Returning"].includes(p.level) ? 3 : 4;
const isNumber = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
const integer = (n, min, max) => Number.isInteger(n) && isNumber(n, min, max);
function validState({ p, step, action, log = [] }) {
  if (
    !Array.isArray(log) ||
    log.length > 16 ||
    log.some(
      (m) =>
        m !== null &&
        (!Object.hasOwn(exercises, m.id) ||
          typeof m.id !== "string" ||
          !["kg", "lb"].includes(m.unit) ||
          !["easy", "steady", "hard", ""].includes(m.effort) ||
          !(m.load === null || isNumber(m.load, 0, 2500)) ||
          !(m.reps === null || integer(m.reps, 0, 1000))),
    )
  )
    return false;
  if (
    !p ||
    !integer(p.age, 13, 120) ||
    !["kg", "lb"].includes(p.unit) ||
    !isNumber(
      p.mass,
      p.unit === "kg" ? 15 : 33,
      p.unit === "kg" ? 500 : 1103,
    ) ||
    !["woman", "man", "skip"].includes(p.gender) ||
    !Object.hasOwn(levels, p.level) ||
    !Object.hasOwn(focusNames, p.focus) ||
    !["muscle", "strength", "endurance"].includes(p.goal) ||
    !["Gym", "Bodyweight", "Dumbbells"].includes(p.track) ||
    ![30, 45, 60].includes(p.minutes) ||
    !Object.hasOwn(recoveryNames, p.recovery) ||
    !integer(p.capacity, 0, 1000) ||
    !integer(p.days, 2, maxDays(p)) ||
    !integer(step, 0, 4 * p.days) ||
    !(
      action === null ||
      (typeof action === "string" && Object.hasOwn(changes, action))
    )
  )
    return false;
  if (p.age < 18 && (p.custom || action)) return false;
  return (
    !p.custom ||
    (Array.isArray(p.custom) &&
      p.custom.length === p.days &&
      p.custom.every(
        (day) =>
          Array.isArray(day) &&
          integer(day.length, 1, 7) &&
          day.every(
            (m) =>
              availableMoves(p.track).includes(m.id) &&
              integer(m.count, 1, 4) &&
              integer(
                m.reps,
                4,
                ["plank", "sidePlank"].includes(m.id) ? 90 : 30,
              ) &&
              (m.load === null || isNumber(m.load, 0, 2500)),
          ),
      ))
  );
}
function readSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (validState(saved)) return saved;
  } catch {}
  return null;
}
function syncResume() {
  if (!resume) return;
  const saved = readSave();
  resume.hidden = !saved;
  if (saved)
    resume.textContent =
      saved.step === saved.p.days * 4
        ? t("Review finished block")
        : t("Resume") +
          " · " +
          t("Week") +
          " " +
          (1 + Math.floor(saved.step / saved.p.days)) +
          " / " +
          dayName(schedule[saved.p.days][saved.step % saved.p.days]);
}
syncResume();
if (resume)
  resume.onclick = () => {
    const state = readSave();
    if (state) showPlan(state, true);
    else syncResume();
  };
window.addEventListener("storage", syncResume);

function mast(title, track, kicker) {
  return `<div class="mast" data-place="${track === "Gym" ? "Gym" : "Home"}"><div class="eyebrow">${claw} ${kicker}</div><h2 id="title" tabindex="-1">${title}</h2></div>`;
}
function topOfDialog() {
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $("#title").focus({ preventScroll: true });
}
function choice(name, label, items, value, desc = {}) {
  return `<fieldset><legend>${t(label)}</legend><div class="choices ${Object.keys(desc).length ? "tiles" : ""}">${Object.entries(
    items,
  )
    .map(
      ([key, text]) =>
        `<label><input type="radio" name="${name}" value="${key}" ${key === String(value) ? "checked" : ""} required><span>${t(text)}${desc[key] ? `<small>${t(desc[key])}</small>` : ""}</span></label>`,
    )
    .join("")}</div></fieldset>`;
}
const arrow = '<img src="/arrow-right.svg" alt="">';
function showBuilder(place, previous, preset = {}) {
  let p = previous
    ? structuredClone(previous.p)
    : {
        track: place === "Gym" ? "Gym" : "Bodyweight",
        gender: "skip",
        age: "",
        mass: "",
        unit: "kg",
        goal: "muscle",
        focus: "balanced",
        level: "",
        capacity: "",
        days: 2,
        minutes: 45,
        recovery: "normal",
        ...preset,
      };
  let manual = !!p.custom,
    start = previous?.step ?? 0;
  let pinned = !!previous;
  let routines = p.custom;
  let currentTrack = p.track;

  let lastDays = p.days;
  let day = 0;
  function page(n) {
    const teen = p.age !== "" && p.age < 18;
    const titles = [
      "Your numbers",
      "Your training",
      "Your focus",
      "Your week",
      "Starting line",
    ];
    const steps = teen ? [0, 1, 3] : [0, 1, 2, 3, 4];
    const index = steps.indexOf(n);
    const action = index === steps.length - 1 ? "Build my plan" : "Next";
    let body = "";
    if (n === 0) {
      body = `<div class="numbers">
        <label>${t("Age")}<input name="age" type="number" inputmode="numeric" min="13" max="120" placeholder="${attrText("Years")}" value="${p.age}" required></label>
        <div><div class="massTop"><label for="mass">${t("Body weight")}</label><select aria-label="${attrText("Weight unit")}" name="unit"><option>kg</option><option ${p.unit === "lb" ? "selected" : ""}>lb</option></select></div>
        <input id="mass" name="mass" type="number" inputmode="decimal" step="any" placeholder="0.0" value="${p.mass}" required></div>
        </div>
        ${choice("gender", "Gender · optional", { woman: "Woman", man: "Man", skip: "Skip" }, p.gender)}
        <p class="hint" id="ageNote"></p>
        <p class="lockNote">${t("Age, weight and gender stay on this device.")}</p>`;
    }
    if (n === 1) {
      body = `${choice("track", "Equipment", { Bodyweight: "Bodyweight", Dumbbells: "Dumbbells", Gym: "Gym" }, p.track)}
      ${choice("level", "Training history", levels, p.level, descriptions)}
      <div id="capacityBox"><label>${t("Clean floor push-ups in one set")}<input type="number" name="capacity" inputmode="numeric" placeholder="${attrText("Recent estimate")}" min="0" max="1000" value="${p.capacity}" required></label><small id="estimate"></small></div>`;
    }
    if (n === 2) {
      body = `${choice("goal", "Main goal", { muscle: "Build muscle", strength: "Strength", endurance: "Endurance" }, p.goal)}
     ${choice("focus", "What comes first?", focusNames, p.focus, { balanced: "Train all areas", glutes: "Hip extension & squats", upper: "Presses & pulls", core: "Trunk control" })}
     <p class="hint" id="focusNote"></p>`;
    }
    if (n === 3) {
      const days = Object.fromEntries(
        [2, 3, 4].filter((d) => d <= maxDays(p)).map((d) => [d, String(d)]),
      );
      body = `${choice("days", "Sessions per week", days, p.days)}
     <div id="weekView"></div>
     ${
       teen
         ? `<p class="hint">${t("Two supervised technique days. Work with a qualified adult coach using light or no resistance.")}</p>`
         : `
     ${choice("minutes", "Time per session", { 30: "30 " + t("min"), 45: "45 " + t("min"), 60: "60+ " + t("min") }, p.minutes)}
     ${choice("recovery", "How recovered do you feel?", recoveryNames, p.recovery)}
     <p id="budget" class="hint"></p>`
     }`;
    }
    if (n === 4) {
      body = `<div class="ticket"><b>${t(goals[p.goal])} · ${t(focusNames[p.focus])}</b><div>${t(p.track)} / ${dayCount(p.days)} / ${p.minutes} ${t("min")} / ${t(levels[p.level])}</div></div>
     ${choice("mode", "Where do we start?", { new: "Build from scratch", custom: "Bring my routine" }, manual ? "custom" : "new", { new: "Use your answers to choose movements.", custom: "Enter your lifts, sets, reps and previous weights." })}
     <div class="startAt"><label>${t("Starting week")}<select name="week">${[1, 2, 3, 4].map((w) => `<option value="${w}" ${w === Math.floor(start / p.days) + 1 ? "selected" : ""}>${t("Week")} ${w}</option>`).join("")}</select></label>
     <label>${t("Next workout")}<select name="session">${schedule[p.days].map((d, i) => `<option value="${i}" ${i === start % p.days ? "selected" : ""}>${dayName(d)}</option>`).join("")}</select></label></div>
     <p class="hint">${t("Already lifting? Match the next session in your current four-week block. You can save it on this device after building.")}</p>`;
    }
    content.innerHTML =
      mast(
        t(titles[n]),
        p.track,
        `${t(p.track === "Gym" ? "Gym training" : "Home training")} &nbsp; / &nbsp; 0${index + 1} / 0${steps.length}`,
      ) +
      `<div class="meter">${steps.map((_, i) => `<i class="${i <= index ? "hot" : ""}"></i>`).join("")}</div>
      <form class="wizard" autocomplete="off">${body}
      <div class="controls"><button id="back" type="button" class="secondary">${index ? t("Back") : t("Exit")}</button>
      <button class="cta" id="next"><span>${t(action)}</span>${arrow}</button></div></form>`;
    const form = $("form"),
      f = form.elements;
    function refresh() {
      if (n === 0) {
        const lb = f.unit.value === "lb";
        f.mass.min = lb ? 33 : 15;
        f.mass.max = lb ? 1103 : 500;
        $("#ageNote").textContent =
          f.age.value && +f.age.value < 18
            ? t(
                "Ages 13–17 train under qualified adult supervision. Under 13? Ask a youth coach.",
              )
            : t(
                "Gender suggests a starting focus. You can change it before building.",
              );
      } else if (n === 1) {
        const body = f.track.value === "Bodyweight" && !teen;
        $("#capacityBox").hidden = f.capacity.disabled = !body;
        $("#estimate").textContent =
          t(
            "No max test needed. Enter 0 if unsure. Estimated load on both hands in a standard push-up",
          ) +
          " · " +
          Math.round(0.64 * p.mass) +
          " " +
          p.unit +
          ".";
      } else if (n === 2) {
        $("#focusNote").textContent = {
          glutes: t(
            "Bridges or hip thrusts come first on key leg days. You’ll still train your upper body.",
          ),
          upper: t(
            "Start upper or full-body sessions with pressing and pulling. Leg work stays in the plan.",
          ),
          core: t(
            "Train trunk stability alongside full-body strength. Core work cannot guarantee fat loss around your waist.",
          ),
          balanced: t(
            "A mix of presses, pulls, knee and hip movements across the week.",
          ),
        }[f.focus.value];
      } else if (n === 3) {
        const days = +f.days.value;
        $("#weekView").innerHTML =
          ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
            .map(
              (d) =>
                `<span class="${schedule[days].some((v) => v.startsWith(d)) ? "hot" : ""}">${dayName(d, true)}</span>`,
            )
            .join("") +
          `<small>${t(days === 4 ? "Upper / lower split" : "Full body")} · ${schedule[days].map((d) => dayName(d, true)).join(" / ")}</small>`;
        if (!teen)
          $("#budget").textContent =
            (f.recovery.value === "tired"
              ? t("Lower volume, up to two sets per exercise.") + " "
              : "") +
            t("Maximum exercises per workout") +
            " · " +
            { 30: 5, 45: 6, 60: 7 }[f.minutes.value] +
            ". " +
            t("Times are estimates. Keep full rest breaks.");
      } else
        $("#next span").textContent = t(
          f.mode.value === "custom" ? "Set up routine" : "Build my plan",
        );
    }
    function collect() {
      const data = new FormData(form);
      if (n === 0 && f.gender.value !== p.gender) pinned = false;
      if (n === 2 && f.focus.value !== p.focus) pinned = true;
      for (const [key, value] of data)
        if (Object.hasOwn(p, key))
          p[key] =
            ["age", "mass", "capacity", "days", "minutes"].includes(key) &&
            value !== ""
              ? +value
              : value;
      if (!pinned) p.focus = focusFor(p.gender);
      if (n === 1) p.days = Math.min(p.days, maxDays(p));
      if (n === 4) {
        manual = f.mode.value === "custom";
        start = (+f.week.value - 1) * p.days + +f.session.value;
      }
    }
    if (n === 0)
      f.unit.onchange = () => {
        if (f.mass.value)
          f.mass.value = (
            f.mass.valueAsNumber *
            (f.unit.value === "lb" ? 2.20462 : 1 / 2.20462)
          ).toFixed(1);
        if (routines)
          for (const m of routines.flat())
            if (m.load != null)
              m.load = +(
                m.load * (f.unit.value === "lb" ? 2.20462 : 1 / 2.20462)
              ).toFixed(1);
        refresh();
      };
    form.oninput = refresh;
    $("#back").onclick = () => {
      if (!index) return dialog.close();
      collect();
      page(steps[index - 1]);
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      collect();
      if (lastDays !== p.days) {
        start = 0;
        lastDays = p.days;
      }
      if (currentTrack !== p.track) {
        routines = null;
        currentTrack = p.track;
      }
      if (index < steps.length - 1) return page(steps[index + 1]);
      if (manual && !teen) {
        day = 0;
        return editor();
      }
      finish(null);
    };
    refresh();
    topOfDialog();
  }
  function editor() {
    const options = availableMoves(p.track).sort((a, b) =>
      t(exercises[a][0]).localeCompare(t(exercises[b][0]), locale),
    );
    const defaults = buildPlan({ ...p, custom: null });
    routines = defaults.workouts.map(
      (session, i) =>
        routines?.[i] ||
        session.moves.map((m) => ({
          id: m.id,
          count: m.count,
          reps: parseInt(m.reps),
          load: null,
        })),
    );
    const list = routines[day];
    content.innerHTML =
      mast(
        dayName(schedule[p.days][day]),
        p.track,
        `${t("My routine")} &nbsp; / &nbsp; ${day + 1} / ${p.days}`,
      ) +
      `<form class="wizard routine"><p>${t("Match your existing session, up to seven movements. Use reps per side for unilateral lifts and seconds for holds. Last load is optional and for reference only. Count both dumbbells.")}</p>
       <div id="lifts"></div>
       <button type="button" id="add" class="secondary">+ ${t("Add movement")}</button>
       <div class="controls"><button class="secondary" id="back" type="button">${t("Back")}</button>
       <button class="cta">${day === p.days - 1 ? t("Use my plan") : t("Next day")}${arrow}</button></div></form>`;
    const form = $("form");
    function row(m) {
      const el = document.createElement("div");
      el.className = "lift";
      el.innerHTML = `<select aria-label="${attrText("Movement")}">${options.map((id) => `<option value="${id}" ${id === m.id ? "selected" : ""}>${t(exercises[id][0])}</option>`).join("")}</select>
       <button type="button" aria-label="${attrText("Remove movement")}">×</button>
       <label>${t("Sets")}<input required type="number" inputmode="numeric" min="1" max="4" value="${m.count}"></label>
       <label><span>${t("Reps")}</span><input required type="number" inputmode="numeric" min="4" value="${m.reps}"></label>
       <label>${t("Last load")} · ${p.unit}<input type="number" inputmode="decimal" step="any" min="0" max="2500" placeholder="—" value="${m.load ?? ""}"></label>`;
      const [sets, reps, load] = el.querySelectorAll("input");
      const sel = $("select", el);
      function sync() {
        const timed = ["plank", "sidePlank"].includes(sel.value);
        $("span", el).textContent = t(timed ? "Seconds" : "Reps");
        reps.max = timed ? 90 : 30;
        Object.assign(m, {
          id: sel.value,
          count: +sets.value,
          reps: +reps.value,
          load: load.value === "" ? null : +load.value,
        });
      }
      el.oninput = sync;
      sync();
      $("button", el).onclick = () => {
        list.splice(list.indexOf(m), 1);
        el.remove();
        update();
      };
      $("#lifts").append(el);
      return sel;
    }
    function update() {
      $("#add").hidden = list.length >= 7;
      for (const btn of form.querySelectorAll(".lift button"))
        btn.disabled = list.length === 1;
    }
    list.forEach(row);
    update();
    $("#add").onclick = () => {
      const move = {
        id: options.find((id) => !list.some((m) => m.id === id)),
        count: 2,
        reps: 10,
        load: null,
      };
      list.push(move);
      row(move).focus();
      update();
    };
    $("#back").onclick = () => {
      if (day) {
        day--;
        editor();
      } else page(4);
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      if (day < p.days - 1) {
        day++;
        editor();
      } else finish(routines);
    };
    topOfDialog();
  }
  async function finish(custom) {
    const state = {
      p: {
        ...p,
        capacity: p.age >= 18 && p.track === "Bodyweight" ? p.capacity || 0 : 0,
        custom,
      },
      step: p.age < 18 && !(previous?.p.age < 18) ? 0 : start,
      action: null,
      log: p.age < 18 ? [] : previous?.log?.slice(0, start) || [],
    };
    if (!validState(state)) {
      page(0);
      $("#ageNote").textContent = t(
        "Check your entries. Use only valid weights, sets and reps.",
      );
      return;
    }
    if (!reducedMotion.matches) {
      content.innerHTML =
        mast(t("Your 4-week plan"), p.track, t("Training block")) +
        `<div role="status" class="assembling">${claw}${t("Building your plan")}</div>`;
      const splash = $(".assembling");
      await wait(720);
      if (!splash.isConnected || !dialog.open) return;
    }
    showPlan(state, false);
  }
  page(0);
}

function sessionPlan(state) {
  const plan = buildPlan(state.p);
  const session = plan.workouts[state.step % plan.days];
  if (state.action && state.step < plan.days * 4) {
    session.adjustment = t(changes[state.action]);
    session.moves.forEach((move, i) => {
      if (state.action === "rest") move.rest += 30;
      if (
        state.action === "recover" ||
        (state.action === "short" && i >= session.moves.length - 2)
      )
        move.count = Math.max(1, move.count - 1);
    });
  }
  return plan;
}
function previousLift(state, id) {
  return state.log
    ?.slice(0, state.step)
    .reverse()
    .find((m) => m?.id === id);
}
function logged(m) {
  return [
    t(exercises[m.id][0]),
    m.reps === null
      ? ""
      : m.reps +
        (["sidePlank", "plank"].includes(m.id) ? " s" : " " + t("Reps")),
    m.load === null ? "" : m.load + " " + m.unit,
    t({ easy: "Easy", hard: "Hard", steady: "On target" }[m.effort]),
  ]
    .filter(Boolean)
    .join(" · ");
}
function showPlan(state, saved) {
  const { p, step, action } = state;
  const plan = sessionPlan(state);
  const { days, workouts, teen, goal, focus, progress } = plan;
  const complete = step === 4 * days;
  const week = Math.floor(step / days) + 1,
    current = step % days;
  const next = workouts[current];
  const sessions = workouts
    .map(
      ({ day, name, moves, adjustment }, i) => `
    <section class="session ${i === current && !complete ? "active" : ""}" id="day${i}"><h3>${workoutName(name)}<span>${dayName(day)}</span></h3>
    ${adjustment ? `<p class="hint">${t("This week")} · ${adjustment}</p>` : ""}
    ${moves
      .map(
        (m) => `<details>
      <summary><div>${t(m.title)}<small>${t("Rest")} ${m.rest}s${m.load != null ? " · " + t("Last load") + " " + m.load + " " + p.unit : ""}</small></div><span>${m.count} × ${repText(m.reps)}</span></summary>
      <p>${t(m.cue)}</p></details>`,
      )
      .join("")}</section>`,
    )
    .join("");
  const first = next.moves[0],
    last = previousLift(state, first.id);
  const progressTitle = complete
    ? t("Block complete")
    : `${t("Week")} ${week} · ${dayName(next.day)}`;
  content.innerHTML =
    mast(progressTitle, p.track, `${t(p.track)} / ${dayCount(days)}`) +
    `<div id="result">
   <p class="profile">${t(goals[goal])} · ${t(teen ? "Youth" : focusNames[focus])} · ${t(plan.custom ? "My routine" : levels[p.level])}</p>
   <div class="tracker">
     <div class="bars">${Array.from({ length: days * 4 }, (_, i) => `<i class="${i < step ? "hot" : i === step ? "now" : ""}"></i>`).join("")}</div>
     <p>${complete ? t("Four weeks done. Review your log before starting another block.") : `${t("Next up")} · ${workoutName(next.name)} · ${t("Exercises")} ${next.moves.length}<br>${t(progress[week - 1])}`}</p>
     ${
       teen || complete
         ? ""
         : `
       ${last ? `<p>${t("Last time")} · ${logged(last)}</p>` : ""}
       <details class="journal"><summary>${t("Log this workout")}</summary>
         <p>${t(first.title)} · ${t("Final set. Optional. Select “Mark complete” to record it.")}</p>
         <div class="startAt">
         <label>${["sidePlank", "plank"].includes(first.id) ? t("Seconds") : t("Clean reps")}<input type="number" id="loggedReps" inputmode="numeric" min="0" max="1000"></label>
         <label>${t("Load")} (${p.unit})<input type="number" id="loggedLoad" inputmode="decimal" step="any" min="0" max="2500"></label>
         </div>
         <select id="loggedEffort" aria-label="${attrText("Session difficulty")}"><option value="">${t("How did this session feel?")}</option><option value="easy">${t("Easy")}</option><option value="steady">${t("On target")}</option><option value="hard">${t("Hard")}</option></select>
       </details>`
     }
     <div class="tools">
     ${!complete ? `<button id="jump">${t("View session")} ↓</button><button id="done">${t("Mark complete")} ✓</button>` : `<button id="restart">${t("Repeat block")}</button>`}
     ${step ? `<button id="undo">${t("Go back one")}</button>` : ""}</div>
   </div>
   <div class="row"><button class="secondary" id="save">${saved ? t("Saved") + " ✓" : t("Save on device")}</button><button class="cta" id="print">${t("Download PDF")}</button></div>
   <small id="pdfError" role="alert"></small>
   <div class="tools"><button id="edit">${t("Edit plan")}</button><button id="remove" ${saved ? "" : "hidden"}>${t("Delete save")}</button></div>
   <p id="status" role="status">${saved ? t("Changes to progress sync on this browser.") : t("Save to resume later. Includes your answers and progress on this browser only.")}</p>
   ${
     teen || complete
       ? ""
       : `<details class="coach"><summary>${claw}${t("AI session review")}</summary>
     <p>${t("How did your last similar session feel?")} · ${dayName(next.day)} / ${t("Week")} ${week}</p>
     <select id="effort" aria-label="${attrText("Last session effort")}">
     <option value="hard">${t("Too hard · missed reps")}</option>
     <option value="steady" selected>${t("On target · 2–3 reps left")}</option>
     <option value="easy">${t("Too easy · 4+ reps left")}</option></select>
     <p>${t("Qwen uses your goal, focus, experience, equipment, week, time, recovery, effort, session structure and whether you met the first lift’s minimum. Your body data and loads stay here.")}</p>
     <button class="secondary" id="ask">${t("Review this session")}</button>
     <p role="status" id="answer"></p><button class="secondary" id="apply" hidden>${t("Apply to this session")}</button>
     </details>${action ? `<button id="resetAI">${t("Undo AI adjustment")}</button>` : ""}`
   }
   <div class="guidance"><p>${teen ? t("Qualified adult supervision required. Use light or no resistance. Avoid heavy attempts and failure.") : plan.custom ? t("Your own sets and targets override generated volume. Review them with a coach if unsure.") : p.track === "Bodyweight" ? `${t("Clean push-ups")} · ${p.capacity}. ${t("Raise your hands on a stable support if you need an easier angle.")}` : `${t("Choose loads by effort. For relative strength, divide the weight lifted by your body weight at the same reps.")} (${p.mass} ${p.unit})`}</p>
   ${p.age >= 65 ? `<p>${t("Use stable supports and take extra recovery days as needed.")}</p>` : ""}
   <p>${t("Warm up for 5–10 minutes. Rest longer if needed. Stop for pain or loss of control.")} ${teen ? "" : t("Leave 2–3 clean reps in reserve.")}</p></div>
   <p>${t("Rest on unlisted days. Tap any movement for form cues.")}</p>
   ${sessions}
   ${state.log?.some(Boolean) ? `<details class="journal"><summary>${t("Training log")}</summary>${state.log.map((m, i) => (m ? `<p>${t("Session")} ${i + 1} · ${logged(m)}</p>` : "")).join("")}</details>` : ""}
   <h3>${t("Weekly progression")}</h3>
   ${progress.map((text, i) => `<p class="week"><b>${t("Week")} ${i + 1}</b>${t(text)}</p>`).join("")}
   <p>${t("Seek individual guidance for injuries, medical conditions or pregnancy.")}</p></div>`;
  function storeState() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      syncResume();
      return true;
    } catch {
      return false;
    }
  }
  function change(step, action = null) {
    if (step < state.step && state.log) state.log.length = step;
    Object.assign(state, { step, action });
    const ok = !saved || storeState();
    showPlan(state, saved && ok);
    if (!ok)
      $("#status").textContent = t(
        "Could not update this save. Keep this tab open and download a PDF.",
      );
  }
  $("#save").onclick = () => {
    if (saved) return;
    if (readSave() && !confirm(t("Replace the plan saved in this browser?")))
      return;
    if (storeState()) showPlan(state, true);
    else
      $("#status").textContent = t(
        "Storage unavailable. Download a PDF to keep your plan.",
      );
  };
  $("#save").disabled = saved;
  $("#remove").onclick = () => {
    if (!confirm(t("Delete the saved plan and progress from this browser?")))
      return;
    try {
      localStorage.removeItem(storageKey);
      syncResume();
      showPlan(state, false);
    } catch {
      $("#status").textContent = t("Could not delete this save.");
    }
  };
  $("#edit").onclick = () =>
    showBuilder(p.track === "Gym" ? "Gym" : "Home", state);
  if ($("#undo")) $("#undo").onclick = () => change(step - 1);
  if (complete) $("#restart").onclick = () => change(0);
  else {
    $("#jump").onclick = () =>
      $("#day" + current).scrollIntoView({ block: "start" });
    $("#done").onclick = () => {
      if (!teen) {
        const reps = $("#loggedReps"),
          load = $("#loggedLoad"),
          effort = $("#loggedEffort").value;
        if (!reps.checkValidity() || !load.checkValidity()) {
          $(".journal").open = true;
          if (reps.reportValidity()) load.reportValidity();
          return;
        }
        if (reps.value || load.value || effort) {
          state.log ??= [];
          state.log[step] = {
            id: first.id,
            reps: reps.value === "" ? null : +reps.value,
            load: load.value === "" ? null : +load.value,
            effort,
            unit: p.unit,
          };
        }
      }
      change(step + 1);
    };
    if (!teen) setupReview(state, change);
  }
  const download = $("#print"),
    error = $("#pdfError");
  download.onclick = async () => {
    download.disabled = true;
    download.innerHTML = waiting("Saving");
    error.textContent = "";
    const pause = wait(reducedMotion.matches ? 0 : 520);
    try {
      await loadPdfLibrary();
      await downloadPlan(plan);
    } catch {
      error.textContent = t(
        "Could not create PDF. Check your connection and try again.",
      );
    } finally {
      await pause;
      download.textContent = t("Download PDF");
      download.disabled = false;
    }
  };
  topOfDialog();
}
function setupReview(state, change) {
  const { p, step } = state;
  const ask = $("#ask"),
    effort = $("#effort"),
    answer = $("#answer"),
    apply = $("#apply");
  const session = buildPlan(p).workouts[step % p.days];
  const moves = session.moves;
  const last = previousLift(state, moves[0].id);
  if (last?.effort) effort.value = last.effort;
  const baseline = parseInt(moves[0].reps);
  const performance =
    last?.reps == null ? "unknown" : last.reps < baseline ? "below" : "met";
  const total = (list) => list.reduce((sum, m) => sum + m.count, 0);
  if ($("#resetAI")) $("#resetAI").onclick = () => change(step);
  effort.onchange = () => {
    answer.textContent = "";
    apply.hidden = true;
  };
  ask.onclick = async () => {
    ask.disabled = effort.disabled = true;
    apply.hidden = true;
    answer.innerHTML = waiting("Reviewing your workout…");
    const body = {
      performance,
      goal: p.goal,
      focus: p.focus,
      level: p.level,
      equipment: p.track,
      effort: effort.value,
      recovery: p.recovery,
      week: 1 + Math.floor(step / p.days),
      minutes: p.minutes,
      first: groupOf(moves[0].id),
      sets: total(moves),
      tail: moves.slice(-2).some((m) => m.count > 1),
      timed: ["sidePlank", "plank"].includes(moves[0].id),
    };
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(78000),
      });
      if (!res.ok) throw Error();
      const { action, tip } = await res.json();
      if (!Object.hasOwn(changes, action)) throw Error();
      const proposed = sessionPlan({ ...state, action }).workouts[
        step % p.days
      ];
      const diff =
        total(proposed.moves) !== total(moves)
          ? `${total(moves)} → ${total(proposed.moves)} ${t("Sets")}. `
          : action === "rest"
            ? `${t("First exercise")} · ${t("Rest")} ${moves[0].rest}s → ${moves[0].rest + 30}s. `
            : "";
      answer.textContent =
        dayName(session.day) +
        " · " +
        diff +
        (locale === "en" ? tip : t(changes[action]));
      apply.hidden = action === state.action;
      answer.scrollIntoView({ block: "center" });
      apply.onclick = () => change(step, action);
    } catch {
      answer.textContent = t(
        "Coach unavailable. Your plan is unchanged. Try again shortly.",
      );
    } finally {
      ask.disabled = effort.disabled = false;
    }
  };
}
for (const button of document.querySelectorAll(".place"))
  button.onclick = () => showBuilder(button.dataset.place);
const sample = document.querySelector("#sampleProfile");
if (sample) {
  const profile = JSON.parse(sample.textContent);
  const pdf = document.querySelector("#samplePDF");
  const error = document.querySelector("#sampleError");
  pdf.onclick = async () => {
    pdf.disabled = true;
    error.textContent = "";
    pdf.innerHTML = waiting("Saving");
    try {
      await loadPdfLibrary();
      await downloadPlan(buildPlan(profile));
    } catch {
      error.textContent = t(
        "Could not create PDF. Check your connection and try again.",
      );
    } finally {
      pdf.textContent = t("Download PDF");
      pdf.disabled = false;
    }
  };
  document.querySelector("#adapt").onclick = () => {
    const { track, days, minutes, goal } = profile;
    showBuilder(track === "Gym" ? "Gym" : "Home", null, {
      track,
      days,
      minutes,
      goal,
    });
  };
}
