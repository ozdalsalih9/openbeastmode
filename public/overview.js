// The two file flows are deliberately separate. A story receives a small
// aggregate, while a backup goes only to a local download.
const progressTools = (() => {
  const svg = (d) =>
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const art = {
    overview: svg("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"),
    cup: svg(
      "M7 4h10v6a5 5 0 0 1-10 0zM7 6H3q0 7 5 7M17 6h4q0 7-5 7M12 15v5m-4 0h8",
    ),
    flame: svg("M9 3c1 6-6 8-4 14 3 8 17 4 14-6-2 2-3 2-3 2C15 7 12 5 9 3Z"),
    save: svg("M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"),
    upload: svg("M12 15V3M7 8l5-5 5 5M4 15v5h16v-5"),
    transfer: svg("M7 4v16l-4-4m4 4 4-4M17 20V4l-4 4m4-4 4 4"),
    share: svg("M12 15V3M7 8l5-5 5 5M7 11H4v10h16V11h-3"),
    close: svg("M5 5l14 14M19 5L5 19"),
  };
  function modal(type, title) {
    const panel = document.createElement("dialog");
    panel.className = "wkModal " + type;
    panel.setAttribute("aria-labelledby", "wkDialogTitle");
    panel.innerHTML = `<div class="wkBar"><h2 id="wkDialogTitle">${t(title)}</h2><button type="button" aria-label="${attrText("Close")}" id="wkClose" autofocus>${art.close}</button></div>
      <div class="wkInside"></div>`;
    document.body.append(panel);
    panel.querySelector("#wkClose").onclick = () => panel.close();
    panel.addEventListener("close", () => panel.remove(), { once: true });
    panel.showModal();
    return panel;
  }
  function download(file) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }
  function preview(summary) {
    const {
      start,
      end,
      days,
      workouts,
      activeDays,
      elapsed,
      sets,
      streak,
      timedWorkouts,
    } = summary;
    return poster({
      description: t("Only weekly totals and dates appear on the image."),
      name: start,
      label: [t("My training week"),start+" – "+end,t("Workouts")+" "+workouts].join(" · "),
      render: () => renderWeekStory({
        start,
        end,
        days: [...days],
        workouts,
        activeDays,
        elapsed,
        sets,
        streak,
        timedWorkouts,
        records: Array(summary.records.length).fill(null),
      }),
    });
  }
  async function poster({description,name,label,render}) {
    const panel = modal("wkPoster", "Preview");
    const body = panel.querySelector(".wkInside");
    const find = (s) => body.querySelector(s);
    body.innerHTML = `<div class="wkCanvas" role="status">${waiting("Create story")}</div>
       <p>${description} ${t("Nothing is posted automatically.")}</p>
       <div class="wkActions"><button id="wkDownload" class="wkButton" disabled>${art.save}${t("Save image")}</button>
       <button class="wkButton" id="wkShare" hidden>${art.share}${t("Share")}</button></div>
       <p role="status" id="wkMessage"></p>`;
    try {
      const card = await render();
      if (!panel.open) return;
      card.setAttribute("role", "img");
      card.setAttribute("aria-label", label);
      find(".wkCanvas").replaceChildren(card);
      const png = await new Promise((resolve, reject) =>
        card.toBlob((b) => (b ? resolve(b) : reject(new Error())), "image/png"),
      );
      if (!panel.open) return;
      const file = new File([png], "OpenBeastMode-" + name + ".png", {
        type: "image/png",
      });
      const save = find("#wkDownload"),
        share = find("#wkShare");
      save.disabled = false;
      save.onclick = () => download(file);
      const payload = { files: [file] };
      let supported = false;
      try {
        supported = !!navigator.share && !!navigator.canShare?.(payload);
      } catch {}
      if (supported) {
        share.hidden = false;
        share.onclick = async () => {
          find("#wkMessage").textContent = "";
          share.disabled = true;
          try {
            await navigator.share(payload);
          } catch (e) {
            if (e?.name !== "AbortError")
              find("#wkMessage").textContent = t(
                "Sharing is unavailable. Save the image instead.",
              );
          } finally {
            share.disabled = false;
          }
        };
      }
    } catch {
      find(".wkCanvas").textContent = t(
        "Could not create this image. Please try again.",
      );
      find(".wkActions").hidden = true;
    }
  }
  function transfer(state, restored, saved) {
    const panel = modal("wkTransfer", "Data transfer");
    const body = panel.querySelector(".wkInside"),
      find = (s) => body.querySelector(s);
    body.innerHTML = `<p>${t("Transfer your plan and history between browsers without an account.")}</p>
      <section><strong>${t("Workout backup")}</strong>
      <p>${t(state ? "The file includes your profile, plan and workout history. Keep it private." : "No saved plan to export.")}</p>
      <button id="wkExport" class="wkButton" ${state ? "" : "disabled"}>${art.save}${t("Download backup")}</button><p id="wkExportNote" role="status"></p></section>
      <section><strong>${t("Restore backup")}</strong>
      <input type="file" id="wkFile" accept=".json,application/json" hidden>
      <button class="wkButton" id="wkChoose">${art.upload}${t("Choose a backup file")}</button>
      <div id="wkConfirm" hidden>
      <div class="wkFileStats" tabindex="-1"></div>
      <div id="wkMergeBox" hidden>
        <div class="wkCounts">
          <div><bdi id="wkNewCount"></bdi>${t("New workouts")}</div>
          <div><bdi id="wkKnownCount"></bdi>${t("Already on device")}</div>
        </div>
        <p>${t("Only missing workouts will be added. Your current plan and saved workouts stay unchanged.")}</p>
        <button class="wkButton" id="wkAdd">${t("Add workouts")}</button>
      </div>
      <p id="wkReplaceWarning">${t(memberSync.user ? "Replace plan and history" : "This will replace the plan and history on this device.")}</p>
      <button class="wkButton" id="wkRestore">${t("Restore")}</button>
      </div></section><p role="alert" id="wkStatus"></p>`;
    const input = find("#wkFile"),
      confirmBox = find("#wkConfirm"),
      status = find("#wkStatus"),
      choose = find("#wkChoose");
    const error = () => (status.textContent = t("Could not save this backup."));
    const invalid = () => (status.textContent = t("Invalid backup file."));
    find("#wkExport").onclick = () => {
      try {
        status.textContent = "";
        const json = trainingBackup.encode(saved ? readSave() : state);
        download(
          new File(
            [json],
            "OpenBeastMode-backup-" + progressData.today() + ".json",
            { type: "application/json" },
          ),
        );
        find("#wkExportNote").textContent = t(
          "Your backup is not encrypted. Keep it private.",
        );
      } catch {
        error();
      }
    };
    let pending = null;
    function resetPreview() {
      pending = null;
      status.textContent = "";
      confirmBox.hidden = true;
      find("#wkMergeBox").hidden = true;
    }
    choose.onclick = () => {
      resetPreview();
      input.value = "";
      input.click();
    };
    const count = (n) => n.toLocaleString(locale);
    input.onchange = async () => {
      resetPreview();
      const file = input.files[0];
      if (!file) return;
      if (file.size > trainingBackup.maxBytes) return invalid();
      choose.disabled = true;
      try {
        const { date, state: snapshot } = trainingBackup.decode(
          await file.text(),
        );
        if (!panel.open) return;
        let initial;
        try {
          initial = memberSync.read();
        } catch {
          return error();
        }
        const local = saved ? readSave() : null;
        const added = local ? trainingBackup.additions(local, snapshot) : [];
        pending = { snapshot, initial, local, added };
        find(".wkFileStats").textContent = [
          new Intl.DateTimeFormat(locale, {
            dateStyle: "medium",
            calendar: "gregory",
          }).format(new Date(date + "T12:00:00")),
          t(snapshot.p.track),
          t("Workouts") + " " + count(snapshot.archive.length),
          snapshot.live ? t("Workout in progress") : "",
        ]
          .filter(Boolean)
          .join(" · ");
        const hasPlan = !!initial || !!state;
        const showMerge = !!local && !!snapshot.archive.length;
        find("#wkMergeBox").hidden = !showMerge;
        if (showMerge) {
          find("#wkNewCount").textContent = count(added.length);
          find("#wkKnownCount").textContent = count(
            snapshot.archive.length - added.length,
          );
          find("#wkAdd").disabled = !added.length;
        }
        const replace = find("#wkRestore");
        replace.textContent = t(
          hasPlan ? "Replace plan and history" : "Restore",
        );
        replace.classList.toggle("wkReplace", hasPlan);
        find("#wkReplaceWarning").hidden = !hasPlan;
        confirmBox.hidden = false;
        confirmBox.scrollIntoView({ block: "nearest" });
        find(".wkFileStats").focus({ preventScroll: true });
      } catch {
        resetPreview();
        invalid();
      } finally {
        choose.disabled = false;
      }
    };
    function applyBackup(historyOnly) {
      if (!pending || confirmBox.hidden || !panel.open) return;
      const { initial, snapshot, local, added } = pending;
      if (historyOnly && (!local || !added.length)) return;
      const result = historyOnly
        ? { ...local, archive: local.archive.concat(added) }
        : snapshot;
      try {
        // A different tab might have finished a set while this file was
        // being reviewed. Never overwrite a newer save with a stale preview.
        if (memberSync.read() !== initial) {
          resetPreview();
          status.textContent = t(
            "Your saved plan changed. Choose the file again.",
          );
          return;
        }
        memberSync.write(result);
      } catch {
        error();
        return;
      }
      temporaryHistory = null;
      syncResume();
      panel.close();
      restored(result, historyOnly ? "Workouts added." : "Backup restored.");
    }
    find("#wkAdd").onclick = () => applyBackup(true);
    find("#wkRestore").onclick = () => applyBackup(false);
  }
  return { art, preview, poster, transfer };
})();

function renderWeekly(
  root,
  {
    date,
    archive,
    unit,
    now,
    number,
    fmt,
    dayLong,
    icon,
    planAction,
    navigate,
    goDay,
    goChart,
  },
) {
  const { art } = progressTools;
  const api = weeklySummary;
  const week = api.compute(archive, unit, date, now);
  const current = api.start(now) === week.start;
  const find = (s) => root.querySelector(s);
  const range = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    calendar: "gregory",
  });
  const begin = new Date(week.start + "T12:00:00"),
    end = new Date(week.end + "T12:00:00");
  const dates =
    range.formatRange?.(begin, end) ||
    range.format(begin) + " – " + range.format(end);
  const dayButtons = week.days
    .map((count, i) => {
      const key = api.shift(week.start, i);
      return `<button type="button" class="wkDay" data-key="${key}" ${key === now ? 'aria-current="date"' : ""} ${count ? 'data-complete="true"' : ""} ${key > now ? "disabled" : ""} aria-label="${dayLong(key)} · ${attrText("Workouts")} ${count}">
     <span>${fmt(key, { weekday: "short" })}</span>
     <b>${count ? icon("check") : number(+key.slice(-2))}</b></button>`;
    })
    .join("");
  const result = (word, value) =>
    `<div><bdi>${value}</bdi><span>${t(word)}</span></div>`;
  const items = week.records
    .map(({ id, metric, value, previous, unit: measurement, date: day }, i) => {
      const suffix = measurement === "reps" ? t("Reps") : measurement;
      const delta = "+" + number(value - previous);
      return `<button class="wkRecord" data-index="${i}">
       <img width="70" height="44" loading="lazy" src="/form/${id}.webp?v=12" alt="">
       <span class="wkInfo"><strong>${t(exercises[id][0])}</strong>
         <small>${fmt(day, { day: "numeric", month: "short" })} · ${t(metric === "load" ? "Highest load" : measurement === "s" ? "Longest hold" : "Most reps")}${metric === "reps" && unilateral.has(id) ? " · " + t("Per side") : ""}</small>
         <span class="wkCompare"><bdi>${number(previous)}</bdi> ${icon("next")} <bdi>${number(value)} ${suffix}</bdi></span>
       </span>
       <span class="wkGain"><bdi dir="ltr">${delta}</bdi>${icon("chart")}</span></button>`;
    })
    .join("");
  root.innerHTML = `<div class="wkView">
   <div class="pgMonth wkSwitch">
     <button id="wkPrev" aria-label="${attrText("Previous week")}" ${week.start <= "1900-01-01" ? "disabled" : ""}>${icon("prev")}</button>
     <strong aria-live="polite">${dates}</strong>
     <button id="wkNext" aria-label="${attrText("Next week")}" ${current ? "disabled" : ""}>${icon("next")}</button>
   </div>
   <section class="wkHero">
      <div class="wkHeroBody">
        <button class="wkNow" ${current ? "disabled" : ""}>${current ? t("Weekly summary") : t("This week") + " ↗"}</button>
        <div class="wkCount"><bdi>${number(week.workouts)}</bdi> <strong>${t("Workouts")}</strong></div>
        <div class="wkStreak" title="${attrText("Active weeks in a row")}">${art.flame} ${t("Weekly streak")} · ${number(week.streak)}</div>
      </div>
      <div class="wkTimeline">${dayButtons}</div>
    </section>
    <div class="wkTotals">
      ${result("Training days", number(week.activeDays))}
      ${result("Logged sets", week.sets ? number(week.sets) : "—")}
      ${result("Logged time", week.timedWorkouts ? liveClock(week.elapsed) : "—")}
    </div>
    ${weeklyHelp(week,archive,current)}
    ${week.energySessions ? `<div class="obmWeekEnergy">${art.flame}<span>${t("Estimated calories")}<small>${t("Logged time")} · ${number(week.energySessions)} / ${number(week.workouts)} ${t("Workouts")}</small></span><bdi dir="ltr">${energyText(week)}</bdi></div>` : ""}
    ${week.workouts ? `<button class="wkButton" id="wkCreate">${art.share}${t("Share week")}</button>` : `<div class="pgEmpty"><b>${t("No workouts recorded this week.")}</b><p>${t("Complete a workout or add a date to an older entry.")}</p><button id="wkCal">${icon("calendar")}${t("View calendar")}</button></div>`}
    ${
      week.workouts
        ? `<div class="wkRecordTitle">${art.cup}<strong>${t("Personal records")}</strong><bdi>${number(week.records.length)}</bdi></div>
    <p class="wkCompareNote">${t(items ? "Compared with your best sets before this week." : "Beat a previous best to see a record here.")}</p>
    <div class="wkRecords">${items}</div>`
        : ""
    }
    </div>`;
  find("#wkPrev").onclick = () =>
    navigate(api.shift(week.start, -7), "#wkPrev");
  find("#wkNext").onclick = () => navigate(api.shift(week.start, 7), "#wkNext");
  find(".wkNow").onclick = () => navigate(now, ".wkNow");
  if (week.workouts) {
    find("#wkCreate").onclick = () => progressTools.preview(week);
    for (const btn of root.querySelectorAll(".wkRecord")) {
      btn.title = t("View chart");
      btn.onclick = () => goChart(week.records[btn.dataset.index]);
    }
  } else {
    find("#wkCal").onclick = () => goDay(current ? now : week.start);
    const latest = archive.reduce(
      (best, item) =>
        item.date && item.date <= now && (!best || item.date > best)
          ? item.date
          : best,
      null,
    );
    if (latest) {
      const last = document.createElement("button");
      last.id = "wkLatest";
      last.className = "wkButton";
      last.textContent =
        t("Latest active week") +
        " · " +
        fmt(latest, { day: "numeric", month: "short" });
      last.onclick = () => navigate(latest, "#wkCreate");
      find("#wkCal").before(last);
    }
    if (!archive.length) find(".pgEmpty").after(planAction());
  }
  for (const btn of root.querySelectorAll(".wkDay"))
    btn.onclick = () => goDay(btn.dataset.key);
}
