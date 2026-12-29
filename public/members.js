const memberReady = memberSync.start();
const members = (() => {
  const box = document.createElement("dialog");
  box.id = "memberPanel";
  box.setAttribute("aria-labelledby", "mbTitle");
  document.body.append(box);
  const top = document.getElementById("dashboard");
  const entry = document.getElementById("memberEntry");
  const find = (id) => box.querySelector("#" + id);
  const icons = {
    close: "M5 5l14 14M19 5L5 19",
    back: "M20 12H4m7-7-7 7 7 7",
    next: "M4 12h16m-7-7 7 7-7 7",
    check: "M4 12l5 5L20 6",
    calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 15h2m4 0h2",
    charts: "M3 3v17h18M7 14l5-6 3 4 6-8",
    settings:
      "M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
    bell: "M18 9a6 6 0 0 0-12 0c0 7-3 6-3 8h18c0-2-3-1-3-8M10 20q2 3 4 0M12 2v1",
    logout: "M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5",
    sync: "M3 10a9 9 0 0 1 15-4l3 3m0-6v6h-6M21 14A9 9 0 0 1 6 18l-3-3m0 6v-6h6",
    person:
      "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2",
  };
  const icon = (k) =>
    `<svg class="mbIcon mb-${k}" aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="${icons[k]}"/></svg>`;
  let context = null,
    busy = false,
    view = "",
    source = null;
  const labels = {
    main: "Dashboard",
    register: "Create account",
    login: "Sign in",
    password: "Change password",
    recover: "Forgot password?",
    delete: "Delete account",
    settings: "Account settings",
    code: "Recovery code",
  };
  const errors = {
    credentials: "Check your sign-in details.",
    taken: "This username is taken.",
    invalid: "Check your data and try again.",
    large: "Sync limit exceeded. Export a backup.",
    changed: "Your saved workout changed. Reopen the plan.",
    expired: "Sign in again.",
    mismatch: "Passwords do not match.",
    password: "Check your data and try again.",
    conflict:
      "Choose a plan. Missing workouts will be merged if both plans exist.",
  };
  const errorText = (code) => t(errors[code] || "Please try again later.");
  const button = (action, label, style = "", art = "") =>
    `<button type="button" data-mb="${action}" class="mbBtn ${style}">${art}${t(label)}</button>`;
  const small = (action, label, art) =>
    `<button type="button" data-mb="${action}" class="mbMini" aria-label="${attrText(label)}" title="${attrText(label)}">${icon(art)}</button>`;
  const shelf = window.obmCollection;
  const quickWords = JSON.parse(document.getElementById("quickCopy").textContent);
  const statusText = () =>
    memberSync.user && shelf.status!=="synced" ? t(shelf.status==="syncing"?"Syncing…":"Account sync") :
    memberSync.phase === "synced"
      ? t("Synced")
      : memberSync.phase === "syncing"
        ? t("Syncing…")
        : t("Account sync");
  function header() {
    const user = memberSync.user;
    if (top) {
      top.classList.toggle("mbSigned", !!user);
      top.classList.toggle(
        "mbWarn",
        !!user && !["synced", "syncing"].includes(memberSync.phase),
      );
      top.setAttribute(
        "aria-label",
        t("Dashboard") + (user ? " · @" + user.name : ""),
      );
    }
    if (entry) {
      const text = user ? t("Dashboard") : t("Sign in");
      if (entry.textContent !== text) {
        entry.textContent = text;
        measureNav();
      }
      if (!user)
        top.setAttribute(
          "aria-label",
          t("Sign in") + " / " + t("Create account"),
        );
    }

    const status = find("mbStatus");
    if (status) status.textContent = statusText();
  }
  function frame(screen, inside) {
    view = screen;
    const prev =
      screen === "recover"
        ? "login"
        : ["password", "delete"].includes(screen)
          ? "settings"
          : "main";
    box.innerHTML = `<div class="mbTop">
      ${["main", "code"].includes(screen) ? claw : small(prev, "Back", "back")}
      <h2 id="mbTitle" tabindex="-1">${t(labels[screen])}</h2>
      ${screen === "main" && memberSync.user ? small("settings", "Account settings", "settings") : ""}
      ${screen === "code" ? "" : small("close", "Close", "close")}
      </div><div class="mbBody">${inside}<p role="alert" id="mbError"></p></div>`;
    if (!box.open) box.showModal();
    box.scrollTop = 0;
    find("mbTitle").focus({ preventScroll: true });
    header();
  }
  function guest() {
    const raw = memberSync.guestRaw();
    const saved = readPlanText(raw);
    if (raw) {
      if (!saved) throw { code: "invalid" };
      const original = JSON.parse(raw);
      if (
        (original.archive != null &&
          (!Array.isArray(original.archive) ||
            original.archive.length !== saved.archive.length)) ||
        (original.live && !saved.live)
      )
        throw { code: "invalid" };
    }
    const state = context || temporaryHistory || saved;
    if (!state) return { raw, state: null };
    const copy = JSON.parse(JSON.stringify(state));
    if (saved && newHistory.has(state))
      copy.archive.push(...trainingBackup.additions(copy, saved));
    return { raw, state: copy };
  }
  function nextWorkout(state) {
    if (!state) return button("build", "Build my plan", "mbHot", icon("next"));
    const { step, p } = state,
      total = p.days * 4;
    const done = step === total;
    const next = sessionPlan(state).workouts[step % p.days];
    const heading = done
      ? t("4-week block")
      : t("Week") +
        " " +
        (Math.floor(step / p.days) + 1) +
        " / 4 · " +
        dayName(next.day);
    const title = done ? t("Review finished block") : workoutName(next.name);
    return `<button class="mbNext" data-mb="resume" type="button">
      <span class="mbRing" dir="ltr"><svg width="62" height="62" viewBox="0 0 64 64" fill="none" stroke-width="5" aria-hidden="true">
        <circle cx="32" cy="32" r="28" stroke="#383634"/><circle cx="32" cy="32" r="28" pathLength="100" stroke="#ff3729" stroke-dasharray="${(100 * step) / total} 100" transform="rotate(-90 32 32)"/></svg><b>${step}/${total}</b></span>
      <span><small>${heading}</small><strong>${title}</strong>${done ? "" : `<em>${t(state.live ? "Resume workout" : "Next workout")}${next.estimatedMinutes ? ` · ${next.estimatedMinutes} ${t("min")}` : ""}</em>`}</span>${icon("next")}</button>`;
  }
  function weekly(state) {
    const today = progressData.today();
    const week = weeklySummary.compute(
      shelf.archive(state),
      state?.p.unit || "kg",
      today,
    );
    const dayList = week.days
      .map((count, i) => {
        const key = weeklySummary.shift(week.start, i);
        const d = new Date(key + "T12:00:00");
        const fmt = (weekday) =>
          d.toLocaleDateString(locale, { weekday, calendar: "gregory" });
        return `<span class="${count ? "mbDone" : ""} ${key === today ? "mbNow" : ""}" aria-label="${fmt("long")} · ${count}"><small>${fmt("short")}</small><b>${count ? icon("check") : Number(key.slice(-2))}</b></span>`;
      })
      .join("");
    const metric = (n, label) =>
      `<div><b>${n}</b><span>${t(label)}</span></div>`;
    return `<section class="mbWeek"><div class="mbRow"><strong>${t("This week")}</strong><b>${t("Workouts")} · ${week.workouts}</b></div>
      <button type="button" data-mb="calendar" class="mbDays" aria-label="${attrText("Calendar")}">${dayList}</button>
      <div class="mbMetrics">${metric(week.sets, "Logged sets")}${metric(week.records.length, "Personal records")}${metric(week.streak, "Weekly streak")}</div>${weeklyHelp(week,shelf.archive(state))}</section>`;
  }
  function trend(state) {
    const today = progressData.today();
    const start = weeklySummary.start(today);
    const counts = new Map();
    for (const event of shelf.archive(state)) {
      if (event.date && event.date <= today) {
        const key = weeklySummary.start(event.date);
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    const weeks = Array.from({ length: 6 }, (_, i) =>
      weeklySummary.shift(start, 7 * (i - 5)),
    );
    const max = Math.max(...weeks.map((key) => counts.get(key) || 0));
    if (!max) return "";
    const bars = weeks
      .map((key) => {
        const n = counts.get(key) || 0;
        const h = Math.round((24 * n) / max);
        const label = new Date(key + "T12:00:00").toLocaleDateString(locale, {
          day: "numeric",
          month: "numeric",
          calendar: "gregory",
        });
        return `<span><b>${n}</b><svg viewBox="0 0 24 27" height="27" width="24" aria-hidden="true"><rect x="0" y="${24 - h}" width="24" height="${h + 3}" rx="1.5" fill="currentColor"/></svg><small>${label}</small></span>`;
      })
      .join("");
    return `<button type="button" class="mbTrend" data-mb="overview"><span class="mbRow"><strong>${t("Weekly progress")}</strong><b>${t("Workouts")}</b></span><span class="mbBars">${bars}</span></button>`;
  }
  function transfer(state) {
    try {
      const other = readPlanText(memberSync.guestRaw());
      if (!other) return "";
      const count = state
        ? trainingBackup.additions(state, other).length
        : other.archive.length;
      if (state && !count) return "";
      return `<div class="mbInfo"><strong>${t("Guest data in this browser")} · ${count}</strong><p>${t(state ? "Only missing workouts will be added. Your current plan and saved workouts stay unchanged." : "Your profile, plan and history from this browser will move to your account for sync across devices.")}</p>${button("import", state ? "Add workouts" : "Save to account")}</div>`;
    } catch {
      return "";
    }
  }
  function collectionImport() {
    const {stars,add,trials}=shelf.guestData();
    if (!stars.length && !add.length && !trials.length) return "";
    return `<div class="mbInfo"><strong>${t("Guest data in this browser")}</strong>
      <p>${quickWords.favorites} · ${stars.length} &nbsp; ${quickWords.title} · ${add.length} &nbsp; Beast Challenges · ${trials.length}</p>
      <p>${quickWords.move}</p>${button("moveCollection","Save to account")}</div>`;
  }
  function alertBox() {
    if (memberSync.user && ["unavailable","expired"].includes(shelf.status))
      return '<div class="mbInfo"><p>'+quickWords.favorites+' · '+quickWords.history+'<br>'+errorText(shelf.status)+'</p>'+button("sync","Sync now")+'</div>';
    if (memberSync.conflict)
      return `<div class="mbInfo"><p>${errorText("conflict")}</p><div class="mbPair">${button("local", "This device")}${button("server", "Server")}</div></div>`;
    if (["synced", "syncing", "guest"].includes(memberSync.phase)) return "";
    return `<div class="mbInfo"><p>${errorText(memberSync.phase)}</p>${!memberSync.user ? "" : memberSync.phase === "expired" ? button("logout", "Sign out") : button("sync", "Sync now")}</div>`;
  }
  let suggestion = null;
  function recommended(state) {
    suggestion = null;
    if (!memberSync.user || memberSync.conflict || context || temporaryHistory || dialog.open) return "";
    const rec = trainingAdvice.suggest(state, progressData.today());
    if (!rec) return "";
    suggestion = {raw:memberSync.read(),user:memberSync.user.name,rec};
    const week = rec.plan.workouts.map(w => `<div>
      <strong>${dayName(w.day)} · ${w.estimatedMinutes} ${t("min")}</strong>
      ${w.moves.map(m=>`<span><bdi>${t(m.title)}</bdi><bdi>${m.count} × ${repText(m.reps)}</bdi></span>`).join("")}
    </div>`).join("");
    return `<section class="mbAdvice">
      <h3>${t("Your next training block")}</h3>
      <small>${t("Training days in the last 28 days")} · ${rec.days}</small>
      <p>${t(rec.reason)}</p>
      <b>${priorityName(rec.plan)} · ${dayCount(rec.p.days)}</b>
      <div class="mbWeekNames">${rec.plan.workouts.map(w=>"<span>"+dayName(w.day,true)+"</span>").join("")}</div>
      <details><summary>${t("Preview recommended plan")}</summary>
      ${week}<p>${t("Preview only. Save to replace your plan and keep your history.")}</p>
      ${button("recommend","Save to account","mbHot")}</details>
    </section>`;
  }
  function main() {
    const user = memberSync.user;
    const state = context || temporaryHistory || readSave();
    const archive = shelf.archive(state);
    const auth = user
      ? ""
      : `<div class="mbInvite"><strong>${t("Sync your progress across devices.")}</strong><div class="mbPair">${button("register", "Create account", "mbHot")}${button("login", "Sign in")}</div></div>`;
    const banner = `<div class="mbBanner">
       <div>${user ? `<button type="button" data-mb="sync" title="${attrText("Sync now")}">${icon("sync")}<span id="mbStatus">${statusText()}</span></button>` : `<small>${t("No sign-up")}</small>`}
       <bdi class="${user?.name.length > 19 ? "mbLongest" : user?.name.length > 12 ? "mbLong" : ""}">${user ? "@" + user.name : t("Guest")}</bdi>
       <span>${t("All time")} · <b>${t("Workouts")} ${archive.length}</b></span></div></div>`;
    frame(
      "main",
      `${banner}<div id="mbAlert">${alertBox()}</div>${auth}
     ${user && document.querySelector(".vsPanel[open]") ? button("close","Beast Challenges","mbHot") : ""}
     ${nextWorkout(state)}${recommended(state)}${button("alerts", "Notifications", "mbNotifications", icon("bell"))}${weekly(state)}
     <div class="mbGrid">${button("calendar", "Calendar", "", icon("calendar"))}${button("charts", "Charts", "", icon("charts"))}${button("overview", "Overview", "", progressTools.art.overview)}${button("transfer", "Data transfer", "", progressTools.art.transfer)}</div>
     <div class="mbPair">${button("muscles",beastUI.words.analytics)}${button("challenges","Beast Challenges")}</div>
     ${trend(state)}
     ${user ? collectionImport() + transfer(state) + `<div class="mbPair mbFooter">${button("settings", "Account settings", "mbPlain", icon("settings"))}${button("logout", "Sign out", "mbPlain", icon("logout"))}</div>` : button("close", "Keep training", "mbPlain")}`,
    );
  }
  function settings() {
    frame(
      "settings",
      `<div class="mbAccount"><bdi>@${memberSync.user.name}</bdi></div><div class="mbStack">
    ${button("password", "Change password")}${button("transfer", "Data transfer", "", progressTools.art.transfer)}${button("logout", "Sign out", "", icon("logout"))}${button("delete", "Delete account", "mbDanger")}</div>`,
    );
  }
  function form(mode) {
    const join = mode === "register",
      login = mode === "login",
      reset = mode === "recover",
      change = mode === "password",
      remove = mode === "delete";
    source = join ? guest() : null;
    const field = (name, label, type, autocomplete, options = "", hint = "") =>
      `<label>${t(label)}<input required dir="ltr" name="${name}" type="${type}" autocomplete="${autocomplete}" spellcheck="false" autocapitalize="none" ${options}>${hint ? `<small>${hint}</small>` : ""}</label>`;
    const name = field(
      remove ? "confirm" : "name",
      "Username",
      "text",
      "username",
      'minlength="3" maxlength="24" pattern="[A-Za-z0-9][A-Za-z0-9_]{2,23}"',
      remove ? "@" + memberSync.user.name : join ? "3–24 · a–z, 0–9, _" : "",
    );
    const pass = (key, title, old) =>
      field(
        key,
        title,
        "password",
        old ? "current-password" : "new-password",
        'minlength="10" maxlength="256"',
        key === "password" && !old ? "10–128 " + t("characters") : "",
      );
    frame(
      mode,
      `<form id="mbForm" method="post">
      ${join ? `<div class="mbInfo"><strong>${t("Guest data in this browser")} · ${t("Workouts")} ${source.state?.archive.length || 0}</strong><p>${t(source.state ? "Your profile, plan and history from this browser will move to your account for sync across devices." : "Sync your progress across devices.")}</p></div>` : ""}
      ${remove ? `<div class="mbInfo"><p>${t("This permanently deletes your account and all synced data. Enter your username and password.")}</p></div>` : ""}
      ${change ? `<input autocomplete="username" type="hidden" value="${memberSync.user.name}">` : name}
      ${reset ? field("code", "Recovery code", "text", "off", 'minlength="32" maxlength="40"') : ""}
      ${change || remove ? pass("current", "Password", true) : ""}
      ${remove ? "" : pass("password", change || reset ? "New password" : "Password", login)}
      ${!remove && !login ? pass("repeat", "Confirm password", false) : ""}
      <button class="mbBtn mbHot" type="submit">${t(reset ? "Change password" : labels[mode])}</button>
      ${login ? button("recover", "Forgot password?", "mbPlain") : ""}
      ${login || join ? button(join ? "login" : "register", join ? "Sign in" : "Create account") : ""}</form>`,
    );
  }
  const arenaReturn=()=>location.hash==="#dashboard" &&
    sessionStorage.getItem("obm.race.return")===location.pathname;
  function showCode(code, rotated) {
    frame(
      "code",
      `<div class="mbAccount"><bdi>@${memberSync.user.name}</bdi></div>
    <p>${t("Save this one-time code somewhere safe. You need it to reset your password.")}</p>
    <p class="soloNotice">${rotated ? solo.old+" " : ""}${solo.once}</p>
    <code dir="ltr" id="mbCode"></code><div class="mbStack">${button("copy", "Copy code")}
    <div id="mbManual" role="status"></div>
    <label class="soloConfirm"><input id="mbSaved" type="checkbox">${solo.confirm}</label>
    <button data-mb="main" class="mbBtn mbHot" type="button" disabled>${arenaReturn()?"Arena":t("Dashboard")}</button></div>`,
    );
    find("mbCode").textContent = code;
    find("mbSaved").onchange = (e) => {
      box.querySelector('[data-mb="main"]').disabled=!e.target.checked;
    };
  }
  function clearPrevious() {
    context = source = null;
    if (dialog.open) dialog.close();
    content.replaceChildren();
    document.querySelector("#progress")?.replaceChildren();
  }
  async function submit(form) {
    const data = Object.fromEntries(new FormData(form));
    if (data.name) data.name = data.name.toLowerCase();
    if (data.confirm) data.confirm = data.confirm.toLowerCase();
    if (data.code) data.code = data.code.trim().toLowerCase();
    if (data.repeat !== undefined && data.password !== data.repeat)
      throw { code: "mismatch" };
    delete data.repeat;
    if (view === "register")
      data.snapshot = source.state
        ? memberSync.encode(JSON.stringify(source.state))
        : null;
    const code = memberSync.user
      ? await memberSync.leave(view, data)
      : await memberSync.connect(view, data, source?.raw);
    clearPrevious();
    if (code) showCode(code,view!=="register");
    else if(memberSync.user && arenaReturn() && !memberSync.conflict)box.close();
    else main();
  }
  async function action(key) {
    if(view==="code" && key!=="copy" && !find("mbSaved").checked) return;
    if(view==="code" && key==="main" && arenaReturn() && memberSync.user && !memberSync.conflict){
      box.close();return;
    }
    if (key === "recommend") {
      if (!suggestion || !memberSync.user || suggestion.user !== memberSync.user.name ||
          memberSync.conflict || suggestion.raw !== memberSync.read()) throw {code:"changed"};
      const saved=readSave();
      if (!saved || saved.live || !confirm(replaceSaveQuestion())) return;
      const state={p:suggestion.rec.p,step:0,log:[],archive:saved.archive,workoutIds:[],action:null};
      if (!validState(state) || suggestion.raw!==memberSync.read()) throw {code:"changed"};
      memberSync.write(state);
      suggestion=null;
      box.close();
      syncResume();
      showPlan(state,true);
      return;
    }
    if (key === "close") {
      box.close();
      return;
    }
    if (key === "copy") {
      const code = find("mbCode");
      try {
        await navigator.clipboard.writeText(code.textContent);
        find("mbManual").textContent="";
        box.querySelector("[data-mb=copy]").textContent = t("Copied");
      } catch {
        find("mbManual").textContent=solo.manual;
        const range = document.createRange();
        range.selectNodeContents(code);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
      }
      return;
    }
    if (["login", "register", "delete", "password", "recover"].includes(key)) {
      form(key);
      return;
    }
    if (key === "settings") {
      settings();
      return;
    }
    if (key === "alerts") {
      workoutAlerts.open();
      return;
    }
    if (key === "challenges") {
      box.close();
      if (dialog.open) dialog.close();
      if (document.querySelector("#challenges")) location.hash="challenges";
      else location.assign((locale==="en"?"/":"/"+locale+"/")+"#challenges");
      return;
    }
    if (key === "build") {
      box.close();
      if (document.querySelector("#training")) location.hash = "training";
      else
        location.assign(
          document.querySelector('#links a[href$="#training"]').href,
        );
      return;
    }
    if (
      ["resume", "calendar", "charts", "overview", "transfer","muscles"].includes(key)
    ) {
      const saved = readSave(),
        state = context || temporaryHistory || saved,
        stored = !!saved && !context && !temporaryHistory;
      box.close();
      if (key === "resume") {
        if (state) showPlan(state, stored);
      } else if (!document.querySelector("#progress").open) {
        showProgress(
          state,
          stored,
          state && !stored
            ? () => {
                showPlan(state, false);
                $("#save").click();
              }
            : null,
          key,
        );
      }
      return;
    }
    if (key === "sync") await Promise.all([memberSync.sync(true),shelf.sync()]);
    if (key === "moveCollection") await shelf.transfer();
    if (key === "logout") {
      await memberSync.leave("logout");
      clearPrevious();
    }
    if (key === "import") {
      memberSync.importGuest();
      clearPrevious();
      await memberSync.sync();
    }
    if (key === "local" || key === "server") {
      await memberSync.resolve(key === "local");
      clearPrevious();
    }
    main();
  }
  async function run(callback) {
    if (busy) return;
    busy = true;
    box.setAttribute("aria-busy", "true");
    const msg = find("mbError");
    if (msg) msg.textContent = "";
    try {
      await callback();
    } catch (e) {
      if (memberSync.conflict) {
        main();
        return;
      }
      if (find("mbError")) {
        find("mbError").textContent = errorText(e.code);
        find("mbError").scrollIntoView({ block: "nearest" });
      }
    } finally {
      busy = false;
      box.removeAttribute("aria-busy");
    }
  }
  async function open(state = null) {
    if (box.open) return;
    toggleMenu(false);
    context = state;
    if (memberSync.booting) {
      frame("main", waiting("Syncing…"));
      await memberReady;
      if (!box.open) return;
    }
    main();
    if (memberSync.user && !dialog.open) {
      const before = memberSync.read();
      await Promise.all([memberSync.sync(true),shelf.sync()]);
      if (
        box.open &&
        view === "main" &&
        !busy &&
        memberSync.user &&
        memberSync.read() !== before
      )
        main();
    }
  }
  box.addEventListener("submit", (event) => {
    event.preventDefault();
    void run(() => submit(event.target));
  });
  box.addEventListener("click", (event) => {
    const button = event.target.closest("[data-mb]");
    if (button) void run(() => action(button.dataset.mb));
  });
  box.addEventListener("cancel", (event) => {
    if (busy || view === "code") event.preventDefault();
  });
  box.addEventListener("close", () => {
    if (box.open) return;
    if (sessionStorage.getItem("obm.race.return") === location.pathname) {
      sessionStorage.removeItem("obm.race.return");
      if (memberSync.user && location.hash === "#dashboard") {
        location.replace((locale === "en" ? "/" : "/" + locale + "/") + "duels/");
        return;
      }
    }
    view = "";
    context = source = suggestion = null;
    box.replaceChildren();
    if (location.hash === "#dashboard")
      history.replaceState(null, "", location.pathname + location.search);
  });
  window.addEventListener("obm:collection",()=>{
    if (box.open && view==="main" && !busy && !memberSync.booting) {
      const scroll=box.scrollTop;
      main();
      box.scrollTop=scroll;
    }
  });
  window.addEventListener("obm:collection-status",()=>{
    header();
    if(find("mbAlert")) find("mbAlert").innerHTML=alertBox();
  });
  window.addEventListener("obm:membership", () => {
    header();
    const alert = find("mbAlert");
    if (alert) alert.innerHTML = alertBox();
  });
  if (top)
    top.onclick = (event) => {
      event.preventDefault();
      void open();
    };

  const hash = () => {
    if (location.hash === "#dashboard") void open();
  };
  window.addEventListener("hashchange", hash);
  header();
  memberReady.then(() => {
    header();
    hash();
  });
  return { open };
})();
