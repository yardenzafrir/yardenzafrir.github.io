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
    // data-apple-logo: the Apple logo in front of the word "Apple", in the word's own colour so it lights with it
    if (box.hasAttribute("data-apple-logo")) out.forEach(function (s) {
      if (s.textContent === "Apple") s.insertAdjacentHTML("afterbegin", '<svg class="apple-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>');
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
        if (!t0) t0 = t; to = +el.dataset.count; var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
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
  var vids = $$(".pres video:not(.pres-rx__photo)", pres);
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
  function go(el) { setTimeout(function () { el.classList.add("is-live"); }, reduce ? 0 : 400); }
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

/* HD10M: darkness, and a footprint for every step of the scroll. The prints walk up the screen (the first 60% of the
   scene), then they fade back and "I was walking in the dark" comes in on the same screen. */
(function () {
  var el = document.querySelector("[data-dark]");
  if (!el) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var box = el.querySelector(".pres-dark__steps"), stage = el.querySelector(".pres-dark__stage");
  var N = 12, prints = [];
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
  if (reduce) return;
  var raf = 0;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function tick() {
    raf = 0;
    var r = el.getBoundingClientRect(), vh = window.innerHeight, span = Math.max(1, r.height - vh);
    var prog = clamp(-r.top / span);
    var shown = Math.min(N, Math.floor(clamp(prog / .6) * (N + 1.5)));
    var t = clamp((prog - .62) / .2), dim = 1 - .88 * t;
    prints.forEach(function (p, k) { p.style.opacity = k < shown ? String(Math.max(.18, 1 - (shown - 1 - k) * .14) * dim) : "0"; });
    stage.style.setProperty("--lamp", (88 - Math.max(0, shown - 1) * (76 / (N - 1))) + "%");
    stage.style.setProperty("--t", t.toFixed(3));
  }
  function req() { if (!raf) raf = requestAnimationFrame(tick); }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  tick();
})();

/* Anything that blinks: once the reader stops scrolling on it, the blinking stops (it stays lit) and a
   notification says why. Scroll away and back, and it blinks again until the reader stops again. Covers the yellow warning ("do not touch") and the red alarm words; the red live dot on HD10M keeps looping. */
(function () {
  if (!("IntersectionObserver" in window)) return;
  var kinds = [
    { sel: ".pres-warn", msg: "You stopped to read, so I turned off the warning light.", active: function () { return true; } },
    { sel: ".pres-words", msg: "You stopped to read, so I silenced the alarm.", only: function (el) { return el.querySelector("span.hot.alarm"); },
      active: function (el) { return !!el.querySelector("span.hot.alarm.on"); } }
  ];
  var targets = [];
  kinds.forEach(function (k) {
    Array.prototype.slice.call(document.querySelectorAll(".pres " + k.sel)).forEach(function (el) {
      if (k.only && !k.only(el)) return;
      targets.push({ el: el, kind: k, visible: false, done: false });
    });
  });
  if (!targets.length) return;
  var timer = 0;
  function toast(msg) {
    var old = document.querySelector(".pres-toast"); if (old) old.remove();
    var n = document.createElement("div");
    n.className = "pres-toast"; n.setAttribute("role", "status");
    n.innerHTML = '<span class="pres-toast__ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3.5 22 20.5H2Z" fill="#1c1c1e"/><path d="M12 10v4.6" stroke="#ffd60a" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.4" r="1.25" fill="#ffd60a"/></svg></span>' +
      '<span class="pres-toast__txt"><span class="pres-toast__row"><b>Blinking paused</b><small>now</small></span><p></p></span>';
    n.querySelector("p").textContent = msg;
    // sit below the floating menu bar, with room to breathe
    var bar = document.querySelector(".topnav, nav[aria-label='Main']");
    var r = bar && bar.getBoundingClientRect();
    if (r && r.height && r.bottom > 0 && r.bottom < window.innerHeight / 3) n.style.top = Math.round(r.bottom + 20) + "px";
    document.body.appendChild(n);
    requestAnimationFrame(function () { requestAnimationFrame(function () { n.classList.add("is-in"); }); });
    setTimeout(function () { n.classList.remove("is-in"); setTimeout(function () { n.remove(); }, 700); }, 4200);
  }
  function calm() {
    if (!document.body.classList.contains("is-summary")) return;
    targets.forEach(function (t) {
      if (t.done || !t.visible || !t.kind.active(t.el)) return;
      t.done = true; t.el.classList.add("is-calm"); toast(t.kind.msg);
    });
  }
  function arm() {
    clearTimeout(timer);
    if (targets.some(function (t) { return !t.done && t.visible; })) timer = setTimeout(calm, 1600);
  }
  // for the sticky sentences, the box on screen is the inner one
  targets.forEach(function (t) { if (t.kind.sel === ".pres-words") t.watch = t.el.querySelector(".pres-words__inner"); });
  var io2 = new IntersectionObserver(function (es) {
    es.forEach(function (e) { targets.forEach(function (t) {
      if ((t.watch || t.el) !== e.target) return;
      t.visible = e.isIntersecting;
      // scrolled away: it blinks again next time, until the reader stops on it again
      if (!t.visible && t.done) { t.done = false; t.el.classList.remove("is-calm"); }
    }); });
    arm();
  }, { rootMargin: "-25% 0px -25% 0px" });
  targets.forEach(function (t) { io2.observe(t.watch || t.el); });
  window.addEventListener("scroll", arm, { passive: true });
})();

/* "This website" numbers: the prompts figure follows the live home page widget */
(function () {
  var els = Array.prototype.slice.call(document.querySelectorAll("[data-live-prompts]"));
  if (!els.length || !window.fetch || !window.DOMParser) return;
  fetch("../index.html", { cache: "no-cache" }).then(function (r) { return r.ok ? r.text() : Promise.reject(); }).then(function (html) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    var b = Array.prototype.slice.call(doc.querySelectorAll(".tile--tokens [data-tk]")).filter(function (x) { return !x.getAttribute("data-tk-unit"); })[0];
    var n = b && parseInt(b.getAttribute("data-tk"), 10);
    if (n > 0) els.forEach(function (el) {
      if (el.hasAttribute("data-count")) { el.setAttribute("data-count", n); if (el.textContent !== "0") el.textContent = n; }
      else el.textContent = n;
    });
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

/* The numbers: as you scroll, the other figures fade back and the 0 travels to the center of the screen,
   growing into a mini-title: "0 lines of code I typed" */
(function () {
  var el = document.querySelector("[data-zero-scene]");
  if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var stage = el.querySelector(".pres-zs__stage"), z = el.querySelector("[data-zs-zero]"), cell = z.parentNode;
  el.classList.add("is-live");
  var ticking = false;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(v) { return v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
  function frame() {
    ticking = false;
    var r = el.getBoundingClientRect(), run = r.height - window.innerHeight;
    if (run <= 0) return;
    var p = clamp(-r.top / run), t = ease(clamp((p - .22) / .5));
    stage.style.setProperty("--zs", t.toFixed(3));
    var s = stage.getBoundingClientRect(), c = cell.getBoundingClientRect();
    // the cell is never transformed, so its box is the 0's resting place
    var dx = (s.left + s.width / 2) - (c.left + c.width / 2), dy = (s.top + s.height / 2) - (c.top + c.height / 2);
    var S = Math.min(3, (s.width * .9) / z.offsetWidth);
    z.style.transform = t ? "translate(" + (dx * t).toFixed(1) + "px," + (dy * t).toFixed(1) + "px) scale(" + (1 + (S - 1) * t).toFixed(3) + ")" : "";
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  frame();
})();

/* Immersive: black spreads over the whole screen as the presentation comes into view (it is fully black once the
   presentation's top has risen 70% of the screen height), and lifts as its end scrolls away. Presentation mode only. */
(function () {
  var pres = document.querySelector(".pres");
  if (!pres) return;
  var shade = document.createElement("div"), ticking = false;
  shade.className = "pres-shade"; shade.setAttribute("aria-hidden", "true");
  document.body.appendChild(shade);
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function frame() {
    ticking = false;
    if (!document.body.classList.contains("is-summary")) { shade.style.setProperty("--o", "0"); shade.style.clipPath = ""; return; }
    var r = pres.getBoundingClientRect(), vh = window.innerHeight;
    // it fades in as the presentation comes up; on the way out it simply ends where the presentation ends, so what
    // comes after (more case studies, the footer) is never shaded
    var o = r.bottom > 0 ? clamp((vh - r.top) / (vh * .7)) : 0;
    shade.style.setProperty("--o", o.toFixed(3));
    shade.style.clipPath = "inset(0 0 " + Math.max(0, Math.round(vh - r.bottom)) + "px 0)";
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  // the Presentation / Article switch changes the page under us
  new MutationObserver(req).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  frame();
})();

/* "small bites": the bite follows the scroll. When the heading has risen to about two thirds of the screen height the
   word is bitten (the mark appears and the word chomps, see pres.css); scroll back down past that point (with a little
   slack, so it does not flicker) and it is whole again, ready to be bitten again. */
(function () {
  var els = Array.prototype.slice.call(document.querySelectorAll("[data-bite]"));
  if (!els.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var ticking = false;
  function frame() {
    ticking = false;
    var vh = window.innerHeight;
    els.forEach(function (e) {
      var w = e.parentNode, top = e.getBoundingClientRect().top, bitten = w.classList.contains("is-bitten");
      if (!bitten && top < vh * .64) w.classList.add("is-bitten");
      else if (bitten && top > vh * .72) w.classList.remove("is-bitten");
    });
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  frame();
})();

/* HD10M, now available: a 48-frame turntable of the camera, scrubbed by the scroll, that ends in the hand-held photo.
   .00–.74  all at once: one full turn landing on the front three-quarter view (frame 5, the angle of the camera in the
            photo), while it tilts 43° and moves and shrinks from a close-up into exactly where the camera sits in the
            photo (lens on lens)
   .74–.86  the photo fades in around it, so the render becomes the real thing
   .84–.94  the heading and caption come in */
(function () {
  var el = document.querySelector("[data-spin]");
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var base = el.getAttribute("data-spin"), N = +el.getAttribute("data-frames") || 48;
  var cv = el.querySelector(".pres-spin__cv"), stage = el.querySelector(".pres-spin__stage"), ctx = cv.getContext("2d");
  var frameBox = el.querySelector(".pres-spin__frame");
  // where the camera is: the lens centre in a frame (1000×453) and in the photo (1200×1600), the render's scale
  // relative to the photo, and the photo's tilt
  var LF = { x: 298, y: 212 }, LP = { x: 465, y: 640 }, K = 1.42, TILT = 43 * Math.PI / 180, END = 4;
  var imgs = [], loaded = 0, last = "", ticking = false, started = false;
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function load() {
    if (started) return; started = true;
    for (var i = 0; i < N; i++) { var im = new Image(); im.decoding = "async"; im.onload = function () { loaded++; if (loaded === 1 || loaded === N) draw(true); }; im.src = base + pad(i + 1) + ".jpg"; imgs.push(im); }
  }
  el.classList.add("is-live");
  // start fetching the frames a screen or two before the scene arrives
  new IntersectionObserver(function (es) { if (es[0].isIntersecting) load(); }, { rootMargin: "150% 0px" }).observe(el);
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(v) { return 1 - Math.pow(1 - v, 3); }
  function inout(v) { return v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
  function draw(force) {
    ticking = false; if (!started) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1), sw = stage.clientWidth, sh = stage.clientHeight;
    if (cv.width !== Math.round(sw * dpr) || cv.height !== Math.round(sh * dpr)) { cv.width = Math.round(sw * dpr); cv.height = Math.round(sh * dpr); last = ""; }
    var r = el.getBoundingClientRect(), run = r.height - window.innerHeight, P = clamp(-r.top / run);
    stage.style.setProperty("--ph", clamp((P - .74) / .12).toFixed(3));
    // "HD10M," comes in first; a little more scrolling adds "now available."
    stage.style.setProperty("--hd", clamp((P - .80) / .08).toFixed(3));
    stage.style.setProperty("--hd2", clamp((P - .88) / .09).toFixed(3));
    var turn = clamp(P / .74), f = Math.round(turn * (N + END)) % N;
    var im = imgs[f];
    if (!im || !im.complete || !im.naturalWidth) { for (var k = 1; k < N && (!im || !im.naturalWidth); k++) im = imgs[(f - k + N) % N]; }
    if (!im || !im.naturalWidth) return;
    var key = f + ":" + P.toFixed(4) + ":" + cv.width;
    if (!force && key === last) return; last = key;
    var W = cv.width, H = cv.height, iw = im.naturalWidth, ih = im.naturalHeight;
    // start: a centred close-up; end: the camera's pose in the photo (the photo frame's place on the stage, in canvas
    // pixels). The turn, the tilt, the move and the shrink all run together and arrive together.
    var big = Math.min(W * .92 / iw, H * .7 / ih);
    var fr = frameBox.getBoundingClientRect(), st = stage.getBoundingClientRect(), k2 = fr.width / 1200;
    var tx = (fr.left - st.left + LP.x * k2) * dpr, ty = (fr.top - st.top + LP.y * k2) * dpr, ts = K * k2 * dpr;
    var sx0 = W / 2 + (LF.x - iw / 2) * big, sy0 = H / 2 + (LF.y - ih / 2) * big;
    var m = inout(turn);
    var sc = big + (ts - big) * m, lx = sx0 + (tx - sx0) * m, ly = sy0 + (ty - sy0) * m, ang = TILT * m;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    ctx.translate(lx, ly); ctx.rotate(ang); ctx.scale(sc, sc);
    ctx.drawImage(im, -LF.x, -LF.y, iw, ih);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(function () { draw(false); }); } }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", function () { last = ""; req(); });
})();

/* HD10M, the result: the product photo turns into the name. Phases of the scroll through the scene:
   .00–.16  the framed photo grows until it covers the screen (its corners square off)
   .16–.22  the photo is cut into giant letters: "HD10M." appears so big that a letter or two fill the screen, with the
            photo inside at the same size, and the photo around the letters fades away
   .22–.80  the letters slowly shrink to a headline; the photo inside shrinks too, until the whole photo fits the word
   .78–.90  the photo inside the letters gives way to the case study's gradient (and the glow comes up)
   .86–.97  the eyebrow, the sentence and the note come in */
(function () {
  var el = document.querySelector("[data-rx]");
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var stage = el.querySelector(".pres-rx__stage"), hbox = el.querySelector(".pres-rx__hbox"), h = el.querySelector(".pres-rx__h");
  var media = el.querySelector(".pres-rx__photo"), mh = el.querySelector(".pres-rx__mh"), tph = el.querySelector(".pres-rx__t--photo");
  var vid = media && media.tagName === "VIDEO" ? media : null, rev = el.hasAttribute("data-rx-reverse"), tail = el.hasAttribute("data-rx-tail");
  var ticking = false, A = (+media.getAttribute("width") || 2000) / (+media.getAttribute("height") || 1333);
  el.classList.add("is-live");
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(v) { return v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
  function set(k, v) { stage.style.setProperty(k, v); }
  set("--ar", A.toFixed(4));
  function frame() {
    ticking = false;
    var r = el.getBoundingClientRect(), run = r.height - window.innerHeight, P = clamp(-r.top / run);
    // with a tail (Retina): the scene plays over the first 78% of the scroll, then a note appears on the photo
    if (tail) { var raw = P; P = clamp(raw / .78); set("--cap", clamp((raw - .82) / .1).toFixed(3)); }
    // backwards (Hummingbird): it opens on the gradient headline and scrolling opens the photo out of the letters
    if (rev) P = 1 - P;
    var sr = stage.getBoundingClientRect(), hr = hbox.getBoundingClientRect();
    var W = sr.width, H = sr.height, w = h.offsetWidth, hh = h.offsetHeight;
    var cx = hr.left - sr.left + hr.width / 2, cy = hr.top - sr.top + hr.height / 2;
    // framed: no taller than 62% of the screen; cover: wide enough to fill the screen around the text's centre
    var framed = Math.min(W * .72, H * .62 * A);
    var cover = Math.max(W, H * A) * 1.08 + Math.abs(W / 2 - cx) * 2 + Math.abs(H / 2 - cy) * 2 * A;
    var g = ease(clamp(P / .16)), pw = framed + (cover - framed) * g;
    var cut = clamp((P - .16) / .06);
    // giant: the word about three screens wide (or its letters most of the screen tall on a phone)
    // so big you can't read it: the screen sits inside one thick stroke (the --ox/--oy point, set per page), and the
    // letters only take shape as they shrink
    var s0 = Math.max(9 * W / w, 3.2 * H / hh, 9);
    var k = clamp((P - .22) / .58), kk = 1 - Math.pow(1 - k, 2.2);
    var sc = s0 * Math.pow(1 / s0, kk);
    // the photo inside the letters: screen-filling at the cut, shrinking until the whole photo fits the word
    var inner = cover * Math.pow(w * 1.02 / cover, ease(k));
    set("--cx", cx.toFixed(1) + "px"); set("--cy", cy.toFixed(1) + "px");
    set("--pw", pw.toFixed(1) + "px"); set("--pr", (22 * (1 - g)).toFixed(1) + "px");
    set("--po", (1 - cut).toFixed(3));
    // the photo letters step away once the gradient letters fully cover them, so no dark fringe shows at their edges
    set("--tp", (cut > 0 && P < .9 ? 1 : 0) + "");
    set("--s", sc.toFixed(4)); set("--bgw", (inner / sc).toFixed(1) + "px");
    // the letters grow from that point, not their centre: keep the photo centred on the screen anyway
    var to = getComputedStyle(h).transformOrigin.split(" ");
    var hx = hr.left - sr.left + (hr.width - w) / 2, hy = hr.top - sr.top + (hr.height - hh) / 2;
    var ox = hx + parseFloat(to[0]), oy = hy + parseFloat(to[1]);
    // measured from the photo layer's own centre (it has extra room below for descenders), so at the cut the photo in
    // the letters sits exactly on the full photo and the hand-off is seamless
    var lx = tph.offsetLeft + tph.offsetWidth / 2, ly = tph.offsetTop + tph.offsetHeight / 2;
    set("--bgx", ((cx - ox) / sc + (ox - hx) - lx).toFixed(2) + "px"); set("--bgy", ((cy - oy) / sc + (oy - hy) - ly).toFixed(2) + "px");
    var f = clamp((P - .78) / .12);
    set("--f", f.toFixed(3));
    set("--l3", clamp((P - .86) / .11).toFixed(3));
    if (mh) {
      // one photo or video throughout, so there is no second copy to line up and the hand-off is seamless: after the
      // cut it sits behind a black layer with see-through letters (the same size and spot as the headline), shrinking
      // with them; then it fades into the gradient letters and the black layer lifts
      set("--tp", "0");
      if (cut > 0) { set("--pw", inner.toFixed(1) + "px"); set("--pr", "0px"); }
      set("--po", (1 - clamp(f / .6)).toFixed(3));
      set("--mo", (cut * (1 - clamp((f - .6) / .4))).toFixed(3));
      set("--mx", (hr.left - sr.left + (hr.width - w) / 2).toFixed(1) + "px");
      set("--my", (hr.top - sr.top + (hr.height - hh) / 2).toFixed(1) + "px");
      set("--mw", w + "px");
    }
    if (vid) {
      var seen = r.top < window.innerHeight && r.bottom > 0 && f < 1 && document.body.classList.contains("is-summary");
      if (seen && vid.paused) { var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {}); }
      else if (!seen && !vid.paused) vid.pause();
    }
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  if (vid) new MutationObserver(req).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  frame();
})();

/* A beat that slides over the one before it (.pres-beat--under, then .pres-beat--dark): the beat before pins when its
   bottom reaches the bottom of the screen, and dims while the dark panel scrolls up over it. */
(function () {
  var unders = Array.prototype.slice.call(document.querySelectorAll(".pres .pres-beat--under"));
  if (!unders.length) return;
  function size() {
    unders.forEach(function (el) { el.style.setProperty("--stick", Math.min(0, window.innerHeight - el.offsetHeight) + "px"); });
    dim();
  }
  function dim() {
    var vh = window.innerHeight;
    unders.forEach(function (el) {
      var next = el.nextElementSibling; if (!next) return;
      var f = Math.max(0, Math.min(1, (vh - next.getBoundingClientRect().top) / vh));
      el.style.setProperty("--under-o", (1 - f * .7).toFixed(3));
    });
  }
  var raf = 0;
  window.addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; dim(); }); }, { passive: true });
  window.addEventListener("resize", size);
  window.addEventListener("load", size);
  if (window.ResizeObserver) unders.forEach(function (el) { new ResizeObserver(size).observe(el); });
  size();
})();

/* Fit each presentation image block (a single image or a grid of them) into one screen height by narrowing it */
(function () {
  var root = document.querySelector(".pres[data-fit]");
  if (!root) return;
  var sel = ".pres-media, .pres-pair, .gif-grid, .gif-fig--small";
  var els = Array.prototype.filter.call(root.querySelectorAll(sel), function (e) { return !e.parentElement.closest(".pres-pair, .gif-grid"); });
  function fit() {
    var avail = Math.max(320, innerHeight - 190), wideEnough = innerWidth > 720;
    els.forEach(function (e) {
      e.style.maxWidth = "";
      if (e.classList.contains("gif-grid") && !wideEnough) return;
      for (var k = 0; k < 4; k++) {
        var h = e.offsetHeight, w = e.offsetWidth;
        if (!h || h <= avail + 2) break;
        e.style.maxWidth = Math.max(240, Math.floor(w * avail / h)) + "px";
      }
    });
  }
  var t; function soon() { cancelAnimationFrame(t); t = requestAnimationFrame(fit); }
  addEventListener("resize", soon); addEventListener("load", soon);
  root.querySelectorAll("img").forEach(function (i) { if (!i.complete) i.addEventListener("load", soon, { once: true }); });
  new MutationObserver(soon).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  fit();
})();

/* Wireframe 2: as the [data-dev] stretch scrolls, the chat plays out on the phone, then the phone grows into a Mac window holding the sketch */
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var devs = Array.prototype.slice.call(document.querySelectorAll("[data-dev]"));
  if (!devs.length || reduce) return;
  var sm = function (p, a, b) { var x = Math.min(1, Math.max(0, (p - a) / (b - a))); return x * x * (3 - 2 * x); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var mix = function (c1, c2, t) { return "rgb(" + c1.map(function (v, i) { return Math.round(lerp(v, c2[i], t)); }).join(",") + ")"; };
  devs = devs.map(function (el) {
    return { el: el, area: el.querySelector(".pres-dev__area"), box: el.querySelector(".pres-dev__box"), screen: el.querySelector(".pres-dev__screen"),
             phone: el.querySelector(".pres-dev__phone"), mac: el.querySelector(".pres-dev__mac"), chat: el.querySelector("[data-dev-chat]"),
             lines: Array.prototype.slice.call(el.querySelectorAll("[data-dev-line]")), boxes: Array.prototype.slice.call(el.querySelectorAll("[data-dev-box]")),
             capA: el.querySelector('[data-dev-cap="a"]'), capB: el.querySelector('[data-dev-cap="b"]'), shift: 0 };
  });
  var ticking = false;
  function frame() {
    ticking = false;
    var vh = window.innerHeight;
    devs.forEach(function (d) {
      var r = d.el.getBoundingClientRect(); if (r.bottom < -vh || r.top > vh * 2) return;
      var P = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
      var aw = d.area.clientWidth, ah = d.area.clientHeight;
      // phone: as tall as the space allows, up to 620px; Mac window: 16:10, as wide as fits
      var ph = Math.min(ah, 620), pw = ph * .48; if (pw > aw * .86) { pw = aw * .86; ph = pw / .48; }
      var mw = Math.min(aw, 980, ah * 1.6), mh = mw / 1.6;
      var m = sm(P, .56, .8);
      var w = lerp(pw, mw, m), h = lerp(ph, mh, m), bz = lerp(Math.max(6, pw * .032), 0, m), rad = lerp(pw * .16, 12, m);
      var s = d.box.style;
      s.setProperty("--pw", pw.toFixed(1) + "px"); s.setProperty("--ph", ph.toFixed(1) + "px"); s.setProperty("--bz", bz.toFixed(2) + "px");
      s.width = w.toFixed(1) + "px"; s.height = h.toFixed(1) + "px"; s.borderRadius = rad.toFixed(1) + "px";
      s.background = mix([27, 27, 29], [230, 229, 232], m);
      d.screen.style.background = mix([31, 30, 29], [242, 242, 242], sm(P, .59, .67));
      d.phone.style.opacity = (1 - sm(P, .57, .65)).toFixed(3);
      d.mac.style.width = mw.toFixed(1) + "px"; d.mac.style.height = mh.toFixed(1) + "px";
      d.mac.style.opacity = sm(P, .59, .68).toFixed(3);
      // the chat: the question first, then the answer line by line, with the screen following the newest line
      var n = d.lines.length, last = null;
      d.lines.forEach(function (ln, i) { var on = P > .05 + (.44 * i / n); ln.classList.toggle("on", on); if (on) last = ln; });
      var view = d.phone.clientHeight, want = 0;
      if (last) { var bottom = last.offsetTop + last.offsetHeight; want = Math.max(0, bottom - view * .74); }
      d.shift = lerp(d.shift, want, .22); if (Math.abs(d.shift - want) > .5) req();
      d.chat.style.transform = "translateY(" + (-d.shift).toFixed(1) + "px)";
      // the sketch boxes settle in once the window is open
      d.boxes.forEach(function (b, i) { b.classList.toggle("on", P > .6 + i * .014); });
      d.capA.style.opacity = (1 - sm(P, .56, .61)).toFixed(3); d.capB.style.opacity = sm(P, .66, .72).toFixed(3);
    });
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  addEventListener("scroll", req, { passive: true }); addEventListener("resize", req); req();
  new MutationObserver(req).observe(document.body, { attributes: true, attributeFilter: ["class"] });
})();
