const copy = require("./cardio-copy.json");
const ids = "march briskMarch heelDig stepJack kneeDrive punchStep jumpingJack ropeHop highKnees squatJump".split(" ");
const slugs = "march-in-place brisk-march heel-taps step-jacks standing-knee-drives marching-punches jumping-jacks invisible-jump-rope high-knees squat-jumps".split(" ");
const tr = "yerinde-yuruyus tempolu-yuruyus topuk-dokundurma ziplamasiz-yana-adim diz-cekme yerinde-yumruk jumping-jack ipsiz-ip-atlama yuksek-diz-kosusu ziplamali-squat".split(" ");
const items = ["~", ...ids.map(id=>"~"+id)];
const path = (l,i=-1) => (l==="en"?"/":"/"+l+"/")+(l==="tr"?"kardiyo/":"cardio/")+(i<0?"":(l==="tr"?tr:slugs)[i]+"/");
const entry=(lang,e)=>`<a class="cdEntry" href="${path(lang)}"><img src="/form/jumpingJack.webp?v=12" width="128" height="80" alt=""><span><strong>${e(copy[lang][0])}</strong><small>${e(copy[lang][1])}</small></span><b aria-hidden="true">↗</b></a>`;
function render({lang,item,h,e,levels,host,scriptData,duration,poster,src,root,player}){
 const words=copy[lang], l=i=>e(words[i]), i=items.indexOf(item)-1, id=ids[i];
 const rating=k=>h(levels[[0,0,0,0,1,1,1,1,2,2][k]]);
 const name=k=>l(32+k*2);
 const link=k=>path(lang,k);
 const card=k=>`<a class="mvCard" href="${link(k)}"><span class="mvThumb"><img loading="lazy" width="256" height="160" src="${poster(ids[k])}" alt=""></span><span><small>${rating(k)} · ${l(k<6?4:5)}</small><strong>${name(k)}</strong></span></a>`;
 const list=ids.map((_,k)=>k).filter(k=>k!==i);
 const title=id?words[32+2*i]+" · "+words[31]:words[1],desc=id?words[33+i*2]:words[2];
 const video=id?{"@type":"VideoObject",name:title,description:desc,thumbnailUrl:host+poster(id),contentUrl:host+src(id),duration:duration(id),uploadDate:"2026-12-19T19:40:00+03:00",inLanguage:lang,"@id":host+link(i)+"#video",keywords:[words[0],words[32+2*i],copy.en[32+2*i],words[i<6?4:5]].join(", ")}:null;
 const select=(key,label,arr)=>`<label>${label}<select name="${key}">${arr.map((x,k)=>'<option value="'+k+'">'+x+'</option>').join("")}</select></label>`;
 const guide=require("./technique.cjs").cardioGuide(lang);
 const simpler=guide.options[i];
 const parts=id?[guide.steps[i][0],desc,guide.steps[i][1]]:[];
 const watch=`<div class="mvWatch">${player(id,words[32+i*2])}
 <section class="mvInstructions"><b class="musclePill">${rating(i)} · ${l(i<6?4:5)}</b><h2>${l(31)}</h2><ol>${parts.map((s,k)=>'<li><bdi aria-hidden="true">'+(k+1)+'</bdi><span><strong>'+e(guide.labels[k])+'</strong><br>'+e(s)+'</span></li>').join("")}</ol>
 <aside class="mvEase"><strong>${e(guide.easy)}</strong>${simpler!=null?'<a class="cdAlt" href="'+link(simpler)+'">'+name(simpler)+' ↗</a>':'<p>'+e(guide.slow)+'</p>'}</aside>
 <p>${l(i<6?53:52)} ${e(require("./solo.json")[lang].pain)}</p></section></div><div class="mvActions"><a href="${link()}">${l(8)} ↗</a></div>`;
 const form=`<p class="mvIntro">${l(2)}</p>
 <script type="application/json" id="cdData">${scriptData({words,ids,guide,pain:require("./solo.json")[lang].pain,links:list.map(link)})}</script>
 <section class="cdBox"><form id="cdForm">
 <div class="cdFields"><label>${h("Age")}<input name="age" type="number" inputmode="numeric" required min="18" max="120" placeholder="18+"></label>
 <label>${h("Body weight")}<span class="cdWeight"><input name="weight" type="number" inputmode="decimal" step="0.1" min="15" max="500" required><select name="unit" aria-label="${h("Weight unit")}"><option>kg</option><option>lb</option></select></span></label>
 ${select("skill",l(3),levels.map(h))}
 ${select("length",l(30),[15,20,25,30].map(n=>n+" "+h("min")))}</div>
 <label class="cdTick"><input name="gentle" type="checkbox">${l(7)}</label>
 <label class="cdTick"><input name="jump" type="checkbox" disabled>${l(6)}</label><small>${l(54)}</small>
 <details id="cdGoal"><summary>${l(58)}</summary><label>${l(57)}<input name="goal" type="number" min="1" max="999" inputmode="numeric"></label><small>${l(59)}</small></details>
 <p>${l(18)} ${l(21)}</p><button class="cdHot">${l(8)} →</button>
 </form><div id="cdPlan" hidden></div><div id="cdLive" hidden></div></section>
 <p class="cdSafe">${l(19)} ${l(20)}</p><small>${l(22)} <a href="https://pacompendium.com/conditioning-exercise/">Compendium</a> · <a href="https://www.heart.org/en/healthy-living/fitness/fitness-basics/warm-up-cool-down">AHA</a></small>`;
 return {title,desc,id,video,heading:id?words[32+i*2]:title,alt:code=>path(code,i),html:(id?watch:form)+`<section class="mvRelated"><h2>${l(24)}</h2><div class="mvGrid">${list.map(card).join("")}</div></section><div class="mvActions"><a href="${root}">${h("All exercises")} ↗</a></div>`};
}
module.exports={items,path,entry,copy,render};
