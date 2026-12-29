// Home shortcuts point to the same dialogs and progress data as the main navigation.
(() => {
  const spot = document.querySelector(".spotlight");
  if (!spot) return;
  const panelLink = document.querySelector('.pocket a[href="#dashboard"]');
  panelLink.addEventListener("click", (e) => {
    e.preventDefault();
    members.open();
  });
  const show = document.querySelector(".spotOpen");
  const poster = spot.querySelector(".spotPoster img");
  const label = spot.querySelector(".spotTitle strong");
  const defaults = [
    "push",
    "barBench",
    "crunch",
    "backSquat",
    "pullup",
    "bridge",
    "curl",
    "plank",
  ];
  let choices = defaults,
    current = 0;
  const kicker = spot.querySelector(".spotTitle small");
  const hint = kicker.textContent;
  const planShortcut = document.querySelector('.pocket a[href="#training"]');
  const planLabel = planShortcut.querySelector("span");
  const defaultTitle = planLabel.textContent;
  planShortcut.addEventListener("click", (e) => {
    if (!resume.hidden) {
      e.preventDefault();
      resume.click();
    }
  });
  const meter = document.createElement("div");
  meter.className = "blockMeter";
  meter.hidden = true;
  document.querySelector(".heroActions").after(meter);
  function refreshPreview(event) {
    const state = event ? event.detail : readSave();
    const available = state && state.step < state.p.days * 4;
    const next = available
      ? sessionPlan(state).workouts[state.step % state.p.days]
      : null;
    const moves =
      next?.moves
        .map((m) => m.id)
        .filter((id) => Object.hasOwn(exercises, id)) || [];
    choices = moves.length ? moves : defaults;
    const id = state?.live?.move ?? 0;
    current = id < choices.length ? id : 0;
    kicker.textContent = moves.length ? t("Next workout") : hint;
    spot.querySelector(".spotControls").hidden = choices.length < 2;
    planLabel.textContent = state ? t("Resume") : defaultTitle;
    if (state) {
      const total = state.p.days * 4;
      const name = next ? workoutName(next.name) : t("Block complete");
      meter.innerHTML =
        "<div><strong></strong><bdi></bdi></div><progress></progress>";
      meter.querySelector("strong").textContent = name;
      meter.querySelector("bdi").textContent = state.step + " / " + total;
      const bar = meter.querySelector("progress");
      bar.setAttribute("aria-label", t("4-week block"));
      bar.max = total;
      bar.value = state.step;
    } else meter.replaceChildren();
    meter.hidden = !state;
    selectMove(0);
  }
  function selectMove(step) {
    current = (current + step + choices.length) % choices.length;
    const id = choices[current];
    label.textContent = t(exercises[id][0]);
    if (poster.dataset.id !== id) {
      poster.dataset.id = id;
      poster.src = "/form/" + id + ".webp?v=12";
    }
    if (!reducedMotion.matches && step)
      poster.animate(
        [
          { opacity: 0.2, transform: "translateY(3px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 180 },
      );
  }
  refreshPreview();
  window.addEventListener("obm:plan", refreshPreview);
  spot.hidden = false;
  spot
    .querySelectorAll(".spotControls button")
    .forEach((b, i) => (b.onclick = () => selectMove(i ? 1 : -1)));
  show.onclick = () => {
    history.pushState(null, "", "#form-" + choices[current]);
    openFormLink();
    if (reducedMotion.matches)
      document
        .querySelector("#formLink video")
        ?.play()
        .catch(() => {});
  };
  const navs = Array.from(document.querySelectorAll("#links a,.pocket a"));
  const sections = ["training", "library", "how", "faq"].map((id) =>
    document.getElementById(id),
  );
  let frame,
    active = null;
  function track() {
    frame = 0;
    const line = innerHeight * 0.35;
    const current = sections
      .filter((s) => s.getBoundingClientRect().top <= line)
      .at(-1);
    const name = current?.id || "";
    if (name === active) return;
    active = name;
    for (const a of navs) {
      if (name && a.hash === "#" + name)
        a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
  }
  const queue = () => {
    if (!frame) frame = requestAnimationFrame(track);
  };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  track();

  // Keep the technique controls beside the exercise library.
  document.querySelector("#library").before(spot);
  // Make the first finger tap after a cold visit usable throughout the claw reveal.
  document.addEventListener(
    "pointerdown",
    () => opening.classList.add("ready"),
    { once: true },
  );
})();

// Keep the home page functional with motion disabled, or without the observer API.
(() => {
  const statement = document.querySelector(".trainingStatement");
  if (!statement) return;
  const masthead = document.querySelector("body > header");
  const pin = () => masthead.classList.toggle("scrolled", window.scrollY > 24);
  pin();
  window.addEventListener("scroll", pin, { passive: true });
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const words = statement.textContent.trim().split(/(\s+)/);
  const fragment = document.createDocumentFragment();
  let index = 0;
  for (const word of words) {
    if (!word.trim()) {
      fragment.append(word);
      continue;
    }
    const part = document.createElement("span");
    part.textContent = word;
    part.style.transitionDelay = Math.min(index++ * 60, 750) + "ms";
    fragment.append(part);
  }
  statement.replaceChildren(fragment);
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("arrived");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -5% 0px" });
  for (const section of document.querySelectorAll(".trainingStatement, .trainHeading, .bcIntro, .examples h2, #how h2, #faq h2")) {
    section.classList.add("enter");
    observer.observe(section);
  }
})();
