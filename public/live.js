// Keep the plan dialog open and reuse its movement demos. A live workout is
// ephemeral unless the user has explicitly opted into the existing browser save.
function liveClock(total) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    (total >= 3600 ? Math.floor(total / 3600) + ":" : "") +
    pad(Math.floor(total / 60) % 60) +
    ":" +
    pad(total % 60)
  );
}
function liveEffort(key) {
  return t({ easy: "Easy", steady: "On target", hard: "Hard" }[key] || "");
}
function liveMass(n, unit) {
  return `<bdi class="lvMass">${n.toLocaleString(locale)} ${unit}</bdi>`;
}
function liveLog(entries, unit) {
  let rows = "";
  for (const item of entries) {
    const { id, reps, load, set, effort } = item;
    if (set === 0) rows += `<strong>${t(exercises[id][0])}</strong>`;
    rows += `<div><span>${t("Set")} ${set + 1}</span><b>${reps} ${holds.has(id) ? "s" : t("Reps")}${unilateral.has(id) ? " / " + t("Per side") : ""}${load == null ? "" : " · " + liveMass(load, unit)}</b><span>${liveEffort(effort)}</span></div>`;
  }
  return `<div class="lvLog">${rows}</div>`;
}
function workoutReport(item, energy) {
  const r = item.report;
  if (
    !Array.isArray(r?.sets) ||
    r.sets.length > 40 ||
    !integer(r.elapsed, 0, Number.MAX_SAFE_INTEGER) ||
    !r.sets.every(
      (s) =>
        s &&
        integer(s.set, 0, 39) &&
        validLift({ ...s, unit: item.unit }) &&
        s.reps !== null,
    )
  )
    return "";
  return `<details class="lvDetails"><summary>${t("Workout summary")} · <bdi>${liveClock(r.elapsed)}</bdi></summary>${energyBadge(energy)}${liveLog(r.sets, item.unit)}</details>`;
}

function mountWorkout(state, session, saved, returnSave, leave, trial=null) {
  const { p } = state,
    teen = p.age < 18,
    engine = liveSession;
  let draft = state.live,
    timer,
    pausedHold = 0,
    formValues,
    holdEnd = 0,
    lastScreen,
    finished = false,
    saveError = false;
  const events = new AbortController();
  const listener = { signal: events.signal };
  const wake = window.obmWake?.create();
  const icon = (d) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
  const check = icon("M4 12l5 5 11-11");
  const play = '<span aria-hidden="true" class="lvPlay"></span>';
  const button = (id, label, kind = "lvMinor", before = "") =>
    `<button type="button" id="${id}" class="${kind}">${before}${t(label)}</button>`;
  const title = (text) => `<h2 tabindex="-1" id="title">${text}</h2>`;
  const day = trial?.title || `${dayName(session.day)} · ${workoutName(session.name)}`;
  const time = () => engine.stats(draft, session);
  const fraction = () => session.repGoal ? time().reps / session.repGoal : time().sets / time().totalSets;
  let journey = draft ? window.obmJourney?.(fraction(),draft.complete) : null;
  if(draft) window.obmCount?.("reopen");
  const remainingReps = () => session.repGoal ? Math.max(0, session.repGoal - time().reps) : null;
  const repMeter = () => session.repGoal ? '<bdi>'+(100-remainingReps())+' / 100</bdi> · ' : "";
  function expired(){
    if (!finished && !draft?.complete && trial?.expires?.()) {
      back("expired");
      return true;
    }
    return false;
  }
  const bind = (id, fn) => {
    const b = $("#" + id);
    if (b) b.onclick = fn;
  };
  const persist = () => {
    if (!saved) return;
    if (!returnSave()) {
      if (trial) { saveError=true; return; }
      saveError = true;
      saved = false;
      const error = $("#lvError");
      if (error)
        error.textContent = t(
          "Could not update this save. Keep this tab open and download a PDF.",
        );
    }
  };
  function cleanup() {
    journey?.close();
    trial?.duel?.close();
    wake?.destroy();
    stopDemos();
    clearInterval(timer);
    dialog.classList.remove("trainingLive", "lvCinema");
    restSound.mute();
    events.abort();
    finished = true;
  }
  function back(history) {
    journey?.close(history==="paused"?"save":history?null:"stop");
    cleanup();
    leave(saved, history);
  }
  function cancel() {
    if (dialog.classList.contains("lvCinema")) {
      zoom();
      return;
    }
    if (!draft) back();
    else if (draft.complete) finish();
    else if (draft.pausedAt != null) resumeWorkout();
    else pauseWorkout();
  }
  dialog.addEventListener("close", () => {
    if (!dialog.open) cleanup();
  }, listener);
  dialog.addEventListener(
    "cancel",
    (e) => {
      e.preventDefault();
      cancel();
    },
    listener,
  );
  window.addEventListener(
    "pagehide",
    () => {
      if (draft && saved) pauseWorkout();
    },
    listener,
  );
  // If a different tab changes or deletes this plan, keep the active session
  // in memory until this tab explicitly opts back in to saving.
  window.addEventListener(
    "storage",
    (e) => {
      if (!trial && saved && (e.key === memberSync.key() || e.key === null)) {
        saved = false;
        saveError = true;
        if (draft && draft.pausedAt === null && !draft.complete) pauseWorkout();
        else if (draft) render();
      }
    },
    listener,
  );
  // A persisted page may return from the browser's back/forward cache.
  document.addEventListener(
    "visibilitychange",
    () => {
      if (!document.hidden && !finished && draft) tick();
    },
    listener,
  );

  function screen(name, body) {
    lastScreen = name;
    clearInterval(timer);
    stopDemos();
    dialog.classList.remove("lvCinema");
    content.innerHTML = `<div class="lvFrame lv-${name}">${body}<div id="lvError" role="alert">${saveError ? trial ? t("Please try again later.") : t("Could not update this save. Keep this tab open and download a PDF.") : ""}</div></div>`;
    if(draft)trial?.duel?.show(name,time(),content.querySelector(".lvFrame"));
    topOfDialog();
  }
  function entry() {
    screen(
      "entry",
      `<section class="lvCenter">
      ${claw}
      <div class="lvEyebrow">${day}</div>
      ${title(t("Start workout"))}
      <p>${t(memberSync.user ? "Save to account" : "Save this workout on this device to resume later?")} ${readSave() ? t("Your previous saved plan will be replaced.") + " " + t(memberSync.user ? "Account sync" : "Your workout history stays in this browser.") : ""}</p>
      <p>${t("Warm up for 5–10 minutes. Rest longer if needed. Stop for pain or loss of control.")}</p>
      ${teen ? `<p>${t("Qualified adult supervision required. Use light or no resistance. Avoid heavy attempts and failure.")}</p>` : ""}
      ${button("lvSave", "Save and start", "liveMain", play)}
      ${button("lvTemp", "Start without saving", "lvAlt")}
      ${button("lvBack", "Back to plan")}
    </section>`,
    );
    bind("lvSave", () => start(true));
    bind("lvTemp", () => start(false));
    bind("lvBack", () => back());
  }
  function start(save) {
    saved = save;
    draft = state.live = engine.create(state, session);
    journey=window.obmJourney?.();
    window.obmCount?.(trial?"bStart":"start","anyStart");
    persist();
    render();
  }
  function pauseWorkout() {
    restSound.mute();
    if (!engine.pause(draft)) return;
    if (lastScreen === "work") {
      formValues = readFields();
      pausedHold = Math.max(0, holdEnd - Date.now());
    }
    holdEnd = 0;
    persist();
    render();
  }
  function resumeWorkout() {
    restSound.unlock();
    if (draft.pausedAt !== null && !engine.resume(draft)) {
      summary(false);
      return;
    }
    persist();
    render();
    if (pausedHold && $("#lvHold")) {
      holdTimer(pausedHold);
      pausedHold = 0;
    }
  }
  function finish() {
    const history = engine.history(draft, session, p);
    if (!history || finished) return;
    if (!teen)
      history.report = {
        elapsed: time().elapsed,
        sets: draft.entries.map(({ id, set, reps, load, effort }) => ({
          id,
          set,
          reps,
          load,
          effort,
        })),
      };
    back(history);
  }
  function undo() {
    const last = draft.entries.at(-1);
    if (!engine.undo(draft, session)) return;
    formValues = last;
    holdEnd = 0;
    persist();
    render();
  }
  function summary(done) {
    wake?.setActive(false);
    const { sets, totalSets, elapsed, reps, seconds } = time();
    const metric = (label, amount) =>
      `<div><bdi>${amount}</bdi><span>${t(label)}</span></div>`;
    screen(
      done ? "done" : "paused",
      `<section class="lvCenter">
      ${claw}<div class="lvEyebrow">${day}</div>
      ${title(t(done ? "Workout summary" : "Workout paused"))}
      ${done ? "" : '<p class="soloWarning">'+solo.warning+'</p>'}
      <div class="lvStats">${metric("Elapsed time", liveClock(elapsed))}${metric("Sets completed", sets + " / " + totalSets)}${metric("Total reps", reps)}${metric("Timed holds", liveClock(seconds))}</div>
      ${done && !trial ? energyBadge(workoutEnergy.estimate(p, elapsed, "timer")) : ""}
      ${!done ? `<p>${t("Next up")} · ${t(session.moves[draft.move].title)} · ${t("Set")} ${draft.set + 1}</p>` : ""}
      ${done ? button("lvFinish", "Finish workout", "liveMain", check) + button("lvUndo", "Undo last set") : button("lvContinue", "Continue workout", "liveMain", play) + button("lvExit", "Save and exit", "lvAlt") + button("lvDiscard", "Discard workout")}
      ${sets ? `<details class="lvDetails" ${done ? "open" : ""}><summary>${t("Training log")}</summary>${liveLog(draft.entries, p.unit)}</details>` : ""}
    </section>`,
    );
    bind("lvContinue", resumeWorkout);
    bind("lvFinish", finish);
    bind("lvUndo", undo);
    bind("lvExit", () => {
      if (trial) {
        if (returnSave()) back("paused");
        else $("#lvError").textContent=t("Please try again later.");
        return;
      }
      if (!saved) {
        if (readSave() && !confirm(replaceSaveQuestion())) return;
        saved = true;
      }
      persist();
      if (!saved) return;
      journey?.close("save");
      cleanup();
      dialog.close();
      syncResume();
      resume?.focus();
    });
    bind("lvDiscard", () => {
      if (
        !draft.entries.length ||
        confirm(
          t(
            "Discard this workout? Your logged sets for this session will be removed.",
          ),
        )
      )
        back();
    });
  }
  function top() {
    const { sets, totalSets, elapsed } = time();
    const completed = session.repGoal ? 100 - remainingReps() : sets;
    const goal = session.repGoal ? 100 : totalSets;
    const segments = session.repGoal ? 10 : totalSets;
    const filled = session.repGoal ? Math.floor(completed/10) : sets;
    return `<div class="lvHeader">
      <div>${claw}<span>${day}</span></div>
      <bdi id="lvClock" aria-label="${attrText("Elapsed time")}">${liveClock(elapsed)}</bdi>
      <button type="button" id="lvAudio" aria-label="${attrText("Rest sound")}" title="${attrText("Rest sound")}" aria-pressed="${restSound.enabled}">${restSound.icon}</button>
      <button type="button" id="lvPause" aria-label="${attrText("Pause workout")}">${icon("M8 5v14M16 5v14")}</button>
    </div>
    <div class="lvTrack" role="progressbar" aria-label="${attrText(session.repGoal?"Reps":"Sets completed")}" aria-valuemin="0" aria-valuenow="${completed}" aria-valuemax="${goal}">${Array.from({ length: segments }, (_, i) => `<i class="${i < filled ? "lvHit" : i === filled ? "lvAt" : ""}"></i>`).join("")}</div>`;
  }
  function rest(m) {
    const { rest } = time();
    const last = draft.entries.at(-1);
    screen(
      "rest",
      `${top()}<section class="lvRecovery">
      <div class="lvEyebrow">${check}${repMeter()}${t("Set complete")} · ${draft.entries.length} / ${time().totalSets}</div>
      <div class="lvDial">
        <svg aria-hidden="true" viewBox="0 0 200 200"><circle cx="100" cy="100" r="94"/><circle id="lvArc" cx="100" cy="100" r="94" pathLength="1000" stroke-dasharray="1000"/></svg>
        ${title(t("Rest"))}<bdi id="lvCountdown" role="timer">${liveClock(rest)}</bdi>
        <button type="button" aria-label="${attrText("Add 15 seconds")}" id="lvExtend" dir="ltr">+15 s</button>
      </div>
      <div class="lvPreview"><img width="104" height="65" src="/form/${m.id}.webp?v=12" alt=""><div><small>${t(last.move === draft.move ? "Next set" : "Next exercise")} · ${draft.set + 1} / ${m.count}</small><strong>${t(m.title)}</strong><bdi>${session.repGoal?Math.min(m.target,remainingReps()):repText(m.reps)}</bdi></div></div>
    </section><div class="lvFoot">
      ${button("lvSkip", "Skip rest", "liveMain", icon("M5 5l11 7-11 7zM20 5v14"))}
      ${button("lvUndo", "Undo last set")}
    </div>`,
    );
    bind("lvUndo", undo);
    bind("lvSkip", () => {
      restSound.mute();
      engine.skipRest(draft);
      persist();
      render();
    });
    bind("lvExtend", () => {
      if (engine.extendRest(draft)) persist();
      tick();
    });
  }
  function field(id, label, value, step) {
    const isLoad = id === "lvLoad";
    return `<div class="lvField"><label for="${id}">${label}</label>
      <div class="lvStepper" dir="ltr">
        <button type="button" data-adjust="-${step}" aria-label="${label} −${step}">−</button>
        <input id="${id}" type="number" inputmode="${isLoad ? "decimal" : "numeric"}" ${isLoad ? 'min="0" step="any" max="2500" placeholder="—"' : 'min="1" max="1000" step="1" required'} value="${value ?? ""}">
        <button type="button" data-adjust="${step}" aria-label="${label} +${step}">+</button>
      </div></div>`;
  }
  function readFields() {
    const input = $("#lvLoad");
    return {
      reps: $("#lvReps").value === "" ? null : $("#lvReps").valueAsNumber,
      load: !input || input.value === "" ? null : input.valueAsNumber,
      effort: $(".lvEffort [aria-pressed=true]")?.dataset.effort ?? "",
    };
  }
  function zoom() {
    const expanded = dialog.classList.toggle("lvCinema");
    const b = $("#lvZoom");
    b.setAttribute(
      "aria-label",
      t(expanded ? "Exit full screen" : "Full screen"),
    );
    b.setAttribute("aria-pressed", String(expanded));
    b.innerHTML = icon(
      expanded
        ? "M9 3v6H3M15 3v6h6M15 21v-6h6M9 21v-6H3"
        : "M9 3H3v6M15 3h6v6M21 15v6h-6M9 21H3v-6",
    );
    b.focus({ preventScroll: true });
  }
  function holdTimer(remaining = 0) {
    const input = $("#lvReps");
    const button = $("#lvHold");
    const start = !holdEnd;
    if (start && !input.reportValidity()) return;
    if (start) holdEnd = Date.now() + (remaining || input.valueAsNumber * 1000);
    else {
      const secondsLeft = Math.max(0, Math.ceil((holdEnd - Date.now()) / 1000));
      input.value = Math.max(1, input.valueAsNumber - secondsLeft);
      holdEnd = 0;
      button.textContent = t("Restart timer");
    }
    for (const child of input.parentElement.children) child.disabled = start;
    $("#lvRecord").disabled = start;
    tick();
  }
  function work(m) {
    const { low, timed } = repBounds(m);
    const { move, set, entries } = draft;
    const history = trial ? (m.previous ? [{...m.previous,unit:p.unit}] : []) : liftHistory(state, m.id);
    const last = set ? entries.at(-1) : history[0];
    const target = trial ? null : nextTarget(
      m,
      history,
      p,
      move > 0 && state.action === "progress" ? null : state.action,
    );
    const { reps, load, effort } = formValues || {
      reps: session.repGoal ? Math.min(remainingReps(),set?last.reps:low) : set ? last.reps : (target?.value ?? low),
      load: set
        ? last.load
        : trial ? m.load : last?.unit === p.unit
          ? (last.load ?? m.load)
          : m.load,
      effort: "",
    };
    const unit = t(timed ? "Seconds" : "Reps");
    formValues = null;
    screen(
      "work",
      `${top()}
    <div class="lvHeading">
      <div class="lvEyebrow">${session.repGoal?repMeter():t("Exercise")+" <bdi>"+(move+1)+" / "+session.moves.length+"</bdi> <i></i> "}${t("Set")} <bdi>${set + 1} / ${m.count}</bdi></div>
      ${title(t(m.title))}
      <button type="button" id="lvSafety" class="soloSafety">Ⅱ　${solo.pain}</button>
    </div>
    <div class="lvBody">
    <div class="lvMedia">
      <section class="movement" data-form="${m.id}"><div class="standalone"></div></section>
      <div class="lvPrescription"><bdi>${session.repGoal?t("Reps")+" ":m.count+" × "}${session.repGoal?Math.min(m.target,remainingReps()):repText(m.reps)}</bdi><span>${t("Rest")} <bdi>${m.rest} s</bdi></span></div>
      <div class="lvExtras">
        <details class="lvCue"><summary>${t("Exercise and technique")}</summary>${formGuide(m.id,m.cue)}${library.facts(m.id)}${simplerPreview(m,false)}</details>
        ${timed ? button("lvHold", "Start timer", "lvAlt") : ""}
      </div>
    </div>
    <div class="lvControls">
      ${teen ? `<p class="lvYouth">${t("Qualified adult supervision required. Use light or no resistance. Avoid heavy attempts and failure.")}</p>` : ""}
      <div class="lvFields">
      ${field("lvReps", unit + (unilateral.has(m.id) ? " / " + t("Per side") : ""), reps, timed ? 5 : 1)}
      ${teen || (trial && !m.loaded) ? "" : field("lvLoad", t("Load") + " (" + p.unit + ")", load, 1)}
      </div>
      ${trial?'<div class="bcEffort">'+t("Set difficulty")+' · '+trial.tip(m)+'</div>':""}
      <div class="lvEffort" role="group" aria-label="${attrText("Set difficulty")}">
        ${["easy", "steady", "hard"].map((key) => `<button data-effort="${key}" type="button" aria-pressed="${effort === key}">${liveEffort(key)}</button>`).join("")}
      </div>
      ${last ? `<div class="lvPrevious">${t(set ? "Previous set" : "Last time")} · ${[last.reps == null ? "" : last.reps + " " + unit, last.load == null ? "" : liveMass(last.load, set ? p.unit : last.unit), liveEffort(last.effort)].filter(Boolean).join(" · ")}</div>` : ""}
    </div>
    </div>
    <div class="lvFoot">
      ${button("lvRecord", "Complete set", "liveMain", check)}
      ${entries.length ? `<button type="button" class="lvAlt" id="lvUndo" title="${attrText("Undo last set")}" aria-label="${attrText("Undo last set")}">${icon("M8 4L3 9l5 5M4 9h11a5.5 5.5 0 0 1 0 11h-3")}</button>` : ""}
    </div>`,
    );
    const player = attachDemo($(".lvMedia .movement"));
    player.addEventListener("error", () => {
      if (lastScreen === "work" && $(".lvCue") && !$(".lvMedia video")) {
        dialog.classList.remove("lvCinema");
        $(".lvCue").open=true;
      }
    });
    $(".lvMedia .demo").insertAdjacentHTML("beforeend",
      `<button id="lvSafeFull" type="button" class="soloSafety">Ⅱ　${solo.pain}</button>`);
    bind("lvSafeFull",pauseWorkout);
    bind("lvSafety",pauseWorkout);
    $(".lvMedia .transport").insertAdjacentHTML(
      "beforeend",
      `<button type="button" id="lvZoom" aria-pressed="false" aria-label="${attrText("Full screen")}">${icon("M9 3H3v6M15 3h6v6M21 15v6h-6M9 21H3v-6")}</button>`,
    );
    if (!reducedMotion.matches && !document.hidden)
      player.play().catch(() => {});
    bind("lvZoom", zoom);
    bind("lvHold", () => holdTimer());
    bind("lvUndo", undo);
    $(".lvFields").onclick = (e) => {
      const adjust = e.target.closest("[data-adjust]");
      if (!adjust) return;
      const input = adjust.parentElement.querySelector("input");
      const delta = Number(adjust.dataset.adjust);
      const v = (input.valueAsNumber || 0) + delta;
      input.value = Math.max(
        Number(input.min),
        Math.min(Number(input.max), +v.toFixed(3)),
      );
    };
    $(".lvEffort").onclick = (e) => {
      const selected = e.target.closest("button");
      if (!selected) return;
      for (const btn of selected.parentElement.children)
        btn.setAttribute(
          "aria-pressed",
          String(
            btn === selected && btn.getAttribute("aria-pressed") !== "true",
          ),
        );
    };
    bind("lvRecord", () => {
      if (
        holdEnd ||
        !$("#lvReps").reportValidity() ||
        ($("#lvLoad") && !$("#lvLoad").reportValidity())
      )
        return;
      if (trial && !readFields().effort) {
        $("#lvError").textContent=t("Set difficulty")+" · "+t("On target · 2–3 reps left");
        $(".lvEffort button").focus();
        return;
      }
      if (expired() || !engine.record(draft, session, readFields())) return;
      restSound.unlock();
      persist();
      render();
    });
  }
  function tick() {
    if (expired()) return;
    if (lastScreen !== "work" && lastScreen !== "rest") return;
    const { rest, elapsed } = time();
    const display = (el, value) => {
      if (el.textContent !== value) el.textContent = value;
    };
    display($("#lvClock"), liveClock(elapsed));
    if (lastScreen === "rest") {
      restSound.tick(draft.restUntil - Date.now());
      if (!rest) {
        engine.skipRest(draft);
        persist();
        render();
        return;
      }
      display($("#lvCountdown"), liveClock(rest));
      const seconds =
        session.moves[draft.entries.at(-1).move].rest + draft.extraRest;
      $("#lvArc").setAttribute(
        "stroke-dashoffset",
        1000 - Math.round((rest / seconds) * 1000),
      );
      $("#lvExtend").disabled = draft.extraRest >= engine.maxExtraRest;
    } else if (holdEnd) {
      const remaining = Math.ceil((holdEnd - Date.now()) / 1000);
      if (remaining <= 0) holdTimer();
      else
        display($("#lvHold"), liveClock(remaining) + " · " + t("Stop timer"));
    }
  }
  function render() {
    if (expired())return;
    journey?.update(fraction(),1,draft.complete);
    if (draft.complete || draft.pausedAt !== null)
      return summary(draft.complete);
    const m = session.moves[draft.move];
    if (time().rest) rest(m);
    else work(m);
    if (wake) {
      $("#lvAudio").before(wake.button);
      wake.setActive(true);
    }
    bind("lvPause", pauseWorkout);
    bind("lvAudio", () => {
      restSound.toggle();
      $("#lvAudio").setAttribute("aria-pressed", String(restSound.enabled));
      $("#lvAudio").innerHTML = restSound.icon;
    });
    timer = setInterval(tick, 250);
    tick();
  }
  dialog.classList.add("trainingLive");
  if (draft) resumeWorkout();
  else if (saved) start(true);
  else entry();
}
