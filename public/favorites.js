// Guest stars stay on this browser. Member stars are independent of training
// profiles and is shared by the interactive library and translated guides.
(() => {
  const labels = {
    en: ["Favorites", "Add to favorites", "Remove from favorites", "Tap the star on an exercise to save it in this browser.", "Favorites will only last until you leave this page."],
    tr: ["Favoriler", "Favorilere ekle", "Favorilerden çıkar", "Bu tarayıcıya kaydetmek için hareketin üzerindeki yıldıza dokun.", "Favoriler yalnızca bu sayfadan ayrılana kadar saklanacak."],
    es: ["Favoritos", "Añadir a favoritos", "Quitar de favoritos", "Toca la estrella de un ejercicio para guardarlo en este navegador.", "Los favoritos se perderán al salir de esta página."],
    pt: ["Favoritos", "Adicionar aos favoritos", "Remover dos favoritos", "Toque na estrela de um exercício para salvá-lo neste navegador.", "Os favoritos serão perdidos ao sair desta página."],
    fr: ["Favoris", "Ajouter aux favoris", "Retirer des favoris", "Touchez l’étoile d’un exercice pour l’enregistrer dans ce navigateur.", "Les favoris seront perdus en quittant cette page."],
    de: ["Favoriten", "Zu Favoriten hinzufügen", "Aus Favoriten entfernen", "Tippe auf den Stern, um die Übung in diesem Browser zu speichern.", "Deine Favoriten gehen beim Verlassen dieser Seite verloren."],
    it: ["Preferiti", "Aggiungi ai preferiti", "Rimuovi dai preferiti", "Tocca la stella di un esercizio per salvarlo in questo browser.", "I preferiti si perderanno quando lascerai questa pagina."],
    nl: ["Favorieten", "Toevoegen aan favorieten", "Uit favorieten verwijderen", "Tik op de ster om de oefening in deze browser te bewaren.", "Je favorieten verdwijnen zodra je deze pagina verlaat."],
    pl: ["Ulubione", "Dodaj do ulubionych", "Usuń z ulubionych", "Dotknij gwiazdki przy ćwiczeniu, aby zapisać je w tej przeglądarce.", "Po opuszczeniu strony ulubione znikną."],
    ro: ["Favorite", "Adaugă la favorite", "Elimină din favorite", "Atinge steaua unui exercițiu pentru a-l salva în acest browser.", "Favoritele se pierd când părăsești pagina."],
    ru: ["Избранное", "Добавить в избранное", "Удалить из избранного", "Нажмите на звёздочку, чтобы сохранить упражнение в этом браузере.", "Избранное исчезнет, когда вы покинете страницу."],
    uk: ["Обране", "Додати до обраного", "Вилучити з обраного", "Натисніть зірочку, щоб зберегти вправу в цьому браузері.", "Обране зникне, коли ви залишите сторінку."],
    ar: ["المفضلة", "إضافة إلى المفضلة", "إزالة من المفضلة", "اضغط على النجمة بجوار التمرين لحفظه في هذا المتصفح.", "ستختفي المفضلة عند مغادرة هذه الصفحة."],
    fa: ["علاقه‌مندی‌ها", "افزودن به علاقه‌مندی‌ها", "حذف از علاقه‌مندی‌ها", "برای ذخیرهٔ تمرین در این مرورگر روی ستاره بزنید.", "با خروج از این صفحه، علاقه‌مندی‌ها از بین می‌روند."],
    hi: ["पसंदीदा", "पसंदीदा में जोड़ें", "पसंदीदा से हटाएँ", "व्यायाम को इस ब्राउज़र में सेव करने के लिए उसके तारे पर टैप करें।", "पेज छोड़ते ही पसंदीदा सूची हट जाएगी।"],
    id: ["Favorit", "Tambah ke favorit", "Hapus dari favorit", "Ketuk bintang pada latihan untuk menyimpannya di peramban ini.", "Favorit akan hilang saat Anda meninggalkan halaman ini."],
    vi: ["Yêu thích", "Thêm vào yêu thích", "Xóa khỏi yêu thích", "Chạm vào ngôi sao để lưu bài tập trong trình duyệt này.", "Danh sách yêu thích sẽ mất khi bạn rời trang này."],
    zh: ["收藏夹", "加入收藏", "取消收藏", "点按动作上的星标即可将其保存在此浏览器中。", "离开此页面后，收藏将丢失。"],
    ja: ["お気に入り", "お気に入りに追加", "お気に入りから削除", "種目の星をタップするとこのブラウザに保存できます。", "このページを離れるとお気に入りは失われます。"],
    ko: ["즐겨찾기", "즐겨찾기에 추가", "즐겨찾기에서 삭제", "운동의 별표를 누르면 이 브라우저에 저장됩니다.", "이 페이지를 벗어나면 즐겨찾기가 사라집니다."],
  };
  const lang = document.documentElement.lang || "en";
  const [favorites, add, remove, empty, temporary] = labels[lang] || labels.en;
  const number = new Intl.NumberFormat(lang);
  const key = "obm.favorites.v1";
  const icon = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2l3 6.5 7 .9-5 5 1.2 7L12 18l-6.2 3.4 1.2-7-5-5 7-.9z"/></svg>';
  let volatile = false;
  let saved = new Set();
  const valid = (id) =>
    typeof id === "string" && /^[a-zA-Z]{1,48}$/.test(id) &&
    !Object.hasOwn(Object.prototype, id) &&
    (typeof exercises === "undefined" || Object.hasOwn(exercises, id));

  function read() {
    if (window.obmCollection?.member) {
      saved = new Set(window.obmCollection.stars().filter(valid));
      return;
    }
    if (volatile) return;
    let raw;
    try {
      raw = localStorage.getItem(key);
    } catch {
      volatile = true;
      return;
    }
    try {
      const list = JSON.parse(raw);
      saved = new Set(Array.isArray(list) ? list.filter(valid) : []);
    } catch {
      saved.clear();
    }
  }

  function refresh() {
    document.querySelectorAll("[data-fav-id]").forEach(paint);
    for (const count of document.querySelectorAll(".favCount"))
      count.textContent = number.format(saved.size);
    for (const message of document.querySelectorAll(".favStorage"))
      message.textContent = volatile ? temporary : "";
    document.dispatchEvent(new CustomEvent("obm:favorites"));
  }
  function sync() {
    const before = saved;
    read();
    if (before.size !== saved.size || [...before].some(id => !saved.has(id)))
      refresh();
  }
  function toggle(id) {
    if (!valid(id)) return false;
    read();
    if (window.obmCollection?.member) {
      window.obmCollection.star(id,!saved.has(id));
      return saved.has(id);
    }
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    try {
      if (!volatile) localStorage.setItem(key, JSON.stringify([...saved]));
    } catch {
      volatile = true;
    }
    refresh();
    return saved.has(id);
  }
  read();
  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) sync();
  });
  window.addEventListener("pageshow", sync);
  window.addEventListener("obm:collection",sync);

  function paint(button) {
    const chosen = saved.has(button.dataset.favId);
    const caption = chosen ? remove : add;
    button.dataset.saved = String(chosen);
    button.title = caption;
    button.setAttribute("aria-label", caption + " · " + button.dataset.favName);
    const label = button.querySelector("span");
    if (label) label.textContent = caption;
  }
  function action(id, name, inline = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = inline ? "favSave" : "favMark";
    button.dataset.favId = id;
    button.dataset.favName = name;
    button.innerHTML = icon + (inline ? "<span></span>" : "");
    button.onclick = () => toggle(id);
    paint(button);
    return button;
  }

  // The bookmark and anchor are siblings with separate focus and hit areas.
  function tile(link, id) {
    if (!valid(id) || link.parentElement.classList.contains("favTile")) return;
    const wrap = document.createElement("div");
    wrap.className = "favTile";
    link.before(wrap);
    wrap.append(link, action(id, link.querySelector("strong").textContent));
    return wrap;
  }
  function storageNote() {
    const note = document.createElement("span");
    note.className = "favStorage";
    note.setAttribute("role", "status");
    note.textContent = volatile ? temporary : "";
    return note;
  }
  function detail(after, id, name, listUrl) {
    if (!after || !valid(id)) return;
    const row = document.createElement("div");
    row.className = "favDetail";
    row.append(action(id, name, true));
    if (listUrl) {
      const link = document.createElement("a");
      link.href = listUrl + "#favorites";
      link.className = "favBrowse";
      link.textContent = favorites;
      const count = document.createElement("bdi");
      count.className = "favCount";
      count.textContent = number.format(saved.size);
      link.append(count);
      row.append(link);
    }
    row.append(storageNote());
    after.after(row);
  }

  let openFilter;
  function filter(form, redraw) {
    const bar = document.createElement("div");
    bar.className = "favBar";
    bar.innerHTML = '<button type="button" class="favToggle" aria-pressed="false">' +
      icon + '<span></span><bdi class="favCount"></bdi></button><div class="favSlot"></div>';
    const button = bar.querySelector(".favToggle");
    button.querySelector("span").textContent = favorites;
    button.querySelector(".favCount").textContent = number.format(saved.size);
    bar.append(storageNote());
    form.append(bar);
    const active = () => button.getAttribute("aria-pressed") === "true";
    button.onclick = () => {
      button.setAttribute("aria-pressed", String(!active()));
      redraw(true);
    };
    form.addEventListener("reset", () => button.setAttribute("aria-pressed", "false"));
    document.addEventListener("obm:favorites", () => {
      if (!active()) return;
      const panel = form.parentElement;
      const bookmarks = () => [...panel.querySelectorAll(".favTile:not([hidden]) .favMark")];
      const previous = bookmarks().indexOf(document.activeElement);
      redraw(false);
      if (previous >= 0) {
        const next = bookmarks();
        (next[Math.min(previous, next.length - 1)] || button).focus({ preventScroll: true });
      }
    });
    openFilter = () => {
      form.reset();
      button.setAttribute("aria-pressed", "true");
      redraw(true);
      button.focus({ preventScroll: true });
      bar.scrollIntoView({ block: "start" });
    };
    const fromHash = () => {
      if (location.hash === "#favorites") openFilter();
    };
    window.addEventListener("hashchange", fromHash);
    if (location.hash === "#favorites") window.requestAnimationFrame(fromHash);
    return { active, empty: () => active() && !saved.size ? empty : "" };
  }
  window.obmFavorites = {
    ids: () => [...saved],
    has: id => saved.has(id),
    toggle, tile, filter, detail,
    show: () => openFilter?.(),
  };
})();
