// All cues are synthesized locally. The workout timer is the only clock.
// Creating/resuming the context in a tap keeps Web Audio working on mobile.
const restSound = (() => {
  const key = "obm.restAudio.v1";
  let enabled = true,
    ctx,
    warned = false;
  const voices = new Set();
  try {
    enabled = localStorage.getItem(key) !== "off";
  } catch {}
  function unlock() {
    if (!enabled) return;
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== "running") ctx.resume().catch(() => {});
    } catch {}
  }
  function note(hz, delay, duration, volume) {
    if (!enabled || !ctx || ctx.state === "closed") return;
    try {
      const oscillator = ctx.createOscillator(),
        gain = ctx.createGain();
      const start = ctx.currentTime + delay;
      oscillator.frequency.value = hz;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(ctx.destination);
      voices.add(oscillator);
      oscillator.onended = () => {
        voices.delete(oscillator);
        gain.disconnect();
        oscillator.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(start + duration + 0.01);
    } catch {}
  }
  function test() {
    unlock();
    note(740, 0, 0.29, 0.22);
    note(988, 0.15, 0.4, 0.22);
  }
  function mute() {
    for (const voice of voices) {
      try {
        voice.stop();
      } catch {}
    }
    voices.clear();
  }
  function tick(ms) {
    if (ms > 3000) {
      warned = false;
      return;
    }
    if (ms <= 0) {
      if (ms > -2500 && ctx?.state === "running") test();
      warned = false;
    } else if (!warned && ms >= 2000) {
      warned = true;
      if (ctx?.state === "running") note(554, 0, 0.2, 0.16);
    }
  }
  function toggle() {
    enabled = !enabled;
    try {
      localStorage.setItem(key, enabled ? "on" : "off");
    } catch {}
    if (enabled) test();
    else mute();
    window.dispatchEvent(new Event("obm:sound"));
  }
  return {
    unlock,
    tick,
    mute,
    test,
    toggle,
    get enabled() {
      return enabled;
    },
    get icon() {
      const path = enabled
        ? "M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"
        : "M16 9l6 6m0-6-6 6";
      return (
        '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2" aria-hidden="true"><path d="M3 9h4l6-5v16l-6-5H3z ' +
        path +
        '"/></svg>'
      );
    },
  };
})();
