/* Projects: on phones the theme toggle sits inside the nav, as on the other pages.
   The cards themselves are plain links; the icon and name morph into the case study (home.css). */
(function () {
  "use strict";
  var themeBtn = document.querySelector(".theme-toggle"), nav = document.querySelector(".topnav"), mqPhone = window.matchMedia("(max-width: 640px)");
  function placeTheme() {
    if (mqPhone.matches) { nav.insertBefore(themeBtn, nav.firstChild); themeBtn.classList.add("in-nav"); }
    else { document.body.insertBefore(themeBtn, nav); themeBtn.classList.remove("in-nav"); }
  }
  if (themeBtn && nav) { placeTheme(); mqPhone.addEventListener ? mqPhone.addEventListener("change", placeTheme) : mqPhone.addListener(placeTheme); }
})();

/* HD10M card: on hover, the case study's "HD10M, now available." scene plays by itself, from its midpoint to the end.
   It is the same scene, driven by time instead of scroll: the camera keeps turning while it tilts 43° and moves and
   shrinks into exactly where the camera sits in the photo (lens on lens), then the photo fades in around it.
   Phases (P), as in the case study: .00–.74 the turn, tilt, move and shrink; .74–.86 the photo fades in. */
(function () {
  var box = document.querySelector("[data-pj-spin]");
  if (!box || !matchMedia("(hover: hover)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var card = box.closest(".pj-story"), cv = box.querySelector("canvas"), ctx = cv.getContext("2d"), frameBox = box.querySelector(".pj-spin__frame");
  var base = box.getAttribute("data-pj-spin"), N = +box.getAttribute("data-frames") || 48;
  var FW = 1000, FH = 453, R = FW / 1000;     // frames are keyed at full size: the camera ends big, so smaller looks soft
  var LF = { x: 298 * R, y: 212 * R }, LP = { x: 465, y: 640 }, K = 1.42 / R, TILT = 43 * Math.PI / 180, END = 4;
  var P0 = .37, P1 = .74, DUR = 1100;
  var T0 = clamp(.37 / .74);         // start halfway through the turn; stop where the camera comes to rest (no photo)
  var frames = [], started = false, playing = false, t0 = 0, raf = 0, P = P0, PF = P0;   // P drives the move, PF the turn frames
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function inout(v) { return v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
  function key(im) {
    var c = document.createElement("canvas"); c.width = FW; c.height = FH;
    var x = c.getContext("2d"); x.drawImage(im, 0, 0, FW, FH);
    var d = x.getImageData(0, 0, FW, FH), p = d.data;
    for (var i = 0; i < p.length; i += 4) {
      var m = Math.max(p[i], p[i + 1], p[i + 2]);
      p[i + 3] = m <= 3 ? 0 : m >= 12 ? 255 : Math.round((m - 3) / 9 * 255);   // the backdrop is pure black; the camera's dark plastic is ~20-45, keep it solid
    }
    x.putImageData(d, 0, 0); return c;
  }
  function draw() {
    var dpr = Math.min(2, window.devicePixelRatio || 1), sw = box.clientWidth, sh = box.clientHeight;
    if (cv.width !== Math.round(sw * dpr) || cv.height !== Math.round(sh * dpr)) { cv.width = Math.round(sw * dpr); cv.height = Math.round(sh * dpr); }
    var turn = clamp(P / .74), f = Math.round(clamp(PF / .74) * (N + END)) % N, im = frames[f];
    for (var k = 1; k < N && !im; k++) im = frames[(f - k + N) % N];
    var W = cv.width, H = cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    if (!im) return;
    // On the card the camera grows instead of shrinking: it starts at half size and enlarges as it turns and tilts,
    // coming to rest big, lens on the right of the card at 66% across and 42% down, its body running off the edges.
    var u = clamp((turn - T0) / (1 - T0));
    var ts = 1.32 * W / FW, s0 = ts * .5;
    var tx = W * .477, ty = H * .42, sx0 = W * .40, sy0 = H * .40;
    var sc = s0 + (ts - s0) * u, lx = sx0 + (tx - sx0) * u, ly = sy0 + (ty - sy0) * u, ang = TILT * inout(turn);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.translate(lx, ly); ctx.rotate(ang); ctx.scale(sc, sc);
    ctx.drawImage(im, -LF.x, -LF.y, FW, FH);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  var firstF = Math.round(clamp(P0 / .74) * (N + END)) % N;
  function load() {
    if (started) return; started = true;
    for (var i = 0; i < N; i++) (function (i) {
      var im = new Image(); im.decoding = "async";
      im.onload = function () { frames[i] = key(im); if (i === firstF) { card.classList.add("has-spin"); draw(); } };
      im.src = base + pad(i + 1) + ".jpg";
    })(i);
  }
  function tick(now) {
    if (!playing) return;
    if (!t0) t0 = now;
    // The turn frames step at an even pace and finish at 70% of the run, while they're still quick; the last stretch
    // is only the grow, tilt and glide, which are continuous, so the landing has no visible frame steps.
    var v = Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - v, 3);
    P = P0 + (P1 - P0) * e; PF = P0 + (P1 - P0) * Math.min(1, v / .7); draw();
    if (v < 1) raf = requestAnimationFrame(tick); else playing = false;   // hold where it comes to rest
  }
  function start() { load(); cancelAnimationFrame(raf); P = PF = P0; draw(); playing = true; t0 = 0; raf = requestAnimationFrame(tick); }
  function stop() { playing = false; cancelAnimationFrame(raf); setTimeout(function () { if (!playing) { P = PF = P0; draw(); } }, 350); }
  card.addEventListener("mouseenter", start); card.addEventListener("mouseleave", stop);
  card.addEventListener("focus", start); card.addEventListener("blur", stop);
  addEventListener("load", function () { setTimeout(load, 1500); });
})();
