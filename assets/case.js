/* Case studies: the header buttons pick a reading mode (main.js) and then jump to the story;
   on phones the theme toggle sits inside the nav, as on the homepage. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var themeBtn = document.querySelector(".theme-toggle"), nav = document.querySelector(".topnav"), mqPhone = window.matchMedia("(max-width: 640px)");
  function placeTheme() {
    if (mqPhone.matches) { nav.insertBefore(themeBtn, nav.firstChild); themeBtn.classList.add("in-nav"); }
    else { document.body.insertBefore(themeBtn, nav); themeBtn.classList.remove("in-nav"); }
  }
  if (themeBtn && nav) { placeTheme(); mqPhone.addEventListener ? mqPhone.addEventListener("change", placeTheme) : mqPhone.addListener(placeTheme); }

  document.querySelectorAll("[data-jump]").forEach(function (b) {
    b.addEventListener("click", function () {
      var target = document.querySelector(b.getAttribute("data-jump"));
      if (!target) return;
      var top = target.getBoundingClientRect().top + window.scrollY - 88;
      window.scrollTo({ top: top, behavior: reduce ? "auto" : "smooth" });
    });
  });
})();

/* Every photo in a case study (the article and the presentation) opens full screen when clicked: black around it,
   the whole picture fitted to the screen, its caption underneath. Very tall pictures (long page screenshots) open at a
   readable width and scroll instead. Esc, the close button or a click on the black closes it. Pictures that are part
   of an animation (sprite frames, backgrounds, the camera turntable), icons and the contact avatar are left alone. */
(function () {
  "use strict";
  var box = document.querySelector(".cs-lightbox");
  if (!box || typeof box.showModal !== "function") return;
  var img = box.querySelector("img"), cap = box.querySelector(".cs-lightbox-cap"), opener = null;
  var SKIP = ".pres-sheet, .pres-clones, .pres-cine__bg, .pres-ct, .pres-ct-wrap, .pres-spin__still, .pres-rx, .cs2-head, a, .cs-lightbox, .aw";
  function open(src, alt, caption, from) {
    opener = from;
    img.src = src; img.alt = alt || "";
    cap.textContent = caption || "";
    box.setAttribute("aria-label", caption || alt || "Image");
    box.classList.remove("is-tall");
    function fit() { if (img.naturalWidth && img.naturalHeight / img.naturalWidth > 2.2) box.classList.add("is-tall"); }
    if (img.complete) fit(); else img.onload = fit;
    box.showModal(); box.scrollTop = 0;
  }
  function captionFor(el) {
    var fig = el.closest("figure"), fc = fig && fig.querySelector("figcaption");
    return fc ? fc.textContent.trim() : "";
  }
  // the article's figure buttons (they carry a bigger file in data-full)
  Array.prototype.slice.call(document.querySelectorAll(".cs-fig-btn")).forEach(function (b) {
    b.addEventListener("click", function () {
      var t = b.querySelector("img");
      open(b.dataset.full || (t && (t.currentSrc || t.src)), t && t.alt, captionFor(b), b);
    });
  });
  // every other photo: made clickable and reachable from the keyboard
  Array.prototype.slice.call(document.querySelectorAll("main img")).forEach(function (im) {
    if (im.closest(SKIP) || im.closest(".cs-fig-btn") || im.closest("button")) return;
    var w = +im.getAttribute("width") || 0;
    if (w && w < 200) return; // icons and tiny marks
    im.classList.add("is-zoomable");
    im.setAttribute("tabindex", "0"); im.setAttribute("role", "button");
    im.setAttribute("aria-label", "Open full screen" + (im.alt ? ": " + im.alt : ""));
    function go() { open(im.currentSrc || im.src, im.alt, captionFor(im), im); }
    im.addEventListener("click", go);
    im.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  });
  box.querySelector(".cs-lightbox-close").addEventListener("click", function () { box.close(); });
  box.addEventListener("click", function (e) { if (e.target === box || e.target.classList.contains("cs-lightbox-stage")) box.close(); });
  box.addEventListener("close", function () { reset(false); img.removeAttribute("src"); if (opener) opener.focus({ preventScroll: true }); });

  // Zoom: click or tap to zoom in where you point (again to zoom out), wheel or pinch for finer zoom, drag to look
  // around, and buttons / + - 0 keys for keyboard and screen-reader users
  var z = 1, tx = 0, ty = 0, MAX = 6;
  var bar = document.createElement("div");
  bar.className = "cs-lightbox-zoom";
  bar.innerHTML = '<button type="button" data-z="-1" aria-label="Zoom out">\u2212</button><output aria-live="polite">100%</output><button type="button" data-z="1" aria-label="Zoom in">+</button>';
  box.appendChild(bar);
  var out = bar.querySelector("output"), bOut = bar.querySelector('[data-z="-1"]');
  function lim() {
    var w = img.offsetWidth, h = img.offsetHeight, mx = (z - 1) * w / 2, my = (z - 1) * h / 2;
    tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty));
  }
  function paint(anim) {
    lim();
    img.style.transition = anim ? "transform .32s cubic-bezier(.2,.7,.2,1)" : "none";
    img.style.transform = z === 1 ? "" : "translate(" + tx + "px," + ty + "px) scale(" + z + ")";
    box.classList.toggle("is-zoomed", z > 1);
    out.textContent = Math.round(z * 100) + "%";
    bOut.disabled = z <= 1;
  }
  function reset(anim) { z = 1; tx = 0; ty = 0; paint(anim); }
  // zoom to nz keeping the screen point (sx, sy) still; no point = the picture's centre
  function zoomAt(nz, sx, sy, anim) {
    nz = Math.max(1, Math.min(MAX, nz));
    var r = img.getBoundingClientRect(), cx = r.left + r.width / 2 - tx, cy = r.top + r.height / 2 - ty;
    if (sx == null) { sx = cx + tx; sy = cy + ty; }
    var ux = (sx - cx - tx) / z, uy = (sy - cy - ty) / z;
    tx = sx - cx - nz * ux; ty = sy - cy - nz * uy; z = nz;
    if (z === 1) { tx = 0; ty = 0; }
    paint(anim);
  }
  function stepZoom() { return Math.max(2.5, Math.min(MAX, (img.naturalWidth || 0) / (img.offsetWidth || 1))); }
  bar.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    zoomAt(+b.dataset.z > 0 ? z * 1.6 : z / 1.6, null, null, true);
  });
  box.addEventListener("keydown", function (e) {
    if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomAt(z * 1.6, null, null, true); }
    else if (e.key === "-" || e.key === "_") { e.preventDefault(); zoomAt(z / 1.6, null, null, true); }
    else if (e.key === "0") { e.preventDefault(); reset(true); }
    else if (z > 1 && /^Arrow/.test(e.key)) {
      e.preventDefault(); var d = 80;
      if (e.key === "ArrowLeft") tx += d; if (e.key === "ArrowRight") tx -= d;
      if (e.key === "ArrowUp") ty += d; if (e.key === "ArrowDown") ty -= d;
      paint(true);
    }
  });
  // wheel: trackpad pinch (ctrlKey) or the mouse wheel zooms; a long screenshot still scrolls with the wheel until zoomed
  box.addEventListener("wheel", function (e) {
    if (!box.classList.contains("is-tall") || e.ctrlKey || z > 1) {
      e.preventDefault();
      zoomAt(z * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0025)), e.clientX, e.clientY, false);
    }
  }, { passive: false });
  // pointers: drag to pan, two fingers to pinch, a click/tap without moving toggles zoom
  var pts = {}, start = null, pinch = null, moved = false;
  img.addEventListener("pointerdown", function (e) {
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { img.setPointerCapture(e.pointerId); } catch (_) {}
    var ids = Object.keys(pts);
    if (ids.length === 1) { start = { x: e.clientX, y: e.clientY, tx: tx, ty: ty }; moved = false; }
    if (ids.length === 2) {
      var a = pts[ids[0]], b = pts[ids[1]];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: z }; moved = true;
    }
  });
  img.addEventListener("pointermove", function (e) {
    if (!pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pts);
    if (ids.length >= 2 && pinch) {
      var a = pts[ids[0]], b = pts[ids[1]];
      zoomAt(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / (pinch.d || 1), (a.x + b.x) / 2, (a.y + b.y) / 2, false);
    } else if (start) {
      var dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      if (z > 1 && moved) { tx = start.tx + dx; ty = start.ty + dy; paint(false); }
    }
  });
  function up(e) {
    if (!pts[e.pointerId]) return;
    delete pts[e.pointerId];
    var left = Object.keys(pts).length;
    if (left === 0) {
      if (!moved && e.type === "pointerup") {
        if (z > 1) reset(true); else zoomAt(stepZoom(), e.clientX, e.clientY, true);
      }
      start = null; pinch = null;
    } else if (left === 1) {
      var p = pts[Object.keys(pts)[0]]; start = { x: p.x, y: p.y, tx: tx, ty: ty }; pinch = null;
    }
  }
  img.addEventListener("pointerup", up);
  img.addEventListener("pointercancel", up);
  img.addEventListener("dragstart", function (e) { e.preventDefault(); });
  window.addEventListener("resize", function () { if (box.open) paint(false); });
  var openBase = box.showModal;
  box.showModal = function () { reset(false); return openBase.apply(box, arguments); };
})();


/* The sidebar (notes and information) can be taller than the window. Stick it by its bottom edge then,
   so scrolling the story still reveals all of it. */
(function () {
  "use strict";
  var side = document.querySelector(".cs2-side");
  if (!side || !window.ResizeObserver) return;
  function fit() {
    side.style.top = Math.min(96, window.innerHeight - side.offsetHeight - 24) + "px";
  }
  new ResizeObserver(fit).observe(side);
  window.addEventListener("resize", fit);
  fit();
})();

/* Switching Summary / Full story keeps "The story" header exactly where it was on screen */
(function () {
  "use strict";
  var head = document.querySelector(".cs2-story-head");
  if (!head) return;
  head.addEventListener("click", function (e) {
    var b = e.target.closest("[data-read-mode]");
    if (!b || !e.isTrusted) return; // programmatic switches (e.g. "Read the full story") do their own scrolling
    var before = head.getBoundingClientRect().top;
    requestAnimationFrame(function () {
      var diff = head.getBoundingClientRect().top - before;
      if (Math.abs(diff) > 0.5) window.scrollBy({ top: diff, behavior: "auto" });
    });
  }, true);
})();


/* Wireframe → live: as a [data-morph] figure moves up the screen, --m runs from 0 (wireframe) to 1 (live) */
(function () {
  var els = Array.prototype.slice.call(document.querySelectorAll("[data-morph]"));
  if (!els.length) return;
  var raf = 0;
  function frame() {
    raf = 0;
    var vh = window.innerHeight;
    els.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (!r.height || r.bottom < 0 || r.top > vh) return;
      var c = r.top + r.height / 2, m = (vh * 0.72 - c) / (vh * 0.36);
      el.style.setProperty("--m", Math.min(1, Math.max(0, m)).toFixed(3));
    });
  }
  function ask() { if (!raf) raf = requestAnimationFrame(frame); }
  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", ask);
  new MutationObserver(ask).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  frame();
})();

/* This website case study: the Claude Code tokens widget, read live from the home page so the numbers always match it */
(function () {
  var boxes = Array.prototype.slice.call(document.querySelectorAll("[data-tk-live]"));
  if (!boxes.length || !window.fetch || !window.DOMParser) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  fetch("../index.html", { cache: "no-cache" }).then(function (r) { return r.ok ? r.text() : Promise.reject(); }).then(function (html) {
    var doc = new DOMParser().parseFromString(html, "text/html"), tile = doc.querySelector(".tile--tokens"), sym = doc.getElementById("i-claude");
    if (!tile) return;
    if (sym && !document.getElementById("i-claude")) {
      var sprite = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      sprite.setAttribute("aria-hidden", "true"); sprite.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
      sprite.appendChild(document.importNode(sym, true)); document.body.appendChild(sprite);
    }
    boxes.forEach(function (box, n) {
      var t = document.importNode(tile, true);
      // unique ids, since the widget appears once in each reading mode
      Array.prototype.forEach.call(t.querySelectorAll("[id]"), function (el) { el.id += "-live" + n; });
      if (t.getAttribute("aria-labelledby")) t.setAttribute("aria-labelledby", t.getAttribute("aria-labelledby") + "-live" + n);
      t.removeAttribute("data-id");
      box.innerHTML = ""; box.appendChild(t);
      var nums = Array.prototype.slice.call(t.querySelectorAll("[data-tk]"));
      if (reduce || !("IntersectionObserver" in window)) return;
      function fmt(el, v) { var u = el.getAttribute("data-tk-unit") || "", dp = (el.getAttribute("data-tk").split(".")[1] || "").length; return v.toFixed(dp) + u; }
      nums.forEach(function (el) { el.textContent = fmt(el, 0); });
      t.classList.add("tk-wait");
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return; io.disconnect();
        t.classList.remove("tk-wait");
        var t0 = null;
        requestAnimationFrame(function step(ts) {
          if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 1400), e = 1 - Math.pow(1 - k, 3);
          nums.forEach(function (el) { el.textContent = fmt(el, +el.getAttribute("data-tk") * e); });
          if (k < 1) requestAnimationFrame(step);
        });
      }, { threshold: .4 });
      io.observe(t);
    });
  }).catch(function () {});
})();

/* A pixel me: play the desk animation in the big frame, and light up the matching frame in the sheet */
(function () {
  var box = document.querySelector("[data-px-sheet]");
  if (!box) return;
  var now = box.querySelector("[data-px-now]"), cells = Array.prototype.slice.call(box.querySelectorAll(".px-sheet__grid img"));
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, i = 0, timer = null;
  // the same timing as the room itself: quick typing frames, longer holds on the story beats
  var hold = [220, 220, 220, 1200, 1000, 900, 1000, 900, 1000, 550, 700, 1000, 1100, 1200, 1000, 700];
  function show(k) { now.src = cells[k].src; cells.forEach(function (c, j) { c.classList.toggle("is-on", j === k); }); }
  function step() { show(i); timer = setTimeout(function () { i = (i + 1) % cells.length; step(); }, hold[i] || 400); }
  show(0);
  if (reduce || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(function (es) {
    if (es[0].isIntersecting) { if (!timer) step(); } else { clearTimeout(timer); timer = null; }
  }).observe(box);
})();

/* Look-alike portfolio heroes, made from one template: data-clones="COLSxROWS". In the presentation the
   columns drift in opposite directions as you scroll, then the wall dims and the point lands */
(function () {
  var walls = Array.prototype.slice.call(document.querySelectorAll("[data-clones]"));
  if (!walls.length) return;
  var names = ["Dana", "Alex", "Noa", "Sam", "Maya", "Jordan", "Lior", "Eden", "Tom", "Roni", "Shira", "Omer"];
  var lines = ["UX/UI designer crafting user-centered experiences.", "Product designer who loves solving problems.", "I design intuitive digital experiences.",
               "Passionate about human-centered design.", "Turning complex problems into simple solutions.", "Designing products people love to use."];
  var btns = ["View my work", "See my projects", "View my work", "View portfolio"];
  var accents = ["#5b6cff", "#ff6b6b", "#1fb58f", "#9b5cff", "#ff9f43", "#2e86de", "#e84393", "#10ac84"];
  function card(i) {
    var n = names[i % names.length], u = n.toLowerCase();
    return '<div class="clone" style="--a:' + accents[(i * 3) % accents.length] + '"><div class="clone__bar"><i></i><i></i><i></i><span>' + u + (i % 2 ? ".design" : "-portfolio.com") + '</span></div>' +
      '<div class="clone__nav"><b>' + n + '.</b><span>Work</span><span>About</span><span>Contact</span></div>' +
      '<div class="clone__hero"><div><div class="clone__hi">Hi, I’m ' + n + '.</div><div class="clone__line">' + lines[(i * 5) % lines.length] + '</div><span class="clone__btn">' + btns[i % btns.length] + '</span></div><div class="clone__face">' + n[0] + '</div></div></div>';
  }
  walls.forEach(function (w) {
    var d = (w.dataset.clones || "3x3").split("x"), cols = +d[0], rows = +d[1], k = 0, html = "";
    if (w.closest("[data-clones-scene]")) {
      for (var c = 0; c < cols; c++) { html += '<div class="pres-clones__col">'; for (var r = 0; r < rows; r++) html += card(k++); html += "</div>"; }
    } else { for (var j = 0; j < cols * rows; j++) html += card(j); }
    w.innerHTML = html;
  });
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;
  Array.prototype.slice.call(document.querySelectorAll("[data-clones-scene]")).forEach(function (el) {
    var stage = el.firstElementChild, wall = el.querySelector("[data-clones]"), text = el.querySelector("[data-clones-text]");
    var cols = Array.prototype.slice.call(wall.children), ticking = false;
    function frame() {
      ticking = false;
      var r = el.getBoundingClientRect(), H = stage.clientHeight;
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - H)));
      var sm = function (a, b) { var x = Math.min(1, Math.max(0, (p - a) / (b - a))); return x * x * (3 - 2 * x); };
      cols.forEach(function (c, i) { c.style.transform = "translateY(" + ((p - .5) * H * .7 * (i % 2 ? 1 : -1)).toFixed(1) + "px)"; });
      var dim = sm(.5, .75);
      wall.style.opacity = (1 - dim * .82).toFixed(3);
      wall.style.filter = dim > .01 ? "blur(" + (dim * 4).toFixed(2) + "px)" : "none";
      var t = sm(.58, .8);
      text.style.opacity = t.toFixed(3); text.style.transform = "scale(" + (.92 + .08 * t).toFixed(4) + ")";
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
    window.addEventListener("scroll", req, { passive: true }); window.addEventListener("resize", req); frame();
  });
})();

/* ---------- Watch tour: every flow's screens, one at a time, inside the drawn watch ----------
   The flow data lives once on the page (#aw-flows); each tour builds its screens from it on demand.
   Plays on its own while on screen (not with reduced motion), moving to the next flow at the end
   of each one. A manual step pauses it. Tall screens scroll down inside the watch.
   The screens work like a Figma prototype: their buttons lead where they would in the app. */
(function () {
  "use strict";
  var dataEl = document.getElementById("aw-flows");
  if (!dataEl) return;
  var FLOWS = JSON.parse(dataEl.textContent);
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  [].slice.call(document.querySelectorAll("[data-aw-tour]")).forEach(function (tour) {
    var screen = tour.querySelector(".aw-screen"), watch = tour.querySelector(".aw"), tilt = tour.querySelector(".aw-tilt");
    var glow = tour.querySelector(".aw-glow"), glowImg = glow.querySelector("img"), stage = tour.querySelector(".aw-tour__stage");
    var chips = [].slice.call(tour.querySelectorAll("[data-aw-flow]")), prog = tour.querySelector(".aw-prog");
    var now = tour.querySelector(".aw-tour__now"), nowN = now.querySelector("small"), nowT = now.querySelector("span");
    var play = tour.querySelector("[data-aw-play]");
    var f = 0, i = 0, shots = [], bars = [], timer = 0, scrollT = 0, glowT = 0, inView = false, playing = !reduce, built = false;
    // prototype layer: the screen's own buttons, placed from the Figma frames (156 x 212)
    var hot = document.createElement("div"), hintT = 0, tapT = 0; hot.className = "aw-hot";

    function tall(s) { return s.naturalWidth && s.naturalHeight / s.naturalWidth > screen.clientHeight / screen.clientWidth + .06; }
    function dwell() { var s = shots[i]; if (FLOWS[f].shots[i] && FLOWS[f].shots[i].fast) return 550; return s && s.complete && tall(s) ? 4600 : 2100; }
    function build(k) {
      f = (k + FLOWS.length) % FLOWS.length; built = true;
      var flow = FLOWS[f];
      screen.textContent = ""; prog.textContent = "";
      shots = flow.shots.map(function (d) {
        var im = new Image(); im.className = "aw-shot"; im.alt = ""; im.width = d.w; im.height = d.h; im.decoding = "async"; im.src = d.src;
        screen.appendChild(im); return im;
      });
      screen.appendChild(hot);
      bars = flow.shots.map(function (d, j) {
        var b = document.createElement("button"); b.type = "button";
        b.setAttribute("aria-label", "Screen " + (j + 1) + " of " + flow.shots.length + ": " + d.label);
        b.addEventListener("click", function () { manual(j); });
        prog.appendChild(b); return b;
      });
      chips.forEach(function (c, j) { c.setAttribute("aria-pressed", String(j === f)); });
    }
    function scrollIn(s) {
      clearTimeout(scrollT); s.classList.remove("is-scroll"); s.style.transform = "";
      if (!s.complete || !s.naturalWidth) { s.addEventListener("load", function () { if (shots[i] === s) { scrollIn(s); plan(); } }, { once: true }); return; }
      if (!tall(s)) return;
      scrollT = setTimeout(function () { s.classList.add("is-scroll"); s.style.transform = "translateY(-" + (s.clientHeight - screen.clientHeight) + "px)"; }, reduce ? 0 : 900);
    }
    function show(k) {
      // typing on a keypad: swap straight to the next screen instead of sliding, so only the digits change
      var from = FLOWS[f].shots[i];
      screen.classList.toggle("is-typing", !!(from && from.fast && k === i + 1));
      i = Math.max(0, Math.min(k, shots.length - 1));
      var d = FLOWS[f].shots[i];
      shots.forEach(function (s, j) {
        s.classList.toggle("is-on", j === i); s.classList.toggle("is-past", j < i);
        if (j !== i) { s.classList.remove("is-scroll"); s.style.transform = ""; }
      });
      scrollIn(shots[i]);
      spots(d);
      bars.forEach(function (b, j) { b.classList.toggle("is-done", j < i); if (j === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
      watch.setAttribute("aria-label", FLOWS[f].title + ", screen " + (i + 1) + ": " + d.alt);
      nowN.textContent = FLOWS[f].name + " · " + (i + 1) + " / " + shots.length;
      nowT.textContent = d.label;
      // the glow follows the screen, with a short fade so it doesn't flash
      clearTimeout(glowT); glow.classList.add("is-swap");
      glowT = setTimeout(function () { glowImg.src = d.src; glow.classList.remove("is-swap"); }, 250);
      plan();
    }
    function step(dir) {
      var k = i + dir;
      if (k >= shots.length) { build(f + 1); show(0); }
      else if (k < 0) { build(f - 1); show(shots.length - 1); }
      else show(k);
    }
    function spots(d) {
      clearTimeout(tapT); hot.textContent = "";
      (d.hot || []).forEach(function (h) {
        var b = document.createElement("button"); b.type = "button"; b.className = "aw-spot";
        if (h[2] >= 156 && h[3] >= 212) b.classList.add("is-whole");
        b.style.left = (h[0] / 1.56) + "%"; b.style.top = (h[1] / 2.12) + "%";
        b.style.width = (h[2] / 1.56) + "%"; b.style.height = (h[3] / 2.12) + "%";
        b.setAttribute("aria-label", h[5]); b.setAttribute("data-to", h[4].join(","));
        b.addEventListener("click", function (e) {
          e.stopPropagation(); go(h[4][0], h[4][1]);
          // keep keyboard focus on the watch: the new screen's first button
          var first = hot.querySelector(".aw-spot"); if (first) first.focus({ preventScroll: true });
        });
        hot.appendChild(b);
      });
    }
    function go(fl, k) { setPlaying(false); if (fl !== f) build(fl); show(k); }
    // a tap that misses every button lights them up for a moment, the way a Figma prototype does
    hot.addEventListener("click", function () {
      setPlaying(false); clearTimeout(hintT);
      hot.classList.remove("is-hint"); void hot.offsetWidth; hot.classList.add("is-hint");
      hintT = setTimeout(function () { hot.classList.remove("is-hint"); }, 900);
    });
    function plan() {
      clearTimeout(timer); clearTimeout(tapT);
      var go = playing && inView && !document.hidden;
      tour.classList.toggle("is-playing", go);
      tour.style.setProperty("--aw-dwell", dwell() + "ms");
      if (go) timer = setTimeout(function () {
        // during autoplay, show the tap on the button that leads to the next screen
        var next = i + 1 < shots.length ? [f, i + 1] : null, b = next && hot.querySelector('[data-to="' + next.join(",") + '"]');
        if (!b || reduce) { step(1); return; }
        b.classList.add("is-tap"); tapT = setTimeout(function () { step(1); }, 420);
      }, dwell());
    }
    function setPlaying(v) {
      playing = v; tour.classList.toggle("is-auto", v);
      play.setAttribute("aria-label", v ? "Pause the walkthrough" : "Play the walkthrough");
      // the live region only speaks when someone is stepping through by hand
      now.setAttribute("aria-live", v ? "off" : "polite");
      plan();
    }
    function manual(k) { setPlaying(false); show(k); }
    chips.forEach(function (c, j) { c.addEventListener("click", function () { build(j); show(0); }); });
    tour.querySelector("[data-aw-prev]").addEventListener("click", function () { setPlaying(false); step(-1); });
    tour.querySelector("[data-aw-next]").addEventListener("click", function () { setPlaying(false); step(1); });
    play.addEventListener("click", function () { if (playing) setPlaying(false); else { setPlaying(true); step(1); } });

    // a gentle tilt toward the pointer, like holding the watch up to look at it
    if (finePointer && !reduce) {
      stage.addEventListener("pointermove", function (e) {
        var r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        tilt.style.transform = "rotateY(" + (x * 12).toFixed(2) + "deg) rotateX(" + (-y * 10).toFixed(2) + "deg)";
      });
      stage.addEventListener("pointerleave", function () { tilt.style.transform = ""; });
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        inView = es[0].isIntersecting;
        if (inView && !built) { build(0); show(0); }
        plan();
      }, { threshold: .35 }).observe(stage);
    } else { inView = true; build(0); show(0); }
    document.addEventListener("visibilitychange", plan);
    setPlaying(playing);
  });
})();

/* Portfolio case: the recreated Umami journey plays once when it comes into view; Replay starts it over */
(function () {
  var els = [].slice.call(document.querySelectorAll("[data-jrn]"));
  if (!els.length) return;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  els.forEach(function (el) {
    var again = el.querySelector("[data-jrn-replay]");
    if (again) again.addEventListener("click", function () { el.classList.remove("is-in"); void el.offsetWidth; el.classList.add("is-in"); });
    if (reduce || !("IntersectionObserver" in window)) { el.classList.add("is-in"); return; }
    var io = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { el.classList.add("is-in"); io.disconnect(); }
    }, { threshold: .45 });
    io.observe(el);
  });
})();

/* Apple Watch case: light "and agreed." once its line passes 60% of the screen height; scrolling back undoes it */
(function () {
  var hs = [].slice.call(document.querySelectorAll("[data-agree], [data-strike], [data-stamp]"));
  if (!hs.length) return;
  var t = 0;
  function check() {
    t = 0;
    var line = innerHeight * .6;
    hs.forEach(function (h) { var r = h.getBoundingClientRect(); var on = r.top + r.height / 2 < line && r.bottom > 0; h.classList.toggle(h.hasAttribute("data-strike") ? "is-struck" : h.hasAttribute("data-stamp") ? "is-stamped" : "is-agreed", on); });
  }
  function soon() { if (!t) t = requestAnimationFrame(check); }
  addEventListener("scroll", soon, { passive: true }); addEventListener("resize", soon);
  check();
})();
