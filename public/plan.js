// Each entry pairs a movement with the coaching cue shown in its expandable row.
const exercises = {
  knees: [
    "Knee push-up",
    "Pad your knees. Maintain a straight line from knees to shoulders, then slowly bend and straighten your elbows.",
  ],
  wall: [
    "Wall push-up",
    "Hands at chest height. Bend your elbows slowly, keeping your body straight. Move closer to reduce resistance.",
  ],
  incline: [
    "Incline push-up",
    "Use a fixed, stable counter. Lower your chest between your hands. A higher surface makes this easier.",
  ],
  push: [
    "Push-up",
    "Brace your trunk, angle elbows slightly back and lower your chest as far as you can control.",
  ],
  chair: [
    "Chair squat",
    "Set a sturdy chair against a wall. Sit back slowly and stand through your whole foot. Use support if needed.",
  ],
  squat: [
    "Bodyweight squat",
    "Keep heels down and knees tracking over toes. Use a range you can control.",
  ],
  split: [
    "Supported split squat",
    "Hold a fixed support. Lower straight down from a staggered stance. Repeat on each side.",
  ],
  hinge: [
    "Hip hinge",
    "Keep knees soft and send hips back until you feel your hamstrings. Stand tall without arching.",
  ],
  bridge: [
    "Glute bridge",
    "Lie on your back with bent knees. Drive through your heels and squeeze your glutes without arching.",
  ],
  ham: [
    "Heel-dig bridge",
    "Lie on your back. Press your heels into the floor and pull them toward you without moving them as you lift your hips.",
  ],
  calf: [
    "Calf raise",
    "Hold a stable support. Rise onto your toes, pause, then lower your heels slowly.",
  ],
  deadbug: [
    "Dead bug",
    "Lie on your back. Keep your ribs down while slowly extending the opposite arm and leg. Alternate sides.",
  ],
  bird: [
    "Bird dog",
    "From hands and knees, reach one arm and the opposite leg out. Keep hips level and alternate.",
  ],
  prone: [
    "Prone W raise",
    "Lie face down, elbows bent in a W. Lift hands and elbows slightly, pause and lower. Keep your neck relaxed.",
  ],
  towel: [
    "Self-resisted row",
    "Sit tall. Grip one wrist with your other hand. Draw the elbow back against gentle resistance from that hand. Switch sides.",
  ],
  selfCurl: [
    "Self-resisted curl",
    "Curl one forearm up while the other hand provides smooth resistance. Keep the elbow close. Switch sides.",
  ],
  slide: [
    "Wall slide",
    "Stand with your back against a wall. Slide bent arms up within a comfortable range, then lower.",
  ],
  goblet: [
    "Goblet squat",
    "Hold one dumbbell close to your chest. Sit between your hips with heels grounded and stand tall.",
  ],
  dbRow: [
    "One-arm dumbbell row",
    "Brace your free hand on a stable surface. Pull toward your hip without twisting. Repeat on both sides.",
  ],
  floor: [
    "Dumbbell floor press",
    "Lie on your back with bent knees. Press over the chest, then lower slowly until upper arms touch the floor.",
  ],
  rdl: [
    "Dumbbell Romanian deadlift",
    "Keep weights close to thighs. Hinge back with a neutral spine. Stop before your back starts to round.",
  ],
  lateral: [
    "Lateral raise",
    "Use light dumbbells. Lift with soft elbows slightly forward of your sides up to shoulder height, then lower.",
  ],
  curl: [
    "Hammer curl",
    "Keep palms facing inward and elbows at your sides. Curl without swinging your trunk.",
  ],
  leg: [
    "Leg press",
    "Adjust the seat so hips stay supported. Lower under control and press without locking your knees.",
  ],
  legCurl: [
    "Seated leg curl",
    "Align the machine pivot with your knee. Curl the pad down and return slowly without lifting your hips.",
  ],
  chest: [
    "Machine chest press",
    "Line handles up with mid-chest. Keep your back supported and press smoothly.",
  ],
  row: [
    "Seated cable row",
    "Sit tall and draw the handle toward your lower ribs. Keep shoulders down and avoid swinging.",
  ],
  pulldown: [
    "Lat pulldown",
    "Secure the thigh pad. Pull the bar toward your upper chest, then slowly straighten your arms.",
  ],
  triceps: [
    "Cable pressdown",
    "Pin your elbows to your sides. Extend your arms without leaning on the handle.",
  ],
  bench: [
    "Dumbbell bench press",
    "Plant your feet and keep shoulder blades supported. Lower the weights to a comfortable depth, then press up.",
  ],
  ext: [
    "Leg extension",
    "Align your knees with the pivot. Lift the pad smoothly, pause and return with control.",
  ],
};

const schedule = {
  2: ["Monday", "Thursday"],
  3: ["Monday", "Wednesday", "Friday"],
  4: ["Monday", "Tuesday", "Thursday", "Friday"],
};

Object.assign(exercises, {
  pause: [
    "Paused push-up",
    "Keep your body straight. Pause just above the floor for two seconds, then press without bouncing.",
  ],
  slow: [
    "Tempo push-up",
    "Lower for three seconds. Pause briefly near the floor, then press up. Stop when you lose trunk tension.",
  ],
  offset: [
    "Assisted archer push-up",
    "Start with hands slightly wider. Shift a little toward one hand, keeping the opposite arm soft. Alternate sides. Reduce the shift if needed.",
  ],
  pike: [
    "Pike push-up",
    "Raise your hips and bend your elbows, bringing your head toward the space between your hands. Keep your head off the floor. Use wall slides if needed.",
  ],
  splitSlow: [
    "Tempo split squat",
    "Use a staggered stance. Take three seconds to lower, pause, then rise. Use a fixed support for balance. Work both sides.",
  ],
  oneBridge: [
    "Single-leg bridge",
    "Lie on your back, one foot planted. Lift hips without rotating. Use both feet if your pelvis tilts. Repeat each side.",
  ],
  reverse: [
    "Reverse lunge",
    "Step back, lower slowly and push through the front foot. Use a support if needed. Alternate sides.",
  ],
  reach: [
    "Prone pulldown",
    "Lie face down. Reach overhead, then draw elbows toward your ribs. Keep your neck relaxed and your ribs down.",
  ],
  sidePlank: [
    "Side plank",
    "Stack your elbow under your shoulder. Keep your hips lifted. Bend your knees for support. Repeat both sides.",
  ],
  ohp: [
    "Dumbbell shoulder press",
    "Start with palms facing inward. Press overhead without arching your back. Use a comfortable range.",
  ],
  dbSplit: [
    "Dumbbell split squat",
    "Hold weights at your sides. Lower straight down in a staggered stance. Start unloaded for balance. Repeat each side.",
  ],
  dbBridge: [
    "Dumbbell glute bridge",
    "Lie on your back, knees bent. Secure a padded dumbbell across your hips with both hands. Lift your hips without arching.",
  ],
  dbCalf: [
    "Dumbbell calf raise",
    "Hold a fixed support and a dumbbell at your side. Rise onto your toes, pause and lower slowly.",
  ],
  inclineBench: [
    "Incline dumbbell press",
    "Set a low incline. Keep feet planted and shoulder blades supported. Lower with control, then press up.",
  ],
  squatMachine: [
    "Hack squat",
    "Set safety stops and keep your back supported. Bend your knees in line with your toes, then drive through the whole foot.",
  ],
  fly: [
    "Cable chest fly",
    "Keep your elbows slightly bent. Bring the handles together in front of your chest and open slowly to a comfortable stretch.",
  ],
  overhead: [
    "Dumbbell triceps extension",
    "Hold a light dumbbell securely in both hands. Bend the elbows slowly behind your head, then straighten them without arching.",
  ],
  reverseFly: [
    "Bent-over reverse fly",
    "Hinge at the hips with a neutral spine. Lift light dumbbells out to the sides without shrugging.",
  ],
  pausePress: [
    "Paused floor press",
    "Lower the dumbbells until your upper arms gently touch the floor. Pause for a second and press up with control.",
  ],
});

Object.assign(exercises, {
  barBench: [
    "Barbell bench press",
    "Use a spotter or safety arms. Keep feet planted and lower the bar under control before pressing.",
  ],
  backSquat: [
    "Barbell back squat",
    "Use a rack with safety stops. Brace, keep feet planted and squat to a depth you can control.",
  ],
  hipThrust: [
    "Machine hip thrust",
    "Set the pad across the hips. Press through your feet and finish with hips extended without arching.",
  ],
  hipAbduction: [
    "Side-lying hip abduction",
    "Lie on your side with hips stacked. Raise the top leg without rolling back. Lower slowly and switch sides.",
  ],
  pullup: [
    "Pull-up",
    "Use a fixed bar. Pull smoothly without swinging and lower under control. Use assistance as needed.",
  ],
  deadlift: [
    "Barbell deadlift",
    "Brace with the bar close to your shins. Stand by extending hips and knees together. Lower under control.",
  ],
  plank: [
    "Forearm plank",
    "Keep elbows under shoulders. Hold a straight line, breathing steadily. Use your knees for support if needed.",
  ],
});
const focusNames = {
  balanced: "Balanced",
  glutes: "Glutes & legs",
  upper: "Upper body",
  core: "Core & waist",
};
const categories = {
  hips: "bridge ham hinge rdl oneBridge dbBridge hipThrust deadlift hipAbduction",
  legs: "chair squat split splitSlow dbSplit reverse goblet leg legCurl ext squatMachine calf dbCalf backSquat",
  push: "wall knees incline push pause slow offset pike floor ohp bench chest inclineBench pausePress barBench",
  pull: "towel reach prone row dbRow pulldown pullup",
  core: "deadbug bird sidePlank plank",
};
function groupOf(id) {
  return (
    Object.keys(categories).find((key) =>
      categories[key].split(" ").includes(id),
    ) || "accessory"
  );
}
function focusFor(gender) {
  return gender === "woman"
    ? "glutes"
    : gender === "man"
      ? "upper"
      : "balanced";
}
function availableMoves(track) {
  const home =
    "knees wall incline push chair squat split hinge bridge ham calf deadbug bird prone towel selfCurl slide pause slow offset pike splitSlow oneBridge reverse reach sidePlank hipAbduction plank".split(
      " ",
    );
  const dumbbells =
    "goblet dbRow floor rdl lateral curl ohp dbSplit dbBridge dbCalf overhead reverseFly pausePress".split(
      " ",
    );
  return track === "Gym"
    ? Object.keys(exercises)
    : track === "Dumbbells"
      ? home.concat(dumbbells)
      : home;
}
function prioritize(ids, profile, index, days, experienced) {
  const { track, focus, minutes } = profile;
  let list = ids.slice();
  const lower = days !== 4 || index % 2 === 1;
  const upper = days !== 4 || index % 2 === 0;
  function lead(id) {
    list = list.filter((key) => key !== id);
    list.unshift(id);
  }
  if (focus === "glutes" && lower) {
    const first =
      track === "Gym"
        ? "hipThrust"
        : track === "Dumbbells"
          ? "dbBridge"
          : experienced
            ? "oneBridge"
            : "bridge";
    const alternate =
      track === "Bodyweight"
        ? experienced
          ? "reverse"
          : "squat"
        : experienced
          ? "rdl"
          : "goblet";
    const primary = days === 4 ? index === 1 : index !== 1;
    if (primary && !list.includes(first)) {
      const pos = list.findIndex((key) =>
        ["hinge", "bridge", "dbBridge", "oneBridge"].includes(key),
      );
      if (pos >= 0) list.splice(pos, 1);
    }
    lead(primary ? first : alternate);
    if (
      !primary &&
      !list.includes(first) &&
      !list.some((id) => groupOf(id) === "hips")
    )
      list.splice(3, 0, first);
  }
  if (focus === "upper" && upper) {
    const pulls = list.filter((id) => groupOf(id) === "pull");
    const press = list.find((id) => groupOf(id) === "push");
    lead(pulls[0]);
    lead(press);
    if (index > 0) lead(pulls[0]);
    if (days === 4) {
      const secondary =
        track === "Gym"
          ? index === 0
            ? "pulldown"
            : "inclineBench"
          : track === "Dumbbells"
            ? "reverseFly"
            : index === 0
              ? "prone"
              : "reach";
      if (list.includes(secondary) && secondary !== press) {
        list = list.filter((id) => id !== secondary);
        list.splice(2, 0, secondary);
      }
    } else {
      const extra =
        track === "Bodyweight"
          ? "selfCurl"
          : index === 1
            ? "reverseFly"
            : "lateral";
      if (!list.includes(extra)) list.splice(4, 0, extra);
    }
  }
  if (focus === "core" && lower) {
    const core = experienced
      ? ["sidePlank", "deadbug", "plank"]
      : ["deadbug", "bird", "deadbug"];
    const extra = core[days === 4 ? (index - 1) / 2 : index];
    list = list.filter((id) => groupOf(id) !== "core");
    list.splice(Math.min(3, list.length), 0, extra);
  }
  const limit = minutes === 30 ? 5 : minutes === 45 ? 6 : 7;
  return list.slice(0, limit);
}

const goals = {
  muscle: "Build muscle",
  strength: "Get stronger",
  endurance: "Muscular endurance",
  technique: "Supervised technique",
};
const unilateral = new Set([
  "hipAbduction",
  "split",
  "splitSlow",
  "dbSplit",
  "reverse",
  "dbRow",
  "bird",
  "deadbug",
  "towel",
  "selfCurl",
  "offset",
  "oneBridge",
  "sidePlank",
]);
const accessories = new Set([
  "hipAbduction",
  "plank",
  "slide",
  "prone",
  "reach",
  "towel",
  "selfCurl",
  "deadbug",
  "bird",
  "sidePlank",
  "calf",
  "dbCalf",
  "lateral",
  "curl",
  "triceps",
  "overhead",
  "reverseFly",
  "ext",
  "legCurl",
  "fly",
  "hinge",
  "ham",
]);

// Capacity refers to recent clean floor reps. Never require a max-effort test.
function pushPrescription(capacity, goal) {
  if (capacity < 3) return ["wall", "8–15"];
  if (capacity < 8) return ["incline", "8–15"];
  if (capacity < 12) return ["push", "4–" + (capacity - 2)];
  if (goal === "endurance") {
    const upper = Math.min(30, Math.floor(capacity * 0.8));
    return ["push", Math.floor(upper * 0.75) + "–" + upper];
  }
  if (goal === "strength") {
    if (capacity >= 25) return ["offset", "4–8"];
    return ["pause", "5–8"];
  }
  if (capacity >= 35) return ["offset", "6–12"];
  if (capacity >= 22) return ["slow", "10–18"];
  if (capacity >= 16) return ["pause", "8–14"];
  return ["push", "8–" + (capacity - 2)];
}

function templates(track, advanced, press) {
  if (track === "Gym") {
    const main = advanced ? "bench" : "chest";
    const second = advanced ? "inclineBench" : "chest";
    const knee = advanced ? "squatMachine" : "leg";
    const hip = advanced ? "rdl" : "bridge";
    return {
      full: [
        ["leg", main, "row", hip, "lateral", "curl"],
        ["pulldown", knee, second, "legCurl", "triceps", "deadbug"],
        [main, "row", "leg", hip, "calf", "lateral"],
      ],
      split: [
        [main, "row", "ohp", "pulldown", "triceps", "curl", "fly"],
        ["leg", "rdl", "ext", "legCurl", "calf", "deadbug"],
        ["pulldown", second, "row", "fly", "lateral", "curl", "triceps"],
        [knee, "dbBridge", "dbSplit", "legCurl", "dbCalf", "sidePlank"],
      ],
    };
  }
  if (track === "Dumbbells") {
    const lunge = advanced ? "dbSplit" : "split";
    const hip = advanced ? "rdl" : "hinge";
    return {
      full: [
        ["goblet", "floor", "dbRow", hip, "lateral", "curl"],
        [lunge, "dbRow", "pausePress", "dbBridge", "ohp", "deadbug"],
        ["rdl", "floor", "dbRow", "goblet", "reverseFly", "overhead"],
      ],
      split: [
        ["floor", "dbRow", "ohp", "reverseFly", "curl", "overhead"],
        ["goblet", "rdl", "dbSplit", "dbCalf", "deadbug"],
        ["dbRow", "pausePress", "lateral", "reverseFly", "overhead", "curl"],
        ["dbSplit", "dbBridge", "goblet", "ham", "dbCalf", "sidePlank"],
      ],
    };
  }
  const knee = advanced ? "splitSlow" : "chair";
  const hip = advanced ? "oneBridge" : "bridge";
  const shoulder =
    advanced && !["wall", "incline"].includes(press) ? "pike" : "slide";
  return {
    full: [
      [knee, press, "towel", hip, "prone", "deadbug"],
      [
        press,
        advanced ? "reverse" : "squat",
        "reach",
        "ham",
        "selfCurl",
        "bird",
      ],
      [hip, "towel", press, knee, shoulder, "calf"],
    ],
    split: [
      [press, "towel", shoulder, "prone", "selfCurl"],
      [knee, hip, "ham", "calf", "deadbug"],
      ["towel", press, "reach", shoulder, "selfCurl"],
      ["reverse", "oneBridge", "splitSlow", "calf", "sidePlank"],
    ],
  };
}

function buildPlan(profile) {
  const { age, level, track, capacity } = profile;
  const teen = age < 18;
  const focus = teen ? "balanced" : profile.focus || focusFor(profile.gender);
  const starting = ["New", "Returning"].includes(level);
  const experienced = !teen && !starting;
  const goal = teen ? "technique" : profile.goal;
  const days = teen ? 2 : Math.min(profile.days, starting ? 3 : 4);
  const [press, range] = teen
    ? ["wall", "8–12"]
    : pushPrescription(capacity, goal);
  const routines = templates(track, experienced, press);
  const conservative = age >= 65 || starting;
  const workouts = schedule[days].map((day, index) => {
    const name =
      days === 4
        ? ["Upper A", "Lower A", "Upper B", "Lower B"][index]
        : "Full body " + "ABC"[index];
    const base = (days === 4 ? routines.split : routines.full)[index];
    const ids = teen
      ? base
      : prioritize(base, { ...profile, focus }, index, days, experienced);
    const moves = ids.map((id) => {
      const [title, cue] = exercises[id];
      const main = !accessories.has(id);
      const heavy =
        main && experienced && goal === "strength" && track !== "Bodyweight";
      let count = conservative ? 2 : 3;
      if (
        level === "Advanced" &&
        !conservative &&
        main &&
        goal === "muscle" &&
        days !== 3
      )
        count = 4;
      let reps = main ? "8–12" : "10–15";
      let rest = main ? 120 : 75;
      if (goal === "strength") {
        reps = heavy ? "5–8" : main ? "8–10" : "10–12";
        rest = main ? 180 : 90;
      }
      if (goal === "endurance") {
        reps = starting ? "12–16" : "15–20";
        rest = 75;
      }
      if (id === "deadbug" || id === "bird") reps = "6–10";
      if (!teen && (profile.minutes === 30 || profile.recovery === "tired"))
        count = Math.min(2, count);
      else if (profile.minutes === 45) count = Math.min(3, count);
      if (id === "sidePlank" || id === "plank") reps = "15–30 s";
      if (id === press) reps = range;
      if (teen) {
        count = 1;
        reps = "8–12";
        rest = 120;
      }
      if (conservative) rest = Math.max(120, rest);
      return {
        id,
        title,
        cue,
        count,
        reps: reps + (unilateral.has(id) ? " / side" : ""),
        rest,
      };
    });
    const custom = !teen && profile.custom?.[index];
    if (custom) {
      return {
        day,
        name: "Session " + "ABCD"[index],
        moves: custom.map(({ id, count, reps, load }) => {
          const [title, cue] = exercises[id];
          const unit = ["plank", "sidePlank"].includes(id) ? " s" : "";
          const rest = Math.max(
            conservative ? 120 : 75,
            accessories.has(id) ? 90 : goal === "strength" ? 180 : 120,
          );
          return {
            id,
            title,
            cue,
            count,
            reps: String(reps) + unit + (unilateral.has(id) ? " / side" : ""),
            rest,
            load,
          };
        }),
      };
    }
    return { day, name, moves };
  });
  const progress = teen
    ? [
        "Practice unloaded movements with a qualified coach.",
        "Repeat at an easy pace with your coach checking form.",
        "Add one easy rep within the range if your coach agrees.",
        "Review technique together. Avoid maximal efforts.",
      ]
    : [
        "Use the low end of each range. Finish with three good reps left.",
        "Add one clean rep per set if you still have two reps left.",
        goal === "endurance"
          ? "Build toward the top of the range without rushing reps."
          : track === "Bodyweight"
            ? "At the top twice? Use a harder variation and restart low."
            : "At the top twice? Add the smallest load increment and restart low.",
        "Compare your log. If tired, remove one set and rest an extra day.",
      ];
  return {
    workouts,
    teen,
    progress,
    goal,
    track,
    level,
    days,
    focus,
    unit: profile.unit,
    custom: !!profile.custom && !teen,
    minutes: profile.minutes,
  };
}
