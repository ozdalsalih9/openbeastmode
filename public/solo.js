// These strings belong to the current locale only. No account data is stored here.
const solo = JSON.parse(document.getElementById("soloCopy").textContent);
const technique = JSON.parse(document.getElementById("technique")?.textContent||"{}");
function formGuide(id, cue=exercises[id][1]) {
  const fields=technique.parts?.[id];
  const steps = solo[id] || (fields && [technique.words[fields[0]],t(cue),technique.words[fields[1]]]);
  if (!Array.isArray(steps)) return '<p>'+t(cue)+'</p>';
  const labels=[solo.setup,solo.move,solo.check];
  return '<ol class="soloSteps">'+steps.map((step,i)=>
    '<li><b>'+labels[i]+'</b>'+step+'</li>').join("")+'</ol>';
}
function levelLabel(id) {
  return t(library.levels[movementDifficulty[id]]);
}
// Never add a movement outside the planner's equipment, time and level constraints.
function simplerMove(m) {
  const options=(m.alternatives||[]).filter(id=>movementDifficulty[id]<movementDifficulty[m.id]);
  const preferred={slow:"incline",push:"incline",narrowPush:"knees",wide:"wideKnees"};
  return options.includes(preferred[m.id]) ? preferred[m.id] : options[0];
}
function simplerPreview(m, editable) {
  const id=simplerMove(m);
  if (!id) {
    const fields=technique.parts?.[m.id];
    return fields ? '<aside class="soloEase"><b>'+solo.easy+'</b><p>'+technique.words[fields[2]]+'</p></aside>' : "";
  }
  return `<details class="soloEasy"><summary><img loading="lazy" src="/form/${id}.webp?v=12" alt="" width="80" height="50"><span><small>${solo.easy} · ${levelLabel(id)}</small>${t(exercises[id][0])}</span></summary>
    ${formGuide(id)}
    ${editable ? '<button type="button" data-easier="'+id+'">'+solo.switch+'</button>' : '<p>'+solo.planOnly+'</p>'}</details>`;
}
function weeklyHelp(week,archive,current=true) {
  const incomplete = archive.some(e=>e.date>=week.start && e.date<=week.end &&
    ["manual","live"].includes(e.mode) && !e.moves?.some(m=>m.sets?.length));
  return `<div class="soloWeek">
    ${current && week.streak && !week.workouts ? '<p>'+solo.keep+'</p>':''}
    ${incomplete?'<p>'+solo.missing+'</p>':''}
    <details><summary>${solo.explain}</summary>
    <p><b>${solo.days} · ${week.activeDays}</b> ${solo.counts}</p>
    <p><b>${t("Logged sets")}</b> ${solo.sets}</p>
    <p><b>${t("Personal records")}</b> ${solo.pr}</p>
    <p><b>${t("Weekly streak")}</b> ${solo.streak}</p>
    </details></div>`;
}
