// Build the public home page at compile time so every shortcut also works
// before the planner and saved sessions have finished loading.
const icons = require("./home-icons.json");
const copy = require("./home-copy.json");

const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { createHash } = require("node:crypto");
const versions = new Map([
  "studio.css", "arena-entry.css", "live.css", "planner-polish.css",
  "beast.js", "beast-engine.js", "collection.js", "session.js", "live.js", "social.js",
  "tracking-polish.css", "shell.js", "app.js", "arena.js"
].map(file => {
  const bytes = readFileSync(join(__dirname, "..", "public", file));
  return ["/" + file, createHash("sha256").update(bytes).digest("hex").slice(0, 10)];
}));

module.exports = function homeLayout(doc, lang, t) {
  const find = (selector) => doc.querySelector(selector);
  // Use content versions for the bundled home styles and scripts, including
  // repeat visits where a browser may still have the previous page's assets.
  for (const asset of doc.querySelectorAll('link[rel="stylesheet"], script[src]')) {
    const attr = asset.tagName === "LINK" ? "href" : "src";
    const name = asset.getAttribute(attr).split("?")[0];
    if (versions.has(name)) asset.setAttribute(attr, name + "?v=" + versions.get(name));
  }
  const front = find(".front");
  const intro = find(".intro");
  const [description, statement] = copy[lang];
  const label = (cls, content) => {
    const node = doc.createElement("span");
    node.className = cls;
    node.textContent = content;
    return node;
  };

  const picture = find(".portrait");
  picture.src = "/strike.webp";
  picture.srcset = "/strike-small.webp 768w, /strike.webp 1536w";
  picture.sizes = "(max-width: 760px) 100vw, (max-width: 1536px) 57vw, 864px";
  picture.width = 1536;
  picture.height = 1024;
  const skip = doc.createElement("a");
  skip.className = "skipPlan";
  skip.href = "#training";
  skip.textContent = find(".createPlan").textContent;
  find("header").before(skip);
  intro.prepend(label("cycleLabel", lang === "en" ? "4 weeks of training" : t("4-week block")));
  find(".promise").textContent = description;
  const proof = label("noAccount", t("No sign-up"));
  proof.insertAdjacentHTML("afterbegin", icons["shield-check"]);
  find(".heroActions").append(proof);

  const links = find(".shortcuts");
  const arena = find(".repQuick");
  const support = find(".shortcuts .supportLink");
  find("#links").append(support);
  const arenaNav = doc.createElement("a");
  arenaNav.href = arena.getAttribute("href");
  arenaNav.className = "arenaNav";
  arenaNav.textContent = "Arena";
  find('#links a[href="#training"]').after(arenaNav);
  arena.querySelector(".arenaArt").remove();
  arena.querySelector("img").remove();
  links.prepend(arena);
  front.append(links);
  for (const [link, symbol] of [
    [arena, "boxing-glove"],
    [find(".explore"), "play-circle"],
    [find(".bcJump"), "trophy"]
  ]) {
    const name = doc.createElement("span");
    name.className = "shortcutName";
    name.append(...link.childNodes);
    link.append(name);
    link.insertAdjacentHTML("afterbegin", icons[symbol]);
    link.insertAdjacentHTML("beforeend", '<img alt="" width="20" height="20" src="/arrow-up-right.svg">');
  }
  const lead = doc.createElement("p");
  lead.className = "trainingStatement";
  lead.textContent = statement;
  find("#how").before(lead);
};
