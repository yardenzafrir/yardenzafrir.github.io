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
    // <em> = glowing words; <strong> = the spotlight: once it lights, the rest of the sentence dims
    p.innerHTML = p.innerHTML.replace(/<(em|strong)>(.*?)<\/\1>|(\S+)/g, function (m, tag, hot, w) {
      var cls = tag === "strong" ? "hot spot" : "hot";
      return (hot ? hot.split(/\s+/).map(function (x) { return '<span class="' + cls + '">' + x + "</span>"; }).join(" ") : "<span>" + w + "</span>");
    });
    out = $$("span", p);
    if (reduce) out.forEach(function (s) { s.classList.add("on"); });
    return { box: box, spans: out, spot: $$("span.spot", p) };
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

  var media = $$(".pres-media", pres), ticking = false;
  function frame() {
    ticking = false;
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
      var n = Math.round(p * w.spans.length);
      w.spans.forEach(function (s, i) { s.classList.toggle("on", i < n); });
      if (w.spot.length) w.box.classList.toggle("is-spot", w.spot.every(function (s) { return s.classList.contains("on"); }));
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
