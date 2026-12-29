// Bilaterally symmetric muscle chart. Each selectable area shares the
// exercise library's primary muscle id. Unmapped anatomy stays muted.
const muscleNames = {
  shoulders: "Shoulders",
  chest: "Chest",
  biceps: "Biceps",
  core: "Core & waist",
  quad: "Quadriceps",
  back: "Back muscles",
  triceps: "Triceps",
  hips: "Glutes",
  ham: "Hamstrings",
  calf: "Calves",
};
const mountAnatomy = (() => {
  let diagramId = 0;
  const groups = muscleNames;
  const front = ["shoulders", "chest", "biceps", "core", "quad"];
  const rear = ["shoulders", "back", "triceps", "hips", "ham", "calf"];

  // The gradients use local coordinates so each muscle has its own contour.
  function diagram(id, female, reverse) {
    const palette = {
      base: ["#757e89", "#515964", "#303640"],
      bone: ["#aaaeb4", "#878e99", "#505a66"],
      gear: ["#353a42", "#26292e", "#15171c"],
      neutral: ["#e4e5e6", "#b1b6bd", "#737b87"],
      low: ["#f5c6bb", "#d2978e", "#92554f"],
      mid: ["#fe907c", "#e0564c", "#94271e"],
      high: ["#ff5c4d", "#f62c20", "#a3110a"],
      hot: ["#ff8470", "#ff3023", "#da1006"],
    };
    const paint = (key) => `url(#${id}-${key})`;
    const defs = Object.entries(palette)
      .map(
        ([name, [light, mid, dark]]) =>
          `<radialGradient id="${id}-${name}" cx="44%" cy="28%" r="74%">
        <stop stop-color="${light}"/><stop offset=".52" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/>
      </radialGradient>`,
      )
      .join("");
    function shape(color, ...ds) {
      return `<g ${color in palette ? `fill="${paint(color)}"` : `class="am-region" data-region="${color}" fill="${paint("neutral")}"`}>${ds.map((d) => `<path d="${d}"/>`).join("")}</g>`;
    }
    const mirror = (html) => html + `<g transform="scale(-1 1)">${html}</g>`;
    const line = (d, light = true) =>
      `<path d="${d}" fill="none" stroke="${light ? "#fff" : "#080c12"}" opacity="${light ? 0.36 : 0.46}" stroke-width="1.2" pointer-events="none"/>`;

    // Neck and head, with a smooth, faceted training mannequin face.
    const head =
      (female ? shape("gear", "M-12 16Q-17 -1 0 1Q17 -1 12 16Z") : "") +
      mirror(
        shape("base", "M0 63L14 54Q12 84 31 91L0 111Z") +
          shape(
            "bone",
            reverse
              ? "M6 62L14 54Q13 73 18 80L9 94Z"
              : "M17 60Q15 76 5 99L17 87L21 82Z",
          ) +
          shape("bone", "M20 40C29 35 25 51 21 54L18 54Z"),
      ) +
      shape(
        reverse ? "base" : "bone",
        "M0 8C-18 8 -24 22 -22 38L-18 58Q-17 63 -6 71Q0 74 6 71Q17 63 18 58L22 38C24 22 18 8 0 8Z",
      ) +
      (reverse
        ? shape(
            "gear",
            "M0 7Q-23 7 -23 31L-20 47Q-16 48 -14 58L0 63L14 58Q16 48 20 47L23 31Q23 7 0 7Z",
          ) + mirror(line("M18 24Q21 36 15 46"))
        : mirror(
            line(
              "M4 41Q10 38 16 40M4 42Q11 46 15 42M19 44L17 53L11 56",
              false,
            ) + line("M5 39Q9 35 16 38M6 47L15 46"),
          ) +
          line("M-1 45L-3 51Q0 53 3 51M-5 58Q0 57 5 58", false) +
          shape(
            "gear",
            female
              ? "M-20 44Q-30 8 0 7Q30 8 20 44L18 31L7 20Q0 29 -16 32Z"
              : "M-21 43Q-29 8 -3 8L7 6L6 11Q27 10 21 43L17 29L12 25L-6 27L-15 25L-18 29Z",
          ));

    // Shoulder, upper arm and elbow. The smaller figure tapers at the wrist.
    const delts = shape(
      "shoulders",
      reverse
        ? "M42 98C78 91 94 116 89 148C79 141 68 132 55 133Q41 130 35 116Z"
        : "M42 99C69 86 96 111 89 147Q77 132 65 135Q57 111 42 99Z",
      reverse
        ? "M47 103Q70 91 84 118Q73 107 64 126Z"
        : "M44 99Q63 93 77 107Q66 108 65 134Q57 110 44 99Z",
    );
    const upper = reverse
      ? shape(
          "triceps",
          "M66 134Q83 130 89 147Q99 169 98 197L94 210L81 209Q65 194 65 173Z",
          "M66 132C81 129 84 144 81 169L77 188Q66 186 65 172Q61 145 66 132Z",
          "M81 135C91 141 99 174 97 188L91 191Q86 168 82 166Q86 145 81 135Z",
        ) + line("M70 143Q66 160 71 175")
      : shape("base", "M67 132C56 164 67 188 78 205L95 211Q102 178 88 142Z") +
        shape(
          "biceps",
          "M66 137C76 124 87 137 89 158C92 177 90 192 79 199C64 189 62 151 66 137Z",
          "M82 135Q97 151 94 180L88 193Q93 169 82 135Z",
        ) +
        line("M70 146Q66 165 74 180");
    const lower =
      shape(
        "base",
        "M78 202Q96 184 99 198C111 216 106 234 122 269L107 277C94 250 76 231 76 215Z",
        "M82 203C75 224 102 254 108 272L114 271Z",
      ) +
      shape(
        "bone",
        reverse
          ? "M98 199Q106 214 105 229Q108 249 119 269L113 272Q101 243 91 235L86 222Z"
          : "M95 179C111 210 104 235 117 269Q105 242 90 224C83 214 87 193 95 179Z",
        reverse
          ? "M84 204L92 210L88 223Q78 218 84 204Z"
          : "M78 207Q83 212 95 233Q87 228 79 226Q74 217 78 207Z",
      ) +
      line("M93 200Q96 221 103 237") +
      shape(
        "bone",
        "M108 275L122 269L136 286Q140 296 138 302L144 320Q143 324 139 321L133 307L137 328Q135 332 132 328L126 308L128 332Q126 336 123 332L118 309L119 327Q117 330 114 327L110 307Q106 291 103 298Q99 308 95 303L99 288Z",
      ) +
      line(
        reverse
          ? "M113 284L116 302M120 282L125 302M125 281L133 301"
          : "M109 290Q116 289 119 301M120 292L132 294",
        false,
      );
    const arms = `<g${female ? ' transform="translate(1 0) scale(.86 1)"' : ""}>${lower + upper + delts + line("M55 102Q74 102 80 117")}</g>`;

    const chest =
      shape(
        "base",
        "M1 104L14 80Q29 90 57 99L67 145Q61 172 48 191L47 221L0 265Z",
      ) +
      shape("bone", "M7 102L17 82Q33 91 54 97Q33 95 7 102Z") +
      shape(
        "core",
        "M28 158L56 149Q53 188 45 204L49 235L22 251L18 195Z",
        "M26 179L51 162L46 175L32 188Z",
        "M28 193L48 179L45 190L29 203Z",
        "M25 206L44 196Q40 215 47 229L24 243Z",
        "M1 162Q14 157 24 158Q29 164 25 177Q14 182 3 178Q0 173 1 162Z",
        "M3 181Q14 183 25 179Q28 190 23 198Q12 199 2 197Q0 186 3 181Z",
        "M2 200Q11 202 23 200Q24 208 20 218Q10 221 3 218Q0 211 2 200Z",
        "M3 221Q11 223 20 220Q23 234 12 249L2 252Q0 231 3 221Z",
      ) +
      shape(
        "chest",
        female
          ? "M2 116Q32 102 49 102L62 137Q63 166 39 168Q19 168 3 157Z"
          : "M2 111Q28 101 48 102Q54 120 68 133Q54 157 34 161Q22 164 11 161Q1 159 2 147Z",
      ) +
      line("M8 117Q28 108 45 110M10 125Q33 117 51 116") +
      (female
        ? shape(
            "gear",
            "M0 166Q38 172 54 158L51 174L0 179Z",
            "M16 93L32 95L39 105L24 108Z",
          )
        : "");
    const dorsal =
      shape("base", "M1 108L45 101Q65 122 63 154L44 211L52 246L0 263Z") +
      shape("base", "M40 190L48 183L45 216L50 238L31 245Z") +
      shape(
        "back",
        "M2 122C16 103 34 97 47 101C58 127 58 139 65 151Q57 191 22 216L5 228Z",
        "M16 103Q34 100 46 108Q54 116 55 133Q31 135 28 151Q15 129 16 103Z",
        "M25 149Q35 132 47 129Q57 136 64 142Q57 147 35 155Z",
        "M3 165Q15 204 32 219L22 242L2 251Z",
        "M1 68L13 68Q17 86 53 99L28 109Q16 123 10 146L1 174Z",
        "M1 79Q10 102 40 100L21 96Q10 91 8 74Z",
      ) +
      line(
        "M5 111L5 146M16 157Q34 156 51 149M14 169Q33 164 48 157M8 190L15 214",
      );
    const torso = `<g${female ? ' transform="scale(.88 1)"' : ""}>${reverse ? dorsal : chest}</g>`;

    // Pelvis, front thigh and posterior chain.
    const shorts =
      shape(
        "gear",
        female
          ? "M0 239Q18 240 41 225C56 242 64 270 63 308L9 320L0 306Z"
          : "M0 241Q25 241 46 229C57 245 59 273 59 312L7 320L0 307Z",
      ) +
      shape(
        "base",
        female
          ? "M0 239Q19 240 41 225L46 235Q25 249 0 249Z"
          : "M0 241Q21 241 46 229L50 240Q22 250 0 251Z",
      ) +
      (reverse
        ? shape(
            "hips",
            female
              ? "M2 270C10 255 27 245 47 242Q69 277 58 294C49 308 18 319 3 300Z"
              : "M2 269C16 254 33 246 49 245Q64 273 55 296C48 311 16 318 3 300Z",
            "M12 260Q33 245 48 245L56 264Q41 251 12 260Z",
          ) + line("M10 273Q21 263 35 262")
        : line(
            female
              ? "M48 250Q56 277 55 302L15 310"
              : "M47 252Q54 277 52 305L13 311",
          ));
    const thigh =
      shape(
        "base",
        female
          ? "M8 288L62 292Q69 336 53 384L49 409Q28 403 18 416Q15 407 8 374Q-1 326 8 288Z"
          : "M6 299L58 293Q66 339 53 385L49 409Q28 403 18 416Q17 407 8 374Q0 337 6 299Z",
      ) +
      (reverse
        ? shape(
            "ham",
            "M10 302Q24 313 31 339C37 369 22 388 21 417Q-2 339 10 302Z",
            "M28 309C44 311 55 332 55 351Q55 375 45 422Q36 395 34 378Q29 351 28 309Z",
            "M28 327Q38 350 33 374L24 399Q29 366 28 327Z",
            "M45 310L55 308Q64 336 53 368Q58 340 45 310Z",
          ) + line("M17 326Q15 353 20 367M38 327Q49 352 43 372")
        : shape(
            "quad",
            "M26 304Q59 298 59 336Q62 376 47 414Q37 412 34 407Q25 381 26 304Z",
            "M25 342Q41 378 30 416Q19 423 16 405Q11 383 25 342Z",
            "M19 310C34 297 42 320 43 346Q42 376 34 395Q29 366 21 351Q14 336 19 310Z",
            "M49 303L55 304Q67 343 49 389Q54 330 49 303Z",
          ) + line("M26 324Q25 338 33 355M49 358Q48 382 44 394"));
    const shins =
      shape(
        "base",
        "M18 405Q27 393 49 405Q48 431 51 443C63 481 49 505 48 552L29 552Q31 518 17 486C11 457 23 448 18 405Z",
      ) +
      (reverse
        ? shape(
            "calf",
            "M19 446Q28 425 34 444L34 480Q29 495 20 496Q7 478 19 446Z",
            "M35 442Q41 425 49 442C60 466 56 481 48 493Q36 489 35 472Z",
            "M22 495L31 489L34 517Z",
            "M44 493L51 491L44 522Z",
          ) + line("M25 446Q16 467 22 479M42 446Q50 456 49 475M37 497L39 544")
        : shape(
            "bone",
            "M23 423Q34 409 45 421Q45 439 34 444Q23 439 23 423Z",
            "M45 438Q59 465 48 499L42 539Q44 485 36 453Z",
            "M21 442Q14 480 31 503Q7 487 16 455Z",
          ) + line("M32 456L36 506M45 456Q50 470 46 490"));
    const feet = reverse
      ? shape(
          "bone",
          "M29 549L48 548Q49 561 63 576L64 583L56 588L30 587Q25 582 28 571Z",
          "M29 564L46 562L52 580Q41 587 28 580Z",
        )
      : shape(
          "bone",
          "M29 542L48 542Q47 564 64 577Q68 587 58 589L31 590Q24 590 27 582Z",
          "M29 542L48 542Q47 566 54 579Q47 574 31 577Q35 560 29 542Z",
        ) +
        line("M37 583L37 589M44 583L45 589M51 583L52 588M57 582L59 586", false);

    return `<svg class="am-body" viewBox="-150 -2 300 600" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
      <defs>${defs}</defs>
      <ellipse cx="0" cy="586" rx="85" ry="8" opacity=".44"/>
      <g stroke="#171b20" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.55">
      ${mirror(feet + shins + thigh + arms + torso + shorts)}${head}
      </g></svg>`;
  }

  return function mountAnatomy(
    root,
    { counts, onChange, gender, selected, countLabel } = {},
  ) {
    const id = "am" + ++diagramId;
    const panel = document.createElement("div");
    panel.className = "obm-anatomy";
    panel.innerHTML = `
      <div class="am-bar">
        <div class="am-switch"><button type="button" data-side="front"></button><button type="button" data-side="rear"></button></div>
        <div class="am-switch"><button type="button" data-sex="man"></button><button type="button" data-sex="woman"></button></div>
      </div>
      <div class="am-layout">
        <div class="am-figure am-front"></div><div class="am-figure am-rear"></div>
        <div class="am-key">
          <div class="am-title"></div>
          <div class="am-rows"></div>
          <div class="am-scale"><span>0</span><i></i><span></span></div>
        </div>
      </div>`;
    root.replaceChildren(panel);
    const one = (selector) => panel.querySelector(selector);
    const layout = one(".am-layout");
    const rows = one(".am-rows");
    const title = one(".am-title");
    const scale = one(".am-scale");
    const switches = panel.querySelectorAll(".am-switch button");
    const labels = {
      front: "Front view",
      rear: "Rear view",
      man: "Man",
      woman: "Woman",
    };
    for (const button of switches)
      button.textContent = t(labels[button.dataset.side || button.dataset.sex]);

    let female = gender === "woman";
    let reverse = false;
    let choice = "";
    const score = (region) =>
      Number.isFinite(counts?.[region])
        ? Math.max(0, Math.trunc(counts[region]))
        : 0;

    function paint() {
      const max = Math.max(...Object.keys(groups).map(score));
      const level = (region) =>
        !score(region)
          ? "neutral"
          : score(region) <= max / 3
            ? "low"
            : score(region) <= (2 * max) / 3
              ? "mid"
              : "high";
      title.textContent = t(
        counts ? (countLabel || "Direct sets per week") : "Choose a muscle group",
      );
      scale.hidden = !counts || !max;
      rows.setAttribute("role", "group");
      rows.setAttribute("aria-label", title.textContent);
      scale.lastElementChild.textContent = max;
      for (const region of layout.querySelectorAll(".am-region")) {
        const key = region.dataset.region;
        region.classList.toggle("am-selected", key === choice);
        const view = region.closest(".am-front") ? "front" : "rear";
        region.setAttribute(
          "fill",
          `url(#${id}-${view}-${choice === key ? "hot" : level(key)})`,
        );
      }
      for (const button of rows.children) {
        const key = button.dataset.region;
        button.setAttribute("aria-pressed", String(key === choice));
        button.dataset.level = level(key);
        button.lastElementChild.textContent = counts ? score(key) : "";
      }
    }

    function render() {
      layout.dataset.viewpoint = reverse ? "rear" : "front";
      for (const button of switches) {
        button.setAttribute(
          "aria-pressed",
          String(
            button.dataset.sex
              ? button.dataset.sex === (female ? "woman" : "man")
              : button.dataset.side === (reverse ? "rear" : "front"),
          ),
        );
      }
      paint();
    }
    function drawFigures() {
      for (const side of ["front", "rear"]) {
        const figure = one(".am-" + side);
        figure.innerHTML = diagram(id + "-" + side, female, side === "rear");
        const caption = document.createElement("span");
        caption.textContent = t(labels[side]);
        figure.append(caption);
      }
    }
    for (const key of Object.keys(groups)) {
      // These full-size buttons mirror every SVG target for keyboard,
      // screen reader and small-screen access.
      const row = document.createElement("button");
      row.type = "button";
      row.dataset.region = key;
      row.dataset.view =
        front.includes(key) && rear.includes(key)
          ? "both"
          : front.includes(key)
            ? "front"
            : "rear";
      const label = document.createElement("span");
      label.textContent = t(groups[key]);
      const amount = document.createElement("bdi");
      row.append(label, amount);
      rows.append(row);
    }

    function select(region) {
      choice = Object.hasOwn(groups, region) ? region : "";
      if (choice && !(reverse ? rear : front).includes(choice)) {
        reverse = !reverse;
        render();
      } else paint();
    }

    panel.addEventListener("click", (event) => {
      const target = event.target.closest(
        "[data-region],button[data-side],button[data-sex]",
      );
      if (!target) return;
      const { region, side, sex } = target.dataset;
      if (region) {
        select(region === choice ? "" : region);
        onChange?.(choice);
      } else if (sex) {
        female = sex === "woman";
        drawFigures();
        render();
      } else if (side) {
        reverse = side === "rear";
        render();
      }
    });

    function preview(event, active) {
      const entity = event.target.closest("[data-region]");
      if (!entity) return;
      for (const item of panel.querySelectorAll(
        `[data-region="${entity.dataset.region}"]`,
      ))
        item.classList.toggle("am-preview", active);
    }
    panel.addEventListener("pointerover", (e) => {
      if (e.pointerType === "mouse") preview(e, true);
    });
    panel.addEventListener("pointerout", (e) => preview(e, false));
    panel.addEventListener("focusin", (e) => preview(e, true));
    panel.addEventListener("focusout", (e) => preview(e, false));
    drawFigures();
    render();
    if (selected) select(selected);
    return {
      select,
      updateCounts(value) {
        counts = value;
        paint();
      },
    };
  };
})();
