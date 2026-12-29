(() => {
  for (const action of document.querySelectorAll("a[data-train]"))
    action.addEventListener("click", () => {
      if (!action.dataset.train) return;
      try {
        sessionStorage.setItem(
          "obm.target",
          JSON.stringify([action.dataset.train, Date.now()]),
        );
      } catch {}
    });
  const check=document.getElementById("fitCheck");
  if(check){
    const form=check.querySelector("form"), f=form.elements;
    const region=check.dataset.region, result=check.querySelector("[role=status]");
    let answers, opened=false;
    check.addEventListener("toggle",()=>{
      if(check.open && !opened){opened=true;window.obmCount?.("testOpen");}
    });
    const reset=()=>{
      if(region)f.capacity.parentElement.hidden=f.capacity.disabled=f.track.value!=="Bodyweight";
      result.hidden=true;
      form.querySelector("button").hidden=false;
    };
    form.oninput=reset;
    reset();
    form.onsubmit=event=>{
      event.preventDefault();
      const value=input=>input.selectedOptions[0].textContent;
      let lines;
      if(region){
        const capacity=f.capacity.disabled || !f.capacity.value ? "" : +f.capacity.value;
        answers={level:f.level.value,track:f.track.value,capacity};
        lines=[value(f.level),value(f.track)];
        if(capacity!==""){
          const variation=JSON.parse(check.dataset.presses).reverse().find(([n])=>capacity>=n);
          lines.push(variation[1]);
        }
      }else{
        answers={skill:+f.skill.value,gentle:f.gentle.checked};
        lines=[value(f.skill),f.gentle.checked?f.gentle.parentElement.textContent:"", check.dataset.work+" "+(answers.gentle?15:[20,30,40][answers.skill])+"s / "+check.dataset.rest+" "+(answers.gentle?45:[40,30,20][answers.skill])+"s"];
      }
      result.querySelector("strong").textContent=lines.filter(Boolean).join(" · ");
      form.querySelector("button").hidden=true;
      result.hidden=false;
      result.focus({preventScroll:true});
      result.scrollIntoView({block:"nearest"});
      window.obmCount?.("testDone");
    };
    result.querySelector("a").onclick=()=>{
      try{
        const at=Date.now();
        if(region) sessionStorage.setItem("obm.target",JSON.stringify([region,at]));
        sessionStorage.setItem(region?"obm.check":"obm.cardioCheck",JSON.stringify({...answers,at}));
      }catch{}
    };
  }
  const favorites = window.obmFavorites;
  if (favorites)
    for (const link of document.querySelectorAll(".mvCard[data-exercise]"))
      favorites.tile(link, link.dataset.exercise);
  const player = document.querySelector(".mvPlayer video");
  if (player) {
    const speed = document.querySelector(".mvSpeed");
    const message = document.querySelector(".mvPlayer p");
    const id = player.closest(".mvWatch")?.dataset.exercise;
    if (id && favorites) {
      favorites.detail(
        speed,
        id,
        document.querySelector(".mvMain h1").textContent,
        document.querySelector(".mvActions a:last-child")?.href,
      );
    }
    const sync = () => {
      for (const button of speed.querySelectorAll("[data-rate]")) {
        button.setAttribute(
          "aria-pressed",
          String(Number(button.dataset.rate) === player.playbackRate),
        );
      }
    };
    const steps = speed.querySelectorAll("[data-step]");
    const syncSteps = () => {
      for (const button of steps) button.disabled = !Number.isFinite(player.duration);
    };
    player.addEventListener("loadedmetadata", syncSteps);
    syncSteps();
    const fail = () => {
      message.hidden = false;
      speed.hidden = true;
    };
    player.addEventListener("error", fail);
    if (player.error) fail();
    else speed.hidden = false;
    speed.addEventListener("click", (event) => {
      const step = event.target.closest("[data-step]");
      if (step && Number.isFinite(player.duration)) {
        // Stop on the last frame instead of rolling a looping clip back to zero.
        player.pause();
        player.currentTime = Math.max(0, Math.min(
          player.duration - 0.01, player.currentTime + Number(step.dataset.step),
        ));
        return;
      }
      const button = event.target.closest("[data-rate]");
      if (!button) return;
      player.playbackRate = Number(button.dataset.rate);
      sync();
    });
    player.addEventListener("ratechange", sync);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) player.pause();
    });
    return;
  }

  const form = document.querySelector("#mvSearch");
  if (!form) return;
  const fields = form.elements;
  const total = document.querySelector(".mvTotals output");
  const number = new Intl.NumberFormat(locale);
  const fold = (s) =>
    s
      .toLocaleLowerCase(locale)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replaceAll("ı", "i")
      .replace(/[-\s]/g, "");
  const rows = Array.from(document.querySelectorAll("#mvResults a"), (a) => ({
    a,
    tile: a.closest(".favTile"),
    search: fold(a.textContent + " " + a.dataset.query),
    muscles: a.dataset.muscles.split(" "),
  }));
  const update = () => {
    const q = fold(fields.q.value);
    let count = 0;
    for (const { a, search, muscles, tile } of rows) {
      a.hidden =
        (filter?.active() && !favorites.has(a.dataset.exercise)) ||
        !search.includes(q) ||
        (!!fields.muscles.value && !muscles.includes(fields.muscles.value)) ||
        (!!fields.gear.value && fields.gear.value !== a.dataset.gear) ||
        (!!fields.level.value && fields.level.value !== a.dataset.level);
      if (tile) tile.hidden = a.hidden;
      if (!a.hidden) count++;
    }
    total.textContent = count
      ? number.format(count) + " / " + number.format(rows.length)
      : t("No matching exercises");
    if (emptyNote) emptyNote.textContent = filter.empty();
  };
  const filter = favorites?.filter(form, update);
  let emptyNote;
  if (filter) {
    emptyNote = document.createElement("p");
    emptyNote.className = "favEmpty";
    document.getElementById("mvResults").before(emptyNote);
    if (form.dataset.quick) {
      const link = document.createElement("a");
      link.className = "favQuick";
      link.href = (locale === "en" ? "/" : "/" + locale + "/") + "#quick";
      link.textContent = form.dataset.quick;
      form.querySelector(".favSlot").append(link);
      const sync = () => { link.hidden = !favorites.ids().length; };
      document.addEventListener("obm:favorites", sync);
      sync();
    }
  }
  form.hidden = false;
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  form.addEventListener("reset", () => setTimeout(update, 0));
  form.addEventListener("submit", (event) => event.preventDefault());
  window.addEventListener("pageshow", update);
  update();
})();
