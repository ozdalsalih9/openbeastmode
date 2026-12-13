// Translate visible source copy before publishing. Only trusted build inputs are used.
module.exports = function translate(document, t, locale) {
  const clean = (text) => text.replace(/\s+/g, " ").trim();
  for (const el of document.querySelectorAll("#faq p")) {
    const english = clean(el.textContent);
    const original = Array.from(el.childNodes);
    const refs = Array.from(el.querySelectorAll("a"), (a, i) => {
      const link = a.cloneNode(false);
      link.textContent = "[" + (i + 1) + "]";
      link.title = new URL(a.href).hostname;
      return link;
    });
    {
      if (locale === "en") el.replaceChildren(...original);
      else
        el.replaceChildren(t(english), ...refs.flatMap((link) => [" ", link]));
    }
  }
  for (const root of document.querySelectorAll(
    "header,main,footer,#localeBox",
  )) {
    const w = document.createTreeWalker(
      root,
      document.defaultView.NodeFilter.SHOW_TEXT,
    );
    while (w.nextNode()) {
      const node = w.currentNode,
        base = clean(node.data);
      if (
        !base ||
        node.parentElement.closest(
          "#faq p,.brand,.ig,#language,#visits,#resume,#localeList,#localeStatus",
        )
      )
        continue;
      const before = /^\s/.test(node.data) ? " " : "",
        after = /\s$/.test(node.data) ? " " : "";
      node.data = before + t(base) + after;
    }
  }
  for (const el of document.querySelectorAll(
    "[aria-label],[alt],[title],#languageSearch",
  )) {
    for (const attr of ["aria-label", "alt", "title", "placeholder"]) {
      const src = el.getAttribute(attr);
      if (src && src !== "Instagram" && src !== "Beast mode")
        el.setAttribute(attr, t(src));
    }
  }
};
