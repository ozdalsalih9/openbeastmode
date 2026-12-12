const dialog = document.querySelector("dialog");
const content = document.querySelector("#content");
const menu = document.querySelector(".menu");
const links = document.querySelector("nav");

const opening = document.querySelector(".opening");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const claw = '<span class="mark" aria-hidden="true"></span>';
const waiting = (label) =>
  `<span class="waiting" role="status">${claw}${label}</span>`;

const artwork = [...document.querySelectorAll(".art, h1 img")];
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
      script.src = "pdf-lib.min.js";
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

function choices(title, name, values) {
  return `<fieldset><legend>${title}</legend><div class="choices">
    ${values.map((value, index) => `<label><input type="radio" name="${name}" value="${value}" ${index ? "" : "checked"}><span>${value}</span></label>`).join("")}
  </div></fieldset>`;
}

function showBuilder(place) {
  content.innerHTML = `
    <div class="mast" data-place="${place}">
    <div class="eyebrow">${claw}${place} training</div>
    <h2 id="title">Build your plan</h2></div>
    <form autocomplete="off">
      ${place === "Home" ? choices("Available equipment", "track", ["Bodyweight", "Dumbbells"]) : ""}
      <label id="goalLabel">What’s your main goal?
        <select name="goal" required>
          <option value="">Choose your goal</option>
          <option value="muscle">Build muscle</option>
          <option value="strength">Get stronger</option>
          <option value="endurance">Improve muscular endurance</option>
        </select>
      </label>
      <div class="pair">
        <label>Age<input type="number" inputmode="numeric" name="age" min="13" max="120" placeholder="Years" required></label>
        <div><label for="mass">Body weight</label><div class="weight">
        <input id="mass" name="mass" inputmode="decimal" type="number" step="any" placeholder="Weight" required>
        <select name="unit" aria-label="Weight unit"><option>kg</option><option>lb</option></select>
        </div></div>
      </div>
      <label id="history">Training history
        <select name="level" required>
          <option value="">Choose your experience</option>
          <option value="New">Beginner · less than 6 months</option>
          <option value="Returning">Returning after a long break</option>
          <option value="Regular">Intermediate · 6 to 23 months</option>
          <option value="Advanced">Advanced · 2+ years</option>
        </select>
      </label>
      <small id="ageHint">Ages 13–17 need a qualified adult coach. Under 13? Ask a youth coach for a personal assessment.</small>
      <label id="capacity">Clean floor push-ups in one set
        <input name="capacity" type="number" min="0" max="1000" inputmode="numeric" placeholder="Recent estimate, e.g. 30">
        <small>Unsure? Enter 0. No max test needed.</small>
      </label>
      <small id="load"></small>
      ${choices("Training days per week", "days", [2, 3, 4])}
      <small id="reason"></small>
      <button class="cta">Create my plan <img src="arrow-right.svg" alt=""></button>
      <button type="button" id="switch">Switch to ${place === "Home" ? "gym" : "home"} training</button>
    </form><div id="result" hidden></div>`;
  const form = content.querySelector("form");
  const fields = form.elements;
  const result = content.querySelector("#result");
  const heading = content.querySelector("h2");
  const load = content.querySelector("#load");
  const reason = content.querySelector("#reason");
  function update() {
    const age = fields.age.valueAsNumber;
    const teen = age < 18;
    const novice = ["New", "Returning"].includes(fields.level.value);
    const maxDays = teen ? 2 : novice ? 3 : 4;
    for (const radio of fields.days) {
      radio.parentElement.hidden = Number(radio.value) > maxDays;
      if (radio.checked && radio.parentElement.hidden) fields.days.value = "2";
    }
    reason.textContent = teen
      ? "Two supervised technique days for teens."
      : novice
        ? "Start with two or three nonconsecutive days."
        : Number(fields.days.value) === 4
          ? "Upper/lower split with three recovery days."
          : "Full-body sessions with rest days in between.";
    const pounds = fields.unit.value === "lb";
    fields.mass.min = pounds ? 33 : 15;
    fields.mass.max = pounds ? 1103 : 500;
    const mass = fields.mass.valueAsNumber;
    const body =
      place === "Home" && fields.track.value === "Bodyweight" && !teen;
    content.querySelector("#ageHint").hidden = !teen;
    fields.goal.disabled = teen;
    content.querySelector("#goalLabel").hidden = teen;
    fields.capacity.required = body;
    fields.capacity.disabled = !body;
    content.querySelector("#capacity").hidden = !body;
    const max = fields.capacity.valueAsNumber;
    const valid =
      body && fields.capacity.validity.valid && fields.mass.validity.valid;
    const estimate = Math.round(mass * 0.64);
    load.hidden = teen || !fields.mass.validity.valid;
    load.textContent = "";
    if (!load.hidden) {
      load.textContent = body
        ? `A standard push-up at ${mass} ${fields.unit.value} puts roughly ${estimate} ${fields.unit.value} through both hands.`
        : "Use your weight as a reference for tracking relative strength. Select loads by effort.";
      if (valid && fields.goal.value) {
        const [id] = pushPrescription(max, fields.goal.value);
        load.textContent += " Starting variation: " + exercises[id][0] + ".";
      }
    }
  }
  form.oninput = update;
  fields.unit.onchange = () => {
    if (fields.mass.value) {
      fields.mass.value = (
        fields.mass.valueAsNumber *
        (fields.unit.value === "lb" ? 2.20462 : 1 / 2.20462)
      ).toFixed(1);
    }
    update();
  };
  update();
  content.querySelector("#switch").onclick = () =>
    showBuilder(place === "Home" ? "Gym" : "Home");
  function focusTop() {
    dialog.scrollTop = 0;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    const profile = {
      age: fields.age.valueAsNumber,
      track: place === "Gym" ? "Gym" : fields.track.value,
      level: fields.level.value,
      days: Number(fields.days.value),
      goal: fields.goal.value,
      capacity: fields.capacity.valueAsNumber || 0,
      mass: fields.mass.valueAsNumber,
      unit: fields.unit.value,
    };
    heading.textContent = "Your 4-week plan";
    form.hidden = true;
    const plan = buildPlan(profile);
    if (!reducedMotion.matches) {
      const splash = document.createElement("div");
      splash.className = "assembling";
      splash.setAttribute("role", "status");
      splash.innerHTML = claw + "Building your plan";
      result.before(splash);
      focusTop();
      await wait(720);
      splash.remove();
      if (!dialog.open || !result.isConnected) return;
    }
    result.hidden = false;
    result.innerHTML = renderPlan(plan, profile);
    if (!plan.teen) setupCoach(result, plan);
    const download = result.querySelector("#print");
    download.onclick = async () => {
      download.disabled = true;
      download.innerHTML = waiting("Saving");
      result.querySelector("#pdfError").textContent = "";
      const animation = wait(reducedMotion.matches ? 0 : 520);
      try {
        await loadPdfLibrary();
        await downloadPlan(plan);
      } catch (error) {
        result.querySelector("#pdfError").textContent =
          "Could not create PDF. Check your connection and try again.";
        console.error(error);
      } finally {
        await animation;
        download.textContent = "Download PDF";
        download.disabled = false;
      }
    };
    result.querySelector("#edit").onclick = () => {
      form.hidden = false;
      result.hidden = true;
      heading.textContent = "Build your plan";
      focusTop();
    };
    focusTop();
  };
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function renderPlan(plan, profile) {
  const { workouts, teen, track, level, goal, progress } = plan;
  const sessions = workouts
    .map(
      ({ day, name, moves }) => `
    <section class="session"><h3>${name}<span>${day}</span></h3>
    ${moves
      .map(
        (move) => `<details>
      <summary><div>${move.title}<small>Rest ${move.rest}s</small></div><span>${move.count} × ${move.reps}</span></summary>
      <p>${move.cue}</p></details>`,
      )
      .join("")}</section>`,
    )
    .join("");
  const context =
    track === "Bodyweight"
      ? `Push-up baseline · ${profile.capacity ? profile.capacity + (profile.capacity === 1 ? " clean rep" : " clean reps") : "No reps reported"}. Too tough? Raise your hands or reduce the side shift. Too easy? Slow down or shift more weight to one side.`
      : `Choose weights by effort. To compare strength at the same reps, divide the total load in ${profile.unit} by your body weight (${profile.mass} ${profile.unit}). Count both dumbbells.`;
  return `<p>${goals[goal]} · ${track} · ${level} · ${workouts.length} days/week</p>
    <div class="row"><button id="edit" class="secondary">Edit plan</button><button id="print" class="cta">Download PDF</button></div>
    <small role="alert" id="pdfError"></small>
    <div class="guidance">
    <p>${teen ? "Qualified adult supervision required. Use light or no resistance. Avoid heavy attempts and failure." : context}</p>
    ${profile.age >= 65 ? "<p>Use stable supports and take extra recovery days as needed.</p>" : ""}
    <p>Warm up for 5–10 minutes. Rest longer if needed. Stop if you feel pain or lose control. ${teen ? "" : "Finish each set with 2–3 clean reps left. Adjust the difficulty to stay in range."}</p>
    </div>
    <p>Repeat weekly. Rest on unlisted days. Tap a movement for form cues.</p>
    ${sessions}
    <h3>Weekly progression</h3>
    ${progress.map((text, i) => `<p class="week"><b>Week ${i + 1}</b>${text}</p>`).join("")}
    ${
      teen
        ? ""
        : `<section class="coach">
      <h3>${claw} AI coach</h3>
      <p>How did your first chest exercise feel?</p>
      <select id="effort" aria-label="Pressing effort">
      <option value="easy">Too easy · 4+ reps left</option>
      <option value="steady">On target · 2–3 reps left</option>
      <option value="hard">Too hard · missed the target</option></select>
      <p>Only your goal, exercise and effort go to Qwen on our server. Age and weight stay on your device.</p>
      <button class="secondary" id="ask">Get AI feedback</button>
      <p aria-live="polite" id="answer"></p></section>`
    }
    <p>Seek individual guidance for injuries, medical conditions or pregnancy.</p>`;
}

function setupCoach(result, plan) {
  const press = plan.workouts[0].moves.find((move) =>
    [
      "wall",
      "incline",
      "push",
      "slow",
      "pause",
      "offset",
      "bench",
      "chest",
      "floor",
    ].includes(move.id),
  );
  const ask = result.querySelector("#ask");
  const effort = result.querySelector("#effort");
  const answer = result.querySelector("#answer");
  ask.textContent = "Ask AI · " + press.title;
  effort.onchange = () => (answer.textContent = "");
  ask.onclick = async () => {
    ask.disabled = effort.disabled = true;
    answer.innerHTML = waiting("Reviewing your set…");
    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: plan.goal,
          exercise: press.id,
          effort: effort.value,
        }),
        signal: AbortSignal.timeout(80000),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      answer.textContent = data.tip;
    } catch {
      answer.textContent =
        "Coach unavailable. Try again shortly. Your training plan is ready to use.";
    } finally {
      ask.disabled = effort.disabled = false;
    }
  };
}
for (const button of document.querySelectorAll(".place")) {
  button.onclick = () => showBuilder(button.dataset.place);
}
