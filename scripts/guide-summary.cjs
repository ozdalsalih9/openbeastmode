// The schedule and detailed day cards share a plan and a one-based anchor.
module.exports = function guideSummary({
  plan,
  lang,
  html,
  escape,
  labels,
  tip,
  dayName,
}) {
  const number = new Intl.NumberFormat(lang);
  const sets = plan.workouts.map(({ moves }) =>
    moves.reduce((sum, m) => sum + m.count, 0),
  );
  const total = sets.reduce((sum, count) => sum + count, 0);
  const days = plan.workouts.map(({ day, moves }, index) => {
    const titles = [...new Set(moves.map((m) => html(m.title)))].slice(0, 2);
    return `<a class="guideDay" href="#day-${index + 1}">
      <strong>${escape(dayName(day))}</strong>
      <span class="guideMoves">${titles.join(" · ")}</span>
      <span class="guideSets"><bdi>${number.format(sets[index])}</bdi> ${html("Sets")}</span>
      <img src="/arrow-right.svg" width="20" height="20" alt="">
    </a>`;
  });
  return `<section class="guideSummary">
    <div class="guideHeading">
      <h2 id="guideOverview">${escape(labels.atAGlance)}</h2>
      <span><bdi>${number.format(total)}</bdi> ${escape(labels.sets)}</span>
    </div>
    <div role="navigation" aria-labelledby="guideOverview">${days.join("")}</div>
    ${tip ? `<p>${escape(tip)}</p>` : ""}
  </section>`;
};
