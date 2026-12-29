// Shared by the exercise and cardio watch pages. The native video works without JS.
const labels = {
  en: "Video", tr: "Video", es: "Vídeo", pt: "Vídeo", fr: "Vidéo",
  de: "Video", it: "Video", nl: "Video", pl: "Film", ro: "Video",
  ru: "Видео", uk: "Відео", ar: "فيديو", fa: "ویدیو", hi: "वीडियो",
  id: "Video", vi: "Video", zh: "视频", ja: "動画", ko: "동영상",
};
module.exports = function watchPlayer({lang, e, h, src, poster}) {
  const num = new Intl.NumberFormat(lang);
  const seconds = new Intl.NumberFormat(lang, {style:"unit", unit:"second", unitDisplay:"long", signDisplay:"always"});
  const speeds = [0.25, 0.5, 1].map(speed =>
    `<button data-rate="${speed}" type="button" aria-pressed="${speed === 1}">${num.format(speed)}×</button>`
  ).join("");
  const nudge = [-0.1, 0.1].map(delta => {
    const label = e(seconds.format(delta));
    return `<button type="button" data-step="${delta}" aria-label="${label}" title="${label}" disabled>
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="currentColor">
        <path d="${delta < 0 ? "M3 3h2v14H3zM16 3 6 10l10 7z" : "M15 3h2v14h-2zM4 3l10 7-10 7z"}"/>
      </svg></button>`;
  }).join("");
  return {
    badge: `<span class="mvVideoLabel"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M3 1 15 8 3 15Z"/></svg>${e(labels[lang])}</span>`,
    player: (id, name) => `<div class="mvPlayer">
      <video controls muted loop playsinline preload="metadata" aria-label="${e(name)}" width="800" height="500" poster="${poster(id)}" src="${src(id)}"></video>
      <div class="mvSpeed" hidden>
        <span>${h("Playback speed")}</span>
        <div class="mvRates" role="group" aria-label="${h("Playback speed")}" dir="ltr">${speeds}</div>
        <div class="mvSteps" dir="ltr">${nudge}</div>
      </div>
      <p role="status" hidden>${h("Video unavailable")}</p>
    </div>`,
  };
};
