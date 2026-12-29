const dialog = document.querySelector("dialog");
const content = document.querySelector("#content");
const opening = document.querySelector(".opening");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const claw = '<span class="mark" aria-hidden="true"></span>';
const waiting = (label) =>
  `<span class="waiting" role="status">${claw}${t(label)}</span>`;

// Static sample weeks and the interactive planner share the same on-demand player.
// No MP4 is fetched until a user opens a movement.
function stopDemos(except) {
  for (const player of document.querySelectorAll(".movement video"))
    if (player !== except && !player.paused) player.pause();
}
dialog.addEventListener("close", () => stopDemos());
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopDemos();
});
function attachDemo(row) {
  const id = row.dataset.form;
  const block = document.createElement("div");
  block.className = "demo";
  block.innerHTML = `
    <video loop muted playsinline preload="metadata" width="640" height="400"
      aria-label="${attrText(exercises[id][0])}" poster="/form/${id}.webp?v=12"></video>
    <div class="transport" dir="ltr">
      <button type="button" class="toggleDemo" aria-label="${attrText("Play")}"></button>
      <input type="range" min="0" max="1000" step="1" value="0" aria-label="${attrText("Playback position")}">
      <button type="button" class="rate" data-speed="0.5" aria-pressed="false" aria-label="${attrText("Playback speed")} 0.5×">0.5×</button>
      <button type="button" class="rate" data-speed="1" aria-pressed="true" aria-label="${attrText("Playback speed")} 1×">1×</button>
    </div>`;
  row.querySelector("summary, .standalone").after(block);
  const player = block.querySelector("video"),
    toggle = block.querySelector(".toggleDemo"),
    position = block.querySelector("input"),
    speeds = block.querySelectorAll(".rate");
  player.muted = true;
  const update = () => {
    toggle.setAttribute("aria-label", t(player.paused ? "Play" : "Pause"));
    block.classList.toggle("running", !player.paused);
  };
  player.onplay = () => {
    stopDemos(player);
    update();
  };
  player.onpause = update;
  player.ontimeupdate = () => {
    if (player.duration)
      position.value = (1000 * player.currentTime) / player.duration;
  };
  position.oninput = () => {
    if (player.duration)
      player.currentTime = (Number(position.value) * player.duration) / 1000;
  };
  toggle.onclick = player.onclick = () => {
    if (player.paused) player.play().catch(update);
    else player.pause();
  };
  for (const button of speeds)
    button.onclick = () => {
      player.playbackRate = Number(button.dataset.speed);
      for (const b of speeds)
        b.setAttribute("aria-pressed", String(b === button));
    };
  player.onerror = () => {
    const message = document.createElement("p");
    message.textContent = t("Video unavailable");
    block.replaceChildren(message);
  };
  player.src = "/form/" + id + ".mp4?v=12";
  return player;
}
document.addEventListener(
  "toggle",
  (event) => {
    const row = event.target;
    if (
      !row.matches?.("details.movement") ||
      !Object.hasOwn(exercises, row.dataset.form)
    )
      return;
    let player = row.querySelector("video");
    if (!row.open) {
      player?.pause();
      return;
    }
    stopDemos();
    if (!row.querySelector(".demo")) player = attachDemo(row);
    if (!reducedMotion.matches && !document.hidden)
      player?.play().catch(() => {});
  },
  true,
);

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
  wait(1200),
]).then(() => opening.classList.add("ready"));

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
function validLift(m) {
  return (
    !!m &&
    typeof m.id === "string" &&
    Object.hasOwn(exercises, m.id) &&
    ["kg", "lb"].includes(m.unit) &&
    ["easy", "steady", "hard", ""].includes(m.effort) &&
    (m.load === null || isNumber(m.load, 0, 2500)) &&
    (m.reps === null || integer(m.reps, 0, 1000))
  );
}
function validState({ p, step, action, log = [] }) {
  if (
    !Array.isArray(log) ||
    log.length > 16 ||
    log.some(
      (m) =>
        m !== null &&
        (!validLift(m) ||
          (m.others !== undefined &&
            (!Array.isArray(m.others) ||
              m.others.length > 6 ||
              !m.others.every(
                (other) => validLift(other) && other.others === undefined,
              )))),
    )
  )
    return false;
  if (
    !p ||
    !integer(p.age, 13, 120) ||
    !(p.bodyVersion == null || [1, 2, 3, 4, 5].includes(p.bodyVersion)) ||
    !(p.catalog == null || p.catalog === 250) ||
    !(p.weekdays == null || (p.bodyVersion === 5 && validWeek(p.weekdays,p.days))) ||
    !(p.intensity == null || ["standard", "hardcore"].includes(p.intensity)) ||
    !(
      p.emphasis == null ||
      p.emphasis === "all" ||
      Object.hasOwn(emphasisOptions[p.focus] || {}, p.emphasis)
    ) ||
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
    !(p.pullups == null || integer(p.pullups, 0, 1000)) ||
    !(
      p.swaps == null ||
      (typeof p.swaps === "object" &&
        !Array.isArray(p.swaps) &&
        Object.entries(p.swaps).every(
          ([k, v]) =>
            /^[0-3]-[0-6]$/.test(k) &&
            typeof v === "string" &&
            Object.hasOwn(exercises, v),
        ))
    ) ||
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
              availableMoves(p.track, p).includes(m.id) &&
              integer(m.count, 1, 4) &&
              integer(m.reps, 4, holds.has(m.id) ? 90 : 30) &&
              (m.load === null || isNumber(m.load, 0, 2500)),
          ),
      ))
  );
}
// New plans only inherit this browser's archive when the user chooses
// to replace the save. Editing and repeating an existing block keep its history.
const newHistory = new WeakSet();
let temporaryHistory;
function replaceSaveQuestion() {
  if (memberSync.user)
    return t("Replace your account plan? Your history is kept.");
  return (
    t("Replace the plan saved in this browser?") +
    "\n\n" +
    t("Your workout history stays in this browser.")
  );
}
function readSave() {
  try {
    return readPlanText(memberSync.read());
  } catch {
    return null;
  }
}
function readPlanText(raw) {
  try {
    const saved = JSON.parse(raw);
    if (validState(saved)) {
      // Existing in-progress plans retain their original exercises until rebuilt.
      saved.p.bodyVersion ??= 1;
      if (
        saved.live &&
        !liveSession.valid(
          saved.live,
          saved,
          sessionPlan(saved).workouts[saved.step % saved.p.days],
        )
      )
        delete saved.live;
      return progressData.prepare(saved);
    }
  } catch {}
  return null;
}
function showNextSession(saved) {
  const hero=resume.closest(".front");
  if(!hero || document.body.classList.contains("guide"))return;
  hero.querySelector(".nextSession")?.remove();
  const active=saved && saved.step<saved.p.days*4;
  hero.classList.toggle("hasSession",!!active);
  if(!active){hero.classList.remove("resuming");return;}
  const {p,step,live}=saved, current=step%p.days;
  const workout=sessionPlan(saved).workouts[current];
  const today=workout.day.startsWith(["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date().getDay()]);
  const entry=workout.moves[live?.move] || workout.moves[0];
  const done=live?.entries.length||0, total=workout.moves.reduce((n,m)=>n+m.count,0);
  const card=document.createElement("section");
  card.className="nextSession";
  card.innerHTML=`<div class="nsHead"><small>${t(live?"Resume workout":today?"Today":"Next workout")}</small>
    <span>${t("Week")} <bdi>${1+Math.floor(step/p.days)}/4</bdi> · ${dayName(workout.day)}</span></div>
    <h2>${workoutName(workout.name)}</h2>
    <div class="nsLine"><img src="/form/${entry.id}.webp?v=12" width="112" height="70" alt="">
      <div><strong>${live?.complete?t("Workout complete"):t(entry.title)}</strong>
      <span>${live?t("Sets completed")+" <bdi>"+done+"/"+total+"</bdi>":t("Exercises")+" "+workout.moves.length+" · "+total+" "+t("Sets")}${!live && workout.estimatedMinutes?" · ~"+workout.estimatedMinutes+" "+t("min"):""}</span></div></div>
    <progress aria-label="${attrText(live?"Sets completed":"Your 4-week plan")}" value="${live?done:step}" max="${live?total:p.days*4}"></progress>
    <button type="button">${t(live?.complete?"Training log":live?"Resume workout":"Start workout")}</button>`;
  card.querySelector("button").onclick=()=>{
    const state=readSave();
    if(!state || state.step!==step || dialog.open)return syncResume();
    window.obmCount?.("homeResume");
    const restoring=!!state.live;
    showPlan(state,true);
    if(!restoring)$("#startLive")?.click();
  };
  resume.parentElement.before(card);
  resume.textContent=t(live?"Training log":"Your 4-week plan");
  hero.classList.toggle("resuming",!!live);
}
function syncResume() {
  const saved = readSave();
  window.dispatchEvent(new CustomEvent("obm:plan", { detail: saved }));
  if (!resume) return;
  resume.hidden = !saved;
  if (saved)
    resume.textContent =
      saved.step === saved.p.days * 4
        ? t("Review finished block")
        : t(saved.live ? "Resume workout" : "Resume") +
          " · " +
          t("Week") +
          " " +
          (1 + Math.floor(saved.step / saved.p.days)) +
          " / " +
          dayName(trainingWeek(saved.p)[saved.step % saved.p.days]);
  showNextSession(saved);
}
syncResume();
if (resume)
  resume.onclick = () => {
    const state = readSave();
    if (state) showPlan(state, true);
    else syncResume();
  };
window.addEventListener("storage", (event) => {
  if (event.key === memberSync.key() || event.key === null)
    temporaryHistory = null;
  syncResume();
});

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
function priorityName(plan) {
  const group = emphasisOptions[plan.focus] || {};
  return plan.emphasis && plan.emphasis !== "all" && group[plan.emphasis]
    ? t(group[plan.emphasis])
    : t(focusNames[plan.focus]);
}
function prioritySummary(plan) {
  const total = focusedSets(plan.workouts);
  const hard = plan.intensity === "hardcore";
  if (plan.custom || plan.teen || (!total && !hard)) return "";
  const counts = plan.workouts.map((w) => focusedSets([w]));
  return `<div class="prioritySummary">
     <div class="priorityHead">${hard ? `<strong class="hardTag">Hardcore</strong>` : ""}
     <b>${priorityName(plan)}</b>
     ${total ? `<small>${t("Direct sets per week")} <strong>${total}</strong></small>` : ""}</div>
     ${total ? `<div class="setDays">${plan.workouts.map((w, i) => `<div><span>${dayName(w.day, true)}</span><b>${counts[i]}</b><progress max="${Math.max(...counts)}" value="${counts[i]}" aria-label="${dayName(w.day)}"></progress></div>`).join("")}</div>` : ""}
  </div>`;
}
function loadPrompt(m, last, state, current) {
  if (
    !current ||
    !last?.load ||
    !adaptive(state.p) ||
    availableMoves("Bodyweight").includes(m.id) ||
    m.id === "pullup"
  )
    return "";
  const reduce =
    last.effort === "hard" ||
    (last.reps !== null && last.reps < repBounds(m).low) ||
    state.action === "recover";
  const suggestion = reduce
    ? t("Try a lighter load.")
    : t("Use your last load if comfortable.");
  const mass =
    last.unit === state.p.unit
      ? last.load
      : Math.round(
          last.load * (last.unit === "kg" ? 2.20462 : 1 / 2.20462) * 10,
        ) / 10;
  return `<small class="fromLog">${t("Last load")} · <bdi>${mass} ${state.p.unit}</bdi> · ${suggestion}</small>`;
}

function dayVolumes(workouts) {
  return (
    t("Sets") +
    " · " +
    workouts
      .map(
        (w) =>
          dayName(w.day, true) + " " + w.moves.reduce((n, m) => n + m.count, 0),
      )
      .join(" / ")
  );
}
function showBuilder(place, previous, preset = {}) {
  let p = previous
    ? structuredClone(previous.p)
    : {
        catalog: 250,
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
  if (p.bodyVersion !== 5) p.swaps = {};
  p.catalog = 250;
  p.bodyVersion = 5;
  p.emphasis ??= priorityFor(p);
  p.intensity ??= "standard";
  p.pullups ??= 0;
  let manual = !!p.custom,
    start = previous?.step ?? 0;
  let pinned = !!previous || !!preset.focus;
  let routines = p.custom;
  let currentTrack = p.track;

  let lastDays = p.days;
  let day = 0;
  function page(n) {
    window.obmCount?.("step"+n);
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
        <p class="lockNote">${t(memberSync.user ? "Account sync" : "Age, weight and gender stay on this device.")}</p>`;
    }
    if (n === 1) {
      body = `${choice("track", "Equipment", { Bodyweight: "Bodyweight", Dumbbells: "Dumbbells", Gym: "Gym" }, p.track)}
      ${choice("level", "Training history", levels, p.level, descriptions)}
      <div id="capacityBox"><label>${t("Clean floor push-ups in one set")}<input type="number" name="capacity" inputmode="numeric" placeholder="${attrText("Recent estimate")}" min="0" max="1000" value="${p.capacity}" required></label><small id="estimate"></small></div>
      <div id="barBox" hidden><label>${t("Clean pull-ups on a fixed bar")}<input type="number" name="pullups" inputmode="numeric" min="0" max="1000" placeholder="—" value="${p.pullups || ""}"></label><small class="hint">${t("Optional. Leave blank without a bar. Pull-ups start at 6 clean reps.")}</small></div>`;
    }
    if (n === 2) {
      body = `${choice("goal", "Main goal", { muscle: "Build muscle", strength: "Strength", endurance: "Endurance" }, p.goal)}
     ${choice("focus", "What comes first?", focusNames, p.focus, { balanced: "Train all areas", glutes: "Hip extension & squats", upper: "Presses & pulls", core: "Crunches and stability" })}
     <div id="priorityChoice"></div>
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
     <div id="intensityChoice">
       ${choice("intensity", "Training intensity", { standard: "Standard", hardcore: "Hardcore" }, p.intensity)}
       <p class="hint" id="intensityNote"></p>
     </div>
     <div id="priorityPreview" aria-live="polite"></div>
     <p id="budget" class="hint"></p>`
     }`;
    }
    if (n === 4) {
      body = `<div class="ticket"><b>${t(goals[p.goal])} · ${priorityName(p)}${isHardcore({ ...p, custom: null }) ? " · Hardcore" : ""}</b><div>${t(p.track)} / ${dayCount(p.days)} / ${p.minutes} ${t("min")} / ${t(levels[p.level])}</div></div>
     ${choice("mode", "Where do we start?", { new: "Build from scratch", custom: "Bring my routine" }, manual ? "custom" : "new", { new: "Use your answers to choose movements.", custom: "Enter your lifts, sets, reps and previous weights." })}
     <div class="startAt"><label>${t("Starting week")}<select name="week">${[1, 2, 3, 4].map((w) => `<option value="${w}" ${w === Math.floor(start / p.days) + 1 ? "selected" : ""}>${t("Week")} ${w}</option>`).join("")}</select></label>
     <label>${t("Next workout")}<select name="session">${trainingWeek(p).map((d, i) => `<option value="${i}" ${i === start % p.days ? "selected" : ""}>${dayName(d)}</option>`).join("")}</select></label></div>
     <p class="hint">${t(memberSync.user ? "Account sync" : "Already lifting? Match the next session in your current four-week block. You can save it on this device after building.")}</p>`;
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
        $("#barBox").hidden = f.pullups.disabled = !askPullups({
          ...p,
          level: f.level.value,
          track: f.track.value,
        });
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
        const selected = f.focus.value;
        const box = $("#priorityChoice");
        if (box.dataset.active !== selected) {
          box.dataset.active = selected;
          box.innerHTML =
            selected === "balanced"
              ? ""
              : choice(
                  "emphasis",
                  "Choose your priority",
                  emphasisOptions[selected],
                  priorityFor({ ...p, focus: selected }),
                );
        }
        $("#focusNote").textContent = {
          glutes: t(
            "Bridges or hip thrusts come first on key leg days. You’ll still train your upper body.",
          ),
          upper: t(
            "Start upper or full-body sessions with pressing and pulling. Leg work stays in the plan.",
          ),
          core:
            t(
              "Combine controlled crunches with stability work. If you need to avoid spinal flexion, choose the option without crunches.",
            ) +
            " " +
            t(
              "Train trunk stability alongside full-body strength. Core work cannot guarantee fat loss around your waist.",
            ),
          balanced: t(
            "A mix of presses, pulls, knee and hip movements across the week.",
          ),
        }[f.focus.value];
        if (selected === "core" && f.emphasis.value === "stable")
          $("#focusNote").textContent = t(
            "Train trunk stability alongside full-body strength. Core work cannot guarantee fat loss around your waist.",
          );
        if (selected === "glutes" && f.emphasis.value === "legs")
          $("#focusNote").textContent = t(
            "A mix of presses, pulls, knee and hip movements across the week.",
          );
      } else if (n === 3) {
        const days = +f.days.value;
        $("#weekView").innerHTML =
          ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
            .map(
              (d) =>
                `<span class="${trainingWeek(p,days).some((v) => v.startsWith(d)) ? "hot" : ""}">${dayName(d, true)}</span>`,
            )
            .join("") +
          `<small>${t(days === 4 ? p.focus === "upper" ? "Upper body" : "Upper / lower split" : "Full body")} · ${trainingWeek(p,days).map((d) => dayName(d, true)).join(" / ")}</small>`;
        if (!teen) {
          const minutes = Number(f.minutes.value),
            recovery = f.recovery.value;
          const allowed = mayTrainHard({ ...p, recovery });
          const radio = form.querySelector('input[value="hardcore"]');
          radio.disabled = !allowed;
          if (!allowed) f.intensity.value = "standard";
          const intensity = f.intensity.value;
          $("#intensityNote").textContent = allowed
            ? intensity === "hardcore"
              ? t(
                  "More demanding variations or extra sets for your priority. Keep two clean reps in reserve.",
                )
              : t("Leave 2–3 clean reps in reserve.")
            : "18–64 · " +
              t(
                "For experienced adults who feel recovered. Start with standard training if you are new, returning or tired.",
              );
          const projected = buildPlan({
            ...p,
            days,
            minutes,
            recovery,
            intensity,
            custom: null,
          });
          const preview = projected.workouts;
          $("#priorityPreview").innerHTML = prioritySummary(projected);
          $("#budget").textContent =
            (recovery === "tired"
              ? t("Lower volume, up to two sets per exercise.") + " "
              : minutes === 30
                ? t("Short session. Main movements come first.") + " "
                : "") +
            dayVolumes(preview) +
            ". " +
            t("Times are estimates. Keep full rest breaks.");
        }
      } else
        $("#next span").textContent = t(
          f.mode.value === "custom" ? "Set up routine" : "Build my plan",
        );
    }
    function collect() {
      const data = new FormData(form);
      if (n === 0 && f.gender.value !== p.gender && !preset.focus)
        pinned = false;
      if (n === 2 && f.focus.value !== p.focus) pinned = true;
      for (const [key, value] of data)
        if (Object.hasOwn(p, key))
          p[key] =
            ["age", "mass", "capacity", "days", "minutes"].includes(key) &&
            value !== ""
              ? +value
              : value;
      if (n === 2 && p.focus === "balanced") p.emphasis = "all";
      if (n === 1) p.pullups = askPullups(p) ? Number(f.pullups.value) : 0;
      if (
        previous &&
        [
          "track",
          "level",
          "days",
          "focus",
          "emphasis",
          "intensity",
          "recovery",
          "age",
          "goal",
          "capacity",
          "pullups",
          "minutes",
        ].some((k) => p[k] !== previous.p[k])
      )
        p.swaps = {};
      if (!pinned) p.focus = focusFor(p.gender);
      p.emphasis = priorityFor(p);
      if (!mayTrainHard(p)) p.intensity = "standard";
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
    const options = availableMoves(p.track, p).sort((a, b) =>
      t(exercises[a][0]).localeCompare(t(exercises[b][0]), locale),
    );
    const groups = {
      "Core & waist": [],
      Chest: [],
      "Back muscles": [],
      Shoulders: [],
      Arms: [],
      Glutes: [],
      Legs: [],
    };
    for (const id of options) {
      const region = groupOf(id);
      const group = movementVariants[id]
        ? {
            quad: "Legs",
            calf: "Legs",
            ham: "Legs",
            biceps: "Arms",
            triceps: "Arms",
            hips: "Glutes",
            core: "Core & waist",
            chest: "Chest",
            back: "Back muscles",
            shoulders: "Shoulders",
          }[library.info[id].primary]
        : region === "core"
          ? "Core & waist"
          : (pool4.shoulder.includes(id) && id !== "proneY") || id === "dbShrug"
            ? "Shoulders"
            : pool4.curl.includes(id) || pool4.triceps.includes(id)
              ? "Arms"
              : region === "hips"
                ? "Glutes"
                : region === "legs"
                  ? "Legs"
                  : pool4.press.includes(id) || pool4.fly.includes(id)
                    ? "Chest"
                    : "Back muscles";
      groups[group].push(id);
    }
    const defaults = buildPlan({ ...p, custom: null });
    routines = defaults.workouts.map(
      (session, i) =>
        (routines?.[i]?.every((m) => options.includes(m.id)) && routines[i]) ||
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
        dayName(trainingWeek(p)[day]),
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
      el.innerHTML = `<select aria-label="${attrText("Movement")}">${Object.entries(
        groups,
      )
        .map(([label, ids]) =>
          ids.length
            ? `<optgroup label="${attrText(label)}">${ids.map((id) => `<option value="${id}" ${id === m.id ? "selected" : ""}>${t(exercises[id][0])}</option>`).join("")}</optgroup>`
            : "",
        )
        .join("")}</select>
       <button type="button" aria-label="${attrText("Remove movement")}">×</button>
       <label>${t("Sets")}<input required type="number" inputmode="numeric" min="1" max="4" value="${m.count}"></label>
       <label><span>${t("Reps")}</span><input required type="number" inputmode="numeric" min="4" value="${m.reps}"></label>
       <label>${t("Last load")} · ${p.unit}<input type="number" inputmode="decimal" step="any" min="0" max="2500" placeholder="—" value="${m.load ?? ""}"></label>`;
      const [sets, reps, load] = el.querySelectorAll("input");
      const sel = $("select", el);
      function sync() {
        const timed = holds.has(sel.value);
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
    if (!validWeek(p.weekdays,p.days)) delete p.weekdays;
    const state = {
      p: {
        ...p,
        capacity: p.age >= 18 && p.track === "Bodyweight" ? p.capacity || 0 : 0,
        custom,
      },
      step: p.age < 18 && !(previous?.p.age < 18) ? 0 : start,
      action: null,
      log: p.age < 18 ? [] : previous?.log?.slice(0, start) || [],
      archive: previous?.archive?.slice() || [],
      workoutIds: previous?.workoutIds?.slice(0, start) || [],
    };
    if (!previous || newHistory.has(previous)) newHistory.add(state);
    state.workoutIds.length = state.step;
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
    const generated = showPlan(state, false);
    if(preset===checkedPreset)window.obmCount?.("testPlan");
    window.obmCount?.("plan","anyPlan","track."+p.track,"goal."+p.goal,"level."+p.level,
      ...(state.p.custom?["custom"]:[]),...(generated?.intensity==="hardcore"?["hardcore"]:[]));
    if (memberSync.user) $("#save").click();
  }
  page(0);
}

function sessionPlan(state, legacyRest = false) {
  const plan = buildPlan(state.p, legacyRest);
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
    // Preserve the requested longer rests. Trim accessory sets from the end
    // if necessary, showing the revised total before accepting the review.
    if (state.action === "rest" && adaptive(state.p)) {
      for (const floor of [2, 1]) {
        for (const m of session.moves.slice().reverse()) {
          while (
            m.count > floor &&
            duration(session.moves) > state.p.minutes * 60
          )
            m.count--;
        }
      }
    }
  }
  if (adaptive(state.p))
    session.estimatedMinutes = Math.ceil(duration(session.moves) / 60);
  // An in-flight workout is tied to its exact rest prescription. Only fall
  // back if the entire older snapshot passes validation, including the timer.
  if (
    !legacyRest &&
    state.live &&
    !liveSession.valid(state.live, state, session)
  ) {
    const old = sessionPlan(state, true);
    if (
      liveSession.valid(state.live, state, old.workouts[state.step % old.days])
    )
      return old;
  }
  return plan;
}
function entriesFor(entry) {
  return entry ? [entry, ...(entry.others || [])] : [];
}
function liftHistory(state, id) {
  const current = (state.log || [])
    .slice(0, state.step)
    .reverse()
    .flatMap(entriesFor)
    .filter((m) => m.id === id);
  if (state.p.bodyVersion !== 5 || !adaptive(state.p) || !state.archive?.length || typeof trainingAdvice === "undefined") return current;
  const today = progressData.today();
  return trainingAdvice.history(trainingAdvice.dated(state,today),id,today);
}
function previousLift(state, id) {
  return liftHistory(state, id)[0];
}
function inputRow(m, i, p) {
  const suffix = i || "";
  const unit = repBounds(m).timed ? "Seconds" : "Clean reps";
  return `<div class="recordMove" data-lift="${m.id}">
    <div class="liftHeading"><b>${t(m.title)}</b><small>${m.count} × ${repText(m.reps)}</small></div>
    <div class="startAt">
    <label>${t(unit)}<input type="number" id="loggedReps${suffix}" inputmode="numeric" min="0" max="1000"></label>
    <label>${t("Load")} (${p.unit})<input type="number" id="loggedLoad${suffix}" inputmode="decimal" step="any" min="0" max="2500"></label>
    </div>
    <select id="loggedEffort${suffix}" aria-label="${attrText(m.title)} · ${attrText("Set difficulty")}">
      <option value="">${t("Set difficulty")}</option><option value="easy">${t("Easy")}</option>
      <option value="steady">${t("On target")}</option><option value="hard">${t("Hard")}</option>
    </select>
  </div>`;
}
function recordSession(state) {
  const entries = [];
  for (const field of content.querySelectorAll(".recordMove")) {
    const [reps, load] = field.querySelectorAll("input"),
      effort = field.querySelector("select").value;
    for (const input of [reps, load]) {
      if (input.checkValidity()) continue;
      $("#record").open = true;
      input.reportValidity();
      return false;
    }
    if (reps.value || load.value || effort)
      entries.push({
        id: field.dataset.lift,
        reps: reps.value === "" ? null : Number(reps.value),
        load: load.value === "" ? null : Number(load.value),
        unit: state.p.unit,
        effort,
      });
  }
  if (entries.length) {
    state.log ??= [];
    const [first, ...others] = entries;
    state.log[state.step] = { ...first, others };
  }
  return true;
}
// Carry unsaved input through swaps and AI changes, matching the lift rather
// than a position that may now contain a different exercise.
function captureInputs() {
  const fields = [...content.querySelectorAll(".recordMove")];
  const open = $("#record")?.open;
  const date = $("#workoutDate")?.value;
  const values = fields.map((field) => [
    field.dataset.lift,
    [...field.querySelectorAll("input,select")].map((input) => input.value),
  ]);
  return () => {
    if ($("#record")) $("#record").open = !!open;
    if (date && $("#workoutDate")) $("#workoutDate").value = date;
    for (const field of content.querySelectorAll(".recordMove")) {
      const n = values.findIndex(([id]) => id === field.dataset.lift);
      if (n === -1) continue;
      const [, saved] = values.splice(n, 1)[0];
      field.querySelectorAll("input,select").forEach((input, i) => {
        input.value = saved[i];
      });
    }
  };
}
function movementRow(state, m, i, j, current, complete) {
  const history = liftHistory(state, m.id),
    last = history[0];
  const target =
    !complete &&
    i === current &&
    nextTarget(
      m,
      history,
      state.p,
      j === 0
        ? state.action
        : state.action === "progress"
          ? null
          : state.action,
    );
  const tip =
    target &&
    {
      ease: "Reduce resistance or use an easier variation.",
      load: "At the top twice? Add the smallest load increment and restart low.",
      variation: "At the top twice? Use a harder variation and restart low.",
    }[target.kind];
  const targetLine = target
    ? `<small class="target">${t("Next target")} · ${target.value} ${repBounds(m).timed ? "s" : t("Reps")}${unilateral.has(m.id) ? " / " + t("Per side") : ""}</small>`
    : "";
  return `<details class="movement${m.priority ? " priorityMove" : ""}" data-form="${m.id}">
    <summary><i class="demoStill" aria-hidden="true"><img loading="lazy" decoding="async" width="256" height="160" alt="" src="/form/${m.id}.webp?v=12"></i>
    <div>${t(m.title)}<small>${t("Rest")} ${m.rest}s${m.load != null ? " · " + t("Last load") + " " + m.load + " " + state.p.unit : ""}</small>${targetLine}${target?.kind === "load" ? "" : loadPrompt(m, last, state, i === current && !complete)}</div>
    <span>${m.count} × ${repText(m.reps)}</span></summary>
    ${formGuide(m.id,m.cue)}${library.facts(m.id)}
    ${!complete ? simplerPreview(m,true) : ""}
    ${last ? `<p class="previous">${t("Last time")} · ${logged(last)}</p>` : ""}
    ${tip ? `<p class="recommend">${t(tip)}</p>` : ""}
    ${!complete && m.alternatives?.length ? `<label class="swap">${t("Swap exercise")}<select data-swap="${i}-${j}">${[m.id, ...m.alternatives].map((id) => `<option value="${id}">${t(exercises[id][0])} · ${levelLabel(id)}</option>`).join("")}</select></label>` : ""}
  </details>`;
}
function logged(m) {
  return [
    t(exercises[m.id][0]),
    m.reps === null ? "" : m.reps + (holds.has(m.id) ? " s" : " " + t("Reps")),
    m.load === null ? "" : m.load + " " + m.unit,
    t({ easy: "Easy", hard: "Hard", steady: "On target" }[m.effort]),
  ]
    .filter(Boolean)
    .join(" · ");
}
let cancelReview;
dialog.addEventListener("close", () => { if (!dialog.open) cancelReview?.(); });
function showPlan(state, saved) {
  cancelReview?.();
  if (!Array.isArray(state.archive)) progressData.prepare(state);
  if (saved) temporaryHistory = null;
  else if (state.archive.length || temporaryHistory === state)
    temporaryHistory = state;
  const { p, step, action } = state;
  const plan = sessionPlan(state);
  const { days, workouts, teen, goal, focus, progress } = plan;
  const complete = step === 4 * days;
  const week = Math.floor(step / days) + 1,
    current = step % days;
  const next = workouts[current];
  const sessions = workouts
    .map(
      ({ day, name, moves, adjustment, estimatedMinutes }, i) => `
    <section class="session ${i === current && !complete ? "active" : ""}" id="day${i}"><h3>${workoutName(name)}<span>${dayName(day)}</span></h3>
    ${adjustment ? `<p class="hint">${t("This week")} · ${adjustment}</p>` : ""}
    ${estimatedMinutes ? `<div class="duration"><bdi>~${estimatedMinutes} ${t("min")}</bdi> · ${moves.reduce((sum, m) => sum + m.count, 0)} ${t("Sets")} · ${t("Exercises")} ${moves.length}</div>` : ""}
    ${moves.map((m, j) => movementRow(state, m, i, j, current, complete)).join("")}</section>`,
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
   <div class="planPanel">
   <p class="profile">${t(goals[goal])} · ${t(teen ? "Youth" : focusNames[focus])} · ${t(plan.custom ? "My routine" : levels[p.level])}</p>
   <section class="obmRecap" id="obmRecap" hidden></section>
   <div class="tracker">
     <div class="bars">${Array.from({ length: days * 4 }, (_, i) => `<i class="${i < step ? "hot" : i === step ? "now" : ""}"></i>`).join("")}</div>
     <p>${complete ? t("Four weeks done. Review your log before starting another block.") : `<span class="planNext">${t("Next up")}</span><strong class="planName">${workoutName(next.name)}</strong><span class="planStats">${next.estimatedMinutes ? `<bdi>~${next.estimatedMinutes} ${t("min")}</bdi> · ` : ""}${t("Exercises")} ${next.moves.length}</span>${t(progress[week - 1])}`}</p>
     ${complete ? "" : `<button id="startLive" class="liveMain"><span aria-hidden="true" class="lvPlay"></span>${t("Start workout")}</button>`}
     ${
       teen || complete
         ? ""
         : `
       ${last ? `<p>${t("Last time")} · ${logged(last)}</p>` : ""}
       <details class="journal" id="record"><summary>${t("Log this workout")}</summary>
         <p>${t("Final set. Optional. Select “Mark complete” to record it.")}</p>
         <label class="pgDateLabel">${t("Workout date")}<input type="date" id="workoutDate" min="1900-01-01" value="${progressData.today()}" max="${progressData.today()}"></label>
         ${next.moves.map((m, i) => inputRow(m, i, p)).join("")}
       </details>`
     }
     <div class="tools">
     ${!complete ? `<button id="jump">${t("View session")}</button><button id="done">${t("Mark complete")}</button>` : `<button id="restart">${t("Repeat block")}</button>`}
     ${step ? `<button id="undo">${t("Go back one")}</button>` : ""}</div>
   </div>
   <div class="planActions">
   <button type="button" id="planProgress" aria-haspopup="dialog"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4v16h18M7 14l4-5 4 3 6-8"/></svg><span>${t("Progress")}</span><small>${t("Workout calendar")} · ${t("Charts")} · ${t("Overview")}</small></button>
   <details class="musclePanel" id="weekMap"><summary>${claw}${t("Weekly muscle map")}</summary><p>${t("Planned sets by primary muscle.")}</p><div class="mapStage"></div><div class="mapList" aria-live="polite"></div></details>
   <div class="row"><button class="secondary" id="save">${saved ? t("Saved") : t(memberSync.user ? "Save to account" : "Save on device")}</button><button class="cta" id="print">${t("Download PDF")}</button></div>
   <small id="pdfError" role="alert"></small>
   <div class="tools"><button id="edit">${t("Edit plan")}</button><button id="remove" ${saved ? "" : "hidden"}>${t("Delete save")}</button></div>
   <button type="button" id="planMember" class="mbInline"></button>
   ${saved && !complete ? '<button type="button" id="planAlerts" class="mbInline">' + t("Workout reminders") + "</button>" : ""}
   <p id="status" role="status">${memberSync.user ? (saved ? t("Account sync") : t("Start without saving")) : saved ? t("Changes to progress sync on this browser.") : t("Save to resume later. Includes your answers and progress on this browser only.")}</p>
   ${
     teen || complete
       ? ""
       : `<details class="coach"><summary>${claw}${t("AI session review")}</summary>
     <p>${t("How did your last similar session feel?")} · ${dayName(next.day)} / ${t("Week")} ${week}</p>
     <select id="effort" aria-label="${attrText("Last session effort")}">
     <option value="hard">${t("Too hard · missed reps")}</option>
     <option value="steady" selected>${t("On target · 2–3 reps left")}</option>
     <option value="easy">${t("Too easy · 4+ reps left")}</option></select>
     <p>${memberSync.user ? t("AI session review") + " · " + t("Session difficulty") : t("Qwen uses your goal, focus, experience, equipment, week, time, recovery, effort, session structure and whether you met the first lift’s minimum. Your body data and loads stay here.")}</p>
     <button class="secondary" id="ask">${t("Review this session")}</button>
     <p role="status" id="answer"></p>
     <div id="reviewControls" hidden><button type="button" id="reviewCancel">${solo.cancel}</button><button type="button" id="reviewStart" hidden>${solo.continueAI}</button></div><button class="secondary" id="apply" hidden>${t("Apply to this session")}</button>
     </details>${action ? `<button id="resetAI">${t("Undo AI adjustment")}</button>` : ""}`
   }
   </div>
   ${prioritySummary(plan)}
   ${p.bodyVersion===5 && adaptive(p) && plan.focus==="upper" ? '<p class="hint">'+t("One lower body exercise per session. Pressing and pulling alternate on a four-day schedule.")+'</p>' : ''}
   </div>
   <div class="planSchedule">
   <div class="guidance">${plan.intensity === "hardcore" ? `<p>${t("More demanding variations or extra sets for your priority. Keep two clean reps in reserve.")}</p>` : ""}${!teen && !plan.custom && p.track !== "Bodyweight" ? `<p>${t("Start light and pick a load that leaves two or three clean reps in reserve.")}</p>` : ""}<p>${teen ? t("Qualified adult supervision required. Use light or no resistance. Avoid heavy attempts and failure.") : plan.custom ? t("Your own sets and targets override generated volume. Review them with a coach if unsure.") : p.track === "Bodyweight" ? `${t("Clean push-ups")} · ${p.capacity}. ${t("Raise your hands on a stable support if you need an easier angle.")}` : `${t("Choose loads by effort. For relative strength, divide the weight lifted by your body weight at the same reps.")} (${p.mass} ${p.unit})`}</p>
   ${askPullups(p) && !plan.custom ? `<p>${p.minutes} ${t("min")} · ${t(recoveryNames[p.recovery])} · ${dayVolumes(workouts)}<br>${p.recovery === "tired" ? t("Lower volume, up to two sets per exercise.") : p.minutes === 30 ? t("Short session. Main movements come first.") : ""} ${hasBar(p) ? t("Pull-up") + " · " + p.pullups : t("Back exercises on the floor offer limited resistance. For more load, use a fixed bar or dumbbells.")}</p>` : ""}
   ${p.age >= 65 ? `<p>${t("Use stable supports and take extra recovery days as needed.")}</p>` : ""}
   <p>${t("Warm up for 5–10 minutes. Rest longer if needed. Stop for pain or loss of control.")} ${teen ? "" : t("Leave 2–3 clean reps in reserve.")}</p></div>
   <p>${t("Rest on unlisted days. Tap any movement for form cues.")}</p>
   ${sessions}
   ${state.log?.some(Boolean) ? `<details class="journal"><summary>${t("Training log")}</summary>${state.log.map((m, i) => (m ? `<p><b>${t("Session")} ${i + 1}</b><br>${entriesFor(m).map(logged).join("<br>")}</p>${workoutReport(m, state.archive.find((event) => event.id === state.workoutIds?.[i])?.energy)}` : "")).join("")}</details>` : ""}
   <h3>${t("Weekly progression")}</h3>
   ${progress.map((text, i) => `<p class="week"><b>${t("Week")} ${i + 1}</b>${t(text)}</p>`).join("")}
   <p>${t("Seek individual guidance for injuries, medical conditions or pregnancy.")}</p></div></div>`;
  const latestId = state.workoutIds?.[step - 1];
  const recent =
    latestId && state.archive.find((event) => event.id === latestId);
  if (
    recent &&
    !state.live &&
    workoutEnergy.supported(p) &&
    (recent.energy || recent.elapsed > 240 * 60 || recent.elapsed === 0)
  ) {
    mountRecap($("#obmRecap"), recent, state, (update) => {
      if (!saved) return;
      // Apply the energy correction to the latest save without replacing a
      // newer timer, calendar change or workout written in another tab.
      try {
        const current = readSave();
        const entry = current?.archive.find((e) => e.id === recent.id);
        if (
          !entry ||
          current.p.mass !== p.mass ||
          current.p.unit !== p.unit ||
          current.p.age !== p.age ||
          entry.elapsed !== recent.elapsed ||
          JSON.stringify(entry.energy) !== JSON.stringify(recent.energy)
        )
          return "Your saved workout changed. Reopen the plan.";
        entry.energy = update.energy;
        entry.elapsed = update.elapsed;
        memberSync.write(current);
      } catch {
        return "Could not update this save. Keep this tab open and download a PDF.";
      }
    });
  }
  const link = $("#planMember");
  link.textContent = memberSync.user
    ? t("Dashboard") + " · @" + memberSync.user.name
    : t("Create account") + " · " + t("Account sync");
  link.onclick = () => members.open(saved ? null : state);
  if ($("#planAlerts")) $("#planAlerts").onclick = () => workoutAlerts.open();
  library.week($("#weekMap"), plan, p.gender);
  $("#planProgress").onclick = () => {
    stopDemos();
    showProgress(state, saved, !saved ? () => $("#save").click() : null);
  };
  function storeState() {
    const archive = state.archive;
    try {
      if (newHistory.has(state)) {
        const past = readSave()?.archive || [];
        state.archive = past.concat(archive);
      }
      memberSync.write(state);
      newHistory.delete(state);
      temporaryHistory = null;
      syncResume();
      return true;
    } catch {
      state.archive = archive;
      return false;
    }
  }
  function change(step, action = null) {
    const restore = step === state.step ? captureInputs() : null;
    if (step < state.step && state.log) state.log.length = step;
    Object.assign(state, { step, action });
    const ok = !saved || storeState();
    showPlan(state, saved && ok);
    restore?.();
    if (!ok)
      $("#status").textContent = t(
        "Could not update this save. Keep this tab open and download a PDF.",
      );
  }
  for (const select of content.querySelectorAll("[data-swap]")) {
    const easier = select.closest(".movement").querySelector("[data-easier]");
    if(easier) easier.onclick = () => {
      select.value=easier.dataset.easier;
      select.dispatchEvent(new Event("change"));
    };
    select.onchange = () => {
      const key = select.dataset.swap;
      const [day, slot] = key.split("-").map(Number);
      if (!workouts[day].moves[slot].alternatives.includes(select.value))
        return;
      const swaps = { ...p.swaps };
      delete swaps[key];
      const original = buildPlan({ ...p, swaps }).workouts[day].moves[slot];
      if (original?.id !== select.value) swaps[key] = select.value;
      p.swaps = swaps;
      change(step, day === current ? null : action);
      const updated = $('[data-swap="' + key + '"]')?.closest("details");
      if (updated) updated.open = true;
      (updated || $("#day" + day)).scrollIntoView({ block: "center" });
    };
  }
  $("#save").onclick = () => {
    if (saved) return;
    if (readSave() && !confirm(replaceSaveQuestion())) return;
    if (storeState()) {
      const restore = captureInputs();
      showPlan(state, true);
      restore();
    } else
      $("#status").textContent = t(
        "Storage unavailable. Download a PDF to keep your plan.",
      );
  };
  $("#save").disabled = saved;
  $("#remove").onclick = () => {
    if (
      !confirm(
        t(
          memberSync.user
            ? "Delete the plan and workout history on all devices?"
            : "Delete the saved plan and progress from this browser?",
        ) +
          (state.archive.length
            ? "\n\n" +
              t("Deleting this save also removes your workout history.")
            : ""),
      )
    )
      return;
    try {
      memberSync.write(null);
      state.archive = [];
      state.log = [];
      state.workoutIds = [];
      temporaryHistory = null;
      syncResume();
      showPlan(state, false);
    } catch {
      $("#status").textContent = t("Could not delete this save.");
    }
  };
  $("#edit").onclick = () =>
    showBuilder(p.track === "Gym" ? "Gym" : "Home", state);
  if ($("#undo"))
    $("#undo").onclick = () => {
      progressData.undo(state, step - 1);
      change(step - 1);
    };
  if (complete)
    $("#restart").onclick = () => {
      state.workoutIds = [];
      change(0);
    };
  else {
    $("#startLive").onclick = () => {
      cancelReview?.();
      const restore = captureInputs();
      mountWorkout(state, next, saved, storeState, (stored, history) => {
        if (history) {
          if (!teen) {
            state.log ??= [];
            state.log[step] = history;
          }
          progressData.record(
            state,
            next,
            true,
            progressData.today(new Date(state.live.finishedAt)),
          );
          window.obmCount?.("finish","anyFinish");
          state.step++;
          state.action = null;
        }
        delete state.live;
        const ok = !stored || storeState();
        showPlan(state, stored && ok);
        if (!history) restore();
        if (!ok)
          $("#status").textContent = t(
            "Could not update this save. Keep this tab open and download a PDF.",
          );
      });
    };
    if (state.live) {
      $("#startLive").click();
      return;
    }
    $("#jump").onclick = () =>
      $("#day" + current).scrollIntoView({ block: "start" });
    $("#done").onclick = () => {
      const date = $("#workoutDate");
      if (date) {
        date.max = progressData.today();
        if (
          !date.checkValidity() ||
          (date.value && !progressData.isDate(date.value))
        ) {
          $("#record").open = true;
          date.reportValidity();
          return;
        }
      }
      if (!teen && !recordSession(state)) return;
      progressData.record(
        state,
        next,
        false,
        (date && date.value !== date.defaultValue && date.value) ||
          progressData.today(),
      );
      window.obmCount?.("manual","anyFinish");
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
      window.obmCount?.("pdf");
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
  return plan;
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
    const controller = new AbortController();
    const controls = $("#reviewControls"), start = $("#reviewStart");
    controls.hidden=false;
    start.hidden=true;
    const active = () => cancelReview===cancel && ask.isConnected && dialog.open;
    const timers = [];
    function finish() {
      timers.forEach(clearTimeout);
      if(cancelReview!==cancel) return;
      controls.hidden=true;
      ask.disabled=effort.disabled=false;
      cancelReview=null;
    }
    function cancel(reason=solo.cancelled) {
      if(cancelReview!==cancel) return;
      controller.abort();
      answer.textContent=reason;
      finish();
    }
    cancelReview=cancel;
    $("#reviewCancel").onclick=()=>cancel();
    start.onclick=()=>{cancel();$("#startLive").click();};
    timers.push(
      setTimeout(()=>{if(active()) answer.textContent=solo.wait;},5000),
      setTimeout(()=>{if(active()){answer.textContent=solo.slowAI;start.hidden=false;}},15000),
      setTimeout(()=>cancel(solo.timeout+" "+solo.same),78000)
    );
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
      timed: holds.has(moves[0].id),
    };
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if(!active()) return;
      if(!res.ok) {
        const reason = res.status === 429 ? solo.quota
          : [408, 504].includes(res.status) ? solo.timeout : solo.busy;
        answer.textContent = reason + " " + solo.same;
        return;
      }
      const { action, tip } = await res.json();
      if(!active()) return;
      if (!Object.hasOwn(changes, action)) throw Error();
      const proposed = sessionPlan({ ...state, action }).workouts[
        step % p.days
      ];
      const diff =
        (total(proposed.moves) !== total(moves)
          ? `${total(moves)} → ${total(proposed.moves)} ${t("Sets")}. `
          : "") +
        (action === "rest"
          ? `${t("First exercise")} · ${t("Rest")} ${moves[0].rest}s → ${moves[0].rest + 30}s. `
          : "");
      answer.textContent =
        dayName(session.day) +
        " · " +
        diff +
        (locale === "en" ? tip : t(changes[action]));
      apply.hidden = action === state.action;
      answer.scrollIntoView({ block: "center" });
      apply.onclick = () => change(step, action);
    } catch(error) {
      if(active()) answer.textContent=(error instanceof TypeError ? solo.offline : solo.busy)+" "+solo.same;
    } finally {
      finish();
    }
  };
}
function guidePreset() {
  try {
    const [region, when] = JSON.parse(
      sessionStorage.getItem("obm.target") || "[]",
    );
    sessionStorage.removeItem("obm.target");
    if (location.hash !== "#training" || !(Date.now() - when < 180000))
      return {};
    if (region === "core") return { focus: "core", emphasis: "mixed" };
    if (["hips", "ham", "quad", "calf"].includes(region))
      return { focus: "glutes", emphasis: region === "hips" ? "hips" : "legs" };
    if (["chest", "back", "shoulders", "biceps", "triceps"].includes(region))
      return {
        focus: "upper",
        emphasis: ["biceps", "triceps"].includes(region) ? "arms" : region,
      };
  } catch {}
  return {};
}
const targetFromGuide = guidePreset();
let checkedPreset;
try {
  const check=JSON.parse(sessionStorage.getItem("obm.check"));
  sessionStorage.removeItem("obm.check");
  if(location.hash==="#training" && check && Date.now()>=check.at && Date.now()-check.at<180000 &&
     Object.hasOwn(levels,check.level) && ["Gym","Bodyweight","Dumbbells"].includes(check.track) &&
     (check.capacity==="" || integer(check.capacity,0,1000))){
    const {level,track,capacity}=check;
    window.addEventListener("DOMContentLoaded",()=>memberReady.then(()=>{
      if(dialog.open)return;
      window.obmCount?.("testBuilder");
      checkedPreset={...targetFromGuide,level,track,capacity};
      showBuilder(track==="Gym"?"Gym":"Home",null,checkedPreset);
    }),{once:true});
  }
}catch{}
for (const button of document.querySelectorAll(".place"))
  button.onclick = () =>
    memberReady.then(() =>
      showBuilder(button.dataset.place, null, targetFromGuide),
    );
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
      window.obmCount?.("pdf");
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
    const { track, days, minutes, goal, focus } = profile;
    showBuilder(track === "Gym" ? "Gym" : "Home", null, {
      track,
      days,
      minutes,
      goal,
      ...(["core", "glutes","upper"].includes(focus) ? { focus } : {}),
    });
  };
}

// Links in exported sheets open a single illustration, even without a saved plan.
function openFormLink() {
  const match = /^#form-([a-zA-Z]+)$/.exec(location.hash);
  if (!match || !Object.hasOwn(exercises, match[1])) {
    if (dialog.open && $("#formLink")) dialog.close();
    return;
  }
  if (dialog.open && !$("#formLink")) return;
  const id = match[1],
    [name, cue] = exercises[id];
  stopDemos();
  content.innerHTML =
    mast(
      t(name),
      availableMoves("Bodyweight").includes(id) ? "Home" : "Gym",
      t("Exercise and technique"),
    ) +
    `<section id="formLink" class="movement" data-form="${id}"><div class="standalone"></div>${formGuide(id,cue)}${simplerPreview({id},false)}${library.facts(id)}</section>`;
  const path = JSON.parse(
    document.getElementById("exercisePaths")?.textContent || "{}",
  )[id];
  if (path) {
    const more = document.createElement("a");
    more.href = path;
    more.className = "videoLink";
    more.textContent = t("Exercise and technique") + " · " + t(name);
    $("#formLink").append(more);
  }
  window.obmFavorites?.detail($("#formLink .standalone"), id, t(name));
  topOfDialog();
  const player = attachDemo($("#formLink"));
  if (!reducedMotion.matches && !document.hidden) player.play().catch(() => {});
}
dialog.addEventListener("close", () => {
  if ($("#formLink") && location.hash.startsWith("#form-"))
    history.replaceState(null, "", location.pathname + location.search);
});
window.addEventListener("hashchange", openFormLink);
libraryRoot?.addEventListener("click", (e) => {
  const link = e.target.closest("a");
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  history.pushState(null, "", link.hash);
  openFormLink();
});
openFormLink();
