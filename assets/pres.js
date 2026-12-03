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
             step: step, steps: u, spotStep: spotStep, holdUntil: 0, holdTimer: 0 };
  });

  // Count up the numbers once
  $$("[data-count]", pres).forEach(function (el) {
    var to = +el.dataset.count, suffix = el.dataset.suffix || "", prefix = el.dataset.prefix || "", dec = +(el.dataset.decimals || 0);
    var fmt = function (v) { return prefix + v.toFixed(dec) + suffix; };
    if (reduce || !("IntersectionObserver" in window)) { el.textContent = fmt(to); return; }
    el.textContent = fmt(0);
    var o = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; o.disconnect();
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
             ins: $$("[data-cine-in]", el), out: $$("[data-cine-out]", el) };
  });
  var loops = $$("[data-loop]", pres).map(function (el) {
    return { el: el, stage: el.querySelector(".pres-loop__stage"), head: el.querySelector("[data-loop-head]"), pile: el.querySelector("[data-loop-pile]"),
             cards: $$("[data-loop-card]", el), more: el.querySelector("[data-loop-more]"), stop: el.querySelector("[data-loop-stop]") };
  });
  var tints = $$("[data-tint]", pres);
  var media = $$(".pres-media", pres), reds = $$("[data-scroll-red]", pres), ticking = false;
  function frame() {
    ticking = false;
    // words that turn red as their headline scrolls up past the middle of the screen
    reds.forEach(function (el) {
      var r = el.getBoundingClientRect(), h = window.innerHeight;
      var k = reduce ? 1 : Math.min(1, Math.max(0, (h * .5 - (r.top + r.height / 2)) / (h * .3)));
      el.style.setProperty("--r", k.toFixed(3));
    });
    // 1989: the photo and place fade out, the year settles into place, the rest of the layout fades in
    if (!reduce) cines.forEach(function (c) {
      var cr = c.el.getBoundingClientRect(), H = c.stage.clientHeight, W = c.stage.clientWidth;
      var p = Math.min(1, Math.max(0, -cr.top / Math.max(1, cr.height - H)));
      // first the photo grows from a small card in the middle to the full screen
      var sm = function (a, b) { var x = Math.min(1, Math.max(0, (p - a) / (b - a))); return x * x * (3 - 2 * x); };
      var gt = Math.min(1, p / .25), g = gt * gt * (3 - 2 * gt);
      var cw = Math.min(W * (W < 720 ? .82 : .5), 760), ch = Math.min(cw * .66, H * .5);
      var ix = (W - cw) / 2 * (1 - g), iy = (H - ch) / 2 * (1 - g);
      c.bg.style.clipPath = "inset(" + iy.toFixed(1) + "px " + ix.toFixed(1) + "px round " + (24 * (1 - g)).toFixed(1) + "px)";
      // the year runs back from today and lands on 1989 as the photo reaches full screen
      if (c.year) {
        var yt = Math.min(1, Math.max(0, (p - .01) / .27)), ye = 1 - Math.pow(1 - yt, 3);
        c.year.textContent = Math.round(2026 - (2026 - 1989) * ye);
      }
      // the photo holds; then the year grows to full size while the photo stays a little longer before it fades
      var k = sm(.42, .8);                 // the year: small on the photo (0) to its full size in the layout (1)
      var f = sm(.56, .88);                // the photo fading away
      c.bg.style.opacity = (1 - f).toFixed(3);
      c.img.style.transform = "scale(" + (1.12 - .1 * Math.min(1, p / .88)).toFixed(4) + ")";
      c.out.forEach(function (el) { el.style.opacity = (Math.min(1, Math.max(0, (g - .6) / .4)) * Math.max(0, 1 - k * 2.5)).toFixed(3); });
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
      // the spotlight phrase holds for at least a second before anything after it lights
      if (w.spotStep >= 0) {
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
      if (w.pulse.length && !reduce) {
        var lit = w.pulse.every(function (s) { return s.classList.contains("on"); });
        if (lit && !w.pulsed) {
          w.pulsed = true; w.box.classList.add("is-pulse");
          clearTimeout(w.timer); w.timer = setTimeout(function () { w.box.classList.toggle("is-pulse", false); }, 1000);
        } else if (!lit && w.pulsed) {
          w.pulsed = false; clearTimeout(w.timer); w.box.classList.toggle("is-pulse", false);
        }
      }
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
