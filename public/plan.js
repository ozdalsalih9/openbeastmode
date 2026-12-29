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

const weekNames = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
function validWeek(days,n) {
  if (!Array.isArray(days) || days.length !== n || ![2,3,4].includes(n)) return false;
  return days.every((d,i)=>Number.isInteger(d) && d>=0 && d<7 &&
    (i===0 || days[i-1]<d) &&
    (n===4 ? days[(i+2)%n]+(i+2>=n?7:0)-d>=3
           : days[(i+1)%n]+(i+1>=n?7:0)-d>=2));
}
function trainingWeek(p,n=p.days) {
  return p.bodyVersion===5 && validWeek(p.weekdays,n)
    ? p.weekdays.map(i=>weekNames[i]) : schedule[n];
}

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
Object.assign(exercises, {
  elbowRow: [
    "Supine elbow row",
    "Lie on your back, knees bent. Press your elbows down to lift your upper back. Keep your neck relaxed. Lower slowly.",
  ],
  walkout: [
    "Hamstring walkout",
    "Start in a bridge. Walk your heels out a few small steps and back. Keep hips level. Out and back counts as one rep.",
  ],
  halfSquat: [
    "One-and-a-half squat",
    "Squat down, rise halfway, lower again, then stand. Keep heels down. That counts as one rep.",
  ],
});
Object.assign(exercises, {
  crunch: [
    "Abdominal crunch",
    "Bend your knees and keep your feet down. Exhale as you curl your shoulders off the floor. Relax your neck and lower slowly.",
  ],
  reverseCrunch: [
    "Reverse crunch",
    "Start with knees over hips. Gently roll your pelvis toward your ribs. Lower slowly without swinging your legs.",
  ],
  bicycle: [
    "Bicycle crunch",
    "Turn one shoulder toward the opposite knee as the other leg extends. Alternate slowly without pulling your neck.",
  ],
  tabletopCrunch: [
    "Crunch with raised legs",
    "Hold hips and knees at right angles. Lift your shoulder blades slightly, keeping your legs still. Lower slowly.",
  ],
  heelTap: [
    "Supine toe taps",
    "Lie on your back with knees above hips. Lower one foot to tap the floor. Keep the lower back still and alternate sides.",
  ],
  hollow: [
    "Hollow body hold",
    "Keep your lower back against the floor. Raise shoulders and legs slightly and breathe. Bend the knees if the back lifts.",
  ],
  shoulderTap: [
    "Plank shoulder taps",
    "In a high plank, widen your feet. Tap the opposite shoulder with one hand. Keep hips still and alternate.",
  ],
  mountain: [
    "Slow mountain climber",
    "From a high plank, draw one knee toward the chest. Return and switch legs slowly without lifting your hips.",
  ],
  highPlank: [
    "High plank",
    "Place hands below shoulders. Keep head, hips and heels in line. Breathe normally and stop if the hips sag.",
  ],
  bearHold: [
    "Bear plank",
    "On hands and knees, tuck your toes under and hover the knees just above the floor. Keep the spine still and breathe.",
  ],
  kneeSide: [
    "Side plank on knees",
    "Lie on your side with knees bent. Place elbow under shoulder and lift hips. Keep shoulders stacked. Repeat on both sides.",
  ],
  bridgeMarch: [
    "Glute bridge march",
    "Hold a bridge. Lift one foot a little without tilting your pelvis. Set it down gently and alternate.",
  ],
  kickback: [
    "Quadruped hip extension",
    "On hands and knees, raise one bent leg behind you. Keep your back still. Stop before your pelvis turns. Switch sides.",
  ],
  hydrant: [
    "Quadruped hip abduction",
    "Start on hands and knees. Lift one bent knee sideways without rolling your hips. Lower slowly. Repeat on both sides.",
  ],
  clam: [
    "Side-lying clamshell",
    "Lie on your side with knees bent. Keep feet together and open the top knee without rolling back. Repeat on both sides.",
  ],
  sideLunge: [
    "Lateral lunge",
    "Take a wide stance. Shift your hips back over one bent knee while the other leg stays long. Return to center and alternate.",
  ],
  sumo: [
    "Wide stance squat",
    "Stand a little wider than shoulder width. Turn toes out slightly, bend hips and knees together and keep heels down.",
  ],
  forwardLunge: [
    "Forward lunge",
    "Step forward and lower under control. Keep the front knee aligned with the foot. Push back to standing and alternate legs.",
  ],
  wallSit: [
    "Wall sit",
    "Rest your back against a wall. Place your feet forward and slide down to a comfortable depth. Keep breathing as you hold.",
  ],
  singleCalf: [
    "Single-leg calf raise",
    "Hold a stable support. Rise onto the toes of one foot, pause and lower the heel slowly. Repeat on each side.",
  ],
  narrowPush: [
    "Close-grip push-up",
    "Place hands just inside shoulder width. Keep elbows close to the ribs as you lower. Press up with your trunk braced.",
  ],
  staggerPush: [
    "Staggered push-up",
    "Place one hand slightly ahead of the other. Lower without twisting, push back up and repeat with the hands reversed.",
  ],
  scapPush: [
    "Scapular push-up",
    "Hold a high plank with elbows straight. Let the shoulder blades move together slightly, then push the floor away.",
  ],
  swimmer: [
    "Reverse snow angel",
    "Lie face down. Lift hands slightly and sweep arms from your sides toward overhead within a comfortable range. Keep ribs down.",
  ],
  proneY: [
    "Prone Y raise",
    "Lie face down with arms in a Y and thumbs up. Lift arms a little without lifting your chest. Pause and lower slowly.",
  ],
  wallTriceps: [
    "Wall triceps extension",
    "Place hands on a wall at forehead height. Bend elbows toward the wall, keeping your body straight. Press through the palms.",
  ],
  dbCrunch: [
    "Dumbbell crunch",
    "Use a light dumbbell held securely against your chest. Curl your shoulders slightly, breathe out and return slowly.",
  ],
  suitcaseMarch: [
    "Suitcase march",
    "Hold a dumbbell at one side. March slowly without leaning toward the weight. Switch hands after each round.",
  ],
  dbReverse: [
    "Dumbbell reverse lunge",
    "Hold dumbbells at your sides. Step back and lower with control. Drive through the front foot to return. Alternate legs.",
  ],
  sumoDB: [
    "Dumbbell sumo squat",
    "Hold one dumbbell with both hands between your legs. Use a wide stance. Keep knees tracking over your toes as you squat.",
  ],
  kickstand: [
    "Staggered Romanian deadlift",
    "Set one foot slightly back for balance. Hinge at the hips with dumbbells close to the front leg. Keep your spine neutral. Switch sides.",
  ],
  bentRow: [
    "Bent-over dumbbell row",
    "Hinge at the hips with a neutral back. Draw both elbows toward your hips. Pause and lower the dumbbells without swinging.",
  ],
  frontRaise: [
    "Dumbbell front raise",
    "With soft elbows, raise light dumbbells in front of you up to shoulder level. Lower slowly without leaning back.",
  ],
  dbBiceps: [
    "Dumbbell biceps curl",
    "Keep palms forward and elbows by your sides. Curl both dumbbells and lower slowly without rocking your body.",
  ],
  kickTriceps: [
    "Dumbbell triceps kickback",
    "Hinge forward and keep upper arms by your ribs. Straighten the elbows behind you. Lower the weights with control.",
  ],
  squeeze: [
    "Dumbbell squeeze press",
    "Lie on the floor and hold two light dumbbells together over your chest. Press up smoothly while gently squeezing them together.",
  ],
  pullover: [
    "Dumbbell floor pullover",
    "Lie on your back and grip one light dumbbell securely with both hands. Lower it toward overhead without arching your back, then return.",
  ],
  dbShrug: [
    "Dumbbell shrug",
    "Hold dumbbells at your sides. Lift shoulders straight up and lower slowly. Avoid rolling the shoulders.",
  ],
  pallof: [
    "Pallof press",
    "Stand sideways to a chest-height cable. Press the handle forward with both hands without rotating. Return and switch sides.",
  ],
  cableCurl: [
    "Cable biceps curl",
    "Face a low pulley. Hold the bar with palms up and keep elbows close. Curl and lower without swinging.",
  ],
  facePull: [
    "Cable face pull",
    "Set the rope at face height. Pull the ends toward the sides of your face. Keep shoulders down and return slowly.",
  ],
  straightPull: [
    "Straight-arm pulldown",
    "Face a high cable and hinge slightly. With elbows nearly straight, sweep the bar toward your thighs. Control the return.",
  ],
  cableCrunch: [
    "Kneeling cable crunch",
    "Kneel facing a high cable with a light load. Hold the rope beside your head and curl your ribs toward your pelvis. Keep hips still.",
  ],
  barRow: [
    "Bent-over barbell row",
    "Hinge with a neutral back and start with a light bar. Pull toward your lower ribs without raising your torso. Lower slowly.",
  ],
  cableLateral: [
    "Single-arm cable lateral raise",
    "Stand beside a low pulley. With a light load and soft elbow, raise the outside arm to shoulder height. Lower and switch sides.",
  ],
  pecDeck: [
    "Machine chest fly",
    "Set handles at chest level. Keep your back supported and elbows slightly bent. Bring the handles together and open slowly.",
  ],
  cableBack: [
    "Cable hip extension",
    "Attach an ankle strap to a low cable. Hold a support and extend the leg slightly behind you without arching the back. Switch sides.",
  ],
  machineCalf: [
    "Seated calf raise",
    "Place the balls of your feet on the platform and the pad above your knees. Raise your heels, pause and lower with control.",
  ],
});
// Exercise variants share movement patterns, not training history. Each row is
// [reference movement, equipment index, technical level, display name, cue].
const movementVariants = {
  widePress: [
    "push",
    0,
    1,
    "Wide push-up",
    "Set your hands just outside shoulder width. Lower your chest between them without flaring your elbows straight out. Push the floor away.",
  ],
  diamond: [
    "narrowPush",
    0,
    2,
    "Diamond push-up",
    "Bring your thumbs and index fingers close together beneath your chest. Keep the elbows near your ribs. Press up with your hips in line.",
  ],
  wideKnees: [
    "knees",
    0,
    0,
    "Wide knee push-up",
    "Place your knees on a mat and spread your hands a little wider than your shoulders. Bring your chest toward the floor. Keep the hips extended.",
  ],
  closeKnees: [
    "knees",
    0,
    1,
    "Close-grip knee push-up",
    "Line up your shoulders, hips and knees. Set your palms slightly inside shoulder width. Bend the elbows back, then straighten your arms.",
  ],
  wallNarrow: [
    "wall",
    1,
    0,
    "Close-grip wall push-up",
    "Face a firm wall with your palms close together at chest height. Bend the elbows toward your sides. Press back as one unit.",
  ],
  wallWide: [
    "wall",
    1,
    0,
    "Wide wall push-up",
    "Plant your hands wider than your shoulders on a wall. Lean in with your heels grounded. Push away without lifting your chin.",
  ],
  inclineClose: [
    "incline",
    1,
    1,
    "Close-grip incline push-up",
    "Use a fixed bench. Put your palms slightly inside shoulder width and aim the elbows back. Lower your chest to the edge and press away.",
  ],
  inclineWide: [
    "incline",
    1,
    1,
    "Wide incline push-up",
    "Set your palms wide on a stable raised surface. Move the chest toward the edge with a straight trunk. Keep the shoulders down as you press.",
  ],
  halfPush: [
    "push",
    0,
    2,
    "One-and-a-half push-up",
    "Lower into a push-up, press halfway up and lower again. Finish with a full press. Count the whole sequence as one rep.",
  ],
  pikePause: [
    "pike",
    0,
    2,
    "Paused pike push-up",
    "Keep your hips high and lower your head between your hands. Pause clear of the floor. Press up without dropping the hips.",
  ],
  legPush: [
    "push",
    0,
    2,
    "Single-leg push-up",
    "Lift one foot just off the floor. Lower your chest without turning the pelvis. Finish the set and switch feet.",
  ],
  handRelease: [
    "push",
    0,
    1,
    "Hand-release push-up",
    "Lower your chest to the mat under control. Lift both palms briefly, replace them and press up. Keep the hips and chest moving together.",
  ],
  neutralFloor: [
    "floor",
    2,
    0,
    "Neutral-grip dumbbell floor press",
    "Lie on the floor with palms facing each other. Lower the weights close to your ribs until your upper arms touch down softly. Press straight up.",
  ],
  singleFloor: [
    "floor",
    2,
    1,
    "Single-arm dumbbell floor press",
    "Plant both feet and press one dumbbell above your chest. Touch the working upper arm to the floor gently. Resist rolling and repeat on the other side.",
  ],
  altFloor: [
    "floor",
    2,
    1,
    "Alternating dumbbell floor press",
    "Hold both weights above the chest. Lower and press one dumbbell while the other stays high. Alternate without arching your back.",
  ],
  floorFly: [
    "floor",
    2,
    1,
    "Dumbbell chest fly on the floor",
    "Start with light weights above your chest, palms facing. Open both arms in a wide arc with soft elbows. Stop at the floor and bring the weights together.",
  ],
  neutralBench: [
    "bench",
    4,
    1,
    "Neutral-grip dumbbell bench press",
    "Plant your feet and turn the palms inward. Lower the weights beside the chest with elbows near the ribs. Press vertically over the shoulders.",
  ],
  altBench: [
    "bench",
    4,
    2,
    "Alternating dumbbell bench press",
    "Keep one weight steady over the chest as you lower the other. Press it up before switching. Keep both shoulders in contact with the bench.",
  ],
  flatFly: [
    "bench",
    4,
    1,
    "Flat bench dumbbell chest fly",
    "Lie on a flat bench and bend both elbows slightly. Open your arms to a comfortable stretch no lower than the torso. Bring the weights back in an arc.",
  ],
  inclineFly: [
    "inclineBench",
    4,
    1,
    "Incline dumbbell chest fly",
    "On a low incline, start with light dumbbells over the upper chest. Open the arms with elbows soft. Bring the palms together without changing the bend.",
  ],
  closeBar: [
    "barBench",
    4,
    2,
    "Close-grip barbell bench press",
    "Use safety bars and a spotter. Grip the bar about shoulder width apart. Lower to the lower chest with tucked elbows and press back up.",
  ],
  singleMachine: [
    "chest",
    4,
    1,
    "Single-arm machine chest press",
    "Use a machine with independent handles. Press one handle forward at chest height while keeping your back against the pad. Return slowly and switch arms.",
  ],
  lowFly: [
    "fly",
    4,
    1,
    "Low-to-high cable chest fly",
    "Stand between two low pulleys. Sweep the handles forward and upward to upper chest height. Keep your elbows soft and control the return.",
  ],
  highFly: [
    "fly",
    4,
    1,
    "High-to-low cable chest fly",
    "Use high pulleys and a small forward lean. Draw the handles down and inward toward your lower chest. Let your arms open without shrugging.",
  ],
  oneFly: [
    "fly",
    4,
    1,
    "Single-arm cable chest fly",
    "Stand beside a chest-height pulley. Sweep the handle across to the middle of your chest. Keep your torso still and change sides.",
  ],
  proneT: [
    "proneY",
    0,
    0,
    "Prone T raise",
    "Lie face down with your arms out to the sides like a T. Raise them a few centimetres by drawing the shoulder blades together. Keep your forehead low.",
  ],
  proneI: [
    "proneY",
    0,
    0,
    "Prone I raise",
    "Reach both arms straight overhead while lying face down. Lift the hands slightly without lifting your ribs. Lower slowly and relax your shoulders.",
  ],
  proneA: [
    "proneY",
    0,
    0,
    "Prone A raise",
    "Angle both arms back beside your hips with the palms in. Lift them off the mat and draw your shoulders away from your ears. Lower with control.",
  ],
  armSwim: [
    "proneY",
    0,
    1,
    "Alternating prone arm raise",
    "Reach forward on the mat. Raise one arm at a time without rolling the chest. Keep your gaze down and alternate smoothly.",
  ],
  oneReach: [
    "reach",
    0,
    0,
    "Single-arm prone lat pulldown",
    "Reach both arms forward. Pull one elbow toward the ribs with the other arm long. Extend it again and switch sides.",
  ],
  proneHold: [
    "prone",
    0,
    0,
    "Paused prone W raise",
    "Bend both elbows into a W. Lift your forearms and hold for two seconds without craning your neck. Set the arms down together.",
  ],
  barShrug: [
    "dbShrug",
    4,
    1,
    "Barbell shrug",
    "Stand tall with the bar in front of your thighs. Lift your shoulders toward your ears and pause briefly. Lower without rolling the shoulders.",
  ],
  oneShrug: [
    "dbShrug",
    2,
    1,
    "Single-arm dumbbell shrug",
    "Hold one dumbbell beside your thigh. Shrug the loaded shoulder straight up without leaning to one side. Lower fully and switch hands.",
  ],
  seatedShrug: [
    "dbShrug",
    2,
    0,
    "Seated dumbbell shrug",
    "Sit tall with the dumbbells outside your legs. Raise the shoulders vertically with straight elbows. Control the descent without rocking.",
  ],
  altRow: [
    "bentRow",
    2,
    1,
    "Alternating bent-over dumbbell row",
    "Hinge at the hips and let both weights hang. Row one elbow toward the hip, lower and change sides. Keep your chest facing the floor.",
  ],
  wideRow: [
    "bentRow",
    2,
    1,
    "Wide-elbow dumbbell row",
    "Hinge with soft knees. Guide your elbows out toward your upper ribs. Lower both dumbbells without rounding the back.",
  ],
  singleRow: [
    "bentRow",
    2,
    1,
    "Unsupported single-arm dumbbell row",
    "Brace in a hip hinge with one dumbbell hanging below your shoulder. Draw the elbow toward the back pocket. Keep your hips level and switch sides.",
  ],
  underRow: [
    "barRow",
    4,
    2,
    "Underhand barbell row",
    "Grip the bar with palms forward. Hold a steady hip hinge and draw the bar toward the waist. Keep your elbows close and lower slowly.",
  ],
  wideBarRow: [
    "barRow",
    4,
    2,
    "Wide-grip barbell row",
    "Take a slightly wider grip and hinge at the hips. Pull the bar toward the upper abdomen with elbows out. Keep your back angle constant.",
  ],
  rowPause: [
    "dbRow",
    2,
    1,
    "Paused bench-supported dumbbell row",
    "Brace one hand on a stable bench. Row toward the hip and hold for two seconds. Lower until the arm is long and repeat on both sides.",
  ],
  oneCableRow: [
    "row",
    4,
    1,
    "Single-arm seated cable row",
    "Sit tall and take a single handle. Pull the elbow toward the waist without rotating your shoulders. Extend the arm slowly and change hands.",
  ],
  wideCableRow: [
    "row",
    4,
    1,
    "Wide-grip seated cable row",
    "Use a long bar with your hands wider than shoulder width. Draw it toward your lower ribs. Keep the elbows out and avoid leaning back.",
  ],
  narrowLat: [
    "pulldown",
    4,
    0,
    "Close-grip lat pulldown",
    "Sit beneath the cable and take a narrow grip. Pull the handle to the upper chest with elbows close. Let the arms lengthen without rocking.",
  ],
  oneLat: [
    "pulldown",
    4,
    1,
    "Single-arm lat pulldown",
    "Take one high handle and secure your thighs. Pull your elbow down toward your side. Reach up under control and repeat on the other arm.",
  ],
  narrowPull: [
    "pullup",
    3,
    2,
    "Close-grip pull-up",
    "Use a secure bar with hands just inside shoulder width. Pull your chest upward without kicking. Lower with control.",
  ],
  scapPull: [
    "pullup",
    3,
    1,
    "Scapular pull-up",
    "Hang from a fixed bar with straight arms. Draw the shoulders down to lift your body slightly. Release slowly without bending the elbows.",
  ],
  oneStraight: [
    "straightPull",
    4,
    1,
    "Single-arm straight-arm cable pulldown",
    "Face a high pulley with a slight hip hinge. Sweep one handle toward the thigh with a nearly straight arm. Return without arching and switch sides.",
  ],
  dbLatPull: [
    "pullover",
    2,
    1,
    "Two-dumbbell floor pullover",
    "Lie down with a light dumbbell in each hand and palms facing. Reach both weights behind your head only as far as your ribs stay down. Return above the chest.",
  ],
  seatedPress: [
    "ohp",
    2,
    1,
    "Seated dumbbell shoulder press",
    "Sit tall on a stable seat with the weights beside your ears. Press above your shoulders without leaning back. Lower to your starting height.",
  ],
  singlePress: [
    "ohp",
    2,
    1,
    "Standing single-arm dumbbell shoulder press",
    "Hold one dumbbell beside the shoulder. Brace your trunk and press overhead without tilting. Return to shoulder level and switch sides.",
  ],
  altPress: [
    "ohp",
    2,
    1,
    "Alternating dumbbell shoulder press",
    "Keep both weights at shoulder level. Press one overhead and return it before lifting the other. Keep your knees still.",
  ],
  seatedSide: [
    "lateral",
    2,
    0,
    "Seated dumbbell lateral raise",
    "Sit upright with a dumbbell beside each hip. Lift both arms out just forward of the shoulders. Lower slowly without swinging.",
  ],
  oneSide: [
    "lateral",
    2,
    0,
    "Single-arm dumbbell lateral raise",
    "Keep a light weight at one side. Lead with the elbow and lift out to shoulder height. Avoid leaning and change arms.",
  ],
  altSide: [
    "lateral",
    2,
    1,
    "Alternating lateral raise",
    "Lift one dumbbell out to the side while keeping the other still. Lower completely and alternate. Avoid using momentum.",
  ],
  scaption: [
    "lateral",
    2,
    0,
    "Dumbbell scaption raise",
    "With thumbs up, raise the weights diagonally between a front raise and a side raise. Stop at shoulder height. Return without shrugging.",
  ],
  bentSide: [
    "lateral",
    2,
    1,
    "Bent-arm lateral raise",
    "Bend your elbows to right angles with forearms pointing forward. Raise both elbows out to the sides. Keep the forearms level as you lower.",
  ],
  altFront: [
    "frontRaise",
    2,
    0,
    "Alternating dumbbell front raise",
    "Lift one weight forward to shoulder level while the other stays down. Lower with control before changing sides. Keep your ribs down.",
  ],
  seatFront: [
    "frontRaise",
    2,
    0,
    "Seated dumbbell front raise",
    "Sit with your feet flat and the weights outside your thighs. Raise both arms forward to shoulder height. Lower without leaning back.",
  ],
  oneFront: [
    "frontRaise",
    2,
    0,
    "Single-arm dumbbell front raise",
    "Raise one weight in front of your shoulder with a soft elbow. Keep your shoulders level as it comes down. Change hands after the set.",
  ],
  cableFront: [
    "frontRaise",
    4,
    1,
    "Single-arm cable front raise",
    "Stand facing away from a low pulley. Draw the handle forward to shoulder height. Control the return and repeat with the other arm.",
  ],
  barFront: [
    "frontRaise",
    4,
    1,
    "Barbell front raise",
    "Take a light bar with a shoulder-width grip. Raise it in front of the body until the arms are horizontal. Lower without swinging your torso.",
  ],
  oneReverse: [
    "reverseFly",
    2,
    1,
    "Single-arm dumbbell reverse fly",
    "Keep a steady hip hinge. Open one arm out to the side with a small bend in the elbow. Avoid twisting and switch arms.",
  ],
  altReverse: [
    "reverseFly",
    2,
    1,
    "Alternating bent-over reverse fly",
    "Bend at the hips with the arms hanging below your shoulders. Lift one weight out to the side. Return it before raising the other.",
  ],
  rearCable: [
    "reverseFly",
    4,
    1,
    "Standing reverse cable fly",
    "Take the opposite handles at shoulder height. Spread the arms out to the sides with a slight bend at the elbows. Return slowly as the cables cross.",
  ],
  barCurl: [
    "dbBiceps",
    4,
    1,
    "Standing barbell biceps curl",
    "Grip a light bar with palms facing forward. Bend the elbows while keeping them beside the ribs. Lower the bar without rocking your body.",
  ],
  seatCurl: [
    "dbBiceps",
    2,
    0,
    "Seated dumbbell biceps curl",
    "Sit at the front of a firm seat with palms forward. Bring the dumbbells toward your shoulders. Keep the upper arms quiet as you lower.",
  ],
  altCurl: [
    "dbBiceps",
    2,
    0,
    "Alternating dumbbell biceps curl",
    "Face your palms forward and curl one weight at a time. Lower the first fully before the other moves. Avoid swinging your shoulders.",
  ],
  oneCurl: [
    "dbBiceps",
    2,
    0,
    "Single-arm dumbbell biceps curl",
    "Stand tall and hold one weight palm up. Bring it toward your shoulder with the elbow close to your side. Lower slowly and change arms.",
  ],
  altHammer: [
    "curl",
    2,
    0,
    "Alternating hammer curl",
    "Keep the palms facing your thighs. Lift one weight with your thumb leading. Lower it beside your hip before switching.",
  ],
  seatHammer: [
    "curl",
    2,
    0,
    "Seated hammer curl",
    "Sit upright with both palms facing in. Bend your elbows and lift both dumbbells together. Keep the wrists straight on the way down.",
  ],
  crossHammer: [
    "curl",
    2,
    1,
    "Cross-body hammer curl",
    "With a neutral grip, curl one dumbbell toward the opposite side of your chest. Keep the elbow close to the body. Lower and alternate.",
  ],
  oneCableCurl: [
    "cableCurl",
    4,
    0,
    "Single-arm cable biceps curl",
    "Face a low pulley and hold the handle palm up. Curl toward the same shoulder without shifting the elbow forward. Lower and switch hands.",
  ],
  ropeCurl: [
    "cableCurl",
    4,
    1,
    "Cable rope hammer curl",
    "Hold both ends of a rope on a low pulley with palms inward. Curl the rope toward your shoulders. Keep the upper arms still as you lower.",
  ],
  halfCurl: [
    "dbBiceps",
    2,
    1,
    "One-and-a-half dumbbell curl",
    "Curl both weights up. Lower halfway and curl again before returning fully. Count the sequence as one repetition.",
  ],
  zottman: [
    "dbBiceps",
    2,
    1,
    "Zottman curl",
    "Curl with palms up. Turn the palms down at the top and slowly lower the weights. Turn the palms forward again at the bottom.",
  ],
  singleKick: [
    "kickTriceps",
    2,
    1,
    "Single-arm triceps kickback",
    "Lean forward at the hips and hold one upper arm beside the trunk. Straighten the elbow behind you. Bend it slowly and switch arms.",
  ],
  altKick: [
    "kickTriceps",
    2,
    1,
    "Alternating dumbbell triceps kickback",
    "Hinge forward and keep both upper arms beside the ribs. Straighten one elbow and bend it back. Alternate without lifting the shoulders.",
  ],
  seatOver: [
    "overhead",
    2,
    1,
    "Seated overhead dumbbell triceps extension",
    "Sit tall and hold a single weight with both hands. Bend the elbows behind your head. Straighten the arms without arching your back.",
  ],
  singleOver: [
    "overhead",
    2,
    1,
    "Single-arm overhead triceps extension",
    "Hold a light dumbbell above one shoulder. Bend the elbow so the weight lowers behind the head. Extend upward and repeat on the other side.",
  ],
  ropePress: [
    "triceps",
    4,
    0,
    "Rope triceps pushdown",
    "Take a high pulley rope and tuck your elbows in. Press down and separate the ends slightly near the thighs. Control the return.",
  ],
  onePressdown: [
    "triceps",
    4,
    0,
    "Single-arm cable triceps pushdown",
    "Hold a high cable handle with your elbow by your ribs. Straighten the arm down beside the hip. Bend it slowly and change sides.",
  ],
  floorExt: [
    "overhead",
    2,
    1,
    "Lying dumbbell triceps extension",
    "Lie on your back and hold two light dumbbells above your shoulders. Bend your elbows to lower them beside your head. Keep the upper arms steady as you extend.",
  ],
  benchExt: [
    "overhead",
    4,
    1,
    "Dumbbell bench triceps extension",
    "Lie on a flat bench with palms facing each other. Bend the elbows to bring the weights beside your ears. Straighten the arms over the shoulders.",
  ],
  boxGoblet: [
    "chair",
    2,
    1,
    "Goblet box squat",
    "Hold a dumbbell against your chest in front of a stable seat. Sit back to touch the seat lightly. Drive through both feet to stand.",
  ],
  suitSquat: [
    "squat",
    2,
    1,
    "Dumbbell suitcase squat",
    "Hold one dumbbell beside each thigh. Bend your hips and knees together while the weights travel beside your legs. Stand without lifting the heels.",
  ],
  rackSquat: [
    "squat",
    2,
    1,
    "Double dumbbell front squat",
    "Hold a dumbbell at each shoulder. Squat with the chest tall and knees tracking over the toes. Keep the weights close as you stand.",
  ],
  prisoner: [
    "squat",
    0,
    0,
    "Prisoner squat",
    "Rest the fingertips behind your ears without pulling your head. Bend at the hips and knees. Stand with the chest open and feet flat.",
  ],
  overSquat: [
    "squat",
    0,
    1,
    "Bodyweight overhead squat",
    "Reach both arms overhead. Sit down only as far as you can keep your heels down and ribs steady. Stand with the arms still raised.",
  ],
  pauseSquat: [
    "squat",
    0,
    1,
    "Paused bodyweight squat",
    "Descend to a comfortable squat and stay still for two seconds. Keep the knees in line with your feet. Stand without bouncing.",
  ],
  gobletHalf: [
    "goblet",
    2,
    2,
    "One-and-a-half goblet squat",
    "Hold a single dumbbell close to the chest. Squat down, rise halfway and descend once more. Return to standing to complete one repetition.",
  ],
  gobletSplit: [
    "dbSplit",
    2,
    1,
    "Goblet split squat",
    "Take a split stance with a dumbbell held at chest level. Lower the back knee toward the floor. Rise through the front foot and switch legs after the set.",
  ],
  freeSplit: [
    "split",
    0,
    1,
    "Bodyweight split squat",
    "Keep your feet in a staggered stance with your hands in front of your chest. Lower straight down and stand without stepping. Repeat with the other leg forward.",
  ],
  gobletReverse: [
    "reverse",
    2,
    1,
    "Goblet reverse lunge",
    "Hold a dumbbell at the chest. Step back and lower the rear knee toward the floor. Push through the front foot to return and alternate.",
  ],
  dbForward: [
    "forwardLunge",
    2,
    1,
    "Dumbbell forward lunge",
    "Carry weights at your sides. Step forward and bend both knees under control. Push back to the start and alternate legs.",
  ],
  gobletSide: [
    "sideLunge",
    2,
    1,
    "Goblet lateral lunge",
    "Hold the weight against the chest with feet wide. Shift the hips back toward one bent knee while the other leg stays long. Return to centre and alternate.",
  ],
  oneExt: [
    "ext",
    4,
    0,
    "Single-leg machine knee extension",
    "Align the working knee with the machine pivot. Lift the shin pad with one leg while the other stays clear. Lower slowly and change sides.",
  ],
  freeExt: [
    "ext",
    1,
    0,
    "Seated bodyweight knee extension",
    "Sit on a sturdy chair with both feet down. Straighten one knee and briefly hold the leg out. Lower the foot and alternate legs.",
  ],
  wallSlideSquat: [
    "wallSit",
    1,
    0,
    "Wall squat",
    "Place your back against a clear wall and set your feet ahead. Slide down a comfortable distance. Push through the feet to slide back up.",
  ],
  barRdl: [
    "rdl",
    4,
    2,
    "Barbell Romanian deadlift",
    "Start standing with the bar close to your thighs. Move your hips back with slightly bent knees. Stop before your back rounds and drive the hips forward.",
  ],
  oneRdl: [
    "rdl",
    2,
    2,
    "Single-leg dumbbell Romanian deadlift",
    "Stand on one leg with light weights. Tip forward from the hip as the other leg extends behind you. Keep the hips square and repeat on both legs.",
  ],
  balanceHinge: [
    "hinge",
    0,
    1,
    "Single-leg bodyweight hip hinge",
    "Balance on one slightly bent leg with your hands on your hips. Reach your free leg back while tilting forward. Stand tall and change sides.",
  ],
  goodMorning: [
    "hinge",
    0,
    0,
    "Bodyweight good morning",
    "Touch your fingers to the sides of your head. Push the hips back until you feel your hamstrings stretch. Keep your spine steady as you stand.",
  ],
  dbGood: [
    "hinge",
    2,
    1,
    "Dumbbell good morning",
    "Hold a dumbbell close to your chest. With soft knees, push your hips behind you and tip forward. Straighten the hips before your lower back rounds.",
  ],
  barStance: [
    "kickstand",
    4,
    2,
    "Staggered-stance barbell Romanian deadlift",
    "Place one foot a short step behind you for balance. Slide the bar down the front thigh as you hinge. Stand through the front foot and switch legs.",
  ],
  oneLegCurl: [
    "legCurl",
    4,
    1,
    "Single-leg seated hamstring curl",
    "Use a machine with independent pads. Keep the thigh down and pull one heel toward the seat. Return slowly, then switch legs.",
  ],
  proneCurl: [
    "legCurl",
    0,
    0,
    "Prone bodyweight hamstring curl",
    "Lie face down with legs long. Bend both knees and bring the heels toward your hips without lifting the thighs. Lower your feet slowly.",
  ],
  altProneCurl: [
    "legCurl",
    0,
    0,
    "Alternating prone hamstring curl",
    "Rest face down and keep the front of your hips on the mat. Bend one knee at a time. Lower that foot fully before switching.",
  ],
  standCurl: [
    "legCurl",
    1,
    0,
    "Standing hamstring curl with support",
    "Hold a fixed support and keep both knees close together. Bend one knee to bring your heel behind you. Lower and change legs.",
  ],
  longBridge: [
    "ham",
    0,
    1,
    "Long-lever glute bridge",
    "Place both feet farther from your hips than in a standard bridge. Keep the soles down and press through the heels. Lift the pelvis without arching your back.",
  ],
  heelSingle: [
    "ham",
    0,
    2,
    "Single-leg heel-dig bridge",
    "Dig one heel into the floor with the toes up. Keep the other foot lifted and raise your hips without twisting. Lower and switch sides.",
  ],
  frogBridge: [
    "bridge",
    0,
    0,
    "Frog pump",
    "Lie down and bring the soles of your feet together. Let your knees open comfortably. Lift the hips by squeezing the glutes, then lower gently.",
  ],
  pulseBridge: [
    "bridge",
    0,
    1,
    "Glute bridge pulses",
    "Lift your hips into a bridge and keep the ribs down. Move a short distance down and up near the top. Lower fully after the set.",
  ],
  pauseBridge: [
    "bridge",
    0,
    0,
    "Glute bridge with a top pause",
    "Push through both feet to raise your hips. Hold the top position for two seconds without arching. Lower the pelvis gently.",
  ],
  sideBridge: [
    "bridge",
    0,
    0,
    "Wide-stance glute bridge",
    "Set the feet wider than the hips and turn the toes slightly out. Lift your pelvis with the knees tracking the toes. Lower without letting them collapse inward.",
  ],
  staggerBridge: [
    "bridge",
    0,
    1,
    "Staggered-stance glute bridge",
    "Move one foot a little farther away. Push mainly through the closer heel to raise your hips. Keep the pelvis level and swap the foot positions.",
  ],
  dbOneBridge: [
    "dbBridge",
    2,
    2,
    "Single-leg dumbbell glute bridge",
    "Secure a light dumbbell across the hips with both hands. Lift one foot and raise the pelvis through the planted heel. Lower slowly and switch legs.",
  ],
  dbFrog: [
    "dbBridge",
    2,
    1,
    "Dumbbell frog pump",
    "Keep the soles together and knees comfortably apart. Secure a light weight at the hips. Lift and lower in a controlled range without arching.",
  ],
  freeThrust: [
    "hipThrust",
    1,
    1,
    "Bodyweight hip thrust on a bench",
    "Rest the upper back against a fixed bench. Plant your feet and drive your hips up until the torso is level. Keep the chin tucked as you lower.",
  ],
  dbThrust: [
    "hipThrust",
    2,
    1,
    "Dumbbell hip thrust",
    "Brace your upper back on a stable bench. Hold a padded dumbbell across the hips. Push through your feet and pause with hips level.",
  ],
  oneThrust: [
    "hipThrust",
    1,
    2,
    "Single-leg bodyweight hip thrust",
    "Support the upper back on a fixed bench. Lift one knee and drive through the other foot. Keep your pelvis level and train both sides.",
  ],
  straightKick: [
    "kickback",
    0,
    0,
    "Quadruped straight-leg kickback",
    "From hands and knees, extend one leg behind you. Lift it to hip level without bending the lower back. Lower and repeat on the other side.",
  ],
  standKick: [
    "kickback",
    1,
    0,
    "Standing hip extension with support",
    "Stand tall beside a fixed support. Move one straight leg a short distance back. Keep your pelvis facing forward and switch sides.",
  ],
  standSide: [
    "hipAbduction",
    1,
    0,
    "Standing hip abduction with support",
    "Hold a fixed support and point the toes ahead. Raise one leg to the side without leaning. Lower slowly and change legs.",
  ],
  dbSingleCalf: [
    "singleCalf",
    2,
    1,
    "Single-leg dumbbell calf raise",
    "Hold a weight beside the working leg and use your other hand for support. Rise onto the ball of one foot. Lower the heel slowly and switch.",
  ],
  freeCalf: [
    "calf",
    0,
    0,
    "Free-standing calf raise",
    "Stand with your feet parallel and arms by your sides. Lift both heels together without rolling your ankles out. Lower them slowly.",
  ],
  sitCalf: [
    "machineCalf",
    1,
    0,
    "Seated bodyweight calf raise",
    "Sit on a firm chair with your knees above your ankles. Press through the balls of your feet and lift both heels. Lower them to the floor.",
  ],
  sitDbCalf: [
    "machineCalf",
    2,
    0,
    "Seated dumbbell calf raise",
    "Sit with feet flat and hold light weights on the thighs just above the knees. Raise both heels. Lower under control without bouncing.",
  ],
  bendCalf: [
    "calf",
    1,
    1,
    "Bent-knee calf raise",
    "Hold a steady support and bend the knees slightly. Keep the same knee angle as you raise your heels. Let them come down slowly.",
  ],
  calfHalf: [
    "calf",
    1,
    1,
    "One-and-a-half calf raise",
    "Hold a stable support and rise onto your toes. Lower halfway and rise again. Finish by bringing the heels to the floor.",
  ],
  toeCrunch: [
    "crunch",
    0,
    1,
    "Vertical leg crunch with toe reach",
    "Lie down and raise the legs with knees soft. Reach toward your toes as you curl the shoulders up. Lower without swinging your legs.",
  ],
  crossCrunch: [
    "crunch",
    0,
    1,
    "Cross-body crunch",
    "Plant both feet. Curl one shoulder toward the opposite knee while keeping the pelvis down. Return to the mat and alternate.",
  ],
  longCrunch: [
    "crunch",
    0,
    1,
    "Long-arm crunch",
    "Reach both arms behind your head without lifting the ribs. Curl your shoulder blades off the mat with the arms beside your ears. Lower slowly.",
  ],
  armCrunch: [
    "crunch",
    0,
    0,
    "Ceiling reach crunch",
    "Lie with feet flat and arms pointing upward. Reach toward the ceiling by lifting your shoulder blades. Keep the neck relaxed on the return.",
  ],
  tuckCrunch: [
    "reverseCrunch",
    0,
    1,
    "Double crunch",
    "Start on your back with the hips and knees bent. Curl your shoulders and pelvis toward each other. Return both ends slowly without swinging.",
  ],
  legLower: [
    "deadbug",
    0,
    2,
    "Lying double leg lowering",
    "Start with both legs raised and knees soft. Lower them together only while the lower back stays steady. Lift them again without momentum.",
  ],
  altLower: [
    "deadbug",
    0,
    1,
    "Alternating straight leg lowering",
    "Raise both legs and rest your arms on the mat. Lower one leg while the other stays high. Bring it back before changing legs.",
  ],
  marchCore: [
    "heelTap",
    0,
    0,
    "Supine abdominal march",
    "Lie with both feet on the floor and brace gently. Raise one bent knee over the hip. Return the foot quietly before lifting the other.",
  ],
  armBug: [
    "deadbug",
    0,
    0,
    "Dead bug with arms only",
    "Hold the knees over the hips and point your hands up. Reach one arm behind you without moving the legs. Bring it up and switch.",
  ],
  legBug: [
    "deadbug",
    0,
    1,
    "Dead bug with legs only",
    "Keep both arms vertical and knees bent over the hips. Extend one leg toward the floor while keeping the trunk still. Bend it back and alternate.",
  ],
  birdArm: [
    "bird",
    0,
    0,
    "Quadruped arm reach",
    "Place hands under the shoulders and knees under the hips. Reach one arm forward while the knees stay still. Lower and switch arms.",
  ],
  birdLeg: [
    "bird",
    0,
    0,
    "Quadruped leg extension",
    "Keep both hands down and your hips parallel to the mat. Extend one leg behind you to trunk height. Return the knee and alternate.",
  ],
  plankReach: [
    "shoulderTap",
    0,
    2,
    "High plank with alternating arm reach",
    "Start in a high plank with feet wide. Reach one hand forward without turning the hips. Put the palm back under the shoulder and switch sides.",
  ],
};
const variantGear = [[], [], [], [], []];
for (const [id, [base, gear, level, title, cue]] of Object.entries(
  movementVariants,
)) {
  exercises[id] = [title, cue];
  variantGear[gear].push(id);
}
const focusNames = {
  balanced: "Balanced",
  glutes: "Glutes & legs",
  upper: "Upper body",
  core: "Core & waist",
};
const categories = {
  hips: "bridgeMarch kickback hydrant clam kickstand cableBack walkout bridge ham hinge rdl oneBridge dbBridge hipThrust deadlift hipAbduction",
  legs: "sideLunge sumo forwardLunge wallSit singleCalf dbReverse sumoDB machineCalf halfSquat chair squat split splitSlow dbSplit reverse goblet leg legCurl ext squatMachine calf dbCalf backSquat",
  push: "narrowPush staggerPush scapPush wallTriceps squeeze pecDeck wall knees incline push pause slow offset pike floor ohp bench chest inclineBench pausePress barBench",
  pull: "swimmer proneY bentRow pullover dbShrug facePull straightPull barRow elbowRow towel reach prone row dbRow pulldown pullup",
  core: "crunch reverseCrunch bicycle tabletopCrunch heelTap hollow shoulderTap mountain highPlank bearHold kneeSide dbCrunch suitcaseMarch cableCrunch pallof deadbug bird sidePlank plank",
};
function groupOf(id) {
  id = movementVariants[id]?.[0] ?? id;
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
function availableMoves(track, profile) {
  const home =
    "walkout halfSquat elbowRow knees wall incline push chair squat split hinge bridge ham calf deadbug bird prone towel selfCurl slide pause slow offset pike splitSlow oneBridge reverse reach sidePlank hipAbduction plank".split(
      " ",
    );
  home.push(
    ...[
      "crunch",
      "reverseCrunch",
      "bicycle",
      "tabletopCrunch",
      "heelTap",
      "hollow",
      "shoulderTap",
      "mountain",
      "highPlank",
      "bearHold",
      "kneeSide",
      "bridgeMarch",
      "kickback",
      "hydrant",
      "clam",
      "sideLunge",
      "sumo",
      "forwardLunge",
      "wallSit",
      "singleCalf",
      "narrowPush",
      "staggerPush",
      "scapPush",
      "swimmer",
      "proneY",
      "wallTriceps",
    ],
  );
  home.push(...variantGear[0], ...variantGear[1]);
  if (profile && hasBar(profile)) home.push("pullup", ...variantGear[3]);
  const dumbbells =
    "goblet dbRow floor rdl lateral curl ohp dbSplit dbBridge dbCalf overhead reverseFly pausePress".split(
      " ",
    );
  dumbbells.push(
    ...[
      "dbCrunch",
      "suitcaseMarch",
      "dbReverse",
      "sumoDB",
      "kickstand",
      "bentRow",
      "frontRaise",
      "dbBiceps",
      "kickTriceps",
      "squeeze",
      "pullover",
      "dbShrug",
    ],
  );
  return track === "Gym"
    ? Object.keys(exercises)
    : track === "Dumbbells"
      ? home.concat(dumbbells, variantGear[2])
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
  ...[
    "bicycle",
    "heelTap",
    "shoulderTap",
    "mountain",
    "kneeSide",
    "bridgeMarch",
    "kickback",
    "hydrant",
    "clam",
    "sideLunge",
    "forwardLunge",
    "singleCalf",
    "staggerPush",
    "suitcaseMarch",
    "dbReverse",
    "kickstand",
    "pallof",
    "cableLateral",
    "cableBack",
  ],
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
for (const id of "legPush singleFloor altFloor altBench singleMachine oneFly armSwim oneReach oneShrug altRow singleRow rowPause oneCableRow oneLat oneStraight singlePress altPress oneSide altSide altFront oneFront cableFront oneReverse altReverse altCurl oneCurl altHammer crossHammer oneCableCurl singleKick altKick singleOver onePressdown gobletSplit freeSplit gobletReverse dbForward gobletSide oneExt freeExt oneRdl balanceHinge barStance oneLegCurl altProneCurl standCurl heelSingle staggerBridge dbOneBridge oneThrust straightKick standKick standSide dbSingleCalf crossCrunch altLower marchCore armBug legBug birdArm birdLeg plankReach".split(
  " ",
))
  unilateral.add(id);
const accessories = new Set([
  ...[
    "crunch",
    "reverseCrunch",
    "bicycle",
    "tabletopCrunch",
    "heelTap",
    "hollow",
    "shoulderTap",
    "mountain",
    "highPlank",
    "bearHold",
    "kneeSide",
    "bridgeMarch",
    "kickback",
    "hydrant",
    "clam",
    "wallSit",
    "singleCalf",
    "scapPush",
    "swimmer",
    "proneY",
    "wallTriceps",
    "dbCrunch",
    "suitcaseMarch",
    "frontRaise",
    "dbBiceps",
    "kickTriceps",
    "pullover",
    "dbShrug",
    "pallof",
    "cableCurl",
    "facePull",
    "straightPull",
    "cableCrunch",
    "cableLateral",
    "pecDeck",
    "cableBack",
    "machineCalf",
  ],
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

// Keep the same main lifts for four weeks so logs remain comparable.
// Floor drills train the upper back, but cannot reproduce a loaded vertical pull.
function advancedHome(p) {
  return (
    p.track === "Bodyweight" &&
    p.age >= 18 &&
    p.age < 65 &&
    p.level === "Advanced" &&
    p.bodyVersion !== 1
  );
}
function askPullups(p) {
  return (
    advancedHome(p) ||
    ((p.bodyVersion ?? 3) >= 3 &&
      p.level === "Regular" &&
      p.track === "Bodyweight" &&
      p.age >= 18 &&
      p.age < 65)
  );
}
function hasBar(p) {
  return askPullups(p) && Number.isInteger(p.pullups) && p.pullups >= 6;
}
function barRange(p) {
  const high = Math.min(
    p.goal === "strength" ? 8 : p.goal === "endurance" ? 20 : 12,
    Math.floor(p.pullups * 0.75),
  );
  return high === 4 ? "4" : Math.max(4, high - 3) + "–" + high;
}

function homeSession(p, index, focus, press, range) {
  const { capacity, goal, days, minutes, recovery } = p;
  const split = days === 4,
    lower = split && index % 2 === 1;
  const slot = split ? Math.floor(index / 2) : index;
  const strength = goal === "strength",
    endurance = goal === "endurance";
  const tired = recovery === "tired";
  const presses = {
    [press]: press === "offset" ? (strength ? "4–6" : "4–8") : range,
  };
  if (capacity >= 16) presses.pause ??= strength ? "5–8" : "8–14";
  if (capacity >= 22) presses.slow ??= strength ? "5–8" : "8–14";
  if (capacity >= 25) presses.offset ??= strength ? "4–6" : "4–8";
  if (capacity >= 12)
    presses.push ??= pushPrescription(capacity, "endurance")[1];
  const choices = Object.keys(presses);
  // Easier regressions are voluntary alternatives, never part of the advanced rotation.
  if (adaptive(p) && capacity >= 8) {
    presses.incline = "8–15";
    presses.knees = "8–15";
  }
  const push = choices[slot % choices.length];
  const pull = hasBar(p)
    ? ["pullup", "elbowRow", "pullup"][slot]
    : ["elbowRow", "towel", "reach"][slot];
  const knee = ["splitSlow", "halfSquat", "reverse"][slot];
  const hip = ["walkout", "oneBridge", "ham"][slot];
  const core = ["sidePlank", "plank", "deadbug"][slot];
  const shoulder = capacity >= 16 ? "pike" : "slide";
  let ids;
  if (lower) {
    ids = [
      knee,
      hip,
      slot ? "calf" : "reverse",
      core,
      slot ? "hipAbduction" : "calf",
      slot ? "ham" : "hipAbduction",
    ];
    if (focus === "glutes") ids.unshift(hip);
    if (focus === "core") ids.splice(2, 0, core);
  } else if (split) {
    ids = slot
      ? [pull, push, "selfCurl", "reach", shoulder, "plank"]
      : [push, pull, shoulder, "prone", "selfCurl", "sidePlank"];
  } else {
    const legs = slot === 1 ? [hip, knee] : [knee, hip];
    const upper = slot === 1 ? [pull, push] : [push, pull];
    const priority = {
      balanced: [legs[0], ...upper, legs[1], core],
      upper: [push, pull, ...legs, core],
      glutes:
        slot === 1 ? [knee, ...upper, hip, core] : [hip, ...upper, knee, core],
      core: [legs[0], ...upper, core, legs[1]],
    }[focus];
    if (focus === "core" && minutes > 30) priority.unshift(core);
    const extra = ["prone", "selfCurl", shoulder][slot];
    ids = [...priority, extra];
    if (focus === "upper") ids.splice(4, 0, extra);
    if (focus === "glutes")
      ids.splice(4, 0, slot === 1 ? "hipAbduction" : "calf");
  }
  ids = [...new Set(ids)];
  // A swap only affects its own slot and never supplies equipment the user lacks.
  const families = [
    Object.keys(presses),
    ["elbowRow", "towel", "reach", ...(hasBar(p) ? ["pullup"] : [])],
    ["splitSlow", "reverse", "halfSquat"],
    ["walkout", "oneBridge", "ham"],
    ["sidePlank", "deadbug", "plank", "bird"],
    ["prone", "slide"],
  ];
  const original = ids.slice();
  const family = (i) =>
    families.find((group) => group.includes(original[i])) || [];
  ids.forEach((id, i) => {
    const swap = p.swaps?.[index + "-" + i];
    if (family(i).includes(swap) && !ids.includes(swap)) ids[i] = swap;
  });
  const moves = [];
  // Estimate from working time, both sides, full inter-set rests, and transitions.
  // Reserve five minutes to warm up. Additional warm-up or recovery may take longer.
  let remaining = (minutes - 5) * 60;
  for (const [i, id] of ids.entries()) {
    const [title, cue] = exercises[id];
    const light = [
      "prone",
      "slide",
      "selfCurl",
      "calf",
      "hipAbduction",
      "reach",
      "bird",
      "deadbug",
      "sidePlank",
      "plank",
    ].includes(id);
    const timed = ["sidePlank", "plank"].includes(id);
    let reps = endurance
      ? "15–20"
      : light
        ? "12–18"
        : strength
          ? "6–10"
          : "8–12";
    if (Object.hasOwn(presses, id)) reps = presses[id];
    if (id === "pullup") reps = barRange(p);
    if (["bird", "deadbug"].includes(id)) reps = "8–12";
    if (timed) reps = "25–45 s";
    if (id === "pike") reps = "5–10";
    if (id === "walkout") reps = "4–8";
    if (id === "halfSquat") reps = endurance ? "15–20" : "10–15";
    if (id === "elbowRow") reps = endurance ? "15–20" : "10–15";
    const rest = light
      ? 75
      : endurance
        ? 90
        : strength && minutes > 30
          ? 150
          : 120;
    const perSet = timed
      ? 30
      : id === "walkout"
        ? 45
        : Math.max(
            30,
            parseInt(reps) *
              (id === "slow" || id === "splitSlow" || id === "halfSquat"
                ? 5
                : 3),
          );
    const work = perSet * (unilateral.has(id) ? 2 : 1);
    const cost = (n) => n * work + (n - 1) * rest + 45;
    let count = 3;
    if (
      goal === "muscle" &&
      !light &&
      ((minutes === 60 && i < 3) || (minutes === 45 && i === 0))
    )
      count = 4;
    // Make room for dedicated trunk work even on short full-body days.
    if (focus === "core" && !split && minutes === 30 && i === 0) count = 2;
    if (i >= 2 && !adaptive(p)) {
      const reserve =
        focus === "core" && !split && minutes === 30 && i === 2 ? 240 : 0;
      while (count > 2 && cost(count) + reserve > remaining) count--;
      if (i >= 3 && cost(count) > remaining) break;
    }
    remaining -= cost(count);
    // Do not refill time freed up by a recovery day with additional exercises.
    if (tired) count = 2;
    moves.push({
      id,
      title,
      cue,
      count,
      rest,
      reps: reps + (unilateral.has(id) ? " / side" : ""),
      alternatives: family(i).filter((alt) => alt !== id && !ids.includes(alt)),
    });
  }
  return moves;
}

// V1 and V2 saves keep their original session order and prescriptions.
function adaptive(p) {
  return p.age >= 18 && (p.bodyVersion ?? 3) >= 3 && !p.custom;
}
const primaryPatterns = {
  knee: "chair squat split reverse splitSlow halfSquat goblet dbSplit leg squatMachine backSquat",
  hip: "bridge hinge ham walkout oneBridge dbBridge rdl hipThrust deadlift legCurl",
  press:
    "wall knees incline push pause slow offset floor pausePress chest bench inclineBench barBench",
  back: "elbowRow towel reach dbRow row pullup pulldown",
  core: "deadbug bird plank sidePlank",
};
const patternOf = new Map(
  Object.entries(primaryPatterns).flatMap(([key, list]) =>
    list.split(" ").map((id) => [id, key]),
  ),
);
function orderedSlots(ids, focus, upperLower) {
  if (upperLower) {
    const core = ids.find((id) => patternOf.get(id) === "core");
    if (focus !== "core" || !core) return ids;
    const rest = ids.filter((id) => id !== core);
    rest.splice(2, 0, core);
    return rest;
  }
  // Cover push, pull and at least one leg pattern before any isolation work.
  // On short days alternate the lower-body emphasis, retaining the focus.
  const chosen = new Set(),
    used = new Set();
  for (const id of ids) {
    const pattern = patternOf.get(id);
    if (!pattern || pattern === "core") continue;
    const category = ["knee", "hip"].includes(pattern) ? "lower" : pattern;
    if (!used.has(category)) {
      chosen.add(id);
      used.add(category);
    }
  }
  if (focus === "core") {
    const core = ids.find((id) => patternOf.get(id) === "core");
    if (core) chosen.add(core);
  }
  for (const id of ids)
    if (patternOf.has(id) && patternOf.get(id) !== "core") chosen.add(id);
  return [...new Set([...chosen, ...ids])];
}

function variants(p, experienced, press) {
  const advanced = experienced && p.level === "Advanced";
  const free = p.track === "Bodyweight",
    gym = p.track === "Gym";
  const families = [
    ["deadbug", "bird", ...(experienced ? ["plank", "sidePlank"] : [])],
    ["calf", "dbCalf"],
    ["triceps", "overhead"],
    ["prone", "slide", "reverseFly"],
    ["lateral", "ohp"],
  ];
  if (free) {
    families.push(
      [
        "chair",
        "squat",
        "split",
        ...(experienced ? ["reverse", "splitSlow", "halfSquat"] : []),
      ],
      ["bridge", "ham", ...(experienced ? ["oneBridge", "walkout"] : [])],
      ["towel", "elbowRow", "reach", "pullup"],
      [
        press,
        "wall",
        ...(p.capacity >= 3 ? ["incline", "knees"] : []),
        ...(p.capacity >= 8 ? ["push"] : []),
        ...(experienced && p.capacity >= 16 ? ["pause"] : []),
        ...(experienced && p.capacity >= 22 ? ["slow"] : []),
        ...(advanced && p.capacity >= 25 ? ["offset"] : []),
      ],
    );
  } else {
    families.push(
      [
        "goblet",
        "leg",
        "split",
        ...(experienced ? ["squatMachine", "dbSplit"] : []),
        ...(advanced && gym ? ["backSquat"] : []),
      ],
      ["bridge", "dbBridge", "hipThrust", ...(experienced ? ["rdl"] : [])],
      ["row", "pulldown", "dbRow"],
      [
        "chest",
        "floor",
        ...(experienced ? ["pausePress", "inclineBench", "bench"] : []),
        ...(advanced && gym ? ["barBench"] : []),
      ],
    );
  }
  const allowed = new Set(availableMoves(p.track, p));
  return families.map((family) =>
    [...new Set(family)].filter((id) => allowed.has(id)),
  );
}
function chooseVariants(p, index, base, experienced, press) {
  const groups = variants(p, experienced, press);
  const ids = [...base];
  const options = base.map((id) => groups.find((g) => g.includes(id)) || []);
  ids.forEach((id, i) => {
    const swap = p.swaps?.[index + "-" + i];
    if (
      options[i].includes(swap) &&
      !base.includes(swap) &&
      !ids.includes(swap)
    )
      ids[i] = swap;
  });
  return ids.map((id, i) => ({
    id,
    alternatives: options[i].filter(
      (other) =>
        !ids.includes(other) && (!base.includes(other) || other === base[i]),
    ),
  }));
}
function repBounds(move) {
  const [low, high = low] = move.reps.split(" ")[0].split("–").map(Number);
  return { low, high, timed: holds.has(move.id) };
}
// Estimate from the midpoint of a range. Keep the full prescribed rests
// between sets. Time includes both limbs, setup, and a five-minute warm-up.
function setSeconds(move) {
  const { low, high, timed } = repBounds(move);
  const pace = timed
    ? 1
    : {
        halfPush: 5,
        pikePause: 5,
        proneHold: 5,
        rowPause: 5,
        halfCurl: 5,
        pauseSquat: 5,
        gobletHalf: 5,
        pauseBridge: 5,
        dbThrust: 5,
        calfHalf: 5,
        slow: 5,
        splitSlow: 5,
        halfSquat: 5,
        pause: 5,
        pausePress: 4,
        walkout: 6,
      }[move.id] || 3;
  const one = Math.ceil(((low + high) / 2) * pace);
  return unilateral.has(move.id) ? one * 2 + 5 : one;
}
function duration(moves) {
  return moves.reduce(
    (s, m) => s + 30 + setSeconds(m) * m.count + m.rest * (m.count - 1),
    300,
  );
}
function budgetMoves(p, candidates, split, focus, day) {
  const conservative = p.age >= 65 || ["New", "Returning"].includes(p.level);
  const advanced = p.level === "Advanced" && !conservative;
  const cap = p.minutes === 30 ? 5 : p.minutes === 45 ? 6 : 7;
  const moves = [];
  let left = p.minutes * 60 - 300;
  function addMove() {
    const m = candidates[moves.length];
    if (!m || moves.length >= cap) return false;
    const cost = 30 + setSeconds(m) * 2 + m.rest;
    if (cost > left) return false;
    moves.push({ ...m, count: 2 });
    left -= cost;
    return true;
  }
  function addSet(i) {
    const m = moves[i];
    if (!m || conservative) return;
    const cost = setSeconds(m) + m.rest;
    if (cost > left) return;
    m.count++;
    left -= cost;
  }
  // Protect a later slot when a swap takes longer than the original exercise.
  const requested = candidates.findLastIndex(
    (m, i) => m.id === p.swaps?.[day + "-" + i],
  );
  const base = Math.max(!split && focus === "core" ? 4 : 3, requested + 1);
  while (moves.length < base && addMove()) {}
  // Main lifts receive volume before optional accessories. Recovery never
  // trades the removed sets for extra movements.
  for (let i = 0; i < moves.length; i++) addSet(i);
  if (advanced && p.goal === "muscle" && p.minutes >= 45) {
    for (let i = 0; i < (p.minutes === 60 ? 3 : 1); i++)
      if (moves[i]?.count === 3 && !accessories.has(moves[i].id)) addSet(i);
  }
  while (addMove()) addSet(moves.length - 1);
  if (p.recovery === "tired") for (const m of moves) m.count = 2;
  return moves;
}

// Only compare like-for-like entries. A missed minimum means reducing the
// difficulty first. Do not infer an external weight from age or body mass.
function nextTarget(move, history, profile, action) {
  const [last, prior] = history;
  if (!last || last.id !== move.id || last.reps == null || !adaptive(profile))
    return null;
  const { low, high, timed } = repBounds(move);
  const step = timed ? 5 : 1;
  const recovering =
    profile.recovery === "tired" ||
    ["recover", "short", "rest"].includes(action);
  if (last.reps < low) return { kind: "ease", value: low };
  const atTop = (m) =>
    m?.id === move.id && m.reps >= high && m.effort === "easy";
  if (
    !recovering &&
    !action &&
    atTop(last) &&
    atTop(prior) &&
    last.unit === prior.unit &&
    last.load === prior.load
  ) {
    const loaded =
      !availableMoves("Bodyweight").includes(move.id) && move.id !== "pullup";
    if (loaded && !last.load) return { kind: "match", value: high };
    return { kind: loaded ? "load" : "variation", value: low };
  }
  const hard = last.effort === "hard";
  const canAdd =
    !recovering &&
    (!action || action === "progress") &&
    (last.effort === "easy" ||
      (action === "progress" && last.effort === "steady"));
  const value = Math.min(
    high,
    Math.max(low, last.reps + (hard ? -step : canAdd ? step : 0)),
  );
  return { kind: hard && value === low ? "ease" : "match", value };
}

// The broad focus stays compatible with existing logs and the coach API.
// Sub-priorities are local, and change exercise selection and set allocation.
const emphasisOptions = {
  balanced: {},
  upper: {
    all: "Across the whole region",
    chest: "Chest",
    back: "Back muscles",
    shoulders: "Shoulders",
    arms: "Arms",
  },
  glutes: { all: "Across the whole region", hips: "Glutes", legs: "Legs" },
  core: {
    mixed: "Crunches and stability",
    stable: "Stability without crunches",
  },
};
function priorityFor(p) {
  const options = emphasisOptions[p.focus] || {};
  if (Object.hasOwn(options, p.emphasis)) return p.emphasis;
  if (p.focus === "core") return p.age >= 65 ? "stable" : "mixed";
  return "all";
}
function mayTrainHard(p) {
  return (
    p.age >= 18 &&
    p.age < 65 &&
    ["Regular", "Advanced"].includes(p.level) &&
    ["normal", "fresh"].includes(p.recovery)
  );
}
function isHardcore(p) {
  return (
    (p.bodyVersion ?? 4) >= 4 &&
    p.intensity === "hardcore" &&
    mayTrainHard(p) &&
    !p.custom
  );
}
const holds = new Set(
  "plank sidePlank highPlank bearHold wallSit kneeSide hollow".split(" "),
);
const flexion = new Set(
  "crunch reverseCrunch tabletopCrunch bicycle cableCrunch dbCrunch".split(" "),
);
const families4 = {
  press:
    "wall incline knees push pause slow offset narrowPush staggerPush floor pausePress squeeze chest bench inclineBench barBench",
  back: "elbowRow reach towel dbRow bentRow pulldown row barRow pullup",
  knee: "chair squat split sumo reverse forwardLunge sideLunge splitSlow halfSquat goblet dbSplit dbReverse sumoDB leg squatMachine backSquat",
  hip: "bridge ham oneBridge bridgeMarch walkout hinge dbBridge rdl kickstand hipThrust deadlift",
  flex: [...flexion].join(" "),
  brace:
    "heelTap bird deadbug kneeSide plank sidePlank highPlank bearHold shoulderTap mountain hollow suitcaseMarch pallof",
  shoulder:
    "slide proneY pike scapPush lateral frontRaise ohp cableLateral reverseFly",
  rear: "prone reach swimmer proneY reverseFly facePull straightPull dbShrug pullover",
  curl: "selfCurl curl dbBiceps cableCurl",
  triceps: "wallTriceps narrowPush overhead kickTriceps triceps",
  glute: "hipAbduction clam kickback hydrant cableBack",
  calf: "calf singleCalf dbCalf machineCalf",
  quad: "wallSit ext",
  ham: "ham walkout legCurl kickstand",
  fly: "narrowPush staggerPush incline push squeeze pausePress floor fly pecDeck inclineBench",
};
const pool4 = Object.fromEntries(
  Object.entries(families4).map(([k, v]) => [k, v.split(" ")]),
);
// Keep existing rankings stable. New sessions may rotate the lead movement
// on later days. An explicit swap always takes precedence.
const variantRoles = {
  closeKnees: "triceps",
  wallNarrow: "triceps",
  inclineClose: "triceps",
  closeBar: "triceps",
  flatFly: "fly",
  floorFly: "fly",
  inclineFly: "fly",
  diamond: "triceps",
  wallSlideSquat: "quad",
  oneLegCurl: "ham",
  longBridge: "ham",
  heelSingle: "ham",
  birdArm: "brace",
  birdLeg: "brace",
  plankReach: "brace",
};
for (const [id, [base]] of Object.entries(movementVariants)) {
  if (flexion.has(base)) flexion.add(id);
  for (const [role, ids] of Object.entries(pool4)) {
    if (variantRoles[id] ? variantRoles[id] === role : ids.includes(base))
      ids.push(id);
  }
}
const directRoles = {
  core: ["flex", "brace"],
  upper: ["press", "back", "shoulder", "rear", "fly", "curl", "triceps"],
  glutes: ["knee", "hip", "glute", "ham", "quad"],
  hips: ["hip", "glute"],
  legs: ["knee", "quad", "ham", "calf"],
  chest: ["press", "fly"],
  back: ["back", "rear"],
  shoulders: ["shoulder"],
  arms: ["curl", "triceps"],
  balanced: [],
};
function focusedSets(workouts) {
  return workouts
    .flatMap((w) => w.moves)
    .reduce((n, m) => n + (m.priority ? m.count : 0), 0);
}
// One technical rating per movement for the planner, alternatives and directory.
const movementDifficulty = (() => {
  const hard = new Set(
    "offset pike splitSlow walkout halfSquat barBench backSquat pullup deadlift hollow staggerPush kickstand barRow".split(
      " ",
    ),
  );
  const easy = new Set(
    "knees wall incline chair squat split hinge bridge calf deadbug bird prone towel selfCurl slide goblet floor lateral curl leg legCurl chest row pulldown triceps ext reach dbBridge dbCalf hipAbduction plank crunch heelTap kneeSide kickback clam sumo wallSit wallTriceps frontRaise dbBiceps dbShrug cableCurl pecDeck machineCalf".split(
      " ",
    ),
  );
  return Object.fromEntries(Object.keys(exercises).map(id =>
    [id, movementVariants[id]?.[2] ?? (easy.has(id) ? 0 : hard.has(id) ? 2 : 1)]));
})();
function skillCeiling(p) {
  if (p.age < 18 || p.age >= 65) return 0;
  return p.level === "Advanced" ? 2 : p.level === "Regular" ? 1 : 0;
}
function sessionRoles(p, index) {
  const split = p.days === 4,
    upper = split && index % 2 === 0,
    lower = split && !upper;
  const slot = split ? Math.floor(index / 2) : index;
  const priority = priorityFor(p);
  const focus =
    p.focus === "core" ? "core" : priority === "all" ? p.focus : priority;
  const targeted = directRoles[focus] || [];
  const legs = slot === 1 ? ["hip", "knee"] : ["knee", "hip"];
  const pressPull = slot === 1 ? ["back", "press"] : ["press", "back"];
  const arm = slot === 1 ? "triceps" : "curl",
    otherArm = slot === 1 ? "curl" : "triceps";
  const trunk =
    priority === "stable" || lower || (!split && p.minutes === 30 && slot === 1)
      ? "brace"
      : "flex";
  const extra = slot === 1 ? "rear" : "shoulder";
  let order;
  if (p.bodyVersion >= 5 && p.focus === "upper") {
    // Four days have adjacent sessions. Alternate pressing and pulling,
    // pairing one knee or hip pattern with each, instead of two leg days.
    if (split) {
      const pushing = (index % 2 === 0) !== (focus === "back");
      if (pushing) {
        order = focus === "shoulders"
          ? ["shoulder", "press", "knee", "triceps", "brace", "fly"]
          : focus === "arms"
            ? ["triceps", "press", "knee", "shoulder", "brace", "fly"]
            : ["press", focus === "chest" ? "fly" : "shoulder", "knee",
               "triceps", "brace", focus === "chest" ? "shoulder" : "fly"];
      } else {
        order = focus === "arms"
          ? ["curl","back","hip","rear","flex"]
          : ["back","rear","hip","curl","flex"];
      }
    } else {
      const main = {chest:"press",back:"back",arms:arm,shoulders:"shoulder"}[focus];
      const complement = {chest:"fly",back:"rear",arms:otherArm,shoulders:"rear"}[focus];
      order = [main, ...pressPull, legs[0], complement || extra, arm, otherArm, "brace", "shoulder","rear"].filter(Boolean);
    }
  } else if (upper) {
    order = [...pressPull, extra, arm, otherArm, "rear", "fly", "shoulder"];
    if (focus === "core") order.splice(2, 0, trunk);
    if (focus === "arms")
      order = [...pressPull, arm, otherArm, extra, "rear", "fly"];
    if (focus === "shoulders")
      order = ["shoulder", ...pressPull, "rear", arm, otherArm, "fly"];
    if (focus === "chest")
      order = ["press", "back", "fly", "shoulder", "triceps", "rear", "curl"];
    if (focus === "back")
      order = ["back", "press", "rear", "shoulder", "curl", "triceps", "fly"];
  } else if (lower) {
    const lowerMain =
      focus === "hips"
        ? ["hip", "knee"]
        : focus === "legs"
          ? ["knee", "hip"]
          : legs;
    const accent =
      focus === "hips"
        ? "glute"
        : focus === "legs"
          ? "quad"
          : slot
            ? "glute"
            : "ham";
    order = [...lowerMain, accent, "brace", "calf", "glute", "quad", "ham"];
    if (focus === "core") order.splice(2, 0, trunk);
  } else {
    const [lead, partner] = legs;
    const [first, second] = pressPull;
    order = [lead, first, second, partner, "brace", extra, arm];
    if (focus === "core") {
      const pair = priority !== "stable" && (p.days === 2 || slot === 1);
      order = [
        lead,
        trunk,
        first,
        second,
        pair ? "brace" : partner,
        partner,
        extra,
        arm,
      ];
    } else if (focus === "glutes" || focus === "hips" || focus === "legs") {
      const a =
        focus === "legs"
          ? "knee"
          : focus === "hips" || slot !== 1
            ? "hip"
            : "knee";
      order = [
        a,
        first,
        second,
        a === "knee" ? "hip" : "knee",
        focus === "legs" ? "quad" : "glute",
        "brace",
        "calf",
      ];
    } else if (focus === "upper") {
      order = [...pressPull, lead, extra, partner, arm, "brace"];
    } else if (focus === "chest" || focus === "back") {
      order =
        focus === "chest"
          ? ["press", "back", lead, "fly", partner, "brace", "triceps"]
          : ["back", "press", lead, "rear", partner, "brace", "curl"];
    } else if (focus === "arms" || focus === "shoulders") {
      order = [
        first,
        focus === "arms" ? arm : "shoulder",
        second,
        lead,
        focus === "arms" ? otherArm : "rear",
        partner,
        "brace",
      ];
    }
  }
  return [...new Set(order)].map((role) => ({
    role,
    priority: targeted.includes(role),
  }));
}

// Rank within an equipment-compatible movement family. Use the same rotations
// on later weeks so progress is measurable. A swap never crosses families.
function rankedPools(p, index) {
  const split = p.days === 4,
    slot = split ? Math.floor(index / 2) : index;
  const gym = p.track === "Gym",
    free = p.track === "Bodyweight";
  const skilled = p.age < 65 && ["Regular", "Advanced"].includes(p.level);
  const advanced = skilled && p.level === "Advanced";
  const hard = isHardcore(p),
    strong = p.goal === "strength",
    cap = p.capacity;
  const gear = new Set(availableMoves(p.track, p));
  const [press] = pushPrescription(cap, p.goal);
  const entryPress = cap >= 12 && !skilled ? "push" : press;
  const preferred = {
    flex: !skilled
      ? ["crunch", "tabletopCrunch", "crunch"]
      : hard
        ? [
            gym && advanced ? "cableCrunch" : "reverseCrunch",
            "bicycle",
            free ? "tabletopCrunch" : advanced ? "dbCrunch" : "tabletopCrunch",
          ]
        : ["crunch", "reverseCrunch", advanced ? "bicycle" : "tabletopCrunch"],
    brace: !skilled
      ? ["heelTap", "bird", "kneeSide"]
      : hard
        ? [
            gym ? "pallof" : "shoulderTap",
            free ? "sidePlank" : "suitcaseMarch",
            "mountain",
          ]
        : [
            gym ? "pallof" : "deadbug",
            free ? "sidePlank" : "suitcaseMarch",
            "bearHold",
          ],
    knee: free
      ? !skilled
        ? ["chair", "squat", "sumo"]
        : hard
          ? ["splitSlow", "halfSquat", "sideLunge"]
          : advanced
            ? ["splitSlow", "halfSquat", "reverse"]
            : ["split", "sumo", "reverse"]
      : gym
        ? !skilled
          ? ["leg", "goblet", "leg"]
          : ["leg", "squatMachine", "dbReverse"]
        : [
            "goblet",
            skilled ? "dbSplit" : "sumoDB",
            skilled ? "dbReverse" : "goblet",
          ],
    hip: free
      ? !skilled
        ? ["bridge", "ham", "bridge"]
        : advanced
          ? ["walkout", "oneBridge", "bridgeMarch"]
          : ["oneBridge", "bridgeMarch", "ham"]
      : gym
        ? [
            skilled && (p.focus !== "glutes" || strong) ? "rdl" : "hipThrust",
            "hipThrust",
            skilled ? "rdl" : "dbBridge",
          ]
        : [
            skilled && p.focus !== "glutes" ? "rdl" : "dbBridge",
            skilled ? "kickstand" : "bridge",
            skilled ? "dbBridge" : "hinge",
          ],
    press: free
      ? [
          entryPress,
          skilled && cap >= 16
            ? press === "pause"
              ? "push"
              : "pause"
            : entryPress,
          skilled && cap >= 25
            ? press === "offset"
              ? "slow"
              : "offset"
            : skilled && cap >= 16
              ? "narrowPush"
              : entryPress,
        ]
      : gym
        ? skilled
          ? ["bench", "inclineBench", "chest"]
          : ["chest", "floor", "chest"]
        : [
            hard ? "pausePress" : "floor",
            skilled ? "pausePress" : "squeeze",
            "squeeze",
          ],
    back: free
      ? [
          hasBar(p) ? "pullup" : "elbowRow",
          hasBar(p) ? "elbowRow" : "towel",
          hasBar(p) ? "pullup" : "reach",
        ]
      : gym
        ? ["row", "pulldown", advanced && hard ? "barRow" : "dbRow"]
        : ["dbRow", skilled ? "bentRow" : "dbRow", "dbRow"],
    shoulder: free
      ? [
          skilled && cap >= 16 ? "pike" : "slide",
          skilled && cap >= 12 ? "scapPush" : "proneY",
          "proneY",
        ]
      : [
          skilled ? "ohp" : "lateral",
          gym ? "cableLateral" : "lateral",
          "frontRaise",
        ],
    rear: free
      ? ["swimmer", "prone", "proneY"]
      : gym
        ? ["facePull", "straightPull", "reverseFly"]
        : ["reverseFly", "dbShrug", "reverseFly"],
    curl: free
      ? ["selfCurl"]
      : [gym ? "cableCurl" : "dbBiceps", "curl", "dbBiceps"],
    triceps: free
      ? [skilled && cap >= 16 ? "narrowPush" : "wallTriceps", "wallTriceps"]
      : [gym ? "triceps" : "kickTriceps", "overhead", "kickTriceps"],
    fly: free
      ? ["narrowPush", "staggerPush", "incline"]
      : gym
        ? ["pecDeck", "fly", "inclineBench"]
        : ["squeeze", "floor", "pausePress"],
    calf: free
      ? [skilled ? "singleCalf" : "calf", "calf"]
      : [gym ? "machineCalf" : "dbCalf", "dbCalf"],
    glute: [
      gym ? "cableBack" : "kickback",
      skilled ? "hydrant" : "clam",
      "hipAbduction",
    ],
    quad: [gym ? "ext" : "wallSit"],
    ham: [gym ? "legCurl" : "ham", "walkout"],
  };
  if (
    split &&
    index % 2 === 1 &&
    p.focus === "core" &&
    priorityFor(p) === "stable"
  ) {
    preferred.brace = skilled
      ? ["plank", "highPlank"]
      : ["deadbug", "kneeSide"];
  }
  const difficult = new Set(
    "splitSlow halfSquat forwardLunge sideLunge dbReverse dbSplit walkout oneBridge bridgeMarch offset slow pause pike narrowPush staggerPush scapPush shoulderTap mountain highPlank sidePlank bearHold hollow reverseCrunch bicycle rdl kickstand bentRow barRow squatMachine backSquat barBench deadlift pullup cableCrunch dbCrunch singleCalf".split(
      " ",
    ),
  );
  const highSkill = new Set([
    "cableCrunch",
    "dbCrunch",
    "barRow",
    "barBench",
    "backSquat",
    "deadlift",
    "hollow",
  ]);
  function eligible(id) {
    if (p.bodyVersion >= 5 && (movementDifficulty[id] ?? Infinity) > skillCeiling(p)) return false;
    const variant = movementVariants[id];
    if (variant) {
      const [base, equipment, level] = variant;
      if (
        !gear.has(id) ||
        (level === 2 && !advanced) ||
        (level >= 1 && !skilled) ||
        p.age < 18
      )
        return false;
      if (equipment === 3 && !hasBar(p)) return false;
      if (priorityFor(p) === "stable" && flexion.has(id)) return false;
      if (
        ({
          push: level === 2 ? 25 : 12,
          narrowPush: 24,
          pike: 20,
          incline: 4,
          knees: 4,
          shoulderTap: 20,
        }[base] || 0) > (free ? cap : skilled ? 20 : 4)
      )
        return false;
      return true;
    }
    if (
      !gear.has(id) ||
      (!skilled && difficult.has(id)) ||
      (!advanced && highSkill.has(id))
    )
      return false;
    if (id === "pullup") return hasBar(p);
    if (priorityFor(p) === "stable" && (flexion.has(id) || id === "hollow"))
      return false;
    if (
      !free &&
      [
        "push",
        "incline",
        "narrowPush",
        "staggerPush",
        "scapPush",
        "pike",
      ].includes(id)
    )
      return false;
    if (
      free &&
      ({
        incline: 3,
        knees: 3,
        push: 8,
        scapPush: 12,
        narrowPush: 16,
        pike: 16,
        pause: 16,
        slow: 22,
        offset: 25,
        staggerPush: 22,
        shoulderTap: 8,
        mountain: 8,
        highPlank: 8,
      }[id] || 0) > cap
    )
      return false;
    return true;
  }
  return (role) => {
    const list = preferred[role];
    const main = list[slot % list.length];
    const options = [...new Set([main, ...list, ...pool4[role]])].filter(eligible);
    if (p.bodyVersion >= 5) {
      // Prefer specific resistance when it is available. Never upgrade a
      // movement beyond the screen for push-up capacity and pull-up access.
      if (!skilled && free && role === "press" && cap >= 8) {
        const easier = cap >= 12 && slot !== 1 ? "knees" : "incline";
        if(options.includes(easier)) options.unshift(...options.splice(options.indexOf(easier),1));
      }
      if (free && !skilled && role === "back") {
        const preferredBack = ["towel","reach","towel"][slot];
        if (options.includes(preferredBack)) options.unshift(...options.splice(options.indexOf(preferredBack),1));
      }
      if (free && role === "fly") {
        const chest = options.filter(id => id !== "narrowPush");
        return chest;
      }
      if (free && role === "press" && skilled && cap >= 16 && cap < 25 && !options.includes(main)) {
        if (options.includes("pause")) options.unshift(...options.splice(options.indexOf("pause"),1));
      }
    }
    if (
      p.catalog === 250 &&
      slot > 0 &&
      skilled &&
      !strong &&
      p.recovery !== "tired"
    ) {
      const picks =
        {
          press: free
            ? ["widePress", "halfPush"]
            : gym
              ? ["neutralBench", "singleMachine"]
              : ["neutralFloor", "altFloor"],
          back: free
            ? ["oneReach", "scapPull"]
            : gym
              ? ["wideCableRow", "narrowLat"]
              : ["altRow", "wideRow"],
          fly: free
            ? ["inclineWide", "widePress"]
            : gym
              ? ["lowFly", "flatFly"]
              : ["floorFly"],
          shoulder: free ? ["pikePause"] : ["scaption", "altPress"],
          rear: free ? ["proneT", "proneA"] : ["oneReverse", "altReverse"],
          knee: free
            ? ["freeSplit", "pauseSquat"]
            : ["rackSquat", "gobletReverse"],
          hip: free
            ? ["staggerBridge", "pauseBridge"]
            : gym
              ? ["barRdl", "dbThrust"]
              : ["dbGood", "dbThrust"],
          ham: free
            ? ["proneCurl", "longBridge"]
            : gym
              ? ["oneLegCurl"]
              : ["longBridge"],
          glute: ["straightKick", "standSide"],
          quad: ["freeExt", "wallSlideSquat"],
          calf: ["bendCalf", "calfHalf"],
          curl: gym ? ["ropeCurl", "barCurl"] : ["altHammer", "altCurl"],
          triceps: free
            ? ["inclineClose", "diamond"]
            : gym
              ? ["ropePress", "onePressdown"]
              : ["singleKick", "floorExt"],
          flex: ["crossCrunch", "toeCrunch"],
          brace: ["legBug", "birdLeg"],
        }[role] || [];
      const choice = picks[(slot - 1) % picks.length];
      if (options.includes(choice))
        return [choice, ...options.filter((x) => x !== choice)];
    }
    return options;
  };
}

function prescription4(p, id, role, priority) {
  const skilled = p.age < 65 && ["Regular", "Advanced"].includes(p.level);
  const hard = isHardcore(p),
    strength = p.goal === "strength",
    endurance = p.goal === "endurance";
  const big =
    ["press", "back", "hip", "knee"].includes(role) &&
    ![
      "towel",
      "reach",
      "hinge",
      "ham",
      "bridge",
      "elbowRow",
      "wall",
      "incline",
      "knees",
    ].includes(id);
  let reps = big
    ? strength && skilled && p.track !== "Bodyweight"
      ? "5–8"
      : "8–12"
    : "10–15";
  if (endurance) reps = skilled ? "14–20" : "10–15";
  if (!skilled && !endurance) reps = "8–12";
  const [press, range] = pushPrescription(p.capacity, p.goal);
  if (id === "push")
    reps = skilled
      ? press === "push"
        ? range
        : pushPrescription(p.capacity, "endurance")[1]
      : p.capacity >= 12
        ? "6–" + Math.min(12, p.capacity - 2)
        : range;
  if (id === "pause" || id === "slow")
    reps = press === id ? range : strength ? "5–8" : "8–14";
  if (id === "pullup") reps = barRange(p);
  if (["wall", "incline", "knees"].includes(id)) reps = "8–15";
  if (id === "pike") reps = "5–10";
  if (id === "offset") reps = strength ? "4–6" : "4–8";
  if (id === "narrowPush" || id === "staggerPush") reps = "6–10";
  if (id === "walkout") reps = "4–8";
  if (id === "halfSquat") reps = "8–12";
  if (role === "flex" || role === "brace") {
    reps = unilateral.has(id)
      ? skilled
        ? "8–12"
        : "6–8"
      : skilled
        ? "10–15"
        : "8–12";
    if (id === "cableCrunch" || id === "dbCrunch") reps = "8–12";
    if (endurance && skilled && id === "crunch") reps = "12–20";
  }
  if (
    movementVariants[id] &&
    (movementVariants[id][2] === 2 ||
      ["halfCurl", "pauseSquat", "calfHalf"].includes(id))
  )
    reps = "5–8";
  if (id === "narrowPull" && hasBar(p)) reps = barRange(p);
  if (holds.has(id))
    reps = skilled ? (hard ? "30–45 s" : "20–35 s") : "10–20 s";
  if (id === "hollow" || id === "bearHold") reps = hard ? "20–30 s" : "10–20 s";
  if (
    p.minutes === 30 &&
    unilateral.has(id) &&
    !holds.has(id) &&
    parseInt(reps) >= 10
  )
    reps = "8–12";
  if (
    hard &&
    (priority || p.focus === "balanced") &&
    !holds.has(id) &&
    id !== "pullup"
  ) {
    const [lo, hi] = reps.split("–").map(Number);
    if (hi - lo > 2) reps = lo + 1 + "–" + hi;
  }
  const rest = big
    ? strength
      ? 150
      : endurance
        ? 90
        : 120
    : skilled
      ? strength
        ? 90
        : 75
      : 120;
  return {
    id,
    role,
    priority,
    title: exercises[id][0],
    cue: exercises[id][1],
    reps: reps + (unilateral.has(id) ? " / side" : ""),
    rest,
    count: 2,
  };
}

function plannedSession(p, index) {
  const ranked = rankedPools(p, index),
    roles = sessionRoles(p, index);
  const base = [],
    used = new Set();
  for (const item of roles) {
    const pool = ranked(item.role);
    const id = pool.find((v) => !used.has(v));
    if (!id) continue;
    used.add(id);
    base.push({ ...item, id, pool });
  }
  let lastRequested = -1;
  const all = base.map(({ id, pool, role, priority }, i) => {
    const proposed = p.swaps?.[index + "-" + i];
    if (pool.includes(proposed) && !used.has(proposed)) {
      id = proposed;
      used.add(id);
      lastRequested = i;
    }
    return prescription4(p, id, role, priority);
  });
  const moves = [];
  const split = p.days === 4;
  const required = split
    ? 3
    : p.focus === "core" || ["arms", "shoulders"].includes(priorityFor(p))
      ? 4
      : 3;
  const cap = p.minutes === 30 ? 5 : p.minutes === 45 ? 6 : 7;
  const seconds = p.minutes * 60;
  const cost = (m) => setSeconds(m) * 2 + 30 + m.rest;
  let left = seconds - 300;
  function take() {
    const m = all[moves.length];
    if (!m || moves.length >= cap || left < cost(m)) return false;
    left -= cost(m);
    moves.push(m);
    return true;
  }
  function boost(m) {
    if (!m || m.count >= 4 || !skilled) return;
    const extra = setSeconds(m) + m.rest;
    if (extra <= left) {
      m.count++;
      left -= extra;
    }
  }
  const skilled = p.age < 65 && ["Regular", "Advanced"].includes(p.level);
  const hard = isHardcore(p);
  while (moves.length < Math.max(required, lastRequested + 1) && take()) {}
  // When time is tight, keep a second direct exercise ahead of extra work
  // for a supporting muscle. Never spend the last set of a main pattern.
  const nextDirect = all.findIndex((m, i) => i >= moves.length && m.priority);
  if (
    hard &&
    nextDirect >= 0 &&
    nextDirect < cap &&
    nextDirect < 5 &&
    p.focus !== "core" &&
    all.slice(moves.length, nextDirect + 1).reduce((n, m) => n + cost(m), 0) <=
      left
  ) {
    while (moves.length <= nextDirect && take()) {}
  }
  const priority = moves.filter((m) => m.priority);
  const leaders = priority.length ? priority : moves.slice(0, 1);
  // Start from essential coverage. Award working sets to the user's focus
  // before supporting lifts and optional isolation work.
  for (const m of leaders) boost(m);
  if (hard) boost(leaders[0]);
  for (const m of moves) if (!leaders.includes(m)) boost(m);
  if (
    !hard &&
    p.level === "Advanced" &&
    p.goal === "muscle" &&
    p.minutes >= 45 &&
    !["core", "arms", "shoulders"].includes(priorityFor(p)) &&
    p.focus !== "core"
  )
    boost(leaders[0]);
  if (
    hard &&
    p.minutes >= 45 &&
    leaders.length > 1 &&
    !["curl", "triceps", "glute", "quad", "rear", "fly"].includes(
      leaders[1].role,
    )
  )
    boost(leaders[1]);
  while (take()) {
    const added = moves.at(-1);
    const secondCore =
      added.role === "brace" && moves.some((m) => m.role === "flex");
    if (!secondCore) boost(added);
    if (
      hard &&
      added.priority &&
      !secondCore &&
      !["brace", "glute", "fly", "rear", "quad", "curl", "triceps"].includes(
        added.role,
      )
    )
      boost(added);
  }
  // If the next targeted exercise just missed the cutoff, reclaim an optional
  // set from a supporting lift first. Never shorten rests or drop a pattern.
  if (hard && moves.length < cap && all[moves.length]?.priority) {
    const next = all[moves.length];
    const donors = moves.filter((m) => !m.priority && m.count > 2).reverse();
    if (
      donors.reduce((n, m) => n + m.rest + setSeconds(m), left) >= cost(next)
    ) {
      for (const m of donors) {
        if (left >= cost(next)) break;
        m.count--;
        left += m.rest + setSeconds(m);
      }
      take();
    }
  }
  if (hard && p.minutes >= 45 && leaders.length === 1)
    boost(moves.find((m) => !leaders.includes(m) && !m.priority));
  if (p.bodyVersion >= 5 && p.focus === "upper") {
    for(const m of moves) {
      if (m.role === "knee" || m.role === "hip") m.count = Math.min(m.count,2);
    }
  }
  if (p.recovery === "tired") for (const m of moves) m.count = 2;
  // Only list swaps which still fit through the last selected slot.
  let minimum = 300;
  for (const [i, m] of moves.entries()) {
    const slot = base[i];
    const reserve = moves
      .slice(i + 1, Math.max(required, lastRequested + 1))
      .reduce((sum, next) => sum + cost(next), 0);
    m.alternatives = slot.pool.filter(
      (id) =>
        !moves.some((other) => other.id === id) &&
        (id === slot.id || !base.some((other) => other.id === id)) &&
        minimum + reserve + cost(prescription4(p, id, m.role, m.priority)) <=
          seconds,
    );
    minimum += cost(m);
  }
  return moves;
}

function buildPlan(profile, legacyRest = false) {
  const { age, level, track, capacity } = profile;
  const teen = age < 18;
  const focus = teen ? "balanced" : profile.focus || focusFor(profile.gender);
  const starting = ["New", "Returning"].includes(level);
  const experienced = !teen && !starting;
  const goal = teen ? "technique" : profile.goal;
  const days = teen ? 2 : Math.min(profile.days, starting ? 3 : 4);
  const modern = adaptive(profile);
  const skilled = experienced && (!modern || age < 65);
  const [press, range] = teen
    ? ["wall", "8–12"]
    : modern && !skilled && capacity >= 12
      ? ["push", "6–" + Math.min(12, capacity - 2)]
      : pushPrescription(capacity, goal);
  const routines = templates(track, skilled, press);
  const conservative = age >= 65 || starting;
  const workouts = trainingWeek(profile,days).map((day, index) => {
    const name =
      modern && profile.bodyVersion >= 5 && focus === "upper" && days === 4
        ? "Upper " + "ABCD"[index]
        : days === 4
        ? ["Upper A", "Lower A", "Upper B", "Lower B"][index]
        : "Full body " + "ABC"[index];
    if (modern && (profile.bodyVersion ?? 4) >= 4) {
      const options = {
        ...profile,
        focus,
        goal,
        days,
        capacity: capacity || 0,
      };
      return { day, name, moves: plannedSession(options, index) };
    }
    if (advancedHome(profile) && !profile.custom?.[index])
      return {
        day,
        name,
        moves: homeSession(profile, index, focus, press, range),
      };
    const base = (days === 4 ? routines.split : routines.full)[index];
    let ids = teen
      ? base
      : prioritize(base, { ...profile, focus }, index, days, skilled);
    if (modern) {
      // Alternate the horizontal pull on home days and preserve a hinge on
      // full-body days even when a preferred exercise was moved to the front.
      if (track === "Bodyweight") {
        const secondUpper = days === 4 ? index === 2 : index === 1;
        const pull =
          hasBar(profile) && !secondUpper
            ? "pullup"
            : index === 2
              ? "elbowRow"
              : "towel";
        ids = ids.map((id) => {
          if (id === "towel") return pull;
          if (id === "pike" && capacity < 16) return "slide";
          if (id !== press || !skilled || !secondUpper || capacity < 16)
            return id;
          return press === "pause" ? "push" : "pause";
        });
      }
      if (track === "Bodyweight" && days === 4 && !skilled && index === 3)
        ids = ["squat", "bridge", "split", "calf", "bird"];
      if (days !== 4 && !ids.some((id) => patternOf.get(id) === "hip"))
        ids.splice(3, 0, track === "Gym" && skilled ? "rdl" : "bridge");
      ids = orderedSlots([...new Set(ids)], focus, days === 4);
    }
    const slots = modern
      ? chooseVariants(profile, index, ids, skilled, press)
      : ids.map((id) => ({ id }));
    const moves = slots.map(({ id, alternatives }) => {
      if (teen && profile.bodyVersion >= 5) {
        id = ({dbRow:"towel",pausePress:"floor",ohp:"lateral",ham:"bridge"})[id] || id;
      }
      const [title, cue] = exercises[id];
      const main = !accessories.has(id);
      const heavy =
        main && skilled && goal === "strength" && track !== "Bodyweight";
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
      if (modern && track === "Bodyweight") {
        if (id === "push") reps = pushPrescription(capacity, "endurance")[1];
        if (id === "pullup") reps = barRange(profile);
        if (id === "pause" || id === "slow")
          reps = goal === "strength" ? "5–8" : "8–14";
        if (id === "wall" || id === "incline" || id === "knees") reps = "8–15";
        if (id === "offset") reps = "4–8";
        if (id === "walkout") reps = "4–8";
        if (id === "pike") reps = "5–10";
      }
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
        alternatives,
      };
    });
    const custom = !teen && profile.custom?.[index];
    if (custom) {
      return {
        day,
        name: "Session " + "ABCD"[index],
        moves: custom.map(({ id, count, reps, load }) => {
          const [title, cue] = exercises[id];
          const unit = holds.has(id) ? " s" : "";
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
  // Use the original time budget for exercise selection. Shorter breaks must
  // not silently add sets, change saved swaps or increase the prescribed load.
  const shorten =
    !legacyRest &&
    !teen &&
    age < 65 &&
    goal !== "strength" &&
    profile.recovery !== "tired";
  for (const [day, w] of workouts.entries()) {
    if (modern && (profile.bodyVersion ?? 4) < 4)
      w.moves = budgetMoves(profile, w.moves, days === 4, focus, day);
    if (shorten)
      for (const move of w.moves) if (move.rest === 120) move.rest = 90;
    if (modern) w.estimatedMinutes = Math.ceil(duration(w.moves) / 60);
  }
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
  if (isHardcore(profile)) progress[0] = "Leave 2–3 clean reps in reserve.";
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
    intensity: isHardcore(profile) ? "hardcore" : "standard",
    emphasis:
      modern && (profile.bodyVersion ?? 4) >= 4
        ? priorityFor({ ...profile, focus })
        : "all",
    custom: !!profile.custom && !teen,
    minutes: profile.minutes,
  };
}
