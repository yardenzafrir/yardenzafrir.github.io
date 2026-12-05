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

/* Pictures in the story open bigger in a dialog, with their caption; Esc, the close button or a click outside closes it */
(function () {
  "use strict";
  var box = document.querySelector(".cs-lightbox");
  var btns = Array.prototype.slice.call(document.querySelectorAll(".cs-fig-btn"));
  if (!btns.length) return;
  if (!box || typeof box.showModal !== "function") {
    btns.forEach(function (b) { b.addEventListener("click", function () { window.open(b.dataset.full, "_blank", "noopener"); }); });
    return;
  }
  var img = box.querySelector("img"), cap = box.querySelector(".cs-lightbox-cap"), opener = null;
  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      var thumb = b.querySelector("img"), fc = b.closest("figure") && b.closest("figure").querySelector("figcaption");
      opener = b; img.src = b.dataset.full; img.alt = thumb ? thumb.alt : "";
      cap.textContent = fc ? fc.textContent : "";
      box.setAttribute("aria-label", fc ? fc.textContent : (thumb ? thumb.alt : "Image"));
      box.scrollTop = 0; box.showModal();
    });
  });
  box.querySelector(".cs-lightbox-close").addEventListener("click", function () { box.close(); });
  box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
  box.addEventListener("close", function () { img.removeAttribute("src"); if (opener) opener.focus(); });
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
      function fmt(el, v) { var u = el.getAttribute("data-tk-unit") || "", to = +el.getAttribute("data-tk"); return (to % 1 ? v.toFixed(1) : Math.round(v)) + u; }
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
