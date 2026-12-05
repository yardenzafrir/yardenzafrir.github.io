/* Presentation summary: reveals, scroll-scaled media, words that light up, and a start → outcome progress bar */
(function () {
  "use strict";
  var pres = document.querySelector(".pres");
  if (!pres) return;
  document.body.classList.add("has-pres");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function on() { return document.body.classList.contains("is-summary"); }

  // Reveal blocks as they enter
  var rv = $$(".rv", pres);
  if (reduce || !("IntersectionObserver" in window)) rv.forEach(function (el) { el.classList.add("is-in"); });
  else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.05 });
    rv.forEach(function (el) { io.observe(el); });
  }

  // Split the sticky sentences into words
  var words = $$(".pres-words", pres).map(function (box) {
    var p = box.querySelector("p"), out = [];
    // <em> = glowing words; <strong> = the spotlight: once it lights, the rest of the sentence dims;
    // <mark> = a pause: when it lights, the rest of the sentence dims for a second, then carries on;
    // <b> = an alarm: it lights in flashing red; <u> = it lights in steady red
    p.innerHTML = p.innerHTML.replace(/<(em|strong|mark|b|u)>(.*?)<\/\1>|(\S+)/g, function (m, tag, hot, w) {
      var cls = tag === "strong" ? "hot spot" : tag === "mark" ? "hot pulse" : tag === "b" ? "hot alarm" : tag === "u" ? "hot red" : "hot";
      return (hot ? hot.split(/\s+/).map(function (x) { return '<span class="' + cls + '">' + x + "</span>"; }).join(" ") : "<span>" + w + "</span>");
    });
    out = $$("span", p);
    // data-app-icons: an app icon in front of each app name, like an Apple product page
    if (box.hasAttribute("data-app-icons")) out.forEach(function (s) {
      var k = s.textContent.replace(/[^a-z]/gi, "").toLowerCase();
      if (["health", "podcasts", "photos", "mail", "camera", "calendar", "timer", "books", "me"].indexOf(k) > -1) s.insertAdjacentHTML("afterbegin", '<i class="app-ic app-ic--' + k + '" aria-hidden="true"></i>');
    });
    if (reduce) out.forEach(function (s) { s.classList.add("on"); });
    var step = [], u = 0, HOLD = 6;
    out.forEach(function (s, i) {
      var alarm = s.classList.contains("alarm");
      if (alarm && i > 0 && out[i - 1].classList.contains("alarm")) step.push(u - 1);
      else step.push(u++);
      if (s.classList.contains("spot") && !(out[i + 1] && out[i + 1].classList.contains("spot"))) { u += HOLD; }
    });
    if (out.some(function (s) { return s.classList.contains("alarm"); })) u += 3;   // room to see the alarm before the section moves on
    var spotStep = -1;
    out.forEach(function (s, i) { if (s.classList.contains("spot")) spotStep = step[i]; });
    return { box: box, spans: out, spot: $$("span.spot", p), pulse: $$("span.pulse", p), pulsed: false, timer: 0,
             step: step, steps: u, spotStep: spotStep, holdUntil: 0, holdTimer: 0,
             timed: box.hasAttribute("data-timed"), shown: 0, last: 0, tick: 0,
             // each run of neighbouring <mark> words is its own spotlight, with its own pause
             groups: out.reduce(function (gs, s, i) {
               if (!s.classList.contains("pulse")) return gs;
               if (i > 0 && out[i - 1].classList.contains("pulse")) gs[gs.length - 1].push(s); else gs.push([s]);
               return gs;
             }, []).map(function (g) { return { spans: g, end: step[out.indexOf(g[g.length - 1])], fired: false }; }) };
  });

  // Count up the numbers once
  $$("[data-count]", pres).forEach(function (el) {
    var to = +el.dataset.count, suffix = el.dataset.suffix || "", prefix = el.dataset.prefix || "", dec = +(el.dataset.decimals || 0);
    var fmt = function (v) { return prefix + v.toFixed(dec) + suffix; };
    if (reduce || !("IntersectionObserver" in window)) { el.textContent = fmt(to); return; }
    el.textContent = fmt(0);
    var o = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; o.disconnect();
      to = +el.dataset.count;   // it may have been updated since load (live figures)
      var t0 = null, dur = 1400;
      requestAnimationFrame(function step(t) {
        if (!t0) t0 = t; var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = fmt(dec ? to * e : Math.round(to * e));
        if (k < 1) requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    o.observe(el);
  });

  // Progress HUD
  var acts = $$("[data-act]", pres), hud = document.createElement("nav"), bar = document.createElement("div");
  hud.className = "pres-hud"; hud.setAttribute("aria-label", "Presentation progress");
  bar.className = "pres-bar"; bar.setAttribute("aria-hidden", "true");
  var btns = acts.map(function (a, i) {
    var b = document.createElement("button");
    b.type = "button"; b.innerHTML = "<i></i><span>" + a.dataset.act + "</span>";
    b.setAttribute("aria-label", (i + 1) + " of " + acts.length + ": " + a.dataset.act);
    b.addEventListener("click", function () {
      window.scrollTo({ top: a.getBoundingClientRect().top + window.scrollY - (i ? 0 : 60), behavior: reduce ? "auto" : "smooth" });
    });
    hud.appendChild(b); return b;
  });
  document.body.appendChild(hud); document.body.appendChild(bar);

  var cines = $$("[data-cine]", pres).map(function (el) {
    return { el: el, stage: el.querySelector(".pres-cine__stage"), bg: el.querySelector("[data-cine-bg]"), mega: el.querySelector("[data-cine-mega]"), text: el.querySelector(".pres-cine__text"), img: el.querySelector("[data-cine-bg] img"), year: el.querySelector("[data-cine-year]"),
             ins: $$("[data-cine-in]", el), out: $$("[data-cine-out]", el),
             // one sheet per decade, each with its own ragged edge so every tear looks like torn paper
             sheets: $$("[data-cine-sheet]", el).map(function (s, n) {
               return { el: s, rim: s.firstChild, now: s.lastChild, until: +s.getAttribute("data-until"),
                        jag: Array.apply(null, Array(29)).map(function (_, i) { var v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; }) };
             }) };
  });
  var loops = $$("[data-loop]", pres).map(function (el) {
    return { el: el, stage: el.querySelector(".pres-loop__stage"), head: el.querySelector("[data-loop-head]"), pile: el.querySelector("[data-loop-pile]"),
             cards: $$("[data-loop-card]", el), more: el.querySelector("[data-loop-more]"), stop: el.querySelector("[data-loop-stop]") };
  });
  var tints = $$("[data-tint]", pres);
  var media = $$(".pres-media", pres), reds = $$("[data-scroll-red]", pres), ticking = false;
  var hovers = $$("[data-scroll-hover]", pres).map(function (el) { return { el: el, tiles: $$(".pres-tile", el) }; });
  function frame() {
    ticking = false;
    // words that turn red as their headline scrolls up past the middle of the screen
    reds.forEach(function (el) {
      var r = el.getBoundingClientRect(), h = window.innerHeight;
      var k = reduce ? 1 : Math.min(1, Math.max(0, (h * .5 - (r.top + r.height / 2)) / (h * .3)));
      el.style.setProperty("--r", k.toFixed(3));
    });
    // cards that light up one after another, as if hovered, while the row scrolls up the screen
    if (!reduce) hovers.forEach(function (h) {
      var vh0 = window.innerHeight, idx = -1, t = h.tiles;
      var row = t.length > 1 && t[0].offsetTop === t[1].offsetTop;   // layout position, unaffected by the lift
      if (row) {
        // the section holds on screen while the cards light in turn; each card gets an equal share of that scroll
        var bt = h.el.closest(".pres-beat"), br2 = bt.getBoundingClientRect();
        var k = (-br2.top + vh0 * .25) / Math.max(1, br2.height - vh0 * .75);
        if (k > 0 && k < 1) idx = Math.min(t.length - 1, Math.floor(k * t.length));
      } else {                       // stacked on phones: the card nearest the middle of the screen
        var best = vh0 * .22;
        t.forEach(function (tile, i) { var r = tile.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - vh0 * .5); if (d < best) { best = d; idx = i; } });
      }
      t.forEach(function (tile, i) { tile.classList.toggle("is-hot", i === idx); });
    });
    // 1989: the photo and place fade out, the year settles into place, the rest of the layout fades in
    if (!reduce) cines.forEach(function (c) {
      var cr = c.el.getBoundingClientRect(), H = c.stage.clientHeight, W = c.stage.clientWidth;
      var P = Math.min(1, Math.max(0, -cr.top / Math.max(1, cr.height - H)));
      // the years (and their photos) get the first 60% of the scroll, so each decade can be read; after 1989 lands, the move into the layout is quicker
      var B = .43, p = P < B ? P * .28 / B : .28 + (P - B) * .72 / (1 - B);
      var ye = Math.min(1, Math.max(0, (P - .02) / (B - .04)));   // even pace: every decade gets the same scroll
      // first the photo grows from a small card in the middle to the full screen
      var sm = function (a, b) { var x = Math.min(1, Math.max(0, (p - a) / (b - a))); return x * x * (3 - 2 * x); };
      var gt = Math.min(1, p / .25), g = gt * gt * (3 - 2 * gt);
      var cw = Math.min(W * (W < 720 ? .82 : .5), 760), ch = Math.min(cw * .66, H * .5);
      var ix = (W - cw) / 2 * (1 - g), iy = (H - ch) / 2 * (1 - g);
      // the photos live inside the card itself, so each one is framed by the card and grows with it
      c.bg.style.inset = iy.toFixed(1) + "px " + ix.toFixed(1) + "px"; c.bg.style.borderRadius = (24 * (1 - g)).toFixed(1) + "px";
      var zoomNow = "scale(" + (1 + .04 * Math.min(1, Math.max(0, (p - .28) / .6))).toFixed(4) + ")";   // no zoom while the years run, so the whole photo shows
      // the year runs back from today and lands on 1989 as the photo reaches full screen
      if (c.year) {
        c.year.textContent = Math.round(2026 - (2026 - 1989) * ye);
      }
      // a photo per decade: each sheet tears away like a page, right to left, as the year crosses into the decade below
      if (c.sheets.length) {
        var yy = 2026 - (2026 - 1989) * ye;
        var amp = Math.min(22, W * .02), zoom = zoomNow, cardW = W - 2 * ix;
        c.sheets.forEach(function (s) {
          var t = Math.min(1, Math.max(0, (s.until + 3 - yy) / 3)), te = t * t * (3 - 2 * t);
          var edge = (cardW + 60) - (cardW + 120) * te;   // from the card's right edge to its left
          var poly = function (extra) {
            var pts = ["0 0"];
            s.jag.forEach(function (j, i) {
              var y = i / (s.jag.length - 1) * 100, x = edge + extra + j * amp + Math.sin(i * .9 + te * 6) * amp * .35;
              pts.push(x.toFixed(1) + "px " + y.toFixed(2) + "%");
            });
            pts.push("0 100%");
            return "polygon(" + pts.join(",") + ")";
          };
          s.now.style.clipPath = poly(0);
          s.rim.style.clipPath = poly(Math.max(5, amp * .45));
          s.el.style.visibility = te >= 1 ? "hidden" : "visible";
          s.now.firstChild.style.transform = zoom;
        });
      }
      // the photo holds; then the year grows to full size while the photo stays a little longer before it fades
      var k = sm(.42, .8);                 // the year: small on the photo (0) to its full size in the layout (1)
      var f = sm(.56, .88);                // the photo fading away
      c.bg.style.opacity = (1 - f).toFixed(3);
      c.img.style.transform = zoomNow;
      c.out.forEach(function (el) { el.style.opacity = (Math.min(1, Math.max(0, (ye - .9) / .1)) * Math.max(0, 1 - k * 2.5)).toFixed(3); });   // the place appears once the year lands
      c.ins.forEach(function (el) {
        var e = sm(.7, .95);
        el.style.opacity = e.toFixed(3); el.style.transform = "translateY(" + ((1 - e) * 28).toFixed(1) + "px)";
      });
      var dy = H / 2 - (c.text.offsetTop + c.mega.offsetTop + c.mega.offsetHeight / 2);
      var s = .42 + .58 * k;               // on the photo the year is much smaller
      c.mega.style.transform = "translateY(" + (dy * (1 - k)).toFixed(1) + "px) scale(" + s.toFixed(4) + ")";
      c.out.forEach(function (el) { el.style.transform = "scale(" + (1 / s).toFixed(4) + ")"; });   // the place line keeps its own size
    });
    // The iteration loop: one direction after another lands on the pile, it blurs into noise, then the way out
    if (!reduce) loops.forEach(function (c) {
      var cr = c.el.getBoundingClientRect(), H = c.stage.clientHeight, W = c.stage.clientWidth;
      var p = Math.min(1, Math.max(0, -cr.top / Math.max(1, cr.height - H)));
      var sm = function (a, b) { var x = Math.min(1, Math.max(0, (p - a) / (b - a))); return x * x * (3 - 2 * x); };
      var spread = Math.min(1, W / 1000), xs = [-230, 0, 230], rs = [-8, 3, 10], ys = [18, -6, 22];
      c.cards.forEach(function (card, i) {
        var a = sm(.06 + .14 * i, .2 + .14 * i);
        card.style.opacity = a.toFixed(3);
        card.style.transform = "translate(" + (xs[i] * spread).toFixed(1) + "px," + (ys[i] + (1 - a) * H * .6).toFixed(1) + "px) rotate(" + (rs[i] * a).toFixed(2) + "deg)";
      });
      var e = sm(.46, .56), clear = sm(.64, .78), s = sm(.72, .86);
      c.more.style.opacity = (e * (1 - clear)).toFixed(3);
      c.more.style.transform = "translateY(" + ((1 - e) * 20).toFixed(1) + "px)";
      c.head.style.opacity = (1 - .85 * clear).toFixed(3);
      c.pile.style.opacity = (1 - .82 * clear).toFixed(3);
      c.pile.style.filter = clear > .001 ? "blur(" + (clear * 10).toFixed(1) + "px)" : "";
      c.pile.style.transform = "scale(" + (1 - .12 * clear).toFixed(4) + ")";
      c.stop.style.opacity = s.toFixed(3);
      c.stop.style.transform = "translate(-50%, -50%) translateY(" + ((1 - s) * 30).toFixed(1) + "px)";
    });
    // words that turn from white into their own colour one after another as they scroll up the screen
    tints.forEach(function (el) {
      var tr = el.getBoundingClientRect(), th = window.innerHeight, ti = +el.getAttribute("data-tint") || 0;
      var tk = reduce ? 1 : (th * .82 - (tr.top + tr.height / 2)) / (th * .3) - ti * .22;
      el.style.setProperty("--k", Math.min(1, Math.max(0, tk)).toFixed(3));
    });
    var vh = window.innerHeight, r = pres.getBoundingClientRect();
    var inView = on() && r.top < vh * 0.55 && r.bottom > vh * 0.45;
    hud.classList.toggle("is-on", inView); bar.classList.toggle("is-on", inView);
    if (!on()) return;
    // overall progress through the presentation
    var pp = Math.min(1, Math.max(0, (-r.top) / Math.max(1, r.height - vh)));
    bar.style.setProperty("--pp", pp.toFixed(4));
    // the active act: the last one whose top has passed the middle of the window
    var cur = 0;
    acts.forEach(function (a, i) { if (a.getBoundingClientRect().top < vh * 0.5) cur = i; });
    btns.forEach(function (b, i) {
      if (i === cur) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      b.classList.toggle("is-done", i < cur);
    });
    if (reduce) return;
    // media grows into place
    media.forEach(function (m) {
      var mr = m.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, (vh - mr.top) / (vh * 0.85)));
      m.style.setProperty("--p", p.toFixed(3));
    });
    // words light up across the sticky stretch
    words.forEach(function (w) {
      var br = w.box.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, (-br.top + vh * 0.15) / Math.max(1, br.height - vh * 1.1)));
      var n = Math.round(p * w.steps);
      // smooth sentences: still driven by the scroll, but the words catch up one at a time instead of jumping,
      // and the pulse phrase always gets its one-second pause, even when the scroll races past it
      if (w.timed) {
        var tnow = performance.now(), target = n;
        if (target < w.shown) { w.shown = target; w.holdUntil = 0; }          // scrolling back up
        else if (target > w.shown && !(w.holdUntil && tnow < w.holdUntil) && tnow - w.last >= 55) {
          w.shown++; w.last = tnow;
          if (w.groups.some(function (g) { return w.shown === g.end + 1; })) w.holdUntil = tnow + 1000;
        }
        n = w.shown;
        clearTimeout(w.tick);
        if (n !== target) w.tick = setTimeout(req, 30);
      }
      // the spotlight phrase holds for at least a second before anything after it lights
      else if (w.spotStep >= 0) {
        var now = performance.now();
        if (n > w.spotStep && !w.holdUntil) w.holdUntil = now + 1000;
        if (n <= w.spotStep) w.holdUntil = 0;
        if (w.holdUntil && now < w.holdUntil && n > w.spotStep + 1) {
          n = w.spotStep + 1;
          clearTimeout(w.holdTimer); w.holdTimer = setTimeout(req, w.holdUntil - now + 20);
        }
      }
      w.spans.forEach(function (s, i) { s.classList.toggle("on", w.step[i] < n); });
      if (w.spot.length) w.box.classList.toggle("is-spot", w.spot.every(function (s) { return s.classList.contains("on"); }));
      if (w.groups.length && !reduce) w.groups.forEach(function (g) {
        var lit = g.spans.every(function (s) { return s.classList.contains("on"); });
        var off = function () { w.box.classList.remove("is-pulse"); w.spans.forEach(function (s) { s.classList.remove("pulse-now"); }); };
        if (lit && !g.fired) {
          g.fired = true; off();
          g.spans.forEach(function (s) { s.classList.add("pulse-now"); }); w.box.classList.add("is-pulse");
          clearTimeout(w.timer); w.timer = setTimeout(off, 1000);
        } else if (!lit && g.fired) {
          g.fired = false;
          if (g.spans[0].classList.contains("pulse-now")) { clearTimeout(w.timer); off(); }
        }
      });
    });
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  // re-check when the reading mode changes
  new MutationObserver(req).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  frame();

  // Videos play (muted) while on screen in Summary mode; with reduced motion they wait for the viewer
  var vids = $$(".pres video", pres);
  if (vids.length && !reduce && "IntersectionObserver" in window) {
    var vo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting && on()) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
        else v.pause();
      });
    }, { threshold: 0.5 });
    vids.forEach(function (v) { vo.observe(v); });
  }
  // leaving Summary pauses them
  new MutationObserver(function () { if (!on()) vids.forEach(function (v) { v.pause(); }); })
    .observe(document.body, { attributes: true, attributeFilter: ["class"] });

  // "Read the full story" inside the presentation
  $$("[data-pres-full]", pres).forEach(function (b) {
    b.addEventListener("click", function () {
      var full = document.querySelector('.segmented [data-read-mode="full"]');
      if (full) full.click();
      var t = document.getElementById("story");
      if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 88, behavior: "auto" });
    });
  });
})();


/* A running hundredths-of-a-second counter (00 to 99, looping) while it's on screen */
(function () {
  "use strict";
  var els = Array.prototype.slice.call(document.querySelectorAll("[data-ms]"));
  if (!els.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var visible = new Set(), raf = 0;
  function tick(t) {
    var v = Math.floor(t / 10) % 100, s = (v < 10 ? "0" : "") + v;
    visible.forEach(function (el) { el.textContent = s; });
    raf = visible.size ? requestAnimationFrame(tick) : 0;
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target); });
    if (visible.size && !raf) raf = requestAnimationFrame(tick);
  });
  els.forEach(function (el) { io.observe(el); });
})();


/* A full stop that, a second after its headline appears, rises to the top of the letters and becomes a blinking red "live" dot */
(function () {
  "use strict";
  var dots = Array.prototype.slice.call(document.querySelectorAll("[data-live]"));
  if (!dots.length) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var ctx = document.createElement("canvas").getContext("2d");
  // how far the full stop must rise so its top lines up with the top of an "l" in the same font
  function lift(el) {
    var cs = getComputedStyle(el);
    ctx.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    var l = ctx.measureText("l"), d = ctx.measureText(".");
    el.style.setProperty("--lift", (d.actualBoundingBoxAscent - l.actualBoundingBoxAscent).toFixed(1) + "px");
  }
  function measure() { dots.forEach(lift); }
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(measure);
  window.addEventListener("resize", measure);
  function go(el) { setTimeout(function () { el.classList.add("is-live"); }, reduce ? 0 : 1200); }
  if (reduce || !("IntersectionObserver" in window)) { dots.forEach(go); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); go(e.target); } });
  }, { threshold: 1 });
  dots.forEach(function (el) { io.observe(el); });
})();


/* A word whose letters keep scrambling as you scroll, settling one by one until it reaches the middle of the screen */
(function () {
  "use strict";
  var words = Array.prototype.slice.call(document.querySelectorAll("[data-scramble]"));
  if (!words.length) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var POOL = "abcdefghijklnopqrstuvxyz";   // no m or w: too wide for the narrow letters
  var items = words.map(function (w) {
    var box = w.querySelector("[data-scramble-letters]"), text = w.getAttribute("data-scramble");
    var spans = text.split("").map(function (ch) {
      var s = document.createElement("span"); s.className = "pres-scramble__l"; s.textContent = ch; box.appendChild(s); return s;
    });
    return { el: w, text: text, spans: spans };
  });
  if (reduce) return;
  // each letter keeps the width of its real letter, so the headline never shifts while it scrambles
  function measure() {
    items.forEach(function (it) {
      it.spans.forEach(function (s, i) { s.style.width = ""; s.textContent = it.text[i]; });
      it.spans.forEach(function (s) { s.style.width = s.getBoundingClientRect().width + "px"; });
    });
    tick(true);
  }
  var last = 0, raf = 0;
  function tick(force) {
    raf = 0;
    var now = performance.now(), fresh = force === true || now - last > 70, h = window.innerHeight, busy = false;
    if (fresh) last = now;
    items.forEach(function (it) {
      var r = it.el.getBoundingClientRect();
      // 0 when the word enters at the bottom, 1 when it reaches the middle of the screen
      var k = Math.min(1, Math.max(0, (h - (r.top + r.height / 2)) / (h * .5)));
      var settled = Math.floor(k * it.text.length + 1e-6);
      it.spans.forEach(function (s, i) {
        var done = i < settled;
        s.classList.toggle("is-set", done);
        if (done) { if (s.textContent !== it.text[i]) s.textContent = it.text[i]; }
        else if (fresh) s.textContent = POOL[Math.floor(Math.random() * POOL.length)];
      });
      if (settled < it.text.length && r.bottom > 0 && r.top < h) busy = true;
    });
    if (busy) raf = requestAnimationFrame(tick);   // keep shuffling while it's on screen and not settled
  }
  function req() { if (!raf) raf = requestAnimationFrame(tick); }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", measure);
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(measure);
})();


/* Words that fade to dark grey a second after their headline has appeared, like something going quiet */
(function () {
  "use strict";
  var els = Array.prototype.slice.call(document.querySelectorAll("[data-fade]"));
  if (!els.length) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function go(el) { setTimeout(function () { el.classList.add("is-faded"); }, reduce ? 0 : 2100); }   // ~1.1s to appear, then a second to read
  if (reduce || !("IntersectionObserver" in window)) { els.forEach(go); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); go(e.target); } });
  }, { threshold: 1 });
  els.forEach(function (el) { io.observe(el); });
})();

/* A headline written partly in numbers (d3vel0pe7s), turning back into plain letters as it scrolls up to the middle of the screen */
(function () {
  "use strict";
  var heads = Array.prototype.slice.call(document.querySelectorAll("[data-leet]"));
  if (!heads.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var MAP = { a: "4", A: "4", e: "3", E: "3", i: "1", o: "0", O: "0", s: "5", S: "5", t: "7", l: "1", r: "7", b: "8", g: "9" };
  var items = heads.map(function (h) {
    // screen readers get the plain sentence; the numbered version is only visual
    var plain = document.createElement("span"); plain.className = "visually-hidden"; plain.textContent = h.textContent;
    var vis = document.createElement("span"); vis.setAttribute("aria-hidden", "true");
    while (h.firstChild) vis.appendChild(h.firstChild);
    h.appendChild(plain); h.appendChild(vis);
    var nodes = [], walk = document.createTreeWalker(vis, NodeFilter.SHOW_TEXT), n;
    while ((n = walk.nextNode())) nodes.push(n);
    var chars = [], idx = 0;
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/).forEach(function (tok) {
        if (!tok) return;
        if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(tok)); return; }
        // each word stays in one piece, so the line never breaks inside it
        var word = document.createElement("span"); word.className = "pres-leet-word"; var buf = "";
        tok.split("").forEach(function (ch) {
          var pick = MAP[ch] && ((Math.sin(++idx * 91.7) * 1e4) % 1 + 1) % 1 < .5;   // here and there, the same every visit
          if (!pick) { buf += ch; return; }
          if (buf) { word.appendChild(document.createTextNode(buf)); buf = ""; }
          var s = document.createElement("span"); s.className = "pres-leet"; s.textContent = MAP[ch];
          s.setAttribute("data-real", ch); word.appendChild(s); chars.push(s);
        });
        if (buf) word.appendChild(document.createTextNode(buf));
        frag.appendChild(word);
      });
      node.parentNode.replaceChild(frag, node);
    });
    // settle mostly left to right, with a little shuffle
    chars.forEach(function (s, i) { s._at = (i + .5) / chars.length * .85 + (((Math.sin(i * 12.3) * 1e4) % 1 + 1) % 1) * .12; });
    return { el: h, chars: chars };
  });
  // each number keeps the width of its real letter, so the headline never shifts
  function measure() {
    items.forEach(function (it) {
      it.chars.forEach(function (s) { s.style.width = ""; s.textContent = s.getAttribute("data-real"); });
      it.chars.forEach(function (s) { s.style.width = s.getBoundingClientRect().width + "px"; });
    });
    tick();
  }
  var raf = 0;
  function tick() {
    raf = 0;
    var h = window.innerHeight;
    items.forEach(function (it) {
      var r = it.el.getBoundingClientRect();
      var k = Math.min(1, Math.max(0, (h - (r.top + r.height / 2)) / (h * .5)));   // 0 at the bottom of the screen, 1 in the middle
      it.chars.forEach(function (s) {
        var real = k >= s._at, want = real ? s.getAttribute("data-real") : MAP[s.getAttribute("data-real")];
        if (s.textContent !== want) s.textContent = want;
        s.classList.toggle("is-real", real);
      });
    });
  }
  function req() { if (!raf) raf = requestAnimationFrame(tick); }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", measure);
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(measure);
})();

/* HD10M: darkness, and a footstep for every print that appears as you scroll.
   The steps are synthesised with Web Audio (no sound file). Browsers only allow sound after the
   visitor has clicked or tapped the page, so a button offers it when it can't start on its own. */
(function () {
  var el = document.querySelector("[data-dark]");
  if (!el) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var box = el.querySelector(".pres-dark__steps"), btn = el.querySelector(".pres-dark__sound"), label = el.querySelector("[data-dark-label]");
  var N = 12, prints = [], shown = 0, ctx = null, soundOn = false, wanted = true;
  var SOLE = '<svg viewBox="0 0 26 58"><path d="M13 1C5.5 1 1.5 9 2 19c.4 8 3.6 13 4.6 17h12.8c1-4 4.2-9 4.6-17C24.5 9 20.5 1 13 1z"/><ellipse cx="13" cy="48" rx="7.6" ry="9"/></svg>';
  for (var i = 0; i < N; i++) {
    var p = document.createElement("span"), left = i % 2 === 0;
    p.className = "pres-dark__print"; p.innerHTML = SOLE;
    // walk up the screen on a gentle curve, left and right foot in turn
    var y = 88 - i * (76 / (N - 1)), x = 50 + Math.sin(i * .45) * 7 + (left ? -3.2 : 3.2);
    p.style.left = x + "%"; p.style.top = y + "%";
    p.style.transform = "rotate(" + (Math.cos(i * .45) * 9 + (left ? -6 : 6)).toFixed(1) + "deg)" + (left ? " scaleX(-1)" : "");
    box.appendChild(p); prints.push(p);
  }
  function step(k) {
    if (!soundOn || !ctx || ctx.state !== "running") return;
    var t = ctx.currentTime, len = .18, buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate), d = buf.getChannelData(0);
    for (var j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / d.length, 3);
    var noise = ctx.createBufferSource(); noise.buffer = buf;
    var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700 + Math.random() * 400 - (k % 2) * 120;
    var g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.9, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    noise.connect(lp); lp.connect(g); g.connect(ctx.destination); noise.start(t); noise.stop(t + len);
    // the heel: a soft low thump under the scuff
    var o = ctx.createOscillator(), og = ctx.createGain(); o.type = "sine"; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(45, t + .12);
    og.gain.setValueAtTime(.0001, t); og.gain.exponentialRampToValueAtTime(.7, t + .006); og.gain.exponentialRampToValueAtTime(.0001, t + .16);
    o.connect(og); og.connect(ctx.destination); o.start(t); o.stop(t + .17);
  }
  function setBtn() { btn.setAttribute("aria-pressed", String(soundOn)); label.textContent = soundOn ? "Sound on" : "Turn on sound"; }
  function start() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) { btn.hidden = true; return; }
    if (!ctx) ctx = new AC();
    return ctx.resume().then(function () { soundOn = ctx.state === "running"; setBtn(); });
  }
  btn.hidden = false; setBtn();
  btn.addEventListener("click", function () {
    if (soundOn) { soundOn = false; wanted = false; setBtn(); return; }
    wanted = true; start();
  });
  var inView = false, raf = 0;
  function tick() {
    raf = 0;
    var r = el.getBoundingClientRect(), vh = window.innerHeight, span = Math.max(1, r.height - vh);
    var prog = Math.min(1, Math.max(0, -r.top / span)), want = reduce ? N : Math.min(N, Math.floor(prog * (N + 1.5)));
    var now = r.top < vh * .5 && r.bottom > vh * .5;
    // sound starts by itself only if the visitor has already interacted with the page
    if (now && !inView && wanted && !soundOn && navigator.userActivation && navigator.userActivation.hasBeenActive) start();
    inView = now;
    if (want > shown && !reduce) for (var k = shown; k < want; k++) step(k);
    shown = want;
    prints.forEach(function (p, k) { p.style.opacity = k < shown ? String(Math.max(.18, 1 - (shown - 1 - k) * .14)) : "0"; });
    el.style.setProperty("--lamp", (88 - Math.max(0, shown - 1) * (76 / (N - 1))) + "%");
  }
  function req() { if (!raf) raf = requestAnimationFrame(tick); }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  tick();
})();

/* "Do not touch": once the reader stops scrolling on it, the blinking stops (it stays yellow) and a notification says why */
(function () {
  var w = document.querySelector(".pres-warn");
  if (!w || !("IntersectionObserver" in window)) return;
  var visible = false, timer = 0, done = false;
  function note() {
    var n = document.createElement("div");
    n.className = "pres-note"; n.setAttribute("role", "status");
    n.innerHTML = '<span class="pres-note__ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3.5 22 20.5H2Z" fill="#1c1c1e"/><path d="M12 10v4.6" stroke="#ffd60a" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.25" fill="#ffd60a"/></svg></span>' +
      '<span class="pres-note__txt"><span class="pres-note__row"><b>Blinking paused</b><small>now</small></span><p>You stopped to read, so I turned off the warning light.</p></span>';
    document.body.appendChild(n);
    requestAnimationFrame(function () { requestAnimationFrame(function () { n.classList.add("is-in"); }); });
    setTimeout(function () { n.classList.remove("is-in"); setTimeout(function () { n.remove(); }, 700); }, 4200);
  }
  function calm() { if (done || !visible || !document.body.classList.contains("is-summary")) return; done = true; w.classList.add("is-calm"); note(); }
  function arm() { clearTimeout(timer); if (!done && visible) timer = setTimeout(calm, 1600); }
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; arm(); }, { rootMargin: "-25% 0px -25% 0px" }).observe(w);
  window.addEventListener("scroll", arm, { passive: true });
})();

/* "This website" numbers: the prompts figure follows the live home page widget */
(function () {
  var el = document.querySelector("[data-live-prompts]");
  if (!el || !window.fetch || !window.DOMParser) return;
  fetch("../index.html", { cache: "no-cache" }).then(function (r) { return r.ok ? r.text() : Promise.reject(); }).then(function (html) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    var b = Array.prototype.slice.call(doc.querySelectorAll(".tile--tokens [data-tk]")).filter(function (x) { return !x.getAttribute("data-tk-unit"); })[0];
    var n = b && parseInt(b.getAttribute("data-tk"), 10);
    if (n > 0) { el.setAttribute("data-count", n); if (el.textContent !== "0") el.textContent = n; }
  }).catch(function () {});
})();

/* The pixel me: each row of frames slides its own way with the scroll, a playhead steps through every row
   like the animation playing, then the rows dim and the frame count takes the stage */
(function () {
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var scenes = Array.prototype.slice.call(document.querySelectorAll("[data-sheet]"));
  if (!scenes.length || reduce) return;
  scenes.forEach(function (el) {
    var stage = el.querySelector(".pres-sheet__stage"), wrap = el.querySelector(".pres-sheet__rows"), text = el.querySelector("[data-sheet-text]");
    var rows = Array.prototype.slice.call(el.querySelectorAll(".pres-sheet__row")).map(function (r) {
      var frames = Array.prototype.slice.call(r.querySelectorAll("img"));
      // repeat short sequences so every row stays wider than the screen while it slides
      var n = frames.length, k = 0;
      while (r.children.length < 40 && k < 6) { frames.slice(0, n).forEach(function (f) { r.appendChild(f.cloneNode(true)); }); k++; }
      return { el: r, dir: +r.dataset.dir || 1, imgs: Array.prototype.slice.call(r.querySelectorAll("img")), n: n, on: -1 };
    });
    var ticking = false;
    function frame() {
      ticking = false;
      var r = el.getBoundingClientRect(), H = stage.clientHeight, W = stage.clientWidth;
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - H)));
      var sm = function (a, b) { var x = Math.min(1, Math.max(0, (p - a) / (b - a))); return x * x * (3 - 2 * x); };
      rows.forEach(function (row, i) {
        var shift = (p - .5) * W * .5 * row.dir - (row.dir > 0 ? W * .15 : W * .35);
        row.el.style.transform = "translateX(" + shift.toFixed(1) + "px)";
        // the playhead: the same frame number lights up in every copy of the sequence
        var f = Math.floor(p * row.n * 3 + i * 2) % row.n;
        if (f !== row.on) { row.on = f; row.imgs.forEach(function (im, j) { im.classList.toggle("is-on", j % row.n === f); }); }
      });
      var dim = sm(.55, .78);
      wrap.style.opacity = (1 - dim * .8).toFixed(3);
      wrap.style.filter = dim > .01 ? "blur(" + (dim * 3).toFixed(2) + "px)" : "none";
      var t = sm(.62, .82);
      text.style.opacity = t.toFixed(3);
      text.style.transform = "scale(" + (.9 + .1 * t).toFixed(4) + ")";
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
    window.addEventListener("scroll", req, { passive: true }); window.addEventListener("resize", req); frame();
  });
})();
