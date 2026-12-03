/* Archive: the conversation plays like Messages. Yarden's intro types itself out; each quick reply
   asks the next question and Yarden answers. "Show all", the chapters and archive.html#ch-<name>
   open the conversation up to that point. Without JavaScript every message is simply shown. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var cfg = window.SITE_CONFIG || {};
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---------- Theme toggle sits inside the nav on phones (same as the other pages) ---------- */
  var themeBtn = $(".theme-toggle"), nav = $(".topnav"), mqPhone = window.matchMedia("(max-width: 640px)");
  function placeTheme() {
    if (mqPhone.matches) { nav.insertBefore(themeBtn, nav.firstChild); themeBtn.classList.add("in-nav"); }
    else { document.body.insertBefore(themeBtn, nav); themeBtn.classList.remove("in-nav"); }
  }
  if (themeBtn && nav) { placeTheme(); mqPhone.addEventListener ? mqPhone.addEventListener("change", placeTheme) : mqPhone.addListener(placeTheme); }

  /* ---------- Clock in the timestamp ---------- */
  var now = $(".ms-now");
  function tick() { now.textContent = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date()); }
  tick(); setInterval(tick, 30000);

  /* ---------- Conversation ---------- */
  var log = $(".ms-log"), turns = $$(".ms-turn"), typing = $(".ms-typing"), delivered = $(".ms-delivered"), chips = $(".ms-chips");
  var shown = -1, timers = [], busy = false;
  turns.forEach(function (t) { t.hidden = true; });

  function toBottom() { log.scrollTop = log.scrollHeight; }
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function stop() { timers.forEach(clearTimeout); timers = []; typing.hidden = true; busy = false; }
  function pop(m) {
    m.hidden = false;
    if (!reduce) { m.classList.toggle("is-new", false); void m.offsetWidth; m.classList.add("is-new"); }
  }
  function markSent(me) { me.after(delivered); delivered.hidden = false; }
  function msgsOf(turn) { return $$(":scope > .ms-msg", turn); }

  // Show one turn: the question at once, then each answer after a moment of typing
  function play(i) {
    var turn = turns[i], msgs = msgsOf(turn), k = 0;
    shown = i; turn.hidden = false; busy = true; renderChips();
    msgs.forEach(function (m) { m.hidden = true; });
    if (msgs[0] && msgs[0].classList.contains("ms-msg--me")) { pop(msgs[0]); markSent(msgs[0]); k = 1; toBottom(); }
    (function next() {
      if (k >= msgs.length) { typing.hidden = true; busy = false; renderChips(); return; }
      var m = msgs[k++];
      if (reduce) { pop(m); toBottom(); next(); return; }
      turn.appendChild(typing); typing.hidden = false; toBottom();
      var len = (m.textContent || "").length;
      later(function () { typing.hidden = true; pop(m); toBottom(); later(next, 260); }, 520 + Math.min(len * 9, 900));
    })();
  }
  // Open everything up to turn i at once
  function openTo(i) {
    stop();
    for (var j = 0; j <= i; j++) {
      turns[j].hidden = false;
      msgsOf(turns[j]).forEach(function (m) { m.hidden = false; m.classList.toggle("is-new", false); });
    }
    if (i > shown) shown = i;
    var open = $$(".ms-msg--me").filter(function (m) { return !m.closest("[hidden]"); });
    if (open.length) markSent(open[open.length - 1]);
    renderChips();
  }
  function showRest() {
    var first = turns[Math.min(shown + 1, turns.length - 1)];
    openTo(turns.length - 1);
    log.scrollTop = first.offsetTop - log.offsetTop - 8;
  }

  function chip(label, quiet, onClick) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "ms-chip" + (quiet ? " ms-chip--quiet" : ""); b.textContent = label;
    b.addEventListener("click", onClick); chips.appendChild(b);
  }
  function renderChips() {
    chips.textContent = "";
    if (busy || shown >= turns.length - 1) return;
    chip(turns[shown + 1].dataset.q, false, function () { play(shown + 1); });
    if (shown < turns.length - 2) chip("Show me everything", true, showRest);
  }

  // Keep a chapter at the top of the chat while the pictures above it are still loading (they change its position),
  // until the visitor scrolls themselves. The browser's own #ch- jump is undone too: it scrolled the window frame.
  var pinned = null;
  function pin() {
    if (!pinned) return;
    var win = $(".ms-window");
    if (win) win.scrollTop = 0;
    log.style.scrollBehavior = "auto";
    log.scrollTop = pinned.offsetTop - log.offsetTop - 12;
    log.style.scrollBehavior = "";
  }
  function unpin() { pinned = null; }
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (t) { log.addEventListener(t, unpin, { passive: true }); });
  $$("img", log).forEach(function (img) { if (!img.complete) img.addEventListener("load", pin); });
  window.addEventListener("load", function () { pin(); setTimeout(unpin, 1500); });

  function goTo(id) {
    var target = document.getElementById(id);
    if (!target) return;
    openTo(turns.indexOf(target.closest(".ms-turn")));
    if (window.matchMedia("(max-width: 860px)").matches) $(".ms-chat").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    pinned = target; pin();
    target.classList.toggle("is-flash", false); void target.offsetWidth; target.classList.add("is-flash");
  }
  $$(".ms-chapter").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); goTo(a.dataset.chapter); history.replaceState(null, "", "#" + a.dataset.chapter); });
  });
  $(".ms-showall").addEventListener("click", showRest);

  // Start: straight to a chapter from the address, or let Yarden say hello
  var start = location.hash.match(/^#(ch-[a-z]+)$/);
  if (start && document.getElementById(start[1])) goTo(start[1]);
  else later(function () { play(0); }, reduce ? 0 : 450);

  /* ---------- Reply: becomes an email to Yarden ---------- */
  var form = $(".ms-compose"), input = $("#ms-input"), send = $("button", form);
  input.addEventListener("input", function () { send.disabled = !input.value.trim(); });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    var turn = document.createElement("div"), me = document.createElement("div"), b = document.createElement("p");
    turn.className = "ms-turn"; me.className = "ms-msg ms-msg--me"; b.className = "ms-bubble"; b.textContent = text;
    me.appendChild(b); turn.appendChild(me); log.appendChild(turn);
    pop(me); markSent(me); toBottom();
    input.value = ""; send.disabled = true;
    if (window.showToast) window.showToast("Opening your email app…");
    if (cfg.email) window.location.href = "mailto:" + cfg.email + "?subject=" + encodeURIComponent("Hi Yarden") + "&body=" + encodeURIComponent(text);
  });

  /* ---------- Bigger images ---------- */
  var box = $(".ms-lightbox"), boxImg = $("img", box), opener = null;
  if (box && typeof box.showModal === "function") {
    $$(".ms-img").forEach(function (btn) {
      btn.addEventListener("click", function () {
        opener = btn; boxImg.src = btn.dataset.full; boxImg.alt = btn.getAttribute("aria-label").replace(/: view larger$/, "");
        box.showModal();
      });
    });
    $(".ms-lightbox-close").addEventListener("click", function () { box.close(); });
    box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
    box.addEventListener("close", function () { if (opener) opener.focus(); });
  } else {
    $$(".ms-img").forEach(function (btn) { btn.addEventListener("click", function () { window.open(btn.dataset.full, "_blank", "noopener"); }); });
  }
})();
