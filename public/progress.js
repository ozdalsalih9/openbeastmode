// Calendar keys are local civil dates. Changing language must never move a
// workout to another day or silently switch the calendar to a different era.
const showProgress = (() => {
  const box = document.querySelector("#progress");
  const data = progressData;
  const query = (s) => box.querySelector(s);
  const fmt = (date, options) =>
    new Intl.DateTimeFormat(locale, { calendar: "gregory", ...options }).format(
      new Date(date + "T12:00:00"),
    );
  const dayLong = (date) =>
    fmt(date, {
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const number = (n) => n.toLocaleString(locale, { maximumFractionDigits: 2 });
  const icons = {
    chart: "M3 3v17h18M7 14l4-5 4 3 6-8",
    calendar:
      "M4 5h16a1 1 0 0 1 1 1v14H3V6a1 1 0 0 1 1-1M7 3v4m10-4v4M3 10h18M8 15h1m5 0h1",
    next: "M9 5l7 7-7 7",
    prev: "M15 5l-7 7 7 7",
    close: "M5 5l14 14M19 5L5 19",
    edit: "M4 16l12-12 4 4-12 12H4zM14 6l4 4",
    check: "M4 13l5 5L20 6",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6l3 1",
  };
  const icon = (name) =>
    `<svg aria-hidden="true" class="pgIco pgIco-${name}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
  function relativeDay(s, n) {
    const d = new Date(s + "T12:00:00");
    d.setDate(d.getDate() + n);
    return data.today(d);
  }
  const progressHash = () =>
    ["#progress", "#overview", "#transfer","#muscles"].includes(location.hash);
  function open(state, saved, savePlan, initial = "calendar", notice = "") {
    if (box.open) return;
    const openingHash=location.hash;
    const records = window.obmCollection.archive(state);
    const quick = JSON.parse(document.getElementById("quickCopy").textContent);
    const unit = state?.p.unit === "lb" ? "lb" : "kg";
    const now = data.today();
    const dated = new Map();
    const undated = () => records.filter((e) => !e.date);
    function index() {
      dated.clear();
      for (const e of records) {
        if (!e.date) continue;
        if (!dated.has(e.date)) dated.set(e.date, []);
        dated.get(e.date).push(e);
      }
    }
    index();
    const latest = () => [...dated.keys()].sort().at(-1);
    let active = latest() || now,
      weekDate = now,
      tab = "calendar",
      exercise = "",
      metric = "reps",
      period = 0,
      pointDay = null,
      trend;
    const empty = (message, detail = "") =>
      `<div class="pgEmpty"><b>${t(message)}</b>${detail ? `<p>${t(detail)}</p>` : ""}</div>`;
    box.innerHTML = `<div class="pgShell"><div class="pgSticky">
      <div class="pgHead">${claw}<h2 id="pgTitle">${t("Progress")}</h2>
      <button id="pgTransfer" aria-haspopup="dialog" title="${attrText("Data transfer")}" aria-label="${attrText("Data transfer")}">${progressTools.art.transfer}</button>
      <button id="pgClose" aria-label="${attrText("Close")}" autofocus>${icon("close")}</button></div>
      <div class="pgTabs" role="group" aria-label="${attrText("Progress")}">
      <button data-pg-tab="calendar">${icon("calendar")}${t("Calendar")}</button>
      <button data-pg-tab="charts">${icon("chart")}${t("Charts")}</button>
      <button data-pg-tab="overview">${progressTools.art.overview}${t("Overview")}</button></div></div>
      <button id="muscleTab" type="button" class="bcAnalysis"><span class="mark"></span>${beastUI.words.analytics}<b aria-hidden="true">↗</b></button>
      ${notice ? `<div class="wkNotice" role="status">${icon("check")}${t(notice)}</div>` : ""}
      <section id="pgMain"></section>
      <div class="pgNote">${memberSync.user ? t("Account sync") : saved || !state && records.length ? t("Your workout history stays in this browser.") : t("Save your plan to keep your history in this browser.")}
      ${savePlan ? `<button id="pgSave">${t(memberSync.user ? "Save to account" : "Save on device")}</button>` : ""}
      <button id="pgTransferLink" aria-haspopup="dialog">${progressTools.art.transfer}${t("Data transfer")}</button></div></div>`;
    const main = query("#pgMain");
    const tabs = [...box.querySelectorAll("[data-pg-tab]")];
    query("#pgClose").onclick = () => box.close();
    const transfer = () =>
      progressTools.transfer(
        state,
        (snapshot, message) => {
          if (dialog.open) dialog.close();
          box.addEventListener(
            "close",
            () => open(snapshot, true, null, "calendar", message),
            { once: true },
          );
          box.close();
        },
        saved,
      );
    query("#pgTransfer").onclick = transfer;
    query("#pgTransferLink").onclick = transfer;
    if (savePlan)
      query("#pgSave").onclick = () => {
        box.close();
        savePlan();
      };
    function draw(next) {
      tab = next;
      for (const b of tabs)
        b.setAttribute("aria-pressed", String(b.dataset.pgTab === tab));
      trend?.destroy();
      trend = null;
      query("#muscleTab").hidden = tab==="muscles";
      if (tab==="muscles") beastUI.analytics(main,records,state);
      else if (tab === "calendar") calendar();
      else if (tab === "overview") overview();
      else { charts(); quickChart(); }
      box.scrollTop = 0;
    }
    query("#muscleTab").onclick=()=>draw("muscles");
    for (const b of tabs) b.onclick = () => draw(b.dataset.pgTab);
    function overview() {
      renderWeekly(main, {
        date: weekDate,
        archive: records,
        unit,
        now,
        number,
        fmt,
        dayLong,
        icon,
        planAction,
        navigate(date, focus) {
          weekDate = date;
          overview();
          const button = query(focus);
          (button?.disabled ? query("#wkPrev") : button)?.focus({
            preventScroll: true,
          });
        },
        goDay(day) {
          active = day;
          draw("calendar");
          query('[data-day-key="' + day + '"]')?.focus({ preventScroll: true });
        },
        goChart(r) {
          exercise = r.id;
          metric = r.metric;
          pointDay = r.date;
          period = 0;
          draw("charts");
          query("#pgExercise")?.focus({ preventScroll: true });
        },
      });
    }
    function selectMonth(n) {
      const d = new Date(active.slice(0, 7) + "-01T12:00:00");
      d.setMonth(d.getMonth() + n);
      const month = data.today(d).slice(0, 7);
      active =
        [...dated.keys()]
          .filter((s) => s.startsWith(month))
          .sort()
          .at(-1) || (now.startsWith(month) ? now : month + "-01");
      weekDate = active;
      calendar(n < 0 ? "#pgPrev" : "#pgNext");
    }
    // Bound initial DOM work even for large imported journals.
    function listWorkouts(container, items) {
      let offset = 0;
      const more = document.createElement("button");
      more.className = "pgView";
      function batch() {
        more.remove();
        const end = Math.min(offset + 8, items.length);
        while (offset < end) container.append(workout(items[offset++]));
        if (offset < items.length) {
          more.textContent =
            t("Next") + " · " + number(offset) + " / " + number(items.length);
          container.append(more);
        }
      }
      more.onclick = batch;
      batch();
    }
    function showDay(day) {
      active = day;
      for (const btn of box.querySelectorAll("[data-day-key]")) {
        btn.setAttribute("aria-pressed", String(btn.dataset.dayKey === day));
        btn.tabIndex = btn.dataset.dayKey === day ? 0 : -1;
      }
      const items = dated.get(day) || [];
      const selection = query("#pgSelected");
      query("#pgShareWeek")?.remove();
      selection.innerHTML = `<div class="pgDateHead"><strong>${dayLong(day)}</strong>
        ${items.length ? `<span>${t("Workouts")} · ${number(items.length)}</span>` : ""}</div>`;
      if (items.length) {
        listWorkouts(selection, items);
        if (day <= now) {
          const share = document.createElement("button");
          share.id = "pgShareWeek";
          share.className = "pgView";
          share.setAttribute("aria-haspopup", "dialog");
          share.innerHTML = progressTools.art.share + t("Share week");
          share.onclick = () =>
            progressTools.preview(
              weeklySummary.compute(records, unit, day, now),
            );
          selection.after(share);
        }
      } else
        selection.insertAdjacentHTML(
          "beforeend",
          dated.size
            ? empty("No workouts on this day.")
            : !records.length
              ? empty(
                  "No workouts recorded yet.",
                  "Finish a workout to see it here.",
                )
              : "",
        );
      if (!records.length && !dialog.open) selection.append(planAction());
    }
    function planAction() {
      const cta = document.createElement("button");
      cta.className = "pgStart";
      cta.textContent = t(
        dialog.open ? "Back to plan" : state ? "Resume" : "Build my plan",
      );
      cta.onclick = () => {
        box.close();
        if (dialog.open) return;
        if (state) resume?.click();
        else location.hash = "#training";
      };
      return cta;
    }
    function calendar(focus) {
      const start = active.slice(0, 7) + "-01",
        currentMonth = start.slice(0, 7);
      const first = new Date(start + "T12:00:00");
      const end = new Date(
        first.getFullYear(),
        first.getMonth() + 1,
        0,
        12,
      ).getDate();
      const monthDays = [...dated.keys()].filter((k) =>
        k.startsWith(currentMonth),
      );
      const count = monthDays.reduce((n, k) => n + dated.get(k).length, 0);
      const offset = (first.getDay() + 6) % 7;
      let days = Array.from(
        { length: 7 },
        (_, i) =>
          `<span class="pgWeekday">${fmt(relativeDay("2024-01-01", i), { weekday: "short" })}</span>`,
      ).join("");
      days += "<span></span>".repeat(offset);
      for (let d = 1; d <= end; d++) {
        const k = currentMonth + "-" + String(d).padStart(2, "0"),
          n = dated.get(k)?.length || 0;
        days += `<button class="pgDay ${n ? "pgTrained" : ""}" data-day-key="${k}" aria-label="${dayLong(k)} · ${attrText("Workouts")} ${n}" ${k === now ? 'aria-current="date"' : ""} ${k > now ? "disabled" : ""}>
          ${number(d)}${n ? `<i aria-hidden="true">${"<b></b>".repeat(Math.min(3, n))}</i>` : ""}</button>`;
      }
      const missing = undated();
      main.innerHTML = `<div class="pgMonth">
        <button id="pgPrev" aria-label="${attrText("Previous month")}" ${currentMonth === "1900-01" ? "disabled" : ""}>${icon("prev")}</button>
        <strong aria-live="polite">${fmt(start, { month: "long", year: "numeric" })}</strong>
        <button id="pgNext" aria-label="${attrText("Next month")}" ${currentMonth >= now.slice(0, 7) ? "disabled" : ""}>${icon("next")}</button>
        </div>
        <div class="pgCounts"><div><span>${t("Workouts")} <b>${number(count)}</b></span>
        <span>${t("Training days")} <b>${number(monthDays.length)}</b></span></div>
        <button id="pgToday">${t("Today")}</button></div>
        <div class="pgGrid" role="group" aria-label="${attrText("Workout calendar")}">${days}</div>
        ${missing.length ? `<details id="pgOld" ${!dated.size ? "open" : ""}><summary>${t("Undated workouts")} (${number(missing.length)})</summary><p>${t("These older workouts have no recorded date.")}</p><div></div></details>` : ""}
        <div id="pgSelected" aria-live="polite"></div>`;
      query("#pgPrev").onclick = () => selectMonth(-1);
      query("#pgNext").onclick = () => selectMonth(1);
      query("#pgToday").onclick = () => {
        weekDate = active = data.today();
        calendar("#pgToday");
      };
      query(".pgGrid").onclick = (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        weekDate = btn.dataset.dayKey;
        showDay(weekDate);
        if (dated.has(active) && e.detail) {
          const gap =
            query("#pgSelected").getBoundingClientRect().top +
            186 -
            box.getBoundingClientRect().bottom;
          if (gap > 0)
            box.scrollBy({
              top: Math.min(
                gap,
                Math.max(
                  0,
                  btn.getBoundingClientRect().top -
                    query(".pgSticky").getBoundingClientRect().bottom,
                ),
              ),
              behavior: reducedMotion.matches ? "instant" : "smooth",
            });
        }
      };
      query(".pgGrid").onkeydown = (e) => {
        const rtl = document.documentElement.dir === "rtl" ? -1 : 1;
        const inc = {
          ArrowDown: 7,
          ArrowUp: -7,
          ArrowLeft: -rtl,
          ArrowRight: rtl,
        }[e.key];
        if (!inc) return;
        e.preventDefault();
        const day = relativeDay(e.target.dataset.dayKey, inc);
        if (day > now || day < "1900-01-01") return;
        weekDate = day;
        if (!day.startsWith(currentMonth)) {
          active = day;
          calendar();
        } else showDay(day);
        query('[data-day-key="' + day + '"]')?.focus();
      };
      if (missing.length) {
        const old = query("#pgOld");
        const fill = () => {
          const container = old.querySelector("div");
          if (old.open && !container.childElementCount)
            listWorkouts(container, missing);
        };
        fill();
        old.ontoggle = fill;
      }
      showDay(active);
      if (focus) query(focus)?.focus({ preventScroll: true });
    }
    function changeDate(event, date) {
      if (!data.isDate(date) || date > data.today() || date < "1900-01-01")
        return false;
      if (saved) {
        try {
          // Read the latest version first so an in-flight workout is not rolled back.
          const current = readSave();
          const edit = current?.archive.find(
            (e) => e.id === event.id && e.date === event.date,
          );
          if (!edit) return false;
          edit.date = date;
          memberSync.write(current);
        } catch {
          return false;
        }
      }
      event.date = date;
      weekDate = active = date;
      pointDay = null;
      index();
      calendar();
      query("#pgSelected").scrollIntoView({ block: "nearest" });
      return true;
    }
    function quickWorkout(event,article) {
      const r=event.run, count=r.counts?.reduce((n,x)=>n+x,0);
      const time=new Date(r.at).toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit"});
      const stats=[time,quick.rounds+" "+r.rounds,quick.rest+" "+liveClock(r.rest)];
      if (count) stats.push(quick.work+" "+count+"/"+(count+r.skipped));
      if (r.skipped) stats.push(quick.skipped+" "+r.skipped);
      article.innerHTML=`<div class="pgSessionHead"><div><strong>${icon("check")}${quick.title}</strong>
        <small>${stats.join(" · ")}</small></div><bdi>${icon("clock")}${liveClock(r.active)}</bdi></div>
        <details class="qLog"><summary><span>${t("Exercises")} · ${r.ids.length}</span></summary>
        ${r.ids.map((id,i)=>`<div class="pgLift"><img alt="" loading="lazy" width="64" height="40" src="/form/${id}.webp?v=12">
          <div><strong>${t(exercises[id][0])}</strong>
          <small>${r.counts ? r.counts[i] ? r.counts[i]+" × "+liveClock(r.work) : quick.skipped : liveClock(r.work)}</small></div></div>`).join("")}
        <button type="button" class="qDelete">${t("Delete save")}</button></details>`;
      article.querySelector(".qDelete").onclick=()=>{
        if (!confirm(quick.title+" · "+dayLong(event.date)+"\n"+t("Delete save")+"?")) return;
        if (!window.obmCollection.saveRun(r,true)) return alert(t("Please try again later."));
        records.splice(records.indexOf(event),1);
        index();
        calendar();
      };
      return article;
    }
    function quickChart() {
      const sessions=records.filter(e=>e.mode==="quick" && e.date<=now);
      if (!sessions.length) return;
      const weeks=new Map();
      for (const e of sessions) {
        const monday=weeklySummary.start(e.date);
        const row=weeks.get(monday)||{seconds:0,count:0,last:e.date};
        row.count++; row.seconds+=e.elapsed;
        if (row.last<e.date) row.last=e.date;
        weeks.set(monday,row);
      }
      const lastMonday=[...weeks.keys()].sort().at(-1);
      const series=Array.from({length:6},(_,i)=>{
        const m=weeklySummary.shift(lastMonday,-7*i);
        return [m,weeks.get(m)||{seconds:0,count:0,last:m}];
      });
      const max=Math.max(...series.map(([,v])=>v.seconds));
      const chart=document.createElement("section");
      chart.className="qChart";
      const total=sessions.reduce((n,e)=>n+e.elapsed,0);
      chart.innerHTML=`<strong>${quick.title}</strong>
        <p>${t("All time")} · ${t("Workouts")} ${number(sessions.length)}</p>
        <div class="qTimeTotal"><bdi>${liveClock(total)}</bdi><span>${quick.time}</span></div>
        <p>${t("Weekly progress")} · ${quick.time}</p>`+
        series.map(([m,v])=>`<button type="button" ${v.count?"":"disabled"} data-date="${v.last}" aria-label="${dayLong(m)} · ${t("Workouts")} ${v.count} · ${liveClock(v.seconds)}">
          <span>${fmt(m,{month:"short",day:"numeric"})}</span><progress max="${max}" value="${v.seconds}"></progress>
          <bdi>${v.count?liveClock(v.seconds):"—"}</bdi>${v.count?icon("calendar"):""}</button>`).join("");
      chart.querySelectorAll("button").forEach(btn=>btn.onclick=()=>{
        weekDate=active=btn.dataset.date;
        draw("calendar");
        query("#pgSelected").scrollIntoView({block:"start"});
      });
      main.append(chart);
    }
    function workout(event) {
      const article = document.createElement("article");
      article.className = "pgWorkout";
      if (event.mode==="quick") return quickWorkout(event,article);
      const { moves, mode, elapsed } = event;
      const sets = moves.reduce((sum, m) => sum + m.sets.length, 0);
      const info = [
        t(event.track),
        moves.length
          ? locale === "tr"
            ? number(moves.length) + " hareket"
            : t("Exercises") + " " + number(moves.length)
          : "",
        mode === "live" && sets
          ? locale === "tr"
            ? number(sets) + " set"
            : t("Sets") + " " + number(sets)
          : "",
        mode === "manual" && sets ? t("Last set only") : "",
      ]
        .filter(Boolean)
        .join(" · ");
      article.innerHTML = `<div class="pgSessionHead"><div>
        <strong>${icon("check")}${event.trial ? beastEngine.routes[event.trial.code].name : event.name ? workoutName(event.name) : t("Workout complete")}</strong><small>${info}</small></div>
        ${elapsed !== null ? `<bdi>${icon("clock")}${liveClock(elapsed)}</bdi>` : ""}
        <button class="pgEdit${event.date ? "" : " pgAddDate"}" aria-label="${attrText(event.date ? "Workout date" : "Add date")}" aria-expanded="false">${icon("edit")}${!event.date ? t("Add date") : ""}</button>
        </div>
        ${energyBadge(event.energy)}
        <form class="pgSetDate" hidden>
          <label>${t("Workout date")}<input type="date" required min="1900-01-01" max="${data.today()}" value="${event.date || ""}"></label>
          <button type="submit">${t("Save date")}</button><p role="alert"></p>
        </form>
        ${sets ? "" : `<p class="pgMissing">${t("No set details recorded.")}</p>`}`;
      const edit = article.querySelector(".pgEdit"),
        form = article.querySelector("form"),
        input = form.querySelector("input");
      edit.onclick = () => {
        form.hidden = !form.hidden;
        edit.setAttribute("aria-expanded", String(!form.hidden));
        if (!form.hidden) input.focus();
      };
      form.onsubmit = (e) => {
        e.preventDefault();
        if (!changeDate(event, input.value))
          form.querySelector("p").textContent = t(
            "Could not save the date. Reopen the calendar and try again.",
          );
      };
      if (event.trial) {
        edit.hidden = true;
        const remove = document.createElement("button");
        remove.className="bcDelete";
        remove.textContent=t("Delete save");
        remove.onclick=()=>{
          if (!confirm(beastEngine.routes[event.trial.code].name+" · "+dayLong(event.date)+"?"+" "+t("Delete save"))) return;
          if (!window.obmCollection.saveTrial(event.trial,true)) return alert(t("Please try again later."));
          records.splice(records.indexOf(event),1);
          index(); calendar();
        };
        article.append(remove);
      }
      for (const m of moves) {
        const canChart =
          event.date && m.sets.some((s) => s.reps != null || s.load != null);
        const row = document.createElement(canChart ? "button" : "div");
        row.className = "pgLift";
        const name = t(exercises[m.id][0]);
        const measure = holds.has(m.id) ? "s" : t("Reps");
        const items = m.sets.map((set) => {
          const values = [
            set.load != null ? number(set.load) + " " + set.unit : "",
            set.reps !== null ? number(set.reps) + " " + measure : "",
          ].filter(Boolean);
          return `<span>${values.join(" × ") || liveEffort(set.effort) || "—"}</span>`;
        });
        row.innerHTML = `<img width="64" height="40" loading="lazy" alt="" src="/form/${m.id}.webp?v=12"><div><strong>${name}</strong>
        ${items.length ? `<div class="pgSets">${items.join("")}</div>${unilateral.has(m.id) ? `<small>${t("Per side")}</small>` : ""}` : ""}</div>
        ${canChart ? icon("chart") : ""}`;
        if (canChart) {
          row.title = t("View progress");
          row.setAttribute(
            "aria-label",
            name +
              " · " +
              [...row.querySelectorAll(".pgSets span")]
                .map((span) => span.textContent)
                .join(", ") +
              " · " +
              t("View progress"),
          );
          row.onclick = () => {
            exercise = m.id;
            metric = m.sets.some((s) => s.load != null) ? "load" : "reps";
            pointDay = event.date;
            period = 0;
            draw("charts");
          };
        }
        article.append(row);
      }
      return article;
    }
    function charts() {
      const ids = new Set();
      for (const e of [...records]
        .filter((e) => e.date)
        .sort((a, b) => b.date.localeCompare(a.date)))
        for (const m of e.moves)
          if (m.sets.some((s) => s.reps !== null || s.load !== null))
            ids.add(m.id);
      if (!ids.size && records.some(e=>e.mode==="quick")) {
        main.replaceChildren();
        return;
      }
      if (!ids.size) {
        main.innerHTML =
          empty(
            undated().length
              ? "These older workouts have no recorded date."
              : records.length
                ? "Log reps or load to see your progress."
                : "No workouts recorded yet.",
            records.length ? "" : "Log reps or load to see your progress.",
          ) +
          `<button class="pgView" id="pgToCalendar">${icon("calendar")}${t("Workout calendar")}</button>`;
        query("#pgToCalendar").onclick = () => draw("calendar");
        return;
      }
      const series = () => data.series(records, exercise, metric, unit);
      function pick(id) {
        exercise = id;
        metric = "load";
        if (!series().length) metric = "reps";
        pointDay = null;
      }
      if (!ids.has(exercise)) pick([...ids][0]);
      const options = [...ids].sort((a, b) =>
        t(exercises[a][0]).localeCompare(t(exercises[b][0]), locale),
      );
      main.innerHTML = `<div class="pgChoice">
        <img width="74" height="48" alt="">
        <label>${t("Exercise progress")}
        <select id="pgExercise">${options.map((id) => `<option value="${id}">${t(exercises[id][0])}</option>`).join("")}</select></label>
      </div>
      <div class="pgSwitch" role="group" aria-label="${attrText("Exercise progress")}"><button data-measure="load"></button><button data-measure="reps"></button></div>
      <div id="pgCurve"></div>
      <div class="pgPeriod" role="group" aria-label="${attrText("Charts")}">${[
        [30, "Last 30 days"],
        [90, "Last 90 days"],
        [0, "All time"],
      ]
        .map(([n, title]) => `<button data-period="${n}">${t(title)}</button>`)
        .join("")}</div>
      <div id="pgStats"></div>
      <p class="pgCaption"></p>
      <button class="pgView" id="pgDayLink">${icon("calendar")}${t("View workout")}</button>`;
      const select = query("#pgExercise");
      select.value = exercise;
      select.onchange = () => {
        pick(select.value);
        plot();
      };
      for (const b of box.querySelectorAll("[data-measure]"))
        b.onclick = () => {
          metric = b.dataset.measure;
          plot();
        };
      for (const b of box.querySelectorAll("[data-period]"))
        b.onclick = () => {
          period = Number(b.dataset.period);
          plot();
        };
      query("#pgDayLink").onclick = () => {
        weekDate = active = pointDay;
        draw("calendar");
        query("#pgSelected").scrollIntoView({ block: "start" });
      };
      function plot() {
        const timed = holds.has(exercise),
          load = metric === "load",
          measure = load ? unit : timed ? "s" : t("Reps");
        const labels = {
          load: t("Highest load") + " (" + unit + ")",
          reps: t(timed ? "Longest hold" : "Most reps"),
        };
        query(".pgChoice img").src = "/form/" + exercise + ".webp?v=12";
        for (const b of box.querySelectorAll("[data-measure]")) {
          b.textContent = labels[b.dataset.measure];
          b.setAttribute("aria-pressed", String(b.dataset.measure === metric));
        }
        for (const b of box.querySelectorAll("[data-period]"))
          b.setAttribute(
            "aria-pressed",
            String(Number(b.dataset.period) === period),
          );
        const all = series();
        const since = period ? relativeDay(now, 1 - period) : "";
        const points = all.filter((p) => p.date >= since);
        const stats = query("#pgStats"),
          caption = query(".pgCaption"),
          curve = query("#pgCurve");
        trend?.destroy();
        trend = null;
        query("#pgDayLink").hidden = !points.length;
        if (!points.length) {
          stats.replaceChildren();
          caption.textContent = "";
          curve.innerHTML = empty(
            all.length
              ? "No entries in this period."
              : load
                ? "No weight recorded for this exercise."
                : timed
                  ? "No time recorded for this exercise."
                  : "No reps recorded for this exercise.",
          );
          return;
        }
        const previous = points.findIndex((p) => p.date === pointDay);
        const selected = previous < 0 ? points.length - 1 : previous;
        pointDay = points[selected].date;
        trend = mountTrend(curve, {
          points,
          unit: measure,
          label: labels[metric],
          selected,
          onSelect: (i) => {
            pointDay = points[i].date;
          },
        });
        const first = points[0].value,
          last = points.at(-1).value,
          best = points.reduce((high, p) => Math.max(high, p.value), first);
        const stat = (name, value) =>
          `<div><span>${t(name)}</span><bdi>${number(value)}</bdi><small>${measure}</small></div>`;
        stats.innerHTML =
          stat("First entry", first) +
          stat("Latest", last) +
          stat("Best", best);
        caption.textContent =
          t("Each point is the best set of the day.") +
          (!load && unilateral.has(exercise) ? " · " + t("Per side") : "");
      }
      plot();
    }
    box.onclose = () => {
      if (box.open) return;
      trend?.destroy();
      box.replaceChildren();
      box.onclose = null;
      document.querySelector(".wkModal[open]")?.close();
      if (progressHash() && openingHash===location.hash)
        history.replaceState(null, "", location.pathname + location.search);
    };
    box.showModal();
    draw(initial === "transfer" ? "calendar" : initial);
    if (initial === "transfer") transfer();
  }
  // The navigation entry also works before generating a new plan.
  function nav() {
    if (progressHash()) {
      if (dialog.open || box.open) return;
      const save = readSave();
      open(
        save || temporaryHistory,
        !!save,
        !save && temporaryHistory
          ? () => {
              showPlan(temporaryHistory, false);
              $("#save").click();
            }
          : null,
        location.hash === "#muscles" ? "muscles" : location.hash === "#overview"
          ? "overview"
          : location.hash === "#transfer"
            ? "transfer"
            : "calendar",
      );
    } else if (box.open && !dialog.open) box.close();
  }
  window.addEventListener("hashchange", nav);
  memberReady.then(nav);
  return open;
})();
