const workoutAlerts = (() => {
  const key = "obm.reminders.v1";
  const bell = document.getElementById("bell");
  const panel = document.getElementById("notifications");
  const find = (id) => panel.querySelector("#" + id);
  const supported =
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const install =
    ios &&
    !navigator.standalone &&
    !matchMedia("(display-mode: standalone)").matches;
  const permitted = () => supported && Notification.permission === "granted";
  const owner = () => memberSync.key();
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  };
  const minutes = (dates) => dates.map((d) => Math.floor(d.getTime() / 60000));
  const planned = (time) => reminderPlan.dates(readSave(), time);
  const localPath = locale === "en" ? "/" : "/" + locale + "/";
  let busy = false,
    pending = false,
    failed = false,
    refresh;
  function badge() {
    const prefs = read();
    bell.classList.toggle(
      "alertOn",
      !!(prefs?.owner === owner() && permitted() && !failed),
    );
  }
  async function request(path, body) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch("/api/reminders/" + path, {
        credentials: "omit",
        cache: "no-store",
        signal: controller.signal,
        redirect: "error",
        ...(body
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-OBM": "1" },
              body: JSON.stringify(body),
            }
          : {}),
      });
      if (!res.ok) throw Error(String(res.status));
      return await res.json();
    } finally {
      clearTimeout(timeout);
    }
  }
  async function subscribe() {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") throw Error("blocked");
    const { publicKey } = await request("key");
    await navigator.serviceWorker.register("/reminder-worker.js", {
      scope: "/",
    });
    const reg = await navigator.serviceWorker.ready;
    const old = await reg.pushManager.getSubscription();
    if (old) return old;
    const b64 = publicKey.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: bytes,
    });
  }
  async function subscription() {
    if (!supported) return null;
    const reg = await navigator.serviceWorker.getRegistration("/");
    return reg?.pushManager.getSubscription();
  }
  async function disable() {
    const sub = await subscription();
    if (sub) {
      const result = await request("stop", { endpoint: sub.endpoint }).catch(
        () => null,
      );
      const removed = await sub.unsubscribe().catch(() => false);
      if (!result?.ok && !removed) throw Error("unavailable");
    }
    localStorage.removeItem(key);
    failed = false;
  }
  async function save(at, interactive) {
    const id = owner();
    const dates = planned(at);
    if (!dates.length) throw Error("empty");
    const slots = minutes(dates);
    const sub = await (interactive ? subscribe() : subscription());
    if (!sub || id !== owner()) throw Error("unavailable");
    const cache = await caches.open("obm-alerts-v1");
    await cache.put(
      "/notification-language",
      new Response(
        JSON.stringify({ lang: locale, body: t("Time for your workout") }),
      ),
    );
    const prefs = { owner: id, at, lang: locale, slots };
    const response = await request("save", { endpoint: sub.endpoint, slots });
    if (!response.ok) throw Error("unavailable");
    try {
      if (owner() !== id) throw Error("changed");
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch (e) {
      await disable();
      throw e;
    }
    failed = false;
  }
  // Only devices explicitly opted in are rescheduled, never prompt in the background.
  async function reconcile() {
    if (busy) {
      pending = true;
      return;
    }
    const prefs = read();
    if (!prefs) {
      badge();
      return;
    }
    busy = true;
    try {
      const state = readSave();
      if (
        prefs.owner !== owner() ||
        !permitted() ||
        !state ||
        state.step >= 4 * state.p.days
      ) {
        await disable();
      } else {
        const next = minutes(reminderPlan.dates(state, prefs.at));
        // A foreground refresh at the scheduled minute must not remove
        // the job before the server polls it, including its retry window.
        const minute = Math.floor(Date.now() / 60000);
        const recentlyDue = prefs.slots.some(
          (slot) => slot <= minute && minute - slot < 15,
        );
        if (
          recentlyDue &&
          !state.live &&
          !state.archive?.some((e) => e.date === progressData.today()) &&
          prefs.slots
            .filter((slot) => slot > minute)
            .every((slot, i) => next[i] === slot)
        )
          return;
        if (!next.length) await disable();
        else if (
          failed ||
          prefs.lang !== locale ||
          String(next) !== String(prefs.slots)
        )
          await save(prefs.at, false);
      }
    } catch {
      failed = true;
    } finally {
      finish();
    }
  }
  function finish() {
    busy = false;
    badge();
    if (pending) {
      pending = false;
      queue();
    }
  }
  function queue() {
    clearTimeout(refresh);
    refresh = setTimeout(reconcile, 400);
  }
  function setSound() {
    const sound = find("alertSound");
    if (!sound) return;
    sound.setAttribute("aria-pressed", String(restSound.enabled));
    sound.querySelector("span").innerHTML = restSound.icon;
    find("alertTest").disabled = !restSound.enabled;
  }
  function exportDates() {
    const dates = planned(find("alertTime").value);
    if (!dates.length) return;
    const data = reminderPlan.calendar(
      dates,
      "Open Beast Mode",
      location.origin + localPath + "#dashboard",
      readSave()?.p.minutes || 45,
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([data], { type: "text/calendar;charset=utf-8" }),
    );
    a.download = "Open-Beast-Mode.ics";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  let testing = false,
    lastTest = 0,
    clock;
  async function testPush() {
    if (testing || busy) return;
    const button = find("alertPushTest");
    const report = find("alertDelivery");
    if (!button || !report || read()?.owner !== owner()) return;
    if (Date.now() - lastTest < 60000) {
      report.textContent = t("Try again in a minute.");
      return;
    }
    testing = true;
    button.disabled = true;
    report.textContent = t("Sending…");
    const stream = navigator.serviceWorker;
    let done, timer;
    const received = new Promise((resolve) => {
      done = resolve;
    });
    const listen = (event) => {
      if (event.data === "obm:push-shown") done(true);
    };
    try {
      if (!permitted()) throw Error("blocked");
      const sub = await subscription();
      if (!sub) throw Error("410");
      stream.addEventListener("message", listen);
      const { ok } = await request("test", { endpoint: sub.endpoint });
      if (!ok) throw Error("error");
      lastTest = Date.now();
      timer = setTimeout(() => done(false), 12000);
      const shown = await received;
      report.textContent = t(
        shown
          ? "Your browser received the reminder."
          : "Sent. Delivery unconfirmed. Check device notifications.",
      );
    } catch (e) {
      if (e.message === "410") {
        failed = true;
        badge();
        find("alertStatus")?.remove();
        button.hidden = true;
      }
      report.textContent = t(
        e.message === "429"
          ? "Try again in a minute."
          : e.message === "410"
            ? "Update reminders"
            : e.message === "blocked"
              ? "Allow notifications in browser settings."
              : "Please try again later.",
      );
    } finally {
      clearTimeout(timer);
      stream.removeEventListener("message", listen);
      testing = false;
      button.disabled = false;
    }
  }
  function dates() {
    const input = find("alertTime");
    if (!input) return;
    const list = planned(input.value);
    const prefs = read();
    const current = prefs?.owner === owner() && permitted() && !failed;
    const saved = current && prefs.at === input.value;
    const title = find("alertNext");
    title.textContent = "";
    if (list.length) {
      const now = new Date();
      const day = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
      const delta = (day(list[0]) - day(now)) / 86400000;
      const relative = new Intl.RelativeTimeFormat(locale, {
        numeric: "auto",
      }).format(delta, "day");
      title.textContent =
        t(saved ? "Next reminder" : "Preview") + " · " + relative;
    }
    find("alertDates").innerHTML = list
      .slice(0, 3)
      .map((date, i) => {
        const day = date.toLocaleDateString(locale, {
          weekday: i === 0 ? "long" : "short",
          day: "numeric",
          month: "short",
          calendar: "gregory",
        });
        const at = date.toLocaleTimeString(locale, {
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        });
        return `<li><span>${day}</span><bdi>${at}</bdi></li>`;
      })
      .join("");
    find("alertCalendar").disabled = !list.length;
    const on = read()?.owner === owner() && permitted();
    const btn = find("alertEnable");
    if (btn) {
      btn.textContent = t(on ? "Update reminders" : "Enable reminders");
      btn.disabled =
        !list.length || (!on && Notification.permission === "denied");
    }
  }
  function draw(result = "") {
    const state = readSave();
    const prefs = read();
    const active = !!(
      prefs &&
      prefs.owner === owner() &&
      permitted() &&
      !failed
    );
    const canPlan = state && state.step < state.p.days * 4;
    const canAsk = supported && !install;
    const warning = install
      ? t(
          "On iPhone or iPad, add this site to your Home Screen and open it there.",
        )
      : !supported
        ? t("Push notifications are unavailable. Use your calendar.")
        : Notification.permission === "denied"
          ? t("Allow notifications in browser settings.")
          : failed
            ? t("Please try again later.")
            : "";
    panel.innerHTML = `<div class="alTop">${claw}<h2 id="alertTitle" tabindex="-1">${t("Notifications")}</h2><button id="alertClose" type="button" aria-label="${attrText("Close")}"><img src="/x.svg" width="19" height="19" alt=""></button></div>
    <div class="alBody">
      <section class="alBlock">
        <button id="alertSound" type="button"><span></span>${t("Rest sound")}<i aria-hidden="true"></i></button>
        <p>${t("A beep at 3 seconds and two tones at the end.")}</p>
        <button type="button" id="alertTest">${t("Test sound")}</button>
      </section>
      <section class="alBlock alPlan">
        <div class="alRow"><strong>${t("Workout reminders")}</strong>${active ? `<small id="alertStatus">${t("Enabled")}</small>` : ""}</div>
        ${
          canPlan
            ? `
          <div class="alDays">${trainingWeek(state.p).map((d) => `<span>${dayName(d)}</span>`).join("")}</div>
          <label class="alRow">${t("Local time")}<input type="time" id="alertTime" required></label>
          <p id="alertNext" aria-live="polite"></p>
          <ol id="alertDates"></ol>
          ${active ? `<button type="button" id="alertPushTest">${t("Send test notification")}</button><p id="alertDelivery" role="status"></p>` : ""}
          <p>${t("Your next four weeks. Only reminder times and this device’s push subscription go to the reminder service.")}</p>
          ${canAsk ? `<button type="button" class="alPrimary" id="alertEnable"></button>` : ""}
        `
            : `<p>${t(state ? "Block complete" : "Save a workout plan to see your training days.")}</p>`
        }
        ${prefs ? `<button type="button" class="alStop" id="alertStop">${t("Turn off reminders")}</button>` : ""}
        ${canPlan ? `<button type="button" class="alSecondary" id="alertCalendar">${t("Add to calendar")} (.ics)</button>` : ""}
        <p role="status" id="alertMsg"></p>
      </section>
    </div>`;
    find("alertClose").onclick = () => panel.close();
    find("alertSound").onclick = restSound.toggle;
    find("alertTest").onclick = restSound.test;
    setSound();
    if (canPlan) {
      const input = find("alertTime");
      input.value = prefs?.owner === owner() ? prefs.at : "19:00";
      input.oninput = dates;
      if (find("alertPushTest")) find("alertPushTest").onclick = testPush;
      dates();
      if (canAsk) find("alertEnable").onclick = () => update(input.value);
      find("alertCalendar").onclick = exportDates;
    }
    if (prefs) find("alertStop").onclick = () => update(null);
    find("alertMsg").textContent = result || (canPlan ? warning : "");
  }
  async function update(at) {
    if (busy) return;
    busy = true;
    panel.setAttribute("aria-busy", "true");
    let message;
    try {
      if (at) await save(at, true);
      else await disable();
      message = t(at ? "Saved" : "Reminders off");
    } catch (e) {
      message = t(
        e.message === "blocked"
          ? "Allow notifications in browser settings."
          : "Please try again later.",
      );
    } finally {
      panel.removeAttribute("aria-busy");
      finish();
      if (panel.open) {
        draw(message);
        find("alertMsg").scrollIntoView({ block: "nearest" });
      }
    }
  }
  function open() {
    toggleMenu(false);
    draw();
    if (!panel.open) panel.showModal();
    clearInterval(clock);
    clock = setInterval(dates, 15000);
    panel.scrollTop = 0;
    find("alertTitle").focus({ preventScroll: true });
  }
  bell.onclick = (e) => {
    e.preventDefault();
    memberReady.then(open);
  };
  const route = () => {
    if (location.hash === "#notifications") open();
  };
  panel.addEventListener("close", () => {
    clearInterval(clock);
    if (location.hash === "#notifications")
      history.replaceState(null, "", location.pathname + location.search);
  });
  memberReady.then(() => {
    badge();
    route();
    queue();
    window.addEventListener("hashchange", route);
    window.addEventListener("obm:plan", queue);
    window.addEventListener("obm:membership", queue);
    window.addEventListener("online", queue);
    window.addEventListener("storage", (e) => {
      if (e.key === key) {
        badge();
        if (panel.open) draw();
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) queue();
    });
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.addEventListener("message", (event) => {
        if (
          event.data === "open-workout" &&
          !document.querySelector("dialog[open]")
        )
          members.open();
      });
  });
  window.addEventListener("obm:sound", setSound);
  return { open };
})();
