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

function buildPlan(profile) {
  const { age, level, track, push, days } = profile;
  const teen = age < 18;
  const starting = level === "New" || level === "Returning";
  const technique = teen || starting;
  const body = track === "Bodyweight";
  const gym = track === "Gym";
  const sessions = teen ? 2 : days;
  const conservative = teen || age >= 65 || level === "Returning";
  const sets = teen
    ? 1
    : starting || (conservative && level !== "Advanced")
      ? 2
      : 3;
  const rest = conservative || level === "Advanced" ? 120 : 90;
  const squat = gym
    ? "leg"
    : body || teen
      ? technique
        ? "chair"
        : "squat"
      : "goblet";
  const row = gym ? "row" : body ? "towel" : "dbRow";
  const pull = gym ? "pulldown" : body ? "prone" : "dbRow";
  const press = gym ? (technique ? "chest" : "bench") : body ? push : "floor";
  const hinge = body || technique ? "hinge" : "rdl";
  const legs = gym ? "legCurl" : "ham";
  const side = body ? "slide" : "lateral";
  const curl = body ? "selfCurl" : "curl";
  const secondSquat = technique ? "chair" : "split";
  const full = [
    [squat, press, row, hinge, "calf", "deadbug"],
    [secondSquat, pull, push, legs, side, "bird"],
    ["bridge", row, squat, press, curl, "deadbug"],
  ];
  const split = [
    [press, row, side, gym ? "pulldown" : "prone", curl],
    [squat, hinge, legs, "calf", "deadbug"],
    [pull, push, side, curl, gym ? "triceps" : body ? "towel" : "prone"],
    [secondSquat, "bridge", gym ? "ext" : "squat", "calf", "bird"],
  ];
  const workouts = schedule[sessions].map((day, index) => {
    const upperLower = sessions === 4;
    const name = upperLower
      ? ["Upper A", "Lower A", "Upper B", "Lower B"][index]
      : "Full body " + "ABC"[index];
    const ids = (upperLower ? split : full)[index];
    const moves = ids.map((id, order) => {
      const [title, cue] = exercises[id];
      const unilateral = [
        "split",
        "dbRow",
        "bird",
        "deadbug",
        "towel",
        "selfCurl",
      ].includes(id);
      const count =
        level === "Advanced" && !conservative && order < 2 ? 4 : sets;
      const reps = teen
        ? "8–12"
        : unilateral
          ? "8–10"
          : order >= 3 || starting
            ? "10–15"
            : "8–12";
      return { title, cue, count, reps: reps + (unilateral ? " / side" : "") };
    });
    return { day, name, moves };
  });
  return { workouts, rest, teen, conservative };
}
