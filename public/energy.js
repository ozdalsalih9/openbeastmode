// Standard gross energy estimates, including the ordinary breaks in a strength
// session. Values are activity categories, not a heart-rate measurement.
// https://pacompendium.com/conditioning-exercise/ (02056/02057, 02054/02050)
// https://pacompendium.com/older-adult-compendium/ (0202260, 0205460)
const workoutEnergy = (() => {
  const limit = 240 * 60;
  const supported = (p) =>
    Number.isInteger(p?.age) &&
    p.age >= 19 &&
    p.age <= 120 &&
    ["Bodyweight", "Gym", "Dumbbells"].includes(p.track) &&
    Number.isFinite(p.mass) &&
    (p.unit === "kg"
      ? p.mass >= 15 && p.mass <= 500
      : p.unit === "lb" && p.mass >= 33 && p.mass <= 1103);
  const canRate = (p) => supported(p) && p.age < 60;
  const validSeconds = (s) => Number.isSafeInteger(s) && s >= 1 && s <= limit;
  function clean(value) {
    if (
      !value ||
      !validSeconds(value.seconds) ||
      !["timer", "entered", "plan"].includes(value.source) ||
      !Number.isInteger(value.kcal) ||
      value.kcal < 0 ||
      value.kcal > 14000 ||
      typeof value.vigorous !== "boolean"
    )
      return null;
    const { kcal, seconds, source, vigorous } = value;
    return { kcal, seconds, source, vigorous };
  }
  function estimate(p, seconds, source, vigorous = false) {
    if (!supported(p) || !validSeconds(seconds) || (vigorous && !canRate(p)))
      return null;
    const kg = p.unit === "lb" ? p.mass * 0.45359237 : p.mass;
    const older = p.age >= 60;
    const bodyweight = p.track === "Bodyweight";
    const met = older
      ? bodyweight
        ? 3.5
        : 4.3
      : bodyweight
        ? vigorous
          ? 6.5
          : 3
        : vigorous
          ? 6
          : 3.5;
    // MET × resting oxygen (mL/kg/min) × kg × min × ~5 kcal/L ÷ 1000.
    const kcal = Math.round(
      (met * (older ? 2.7 : 3.5) * kg * (seconds / 60)) / 200,
    );
    return clean({ kcal, seconds, source, vigorous });
  }
  function atCompletion(p, event, session) {
    if (!supported(p)) return;
    const timer = event.mode === "live";
    const seconds = timer
      ? event.elapsed
      : Math.ceil(duration(session.moves) / 60) * 60;
    const energy = estimate(p, seconds, timer ? "timer" : "plan");
    if (energy) event.energy = energy;
  }
  // Do not snapshot a second copy of profile measurements. A correction uses
  // the current weight, but the original activity type and actual timer survive.
  function revise(event, p, minutes, vigorous) {
    if (
      minutes !== null &&
      (!Number.isInteger(minutes) || minutes < 1 || minutes > 240)
    )
      return false;
    const seconds = minutes === null ? event.energy?.seconds : minutes * 60;
    const source = minutes === null ? event.energy?.source : "entered";
    const energy = estimate(
      { ...p, track: event.track },
      seconds,
      source,
      vigorous,
    );
    if (!energy) return false;
    if (event.mode === "manual" && source === "entered")
      event.elapsed = energy.seconds;
    event.energy = energy;
    return true;
  }
  return { clean, estimate, atCompletion, supported, canRate, revise };
})();

// Only the completed workout sees this panel. It never submits data or shares
// energy estimates. The story preview receives the standard weekly totals.
function energyText(energy) {
  return (
    (energy.kcal === 0 ? "&lt;1" : "≈ " + energy.kcal.toLocaleString(locale)) +
    " kcal"
  );
}
function energyLabel(energy) {
  return t(
    {
      timer: "Elapsed time",
      plan: "Planned duration",
      entered: "Entered duration",
    }[energy.source],
  );
}
function energyBadge(energy) {
  if (!energy) return "";
  return `<div class="obmBurn">
    <span class="obmFire" aria-hidden="true"><svg width="23" height="28" viewBox="0 0 24 26" fill="currentColor"><path d="M12 0c2 6-7 10-5 15 2-1 2-3 3-4 0 4 4 5 3 10 5-3 5-8 4-12 5 4 6 12-1 15C6 28-3 17 5 9c0 3 1 4 1 4C5 7 12 5 12 0Z"/></svg></span>
    <span><strong>${t("Estimated calories")}</strong><small>${energyLabel(energy)} · <bdi>${liveClock(energy.seconds)}</bdi>${energy.vigorous ? " · " + t("Vigorous effort") : ""}</small></span>
    <bdi class="obmKcal" dir="ltr">${energyText(energy)}</bdi>
  </div>`;
}
function mountRecap(root, event, state, save) {
  const p = state.p;
  function render() {
    const energy = event.energy;
    const source =
      p.age >= 60 ? "older-adult-compendium" : "conditioning-exercise";
    const canEdit = workoutEnergy.supported(p);
    const date = event.date
      ? new Intl.DateTimeFormat(locale, {
          month: "short",
          day: "numeric",
          year: "numeric",
        }).format(new Date(event.date + "T12:00:00"))
      : "";
    root.innerHTML = `<div class="obmRecapHead"><strong>${t("Workout complete")}</strong><span>${date}</span></div>
        <div role="status">${energyBadge(energy)}</div>
        ${energy?.source === "plan" ? `<small class="obmExplain">${t("Enter your actual time to include this estimate in the weekly total.")}</small>` : ""}
        <div class="obmRecapActions">
        ${canEdit ? `<button type="button" id="obmAdjust" aria-controls="obmEnergyEdit" aria-expanded="false">${t(energy ? "Adjust estimate" : "Estimated calories")}</button>` : ""}
        ${event.date && event.date <= progressData.today() ? `<button id="obmStory" type="button">${progressTools.art.share}${t("Share week")}</button>` : ""}
        </div>
        ${
          canEdit
            ? `<form id="obmEnergyEdit" hidden>
          <label for="obmMin">${t("Actual duration")} (${t("min")})</label>
          <input type="number" min="1" step="1" max="240" id="obmMin" inputmode="numeric" placeholder="${energy ? Math.max(1, Math.round(energy.seconds / 60)) : "1–240"}" ${!energy ? "required" : ""}>
          ${workoutEnergy.canRate(p) ? `<label class="obmVig"><input id="obmEffort" type="checkbox" ${energy?.vigorous ? "checked" : ""}>${t("Vigorous effort throughout the workout")}</label>` : ""}
          <p>${t("Total estimate based on current weight, workout type and time, including rest between sets. Actual calories vary.")} <a href="https://pacompendium.com/${source}/" rel="noreferrer" target="_blank">MET ↗</a></p>
          <span role="alert" class="obmSaveNotice"></span>
          <button type="submit">${t("Apply to this session")}</button>
        </form>`
            : ""
        }`;
    const story = root.querySelector("#obmStory");
    if (story)
      story.onclick = () =>
        progressTools.preview(
          weeklySummary.compute(state.archive, p.unit, event.date),
        );
    const form = root.querySelector("form");
    if (!form) return;
    const button = root.querySelector("#obmAdjust"),
      input = form.querySelector("#obmMin");
    button.onclick = () => {
      form.hidden = !form.hidden;
      button.setAttribute("aria-expanded", String(!form.hidden));
      if (!form.hidden) input.focus();
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const minutes = input.value === "" ? null : input.valueAsNumber;
      const vigorous = !!form.querySelector("#obmEffort")?.checked;
      const update = { ...event };
      if (!workoutEnergy.revise(update, p, minutes, vigorous)) return;
      const error = save(update);
      if (error) {
        form.querySelector(".obmSaveNotice").textContent = t(error);
        return;
      }
      Object.assign(event, update);
      render();
      root.querySelector("#obmAdjust").focus({ preventScroll: true });
    };
  }
  root.hidden = false;
  render();
}
