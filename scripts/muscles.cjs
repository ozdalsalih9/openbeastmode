const copy = require("./group-copy.json");
const routes = {
  shoulders: ["shoulders", "omuz", "lateral", "scaption", "reverseFly"],
  chest: ["chest", "gogus", "incline", "neutralFloor", "fly"],
  biceps: ["biceps", "biceps", "selfCurl", "altHammer", "cableCurl"],
  core: ["abs", "karin", "crunch", "deadbug", "reverseCrunch"],
  quad: ["quadriceps", "on-bacak", "chair", "split", "leg"],
  back: ["back", "sirt", "proneT", "dbRow", "pulldown"],
  triceps: ["triceps", "triceps", "wallTriceps", "singleKick", "ropePress"],
  hips: ["glutes", "kalca", "bridge", "standSide", "dbThrust"],
  ham: ["hamstrings", "arka-bacak", "hinge", "proneCurl", "rdl"],
  calf: ["calves", "baldir", "calf", "sitCalf", "dbSingleCalf"],
};
const groups = Object.keys(routes);
const path = (lang, g) =>
  lang === "tr" ? "kas/" + routes[g][1] + "/" : "muscles/" + routes[g][0] + "/";
function sections({ lang, h, root, ids, info, card, muscleNames, num }) {
  const label = (i) => h(copy.labels[i]);
  const link = (g) => root + path(lang, g);
  const links = (selected) =>
    `<nav class="muscleNav" aria-label="${label(9)}">${groups
      .filter((g) => g !== selected)
      .map((g) => `<a href="${link(g)}">${h(muscleNames[g])}</a>`)
      .join("")}</nav>`;
  const render = (g) => {
    const features = routes[g].slice(2);
    const all = ids
      .filter((k) => info[k].primary === g)
      .sort((a, b) => info[a].level - info[b].level);
    const [title, intro, tip, progress] = copy[g];
    return `<p class="mvIntro">${h(intro)}</p>
    <section class="muscleStart"><h2>${label(10)}</h2><div class="mvGrid">${features.map(card).join("")}</div></section>
    <div class="muscleTips"><section><h2>${label(2)}</h2><p>${h(tip)}</p></section><section><h2>${label(13)}</h2><p>${h(progress)}</p></section></div>
    <section class="muscleList"><h2>${label(6)} <bdi>${num.format(all.length - features.length)}</bdi></h2><div class="mvGrid">${all
      .filter((k) => !features.includes(k))
      .map(card)
      .join("")}</div></section>
    <h2>${label(0)}</h2>${links(g)}`;
  };
  return { link, links, render };
}
module.exports = { copy, path, groups, sections };
