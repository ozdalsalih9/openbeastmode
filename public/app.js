const dialog = document.querySelector("dialog");
const content = document.querySelector("#content");
const menu = document.querySelector(".menu");
const links = document.querySelector("nav");

// A modal in the browser's top layer can clip content across printed pages.
window.addEventListener("beforeprint", () => {
  if (!dialog.open || !content.querySelector("#result:not([hidden])")) return;
  const copy = document.createElement("div");
  copy.className = "print";
  copy.innerHTML =
    "<h2>Open Beast Mode · 4-week plan</h2>" +
    content.querySelector("#result").innerHTML;
  copy.querySelector(".row").remove();
  copy.querySelectorAll("details").forEach((item) => (item.open = true));
  document.body.append(copy);
});
window.addEventListener("afterprint", () =>
  document.querySelector(".print")?.remove(),
);

function toggleMenu(open) {
  links.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.onclick = () => toggleMenu(!links.classList.contains("open"));
links.onclick = () => toggleMenu(false);
document.querySelector("#close").onclick = () => dialog.close();

function choices(title, name, values) {
  return `<fieldset><legend>${title}</legend><div class="choices">
    ${values.map((value, index) => `<label><input type="radio" name="${name}" value="${value}" ${index ? "" : "checked"}><span>${value}</span></label>`).join("")}
  </div></fieldset>`;
}

function showBuilder(place) {
  content.innerHTML = `
    <div class="eyebrow">${place} training</div>
    <h2 id="title">Build your <span class="red">plan</span></h2>
    <form autocomplete="off">
      ${place === "Home" ? choices("Available equipment", "track", ["Bodyweight", "Dumbbells"]) : ""}
      <div class="pair">
        <label>Age<input type="number" inputmode="numeric" name="age" min="13" max="120" placeholder="Years" required></label>
        <div><label for="mass">Body weight</label><div class="weight">
        <input id="mass" name="mass" inputmode="decimal" type="number" step="any" placeholder="Weight" required>
        <select name="unit" aria-label="Weight unit"><option>kg</option><option>lb</option></select>
        </div></div>
      </div>
      <small id="ageHint">Ages 13–17 train with a qualified adult coach. Under 13? Ask a youth coach for a personal assessment.</small>
      <label>Training history
        <select name="level" required>
          <option value="">Choose your experience</option>
          <option value="New">Beginner · less than 6 months</option>
          <option value="Returning">Returning after a long break</option>
          <option value="Regular">Intermediate · 6 months to 2 years</option>
          <option value="Advanced">Advanced · over 2 years</option>
        </select>
      </label>
      <label>Which push-up feels easy for 8 clean reps?
        <select name="push"><option value="wall">Wall / unsure</option><option value="incline">Hands on a stable counter</option><option value="knees">Knee push-up</option><option value="push">Standard floor push-up</option></select>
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
    load.hidden = !fields.mass.validity.valid || teen;
    const estimate = (factor) =>
      Math.round(mass * factor) + " " + fields.unit.value;
    const resistance = {
      wall: "Start close to the wall. Step back a little as you get stronger.",
      incline:
        "With hands elevated 61 cm, the estimate is " +
        estimate(0.41) +
        ". Start higher if needed.",
      knees: "The knee variation reduces this to about " + estimate(0.49) + ".",
      push: "If form slips, switch to knees for about " + estimate(0.49) + ".",
    };
    load.textContent = load.hidden
      ? ""
      : `At ${mass} ${fields.unit.value}, a floor push-up puts roughly ${estimate(0.64)} through both hands. ${resistance[fields.push.value]} These are estimates only.`;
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
  form.onsubmit = (event) => {
    event.preventDefault();
    const profile = {
      age: fields.age.valueAsNumber,
      track: place === "Gym" ? "Gym" : fields.track.value,
      level: fields.level.value,
      days: Number(fields.days.value),
      push: fields.push.value,
    };
    heading.textContent = "Your 4-week plan";
    form.hidden = true;
    result.hidden = false;
    result.innerHTML = renderPlan(profile, load.textContent);
    result.querySelector("#print").onclick = () => window.print();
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

function renderPlan(profile, load) {
  const { workouts, rest, teen, conservative } = buildPlan(profile);
  const sessions = workouts
    .map(
      ({ day, name, moves }) => `
    <section class="session"><h3>${day} · ${name}</h3>
    ${moves
      .map(
        (move) => `<details>
      <summary>${move.title}<span>${move.count} × ${move.reps}</span></summary>
      <p>${move.cue}</p></details>`,
      )
      .join("")}</section>`,
    )
    .join("");
  const progress = teen
    ? [
        "Rehearse each movement without added weight with your coach.",
        "Repeat with slow, controlled reps.",
        "Add one easy rep within the range if your coach agrees.",
        "Review your technique with your coach. Keep resistance light.",
      ]
    : [
        "Start at the bottom of each rep range. Choose a load that leaves three clean reps in reserve.",
        "Add one rep per set where form stays steady. Stay within the range.",
        conservative
          ? "Repeat week two. Keep the resistance comfortable and take extra recovery days as needed."
          : "Once all sets reach the top of the range twice with two reps to spare, use the smallest weight increase or a slightly harder variation. Restart at the low end.",
        "Repeat at a comfortable effort. If fatigue builds, drop one set per exercise and allow an extra rest day.",
      ];
  return `<p>Open Beast Mode · ${profile.track} · ${profile.level} · ${workouts.length} days/week</p>
    <div class="row"><button id="edit" class="secondary">Edit plan</button><button id="print" class="cta">Print / PDF</button></div>
    <div class="guidance">
    ${teen ? "<p><b>Coach supervision required.</b> Practice technique only. No heavy lifts, max attempts or training to failure.</p>" : ""}
    ${profile.age >= 65 ? "<p>Use stable supports for balance. Begin with an easy practice set and allow extra recovery if needed.</p>" : ""}
    <p>Warm up with 5–10 minutes of easy movement. Rest ${rest} seconds between sets, longer if needed. Stop before form breaks down or if you feel pain.</p>
    ${load ? `<p>${load}</p>` : ""}
    </div>
    <p>Repeat this schedule each week. Rest on unlisted days. Numbers show sets × reps. Tap an exercise for form cues.</p>
    ${sessions}
    <h3>Weekly progression</h3>
    ${progress.map((text, i) => `<p><b>Week ${i + 1}</b> · ${text}</p>`).join("")}
    <p>Adjust to your recovery. Get individual guidance before starting if you have medical conditions, injuries or pregnancy-related needs.</p>`;
}
for (const button of document.querySelectorAll(".place")) {
  button.onclick = () => showBuilder(button.dataset.place);
}
