const fs = require("node:fs"),
  vm = require("node:vm");
const {
  buildPlan,
  availableMoves,
  groupOf,
  focusNames,
  emphasisOptions,
  flexion,
  exercises, movementDifficulty, skillCeiling,
  isHardcore,
  repBounds,
  focusedSets,
  duration,
} = vm.runInNewContext(
  fs.readFileSync("public/plan.js", "utf8") +
    ";({buildPlan,availableMoves,groupOf,focusNames,emphasisOptions,flexion,exercises,movementDifficulty,skillCeiling,isHardcore,repBounds,focusedSets,duration})",
);
let total = 0,
  swaps = 0,
  seen = new Set();
const errors = {};
function report(key, p, day, detail) {
  if (!errors[key])
    console.log(
      key,
      p.track,
      p.goal,
      p.focus,
      p.emphasis,
      p.level,
      p.minutes,
      p.days,
      p.capacity,
      p.intensity,
      day.moves.map((m) => m.id + m.count).join(" "),
      detail || "",
    );
  errors[key] = (errors[key] || 0) + 1;
}
for (let track of ["Gym", "Dumbbells", "Bodyweight"]) {
  const gear = new Set(availableMoves(track));
  for (let focus in focusNames)
    for (let emphasis of focus === "balanced"
      ? ["all"]
      : Object.keys(emphasisOptions[focus]))
      for (let days of [2, 3, 4])
        for (let goal of ["muscle", "strength", "endurance"])
          for (let minutes of [30, 45, 60])
            for (let [level, age] of [
              ["New", 23], ["Returning", 24],
              ["Regular", 23],
              ["Advanced", 23],
              ["Advanced", 67],
            ])
              for (let capacity of track === "Bodyweight" ? [0, 12, 30] : [0])
                for (let intensity of ["standard", "hardcore"]) {
                  const p = {
                    bodyVersion: 5,
                    catalog: 250,
                    focus,
                    emphasis,
                    level,
                    age,
                    capacity,
                    track,
                    goal,
                    minutes,
                    days,
                    intensity,
                    recovery: "normal",
                  };
                  const plan = buildPlan(p);
                  const a = plan.workouts;
                  if ((plan.intensity === "hardcore") !== isHardcore(p))
                    report("intensity", p, a[0]);
                  if (focus !== "balanced" && !focusedSets(a))
                    report("noFocus", p, a[0]);
                  if (
                    focus === "core" &&
                    emphasis === "mixed" &&
                    !a.some((w) => w.moves.some((m) => flexion.has(m.id)))
                  )
                    report("missing crunch", p, a[0]);
                  for (const [i, w] of a.entries()) {
                    let ids = w.moves.map((m) => m.id),
                      roles = w.moves.map((m) => m.role);
                    if (
                      w.estimatedMinutes !==
                        Math.ceil(duration(w.moves) / 60) ||
                      w.estimatedMinutes > minutes
                    )
                      report("budget", p, w);
                    if (
                      w.moves.length < 3 ||
                      w.moves.length > 7 ||
                      new Set(ids).size !== ids.length
                    )
                      report("length", p, w);
                    if (focus === 'upper'){
const n=roles.filter(r=>['knee','hip','ham','calf','quad','glute'].includes(r)).length;
if(n!==1)report("legs",p,w);
if(roles.filter(r=>['press','back','rear','shoulder','curl','fly','triceps'].includes(r)).length<2)report("upper",p,w);
if((plan.days!==4||emphasis==='all'||emphasis==='arms')&&!w.moves[0].priority)report("order",p,w);
}
if (focus === "core" && !w.moves.some((m) => m.priority))
                      report("missingCore", p, w);
                    if (
                      plan.days !== 4 &&
                      (!roles.includes("press") ||
                        !roles.includes("back") ||
                        !roles.some((r) => ["knee", "hip"].includes(r)))
                    )
                      report("missingPattern", p, w);
                    if (
                      focus !== "upper" && plan.days === 4 &&
                      i % 2 === 0 &&
                      (!roles.includes("press") || !roles.includes("back"))
                    )
                      report("splitUpper", p, w);
                    if (
                      focus !== "upper" && plan.days === 4 &&
                      i % 2 === 1 &&
                      (!roles.includes("knee") || !roles.includes("hip"))
                    )
                      report("splitLower", p, w);
                    for (const [j, m] of w.moves.entries()) {
                      seen.add(m.id);
                      const { low, high } = repBounds(m);
                      if (
                        !gear.has(m.id) ||
                        low <= 0 ||
                        !(high >= low) ||
                        m.count < 2 ||
                        m.count > 4
                      )
                        report("dose", p, w, m.id);
                      for (let id of [m.id, ...m.alternatives]) {
                        seen.add(id);if(!(movementDifficulty[id]<=skillCeiling(p)))report("difficulty",p,w,id);
                        if (!gear.has(id) || !exercises[id])
                          report("gear", p, w, id);
                        if (
                          emphasis === "stable" &&
                          (flexion.has(id) || id === "hollow")
                        )
                          report("flexInStable", p, w, id);
                        if (id === m.id) continue;
                        if (ids.includes(id)) report("swapDup", p, w, id);
                        if (
                          goal === "strength" &&
                          level === "Advanced" &&
                          age === 23 &&
                          capacity === (track === "Bodyweight" ? 30 : 0) &&
                          days === 3
                        ) {
                          const after = buildPlan({
                            ...p,
                            swaps: { [i + "-" + j]: id },
                          }).workouts[i];
                          if (
                            after.moves[j]?.id !== id ||
                            after.estimatedMinutes > minutes
                          )
                            report("swapLost", p, w, id);
                          swaps++;
                        }
                      }
                    }
                  }
                  total++;
                }
}

const assert=require("node:assert/strict");
for(const level of ["Regular","Advanced"]) {
  const p={bodyVersion:5,catalog:250,focus:"upper",emphasis:"all",level,age:23,
    capacity:30,pullups:10,track:"Bodyweight",goal:"muscle",minutes:45,days:3,recovery:"normal"};
  for (const w of buildPlan(p).workouts)
    for (const m of w.moves)
      for(const id of [m.id,...m.alternatives]) {
        assert(movementDifficulty[id]<=skillCeiling(p),id);
        seen.add(id);
      }
}
assert.equal(seen.size,250);
console.log(total,swaps,seen.size,errors);
assert.deepEqual(errors,{});
assert.equal(Object.keys(movementDifficulty).length,250);
for(const track of ["Gym","Dumbbells","Bodyweight"]){
 for(const day of buildPlan({age:16,bodyVersion:5,days:2,track,level:"New",goal:"muscle",minutes:45}).workouts){
 assert.equal(new Set(day.moves.map(m=>m.id)).size,day.moves.length);
 for(const m of day.moves)assert.equal(movementDifficulty[m.id],0,m.id);
 }
}
