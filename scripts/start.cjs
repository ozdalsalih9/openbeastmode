module.exports = ({lang,h,e,region,home,cardio,presses})=>{
  const [title,action,result,hint]=require("./start-copy.json")[lang].map(e);
  const cd=cardio.copy[lang].map(e);
  const level=["Beginner","Returning","Intermediate","Advanced"];
  const history=["Under 6 months","After a long break","6–23 months","2+ years"];
  const select=(field,label,options)=>`<label>${label}<select required name="${field}"><option value="">—</option>${options.map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join("")}</select></label>`;
  const choices=region ? `
    ${select("level",h("Training history"),["New","Returning","Regular","Advanced"].map((key,i)=>[key,h(level[i])+" · "+h(history[i])]))}
    ${select("track",h("Equipment"),["Bodyweight","Dumbbells","Gym"].map(k=>[k,h(k)]))}
    <label hidden>${h("Clean floor push-ups in one set")}<input name="capacity" type="number" min="0" max="1000" inputmode="numeric" disabled placeholder="${h("Recent estimate")}"><small>${hint}</small></label>` : `
    ${select("skill",cd[3],[0,2,3].map((i,j)=>[j,h(level[i])]))}
    <label class="fitGentle"><input type="checkbox" name="gentle">${cd[7]}</label>`;
  return `<details id="fitCheck" data-region="${region||""}" data-work="${cd[27]}" data-rest="${h("Rest")}" data-presses="${region?e(JSON.stringify(presses)):""}">
    <summary>${title}</summary>
    <form>${choices}<button type="submit">${action}</button></form>
    <div hidden tabindex="-1" role="status"><small>${result}</small><strong></strong>
    <a href="${region?home+"#training":cardio.path(lang)+"#cdForm"}">${region?h("Build my plan"):cd[8]} ↗</a></div>
  </details>`;
};
