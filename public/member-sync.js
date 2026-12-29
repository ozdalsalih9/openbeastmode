// Guests use the original key. A member cache is scoped to the opaque user ID
// and cannot be activated without a matching server session. Never store a
// password, a recovery code or a session token in browser storage.
const memberSync = (() => {
  const guest = "obm.training.v1",
    marker = "obm.active.v1";
  const keyFor = (id) => "obm.member." + id;
  let identity = null,
    pending = null,
    phase = "guest",
    conflict = null;
  let boot = false,
    generation = 0;
  const uid = () => identity?.id;
  const changed = () => window.dispatchEvent(new Event("obm:membership"));
  const notify = (next) => {
    phase = next;
    changed();
  };
  const fault = (code) => Object.assign(new Error(code), { code });
  const markerId = () => {
    try {
      return localStorage.getItem(marker);
    } catch {
      return null;
    }
  };
  const cache = (id) => JSON.parse(localStorage.getItem(keyFor(id)) || "null");
  const persist = (id, data) =>
    localStorage.setItem(keyFor(id), JSON.stringify(data));
  const version = () => crypto.randomUUID();
  const checkId = (id) => {
    if (!id || uid() !== id || markerId() !== id) throw fault("expired");
  };
  const key = () => (uid() ? keyFor(uid()) : guest);
  const guestRaw = () => localStorage.getItem(guest);
  function read() {
    if (!uid()) return markerId() ? null : guestRaw();
    checkId(uid());
    return cache(uid())?.raw ?? null;
  }
  async function request(action, body = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch("/api/account/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-OBM": "1" },
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (response.status === 413) throw fault("large");
      const data = await response.json();
      if (!response.ok) throw fault(data.error || "unavailable");
      return data;
    } catch (err) {
      throw typeof err.code === "string" ? err : fault("unavailable");
    } finally {
      clearTimeout(timer);
    }
  }
  // Use the same allowlist and journal/draft validation as local backup files.
  // A copy of an in-progress timer pauses for the trip. The source keeps running.
  function encode(raw) {
    if (raw === null) return null;
    try {
      const json = trainingBackup.encode(JSON.parse(raw));
      if (new Blob([json]).size > 4 * 1024 * 1024) throw fault("large");
      return JSON.parse(json);
    } catch (err) {
      throw err.code ? err : fault("invalid");
    }
  }
  function fromServer(data) {
    if (
      !/^[a-f0-9]{32}$/.test(data?.id) ||
      !/^[a-z0-9_]{3,24}$/.test(data?.name) ||
      !Number.isSafeInteger(data.rev) ||
      data.rev < 1
    )
      throw fault("invalid");
    if (data.snapshot === null) return null;
    try {
      return JSON.stringify(
        trainingBackup.decode(JSON.stringify(data.snapshot)).state,
      );
    } catch {
      throw fault("invalid");
    }
  }
  const entry = (rev, raw, dirty = false) => ({
    rev,
    raw,
    dirty,
    stamp: version(),
  });
  function refreshUI() {
    temporaryHistory = null;
    syncResume();
    changed();
  }
  function detach(deleted = false) {
    window.obmCollection?.detach(deleted);
    identity = null;
    conflict = null;
    pending = null;
    generation++;
    notify("guest");
    refreshUI();
  }
  function write(state) {
    const id = uid(),
      raw = state == null ? null : JSON.stringify(state);
    if (!id) {
      if (boot || markerId()) throw fault("expired");
      if (raw === null) localStorage.removeItem(guest);
      else localStorage.setItem(guest, raw);
      return;
    }
    checkId(id);
    const current = cache(id);
    if (!current) throw fault("expired");
    persist(id, entry(current.rev, raw, true));
    if (!conflict) {
      notify("syncing");
      void sync();
    }
  }
  async function reconcile(id, gen, force) {
    checkId(id);
    let current = cache(id);
    if (!current) throw fault("expired");
    if (conflict) return false;
    if (!current.dirty && force) {
      const remote = await request("session", { id, rev: current.rev });
      if (gen !== generation) return false;
      checkId(id);
      const latest = cache(id);
      if (current.stamp === latest.stamp && remote.rev !== latest.rev) {
        const raw = fromServer(remote);
        if (document.querySelector("dialog[open]:not(#memberPanel)"))
          return false;
        persist(id, entry(remote.rev, raw));
        refreshUI();
      }
    }
    while (gen === generation) {
      checkId(id);
      current = cache(id);
      if (!current.dirty) {
        notify("synced");
        return true;
      }
      notify("syncing");
      const snapshot = encode(current.raw);
      let response;
      try {
        response = await request("sync", { id, rev: current.rev, snapshot });
      } catch (err) {
        if (err.code !== "conflict") throw err;
        const remote = await request("session", { id });
        if (gen !== generation) return false;
        checkId(id);
        const latest = cache(id);
        if (latest.rev !== current.rev) continue;
        const remoteRaw = fromServer(remote);
        // A different tab may have already delivered this exact revision.
        if (JSON.stringify(remote.snapshot) === JSON.stringify(snapshot)) {
          response = remote;
        } else {
          conflict = { raw: remoteRaw, rev: remote.rev };
          notify("conflict");
          return false;
        }
      }
      if (gen !== generation) return false;
      checkId(id);
      const latest = cache(id);
      if (latest.rev === current.rev) {
        persist(id, {
          ...latest,
          rev: response.rev,
          dirty: latest.stamp !== current.stamp,
        });
      }
    }
    return false;
  }
  function sync(force = false) {
    if (!uid()) return Promise.resolve(true);
    if (pending) return pending;
    const gen = generation;
    pending = reconcile(uid(), gen, force)
      .catch((e) => {
        if (gen === generation) notify(e.code || "unavailable");
        return false;
      })
      .finally(() => {
        if (gen === generation) pending = null;
      });
    return pending;
  }
  function activate(result, existing = false) {
    const { id, name, rev } = result;
    const raw = fromServer(result);
    const local = cache(id);
    if (!local?.dirty && (!existing || local?.rev !== rev))
      persist(id, entry(rev, raw));
    localStorage.setItem(marker, id);
    generation++;
    pending = null;
    conflict = null;
    identity = { id, name };
    refreshUI();
    if (local?.dirty) void sync();
    else notify("synced");
  }
  async function connect(action, body, original) {
    if (identity || boot) throw fault("wait");
    // Probe before registering. If quota runs out after the network call the
    // original guest data still exists and the user can sign in again.
    const probe = "obm.probe." + version();
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    if (action === "register") {
      if (guestRaw() !== original) throw fault("changed");
      // Both copies must fit until the transfer has been acknowledged.
      try {
        if (body.snapshot)
          localStorage.setItem(
            probe,
            JSON.stringify(entry(1, JSON.stringify(body.snapshot.state))) +
              " ".repeat(1024),
          );
      } catch {
        throw fault("large");
      } finally {
        localStorage.removeItem(probe);
      }
    }
    const result = await request(action, body);
    activate(result);
    await window.obmCollection?.attach(result.id);
    if (
      action === "register" &&
      body.snapshot &&
      guestRaw() === original &&
      result.snapshot != null
    ) {
      localStorage.removeItem(guest);
    }
    return result.code;
  }
  async function start() {
    const id = markerId();
    if (!id) return;
    boot = true;
    try {
      const result = await request("session", { id });
      if (markerId() === id) {
        activate(result, true);
        await window.obmCollection?.attach(id);
      }
    } catch (e) {
      // Keep unsent changes isolated for the next successful login.
      if (markerId() === id) {
        if (e.code === "expired" && !cache(id)?.dirty)
          localStorage.removeItem(keyFor(id));
        localStorage.removeItem(marker);
        notify(e.code || "unavailable");
      }
    } finally {
      boot = false;
      refreshUI();
    }
  }

  async function resolve(useLocal) {
    const id = uid();
    checkId(id);
    if (!conflict) return;
    const current = cache(id);
    const chosen = useLocal ? current.raw : conflict.raw;
    const other = useLocal ? conflict.raw : current.raw;
    const merged = chosen && JSON.parse(chosen);
    if (merged && other)
      merged.archive.push(
        ...trainingBackup.additions(merged, JSON.parse(other)),
      );
    const raw = merged ? JSON.stringify(merged) : null;
    encode(raw);
    persist(id, entry(conflict.rev, raw, true));
    conflict = null;
    refreshUI();
    await sync();
  }
  async function leave(action, fields = {}) {
    const id = uid();
    checkId(id);
    if (!(await sync())) {
      if (phase === "expired" && action === "logout") {
        localStorage.removeItem(marker);
        if (!cache(id)?.dirty) localStorage.removeItem(keyFor(id));
        detach();
        return;
      }
      throw fault(phase);
    }
    if (action === "logout" && window.obmCollection && !await window.obmCollection.sync()
        && window.obmCollection.status !== "expired" && window.obmCollection.hasPending())
      throw fault("unavailable");
    const current = cache(id);
    if (current.dirty) throw fault("wait");
    let result;
    try {
      result = await request(action, { ...fields, id, rev: current.rev });
    } catch (e) {
      if (e.code === "conflict") await sync(true);
      if (e.code === "expired") notify("expired");
      throw e;
    }
    if (action === "password") {
      activate(result, true);
      return result.code;
    }
    if (action === "delete" || !cache(id)?.dirty)
      localStorage.removeItem(keyFor(id));
    if (markerId() === id) localStorage.removeItem(marker);
    detach(action==="delete");
  }
  function importGuest() {
    const raw = guestRaw();
    if (!raw) throw fault("invalid");
    const guest = readPlanText(raw);
    if (!guest) throw fault("invalid");
    const current = readSave();
    if (current)
      current.archive.push(...trainingBackup.additions(current, guest));
    const merged = current || guest;
    encode(JSON.stringify(merged));
    write(merged);
    refreshUI();
  }
  window.addEventListener("online", () => sync(true));
  window.addEventListener("storage", (e) => {
    if (e.key === marker || e.key === null) {
      if (uid() !== markerId() && (uid() || markerId())) location.reload();
    } else if (uid() && e.key === keyFor(uid())) {
      if (!e.newValue) return;
      const current = cache(uid());
      if (!current?.dirty && conflict && current.rev >= conflict.rev)
        conflict = null;
      if (!current?.dirty) notify("synced");
      syncResume();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && uid() && !document.querySelector("dialog[open]"))
      void sync(true);
  });
  return {
    social: body => request("social", body),
    get user() {
      return identity;
    },
    get phase() {
      return phase;
    },
    get booting() {
      return boot;
    },
    get conflict() {
      return !!conflict;
    },
    key,
    read,
    write,
    guestRaw,
    encode,
    start,
    connect,
    resolve,
    leave,
    sync,
    importGuest,
  };
})();
