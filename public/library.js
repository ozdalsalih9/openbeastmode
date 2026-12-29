// Each row has one primary region, then secondary regions. Difficulty is
// a relative technical level at a manageable load, independent of plan intensity.
const library = (() => {
  const names = muscleNames;
  const regions = [
    [
      "chest triceps shoulders core",
      "knees wall incline push pause slow offset staggerPush",
    ],
    [
      "chest shoulders triceps",
      "floor chest bench inclineBench pausePress barBench squeeze",
    ],
    ["chest shoulders", "fly pecDeck"],
    ["back chest triceps", "pullover"],
    [
      "quad hips ham",
      "chair squat split reverse splitSlow halfSquat sideLunge forwardLunge sumo wallSit",
    ],
    ["quad hips core", "goblet dbSplit backSquat sumoDB dbReverse"],
    ["quad hips", "leg squatMachine"],
    ["quad", "ext"],
    [
      "hips ham core",
      "bridge oneBridge dbBridge hipThrust bridgeMarch kickback cableBack",
    ],
    ["hips core", "hipAbduction hydrant clam"],
    ["ham hips back", "hinge rdl kickstand"],
    ["hips ham back quad", "deadlift"],
    ["ham hips", "ham walkout"],
    ["ham", "legCurl"],
    ["calf", "calf dbCalf singleCalf machineCalf"],
    [
      "core hips",
      "deadbug plank sidePlank heelTap hollow highPlank bearHold kneeSide pallof",
    ],
    ["core hips back", "bird"],
    ["core shoulders", "shoulderTap mountain suitcaseMarch"],
    [
      "core",
      "crunch reverseCrunch bicycle tabletopCrunch dbCrunch cableCrunch",
    ],
    ["back shoulders", "prone reach elbowRow proneY swimmer slide dbShrug"],
    ["back biceps shoulders", "towel dbRow row pulldown pullup bentRow barRow"],
    ["back triceps", "straightPull"],
    ["shoulders back", "reverseFly facePull scapPush"],
    ["shoulders triceps core", "pike ohp"],
    ["shoulders", "lateral frontRaise cableLateral"],
    ["biceps", "selfCurl curl dbBiceps cableCurl"],
    ["triceps", "triceps overhead kickTriceps wallTriceps"],
    ["triceps chest shoulders", "narrowPush"],
  ];
  const support = new Set(
    "wall incline chair split calf slide splitSlow wallSit singleCalf wallTriceps".split(
      " ",
    ),
  );
  const home = new Set(availableMoves("Bodyweight")),
    weights = new Set(availableMoves("Dumbbells"));
  const levels = ["Beginner", "Intermediate", "Advanced"];
  const gear = [
    "Bodyweight",
    "Stable support",
    "Dumbbells",
    "Pull-up bar",
    "Gym",
  ];
  const info = {};
  for (const [muscles, ids] of regions)
    for (const id of ids.split(" ")) {
      const [primary, ...secondary] = muscles.split(" ");
      const equipment =
        id === "pullup"
          ? 3
          : support.has(id)
            ? 1
            : home.has(id)
              ? 0
              : weights.has(id)
                ? 2
                : 4;
      info[id] = {
        primary,
        secondary,
        equipment,
        level: movementDifficulty[id],
      };
    }
  for (const [id, [base, equipment]] of Object.entries(
    movementVariants,
  )) {
    let { primary, secondary } = info[base];
    if (variantRoles[id] === "triceps") {
      primary = "triceps";
      secondary = ["chest", "shoulders"];
    }
    if (variantRoles[id] === "fly") {
      primary = "chest";
      secondary = ["shoulders"];
    }
    if (id === "scapPull") {
      primary = "back";
      secondary = ["shoulders"];
    }
    if (id === "balanceHinge" || id === "oneRdl")
      secondary = ["hips", "back", "core"];
    info[id] = { primary, secondary, equipment, level: movementDifficulty[id] };
  }
  function facts(id) {
    const { primary, secondary, equipment, level } = info[id];
    const list = [
      ["Primary muscles", t(names[primary])],
      ["Also works", secondary.map((k) => t(names[k])).join(" · ")],
      ["Difficulty", t(levels[level])],
      [
        "Equipment",
        [
          t(gear[equipment]),
          ...([
            "dbRow",
            "dbCalf",
            "rowPause",
            "dbThrust",
            "boxGoblet",
            "dbSingleCalf",
            "sitDbCalf",
          ].includes(id) || id.startsWith("seat")
            ? [t("Stable support")]
            : []),
        ].join(" · "),
      ],
    ];
    return (
      '<dl class="exerciseFacts">' +
      list
        .filter(([, v]) => v)
        .map(([k, v]) => `<div><dt>${t(k)}</dt><dd>${v}</dd></div>`)
        .join("") +
      "</dl>"
    );
  }
  function mount(root) {
    const field = (id, label, options) =>
      `<label>${t(label)}<select name="${id}"><option value="">${t("All")}</option>${Object.entries(
        options,
      )
        .map(([k, v]) => `<option value="${k}">${t(v)}</option>`)
        .join("")}</select></label>`;
    root.innerHTML = `<div class="libTop"><h2>${t("Movements")}</h2><output aria-live="polite"></output></div>
 <details id="anatomy" class="musclePanel" open>
 <summary><span class="mark" aria-hidden="true"></span>${t("Muscle map")}</summary>
 <div class="mapStage"></div>
 <button type="button" class="mapSee"></button></details>
 <form class="libFilters"><label>${t("Search exercises")}<input name="query" type="search" autocomplete="off" placeholder="${attrText("Incline push-up")}"></label>
 ${field("region", "Muscle group", names)}${field("gear", "Equipment", gear)}${field("difficulty", "Difficulty", levels)}
 <button type="reset">${t("Reset")}</button></form>
 <div class="libGrid"></div><div class="libPages"></div>`;
    const form = root.querySelector("form"),
      f = form.elements,
      grid = root.querySelector(".libGrid"),
      pager = root.querySelector(".libPages");
    const map = mountAnatomy(root.querySelector(".mapStage"), {
      onChange(region) {
        f.region.value = region;
        page = 0;
        draw();
      },
    });
    const view = root.querySelector(".mapSee");
    view.onclick = () => {
      form.scrollIntoView({ block: "start" });
      f.region.focus({ preventScroll: true });
    };
    const fold = (v) =>
      v
        .toLocaleLowerCase(locale)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replaceAll("ı", "i")
        .replace(/[-\s]/g, "");
    const ids = Object.keys(exercises).sort((a, b) =>
      t(exercises[a][0]).localeCompare(t(exercises[b][0]), locale),
    );
    const terms = Object.fromEntries(
      ids.map((id) => [
        id,
        fold(
          [
            exercises[id][0],
            t(exercises[id][0]),
            t(names[info[id].primary]),
          ].join(" "),
        ),
      ]),
    );
    let page = 0;
    const favorites = window.obmFavorites?.filter(form, (resetPage) => {
      if (resetPage) page = 0;
      draw();
    });
    function draw() {
      const matches = ids.filter((id) => {
        const m = info[id];
        return (
          (!favorites?.active() || window.obmFavorites.has(id)) &&
          (!f.region.value || m.primary === f.region.value) &&
          (!f.gear.value || String(m.equipment) === f.gear.value) &&
          (!f.difficulty.value || String(m.level) === f.difficulty.value) &&
          terms[id].includes(fold(f.query.value.trim()))
        );
      });
      const q = fold(f.query.value.trim());
      if (q) {
        const score = (id) =>
          Math.min(
            ...[exercises[id][0], t(exercises[id][0])].map((s) =>
              fold(s) === q ? 0 : fold(s).startsWith(q) ? 1 : 2,
            ),
          );
        matches.sort((a, b) => score(a) - score(b));
      }
      const size = 8,
        pages = Math.ceil(matches.length / size);
      page = Math.min(page, Math.max(0, pages - 1));
      root.querySelector("output").textContent =
        matches.length + " / " + ids.length;
      map.select(f.region.value);
      view.innerHTML = `<span>${t(f.region.value ? names[f.region.value] : "All exercises")}</span>
       <b>${t("View exercises")} (${matches.length}) ↓</b>`;
      grid.innerHTML =
        matches
          .slice(page * size, (page + 1) * size)
          .map((id) => {
            const { level, primary, equipment } = info[id];
            return `<a class="libCard" href="#form-${id}"><div class="libImage"><img loading="lazy" width="256" height="160" alt="" src="/form/${id}.webp?v=12"><i aria-hidden="true"></i></div><div class="libCopy"><small>${t(names[primary])}</small><strong>${t(exercises[id][0])}</strong><span>${t(levels[level])} · ${t(gear[equipment])}</span></div></a>`;
          })
          .join("") || `<p>${favorites?.empty() || t("No matching exercises")}</p>`;
      if (favorites)
        for (const link of grid.querySelectorAll(".libCard"))
          window.obmFavorites.tile(link, link.hash.slice(6));
      pager.innerHTML =
        pages > 1
          ? `<button aria-label="${attrText("Back")}" ${page === 0 ? "disabled" : ""}>←</button><bdi>${page + 1} / ${pages}</bdi><button aria-label="${attrText("Next")}" ${page + 1 >= pages ? "disabled" : ""}>→</button>`
          : "";
      pager.querySelectorAll("button").forEach(
        (button, i) =>
          (button.onclick = () => {
            page += i ? 1 : -1;
            draw();
            form.scrollIntoView();
            grid.querySelector("a").focus({ preventScroll: true });
          }),
      );
    }
    form.oninput = () => {
      page = 0;
      draw();
    };
    form.onreset = () => setTimeout(form.oninput, 0);
    form.onsubmit = (e) => e.preventDefault();
    draw();
  }
  // Count each set once. Secondary muscles remain visible in the exercise details.
  function week(root, plan, gender) {
    const items = plan.workouts.flatMap(({ moves, day }, i) =>
      moves.map((m, j) => ({
        ...m,
        i,
        j,
        day,
        region: info[m.id].primary,
      })),
    );
    const counts = {};
    for (const { region, count } of items)
      counts[region] = (counts[region] || 0) + count;
    const stage = root.querySelector(".mapStage");
    const list = root.querySelector(".mapList");
    function show(region) {
      const matching = items.filter((m) => m.region === region);
      list.innerHTML = !region
        ? ""
        : `<div class="mapCaption">${t(names[region])} · ${counts[region] || 0} ${t("Sets")}</div>` +
          matching
            .map(
              ({ i, j, id, title, count, day }) =>
                `<button type="button" data-day="${i}" data-slot="${j}"><img loading="lazy" width="64" height="40" alt="" src="/form/${id}.webp?v=12"><span>${t(title)}<small>${dayName(day)} · ${count} ${t("Sets")}</small></span><b aria-hidden="true">↓</b></button>`,
            )
            .join("");
    }
    list.onclick = (e) => {
      const button = e.target.closest("button");
      if (!button) return;
      const { day, slot } = button.dataset;
      const row = root
        .closest("#result")
        .querySelectorAll("#day" + day + " .movement")[slot];
      row.open = true;
      row.querySelector("summary").focus({ preventScroll: true });
      row.scrollIntoView({ block: "center" });
    };
    root.addEventListener("toggle", () => {
      if (root.open && !stage.childElementCount)
        mountAnatomy(stage, { counts, gender, onChange: show });
    });
  }
  return { info, mount, facts, week, levels, gear };
})();
const libraryRoot = document.querySelector("#library");
if (libraryRoot) {
  library.mount(libraryRoot);
  const showMap = () => {
    if (window.location.hash !== "#anatomy") return;
    const panel = libraryRoot.querySelector("#anatomy");
    panel.open = true;
    panel.scrollIntoView();
  };
  window.addEventListener("hashchange", showMap);
  showMap();
}
for (const row of document.querySelectorAll(".dayCard .movement"))
  row.insertAdjacentHTML("beforeend", library.facts(row.dataset.form));
