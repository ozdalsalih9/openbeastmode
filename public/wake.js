// Opt-in for this workout only. A browser may release a lock at any time.
(() => {
  const labels = {
    en: ["Keep screen on", "On", "Off", "Unavailable"],
    tr: ["Ekranı açık tut", "Açık", "Kapalı", "Kullanılamıyor"],
    es: ["Mantener la pantalla encendida", "Activado", "Desactivado", "No disponible"],
    pt: ["Manter a tela ligada", "Ativado", "Desativado", "Indisponível"],
    fr: ["Garder l’écran allumé", "Activé", "Désactivé", "Indisponible"],
    de: ["Bildschirm eingeschaltet lassen", "An", "Aus", "Nicht verfügbar"],
    it: ["Mantieni lo schermo acceso", "Attivo", "Disattivato", "Non disponibile"],
    nl: ["Scherm aanhouden", "Aan", "Uit", "Niet beschikbaar"],
    pl: ["Nie wygaszaj ekranu", "Włączone", "Wyłączone", "Niedostępne"],
    ro: ["Menține ecranul aprins", "Activat", "Dezactivat", "Indisponibil"],
    ru: ["Не выключать экран", "Вкл.", "Выкл.", "Недоступно"],
    uk: ["Не вимикати екран", "Увімкнено", "Вимкнено", "Недоступно"],
    ar: ["إبقاء الشاشة مضاءة", "مفعّل", "متوقف", "غير متاح"],
    fa: ["روشن نگه داشتن صفحه", "فعال", "غیرفعال", "در دسترس نیست"],
    hi: ["स्क्रीन चालू रखें", "चालू", "बंद", "उपलब्ध नहीं"],
    id: ["Biarkan layar menyala", "Aktif", "Nonaktif", "Tidak tersedia"],
    vi: ["Giữ màn hình sáng", "Bật", "Tắt", "Không khả dụng"],
    zh: ["保持屏幕常亮", "已开启", "已关闭", "不可用"],
    ja: ["画面を常時点灯", "オン", "オフ", "利用できません"],
    ko: ["화면 켜짐 유지", "켜짐", "꺼짐", "사용할 수 없음"],
  };

  function create() {
    if (typeof navigator.wakeLock?.request !== "function") return null;
    const [label, on, off, unavailable] = labels[document.documentElement.lang] || labels.en;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "obmWake";
    button.setAttribute("aria-label", label);
    button.innerHTML = `<svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
      <rect x="5" y="1.7" width="14" height="20.6" rx="3"/><path d="M10.5 19.2h3"/>
      <circle cx="12" cy="10.4" r="2.4"/>
      <path d="M12 5.5v.8m0 8.2v.8m-4.9-4.9h.8m8.2 0h.8M8.5 6.9l.6.6m5.8 5.8.6.6m-7 0 .6-.6m5.8-5.8.6-.6"/>
    </svg>`;
    const notice = document.createElement("span");
    notice.className = "obmWakeNotice";
    notice.setAttribute("role", "status");
    notice.setAttribute("aria-atomic", "true");
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let active = false, wanted = false, pageHidden = false;
    let lock = null, pending = null, timeout;
    const canHold = () => active && wanted && !pageHidden && !document.hidden;
    function update(status, notify = false) {
      button.disabled = !active;
      button.setAttribute("aria-pressed", String(!!lock));
      button.setAttribute("aria-busy", String(!!pending));
      button.title = label + " · " + status;
      clearTimeout(timeout);
      notice.textContent = "";
      if (notify && active && button.isConnected && !document.hidden) {
        button.after(notice);
        notice.textContent = button.title;
        timeout = setTimeout(() => { notice.textContent = ""; }, 2300);
      }
    }
    function release(sentinel) {
      // Release may race browser revocation when a page is hidden.
      if (sentinel && !sentinel.released) sentinel.release().catch(() => {});
    }
    function stop(notify) {
      pending = null;
      const old = lock;
      lock = null;
      release(old);
      update(off, notify);
    }
    async function sync(notify = false) {
      if (!canHold()) return stop(notify);
      if (lock || pending) return;
      // A promise from an older request can resolve after pause, off or exit.
      const token = pending = {};
      update("…");
      try {
        const next = await navigator.wakeLock.request("screen");
        if (pending !== token || !canHold()) {
          release(next);
          return;
        }
        if (next.released) throw new Error("Released");
        pending = null;
        lock = next;
        next.addEventListener("release", () => {
          if (next !== lock) return;
          lock = null;
          // A power-saving device can revoke a visible page's lock. Don't
          // loop on denial; allow another deliberate tap to retry.
          if (!document.hidden && !pageHidden) wanted = false;
          update(unavailable, true);
        }, { once: true });
        update(on, notify);
      } catch {
        if (pending !== token) return;
        pending = null;
        wanted = false;
        update(unavailable, true);
      }
    }
    button.addEventListener("click", () => {
      wanted = !wanted;
      sync(true);
    }, options);
    document.addEventListener("visibilitychange", () => sync(), options);
    window.addEventListener("pagehide", () => { pageHidden = true; sync(); }, options);
    window.addEventListener("pageshow", () => { pageHidden = false; sync(); }, options);
    update(off);
    return {
      button,
      setActive(value) {
        if (listeners.signal.aborted || active === value) return;
        active = value;
        sync();
      },
      destroy() {
        listeners.abort();
        wanted = active = false;
        stop();
        notice.remove();
        button.remove();
      },
    };
  }
  window.obmWake = { create };
})();
