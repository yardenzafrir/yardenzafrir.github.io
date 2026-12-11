(function () {
  "use strict";
  var cfg = window.SITE_CONFIG || {};
  var grid = document.getElementById("grid");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (/[?&]still/.test(location.search)) document.documentElement.classList.add("still");
  var IMG = "https://framerusercontent.com/images/";
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function toast(m) { if (window.showToast) window.showToast(m); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* Arrow-key roving focus for a tablist */
  function roving(list, onSelect) {
    var tabs = $$("[role=tab]", list);
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(i); });
      t.addEventListener("keydown", function (e) {
        var k = e.key, n = null;
        if (k === "ArrowRight" || k === "ArrowDown") n = (i + 1) % tabs.length;
        if (k === "ArrowLeft" || k === "ArrowUp") n = (i - 1 + tabs.length) % tabs.length;
        if (k === "Home") n = 0; if (k === "End") n = tabs.length - 1;
        if (n !== null) { e.preventDefault(); select(n); tabs[n].focus(); }
      });
    });
    function select(i) {
      tabs.forEach(function (t, j) { t.setAttribute("aria-selected", j === i); t.tabIndex = j === i ? 0 : -1; t.classList.toggle("is-active", j === i); });
      onSelect(tabs[i], i);
    }
  }

  /* ---------- Layout restore (edit layout) ---------- */
  var DEFAULT_ORDER = $$(".tile", grid).map(function (t) { return t.dataset.id; });
  function applyOrder(order) {
    order.forEach(function (id) { var el = $('[data-id="' + id + '"]', grid); if (el) grid.appendChild(el); });
    DEFAULT_ORDER.forEach(function (id) { if (order.indexOf(id) < 0) grid.appendChild($('[data-id="' + id + '"]', grid)); });
  }
  try { var saved = JSON.parse(store("yz-layout-v20") || "null"); if (Array.isArray(saved)) applyOrder(saved); } catch (e) {}
  $$(".tile", grid).forEach(function (t, i) { t.style.setProperty("--i", i); });

  /* ---------- Theme toggle sits inside the nav on phones ---------- */
  var themeBtn = $(".theme-toggle"), nav = $(".topnav"), mqPhone = window.matchMedia("(max-width: 640px)");
  function placeTheme() {
    if (mqPhone.matches) { nav.insertBefore(themeBtn, nav.firstChild); themeBtn.classList.add("in-nav"); }
    else { document.body.insertBefore(themeBtn, nav); themeBtn.classList.remove("in-nav"); }
  }
  placeTheme(); mqPhone.addEventListener ? mqPhone.addEventListener("change", placeTheme) : mqPhone.addListener(placeTheme);

  /* ---------- Placeholder links ---------- */
  $$("[data-placeholder-link]").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); toast("Coming soon"); });
  });

  /* ---------- 2. Avatar: Siri swaps the drawing for Yarden's photo ---------- */
  (function () {
    var tile = $(".tile--avatar"), drawing = $(".avatar-pixel", tile);   // starts on the photo; Siri swaps in the drawing and back
    var button = $(".siri-button", tile), label = $(".siri-label", tile), bar = $(".siri-bar", tile);
    var text = $(".siri-text", tile), status = $("#avatar-status");

    var LOOKS = {
      photo: { prompt: "Show Yarden", done: "Siri showed Yarden’s photo.", button: "Ask Siri to show the pixel portrait again", label: "Show pixel art" },
      pixel: { prompt: "Show the pixel portrait", done: "Back to the pixel portrait of Yarden.", button: "Ask Siri to show Yarden", label: "Show Yarden" }
    };
    function wait(ms) { return new Promise(function (r) { setTimeout(r, reduce ? Math.min(ms, 200) : ms); }); }

    // Sounds, made with the browser's synthesiser (only after the button press allows audio)
    var actx = null;
    function audio() {
      if (!actx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; actx = new C(); }
      if (actx.state === "suspended") actx.resume();
      return actx;
    }
    function tones(notes, vol) {
      var ctx = audio(); if (!ctx) return;
      var out = ctx.createGain(); out.gain.value = vol; out.connect(ctx.destination);
      notes.forEach(function (n) {
        var t = ctx.currentTime + n[1], o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        o.connect(g).connect(out); o.start(t); o.stop(t + 0.55);
      });
    }
    var noise = null;
    function tick(deep) {
      if (!actx) return;
      if (!noise) {
        noise = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.015), actx.sampleRate);
        var d = noise.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      }
      var s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
      s.buffer = noise; f.type = "bandpass"; f.frequency.value = (deep ? 1500 : 2600) * (0.9 + Math.random() * 0.2); f.Q.value = 1.4;
      g.gain.value = deep ? 0.22 : 0.16; s.connect(f).connect(g).connect(actx.destination); s.start();
    }
    // Wake sound (original): two soft voices glide up a fifth and bloom into a warm chord, with a faint airy shimmer
    function chime() {
      var ctx = audio(); if (!ctx) return;
      var t = ctx.currentTime + 0.01, out = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(4200, t + 0.28); lp.Q.value = 0.6;
      out.gain.value = 0.15; lp.connect(out).connect(ctx.destination);
      [[392, 587.33, 0], [493.88, 739.99, 0.03]].forEach(function (v) {        // G4→D5 and B4→F#5
        var o = ctx.createOscillator(), g = ctx.createGain(), s = t + v[2];
        o.type = "sine"; o.frequency.setValueAtTime(v[0], s); o.frequency.exponentialRampToValueAtTime(v[1], s + 0.22);
        g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.8, s + 0.09); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.75);
        o.connect(g).connect(lp); o.start(s); o.stop(s + 0.8);
      });
      var n = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate), d = n.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
      var ns = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
      ns.buffer = n; bp.type = "bandpass"; bp.Q.value = 3; bp.frequency.setValueAtTime(2500, t); bp.frequency.exponentialRampToValueAtTime(6500, t + 0.45);
      ng.gain.value = 0.05; ns.connect(bp).connect(ng).connect(ctx.destination); ns.start(t);
    }
    function sparkle() { tones([[1046.5, 0], [1318.5, 0.08], [1568, 0.16]], 0.08); }

    function settle(next) {
      var look = LOOKS[next];
      tile.dataset.look = next;
      try { sessionStorage.setItem("yz-look", next); } catch (e) {}   // the About portrait shows the same look
      button.setAttribute("aria-label", look.button);
      button.setAttribute("aria-pressed", String(next === "photo"));
      label.textContent = look.label;
      // Screen readers hear about the picture that's showing
      drawing.alt = next === "photo" ? "" : "Pixel-art portrait of Yarden";
      $(".avatar-photo", tile).alt = next === "photo" ? "Photo of Yarden" : "";
      if (window.yzSetAvatars) window.yzSetAvatars(next);   // the map pin, contact card and the rest follow
    }

    settle(tile.dataset.look);   // labels match the look the page opened on (pixel art when coming back from About with it showing)

    // Pause the logo while off screen; the first time the tile is seen, slide the label out as a hint
    var hinted = false;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        var e = en[0];
        tile.classList.toggle("is-away", !e.isIntersecting);
        if (e.intersectionRatio >= 0.6 && !hinted && !tile.classList.contains("was-used")) {
          hinted = true;
          setTimeout(function () { tile.classList.add("is-hinting"); }, 1500);
          setTimeout(function () { tile.classList.remove("is-hinting"); }, 4500);
        }
      }, { threshold: [0, 0.6] }).observe(tile);
    }

    function type(words) {
      bar.classList.add("has-text");
      if (reduce) { text.textContent = words; return Promise.resolve(); }
      text.textContent = "";
      var i = 0;
      return new Promise(function (done) {
        (function step() {
          if (i >= words.length) return done();
          var ch = words[i++]; text.textContent += ch; tick(ch === " ");
          setTimeout(step, 45 + Math.random() * 55 + (ch === " " ? 50 : 0));
        })();
      });
    }

    var busy = false;
    button.addEventListener("click", function () {
      if (busy) return;
      busy = true;
      tile.classList.add("was-used");
      tile.classList.remove("is-hinting");
      var next = tile.dataset.look === "photo" ? "pixel" : "photo", look = LOOKS[next];
      status.textContent = "";
      // 1. Siri wakes: chime, glow round the edge, the bar slides up
      chime();
      tile.classList.add("is-busy", "to-" + next, "is-asking");
      wait(600)
        // 2. The request is typed, then sent
        .then(function () { return type(look.prompt); })
        .then(function () { return wait(400); })
        .then(function () { bar.classList.add("is-sent"); tick(true); return wait(220); })
        // 3. The bar slides away and the picture shimmers while Siri thinks
        .then(function () { tile.classList.remove("is-asking"); tile.classList.add("is-making"); return wait(1600); })
        // 4. The new look fades in
        .then(function () { settle(next); tile.classList.remove("is-making"); if (next === "photo") sparkle(); return wait(900); })
        // 5. Siri goes away; the button comes back offering the other direction
        .then(function () {
          tile.classList.remove("is-busy", "to-" + next);
          bar.classList.remove("has-text", "is-sent");
          text.textContent = "";
          status.textContent = look.done;
          busy = false;
        });
    });
  })();

  /* ---------- 3. Office hours ---------- */
  // Calendar "Up Next" widget. Pressing the open slot (or anywhere else on the tile) opens a
  // picker of the next three working days (Sunday to Thursday). Each day is an email link;
  // picking one shows a tick ("requested") for a moment, then opens the email.
  (function () {
    var tile = $(".tile--office"), tz = "Asia/Jerusalem", now = new Date();
    function part(d, o) { return new Intl.DateTimeFormat("en-GB", Object.assign({ timeZone: tz }, o)).format(d); }
    $("[data-cal-day]", tile).textContent = part(now, { weekday: "long" });
    var date = $("[data-cal-date]", tile); date.textContent = part(now, { day: "numeric" }); date.hidden = false;

    var slot = $(".ch-event--open", tile), button = $(".ch-slot", slot), title = $(".ch-title", slot);
    var status = $(".ch-status", slot), days = $(".ch-days", slot), announcer = $("[aria-live]", tile);
    var email = cfg.email || "";

    var d = new Date(now), n = 0;
    while (n < 3) {
      d = new Date(d.getTime() + 864e5);
      var wd = part(d, { weekday: "short" });
      if (wd === "Fri" || wd === "Sat") continue;   // Israeli work week
      n++;
      (function (day) {
        var long = part(day, { weekday: "long", day: "numeric", month: "long" });
        var subj = encodeURIComponent("Video chat: " + long + " (via your website)");
        var body = encodeURIComponent("Hi Yarden,\n\nI'd like the open slot on " + long + ". Here's what I'm working on:\n\n");
        var a = document.createElement("a");
        a.className = "ch-day";
        a.href = "mailto:" + email + "?subject=" + subj + "&body=" + body;
        a.setAttribute("aria-label", "Email Yarden to book " + long);
        a.innerHTML = '<span class="ch-day-name">' + part(day, { weekday: "short" }) + '</span><span class="ch-day-num">' + part(day, { day: "numeric" }) + "</span>";
        a.addEventListener("click", function (e) { e.preventDefault(); request(day, a.href); });
        days.firstElementChild.appendChild(a);
      })(d);
    }

    function setOpen(open) {
      slot.classList.toggle("is-open", open);
      tile.classList.toggle("is-picking", open);
      button.setAttribute("aria-expanded", String(open));
      days.inert = !open;
    }
    function isOpen() { return slot.classList.contains("is-open"); }
    function request(day, href) {
      setOpen(false);
      slot.classList.add("is-sent");
      title.textContent = part(day, { weekday: "short", day: "numeric" }) + " requested";
      status.textContent = "Yarden will reply by email";
      announcer.textContent = title.textContent + ". Your email app will open to send the request.";
      button.focus();
      setTimeout(function () { window.location.href = href; }, reduce ? 0 : 700);
    }
    button.addEventListener("click", function () { setOpen(!isOpen()); });
    // The rest of the tile works as a big button too
    tile.addEventListener("click", function (e) { if (!e.target.closest("a, button")) setOpen(!isOpen()); });
    tile.addEventListener("keydown", function (e) { if (e.key === "Escape" && isOpen()) { setOpen(false); button.focus(); } });
    document.addEventListener("click", function (e) { if (isOpen() && !tile.contains(e.target)) setOpen(false); });
  })();

  /* ---------- 4. Where to find me (app switcher) ---------- */
  (function () {
    var LI = cfg.linkedin || "https://www.linkedin.com/in/yardenzafrir";
    var LI_ICON = '<svg class="sw-fav" aria-hidden="true"><use href="#i-linkedin"/></svg>';
    // LinkedIn posts (they used to live in the Mail tile's inbox)
    var posts = [
      ["The business layer of UX design", "https://www.linkedin.com/posts/yardenzafrir_%D7%94%D7%A8%D7%95%D7%91%D7%93-%D7%94%D7%A2%D7%A1%D7%A7%D7%99-%D7%91%D7%A2%D7%99%D7%A6%D7%95%D7%91-ux-%D7%99%D7%90-%D7%90%D7%9C%D7%9C%D7%94-%D7%9B%D7%9E%D7%94-%D7%98%D7%95%D7%91-activity-7292942126911311873-oMV-"],
      ["What a failed interview taught me about edge cases", "https://www.linkedin.com/posts/yardenzafrir_%D7%90%D7%99%D7%9A-%D7%A8%D7%90%D7%99%D7%95%D7%9F-%D7%A9%D7%A0%D7%9B%D7%A9%D7%9C-%D7%9C%D7%99%D7%9E%D7%93-%D7%90%D7%95%D7%AA%D7%99-%D7%A2%D7%9C-%D7%9E%D7%A7%D7%A8%D7%99-%D7%A7%D7%A6%D7%94-activity-7295032964583743489-At-u"],
      ["How UX can save lives off-screen", "https://www.linkedin.com/posts/yardenzafrir_%D7%90%D7%99%D7%9A-%D7%97%D7%95%D7%95%D7%99%D7%99%D7%AA-%D7%9E%D7%A9%D7%AA%D7%9E%D7%A9-%D7%99%D7%9B%D7%95%D7%9C%D7%94-%D7%9C%D7%94%D7%A6%D7%99%D7%9C-%D7%97%D7%99%D7%99%D7%9D-%D7%9E%D7%97%D7%95%D7%A5-%D7%9C%D7%9E%D7%A1%D7%9A-activity-7102213038417620992-zai0"],
      ["Getting industry-ready right after a design course", "https://www.linkedin.com/posts/yardenzafrir_%D7%90%D7%99%D7%9A-%D7%9C%D7%94%D7%AA%D7%9B%D7%95%D7%A0%D7%9F-%D7%9C%D7%AA%D7%A2%D7%A9%D7%99%D7%99%D7%94-%D7%99%D7%A9%D7%A8-%D7%90%D7%97%D7%A8%D7%99-%D7%A7%D7%95%D7%A8%D7%A1-%D7%A2%D7%99%D7%A6%D7%95%D7%91-activity-7396150683630112768-XgDd"]
    ].map(function (p) { return { icon: LI_ICON, t: p[0], u: "linkedin.com/posts/yardenzafrir", h: p[1] }; });
    var APPS = {
      linkedin: { name: "LinkedIn", icon: '<svg class="appicon"><use href="#i-linkedin"/></svg>', cards: posts.concat([
        { icon: LI_ICON, t: "Yarden Zafrir · Senior Product Designer", u: "linkedin.com/in/yardenzafrir", h: LI }]) },
      dia: { name: "Dia", icon: '<img src="assets/apps/dia.png" alt="">', cards: [
        { icon: '<img class="sw-fav" src="assets/apps/photopea.png" alt="">', t: "Photopea: free online photo editor", u: "photopea.com", h: "https://www.photopea.com/" },
        { icon: '<img class="sw-fav" src="assets/apps/mobbin.png" alt="">', t: "Mobbin: real-world UI patterns", u: "mobbin.com", h: "https://mobbin.com/" },
        { icon: '<img class="sw-fav" src="assets/apps/excalidraw.png" alt="">', t: "Excalidraw: whiteboard sketches", u: "excalidraw.com", h: "https://excalidraw.com/" }] },
      files: { name: "Files", icon: '<svg class="appicon"><use href="#i-files"/></svg>', cards: [
        { icon: '<svg class="sw-fav" aria-hidden="true"><use href="#i-pdf"/></svg>', t: "Yarden Zafrir – CV.pdf", u: "PDF document · opens in a new tab", h: cfg.cv || "about" },
        { icon: '<svg class="sw-fav" aria-hidden="true"><use href="#i-folder"/></svg>', t: "Case studies", u: "5 items · product & design work", h: "projects" },
        { icon: '<svg class="sw-fav" aria-hidden="true"><use href="#i-folder"/></svg>', t: "Design portfolio", u: "yardenzafrir.net", h: "https://yardenzafrir.net/" }] }
    };
    // Finder: the sidebar picks an app, the list shows its items (name and where it lives)
    var tile = $(".tile--switcher"), rows = $(".fd-rows", tile), side = $(".fd-apps", tile);
    var title = $(".fd-title", tile), count = $(".fd-count", tile);
    function show(key, animate) {
      var a = APPS[key];
      rows.innerHTML = a.cards.map(function (c, k) {
        var ext = /^https?:/.test(c.h), tag = c.h ? "a" : "div";
        return "<" + tag + ' class="fd-row" style="--k:' + k + '"' + (c.h ? ' href="' + esc(c.h) + '"' : "") + (ext ? ' target="_blank" rel="noopener"' : "") + ">" +
          '<span class="fd-name">' + c.icon + '<span class="fd-text" dir="auto">' + esc(c.t) + "</span></span>" +
          '<span class="fd-where">' + esc(c.u) + "</span></" + tag + ">";
      }).join("");
      rows.classList.toggle("is-in", !!animate && !reduce);
      rows.setAttribute("aria-label", a.name);
      title.textContent = a.name;
      count.textContent = a.cards.length + (a.cards.length === 1 ? " item" : " items");
    }
    roving(side, function (tab) { show(tab.dataset.app, true); });
    show("linkedin", false);
  })();

  /* ---------- 5. Mail ---------- */
  (function () {
    var titles = { inbox: ["Inbox", "8 messages"], kind: ["Kind words", "From people I’ve worked with"], sent: ["Sent", "Your turn"] };
    roving($(".mail-boxes"), function (tab) {
      var box = tab.dataset.box;
      $$(".mail-list .msg").forEach(function (m) { m.hidden = m.dataset.box !== box; });
      $(".mail-title").textContent = titles[box][0]; $(".mail-sub").textContent = titles[box][1];
      $(".mail-list").scrollTop = 0;
    });
    // Kind words and inbox notes: click one to read it in full, click again to fold it
    $$(".msg--kind, .msg--open").forEach(function (m) {
      m.addEventListener("click", function () {
        var open = m.getAttribute("aria-expanded") !== "true";
        m.setAttribute("aria-expanded", String(open));
        if (open) m.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
      });
    });
  })();

  /* ---------- 5b. Spam email: the "go to jail" card ---------- */
  (function () {
    var spam = $(".msg--spam"), dlg = $(".jail");
    if (!spam || !dlg || typeof dlg.showModal !== "function") return;
    spam.addEventListener("click", function () { dlg.showModal(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", function () { spam.focus(); });
  })();

  /* ---------- 6. Freeform career board ---------- */
  (function () {
    var tile = $(".tile--freeform"), vp = $(".ff-viewport", tile), world = $(".ff-world", tile), ink = $(".ff-ink", tile);
    var pct = $(".ff-pct", tile), file = $(".ff-file", tile), shapeMenu = $(".ff-shapes", tile), shapeBtn = $('[data-ff="shape"]', tile);
    var view = { x: 0, y: 0, z: 1 }, history = [], future = [], penOn = false;
    var X0 = 60, YR = 300, DY = 120; // 2022 sits at x=60, each year is 300px wide; DY leaves room for the notes on top
    function yx(y) { return X0 + (y - 2022) * YR; }
    var ROLES = [
      { co: "MOOSH", ic: "M", c: "#7c5cf5", role: "UX/UI Designer", from: 2022.6, to: 2023.3, dates: "2022 – 2023" },
      { co: "IRITA", ic: "I", c: "#3d9cf5", role: "Product Designer", from: 2023.3, to: 2023.75, dates: "2023" },
      { co: "FACTS", ic: "FC", c: "#ff7a45", role: "Lead Product Designer", from: 2023.75, to: 2025.2, dates: "2023 – 2025 · led 2 designers" },
      { co: "Paradox Security Systems", ic: "P", c: "#e5484d", role: "Senior Product Designer", from: 2025.2, to: 2026.9, dates: "2025 – now" }
    ];
    var SIDE = [
      { t: "HackerU", s: "UX/UI course · 2022", x: 2022.1 },
      { t: "Technion", s: "Studies · 2024", x: 2024.2 },
      { t: "Hebrew posts", s: "Writing about UX & product", x: 2025.3 }
    ];
    var NOTES = [
      { role: 0, x: 150, c: "#ffe066", r: -3, t: "Designed for everyone from municipalities to consumer brands" },
      { role: 1, x: 340, c: "#b8f0c2", r: 2, t: "Web and mobile products with plenty of complex UX" },
      { role: 2, x: 640, c: "#ffb3c7", r: -2, t: "+210% unique users and beat the retention goal" },
      { role: 2, x: 790, c: "#ffe066", r: 3, t: "Israel Shield 2024 award from Facts Commando" },
      { role: 3, x: 960, c: "#b3dcff", r: -2, t: "Led the new flagship smart camera from 0 to 1" },
      { role: 3, x: 1110, c: "#b8f0c2", r: 2, t: "3 design systems with teams in Israel, Romania and Canada" }
    ];
    var links = [], linkSvg = null;
    // Curved arrows from each note down to its role card; redrawn while a note or card is dragged
    function drawLinks() {
      if (!linkSvg) return;
      linkSvg.innerHTML = '<defs><marker id="ff-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>';
      links.forEach(function (l) {
        if (!l.a.isConnected || !l.b.isConnected) return;
        var ax = l.a.offsetLeft + l.a.offsetWidth / 2, ay = l.a.offsetTop + l.a.offsetHeight + 6;
        var bx = Math.max(l.b.offsetLeft + 24, Math.min(l.b.offsetLeft + l.b.offsetWidth - 24, ax + (l.b.offsetLeft + l.b.offsetWidth / 2 - ax) * .55));
        var by = l.b.offsetTop - 6;
        if (by - ay < 12) return;   // the note sits on or below the card: no arrow
        var mx = (ax + bx) / 2 + (bx > ax ? -18 : 18), my = (ay + by) / 2;
        var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", "M" + ax.toFixed(1) + " " + ay.toFixed(1) + " Q" + mx.toFixed(1) + " " + my.toFixed(1) + " " + bx.toFixed(1) + " " + by.toFixed(1));
        path.setAttribute("marker-end", "url(#ff-head)");
        linkSvg.appendChild(path);
      });
    }
    function el(cls, x, y, html, fixed) {
      var d = document.createElement("div"); d.className = "ff-el " + cls; d.style.left = x + "px"; d.style.top = y + "px";
      d.innerHTML = html; if (fixed) d.dataset.fixed = "1"; world.appendChild(d); return d;
    }
    function build() {
      world.innerHTML = ""; ink.innerHTML = ""; history = []; future = []; links = [];
      linkSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); linkSvg.setAttribute("class", "ff-links"); linkSvg.setAttribute("aria-hidden", "true");
      world.appendChild(linkSvg);
      el("ff-label", yx(2022), 26 + DY, "Design · 2022 – now", true);
      var cards = ROLES.map(function (r, i) {
        el("ff-bar-role", yx(r.from), 190 + DY, r.role, true).style.cssText += ";width:" + (yx(r.to) - yx(r.from) - 6) + "px;background:" + r.c;
        return el("ff-card", yx(r.from), 50 + DY + (i % 2) * 14, '<div class="co"><i style="background:' + r.c + '">' + r.ic + "</i><span><b>" + r.role + "</b>" + r.co + "</span></div>" + r.dates);
      });
      NOTES.forEach(function (n, i) {
        var st = el("ff-sticky ff-sticky--note", n.x, 12 + (i % 2) * 8, '<span class="grip"></span><span contenteditable="true" spellcheck="false">' + n.t + "</span>");
        st.style.background = n.c; st.style.transform = "rotate(" + n.r + "deg)";
        links.push({ a: st, b: cards[n.role] });
      });
      el("ff-axis", yx(2022) - 20, 250 + DY, "", true).style.width = (yx(2027) - yx(2022) + 40) + "px";
      for (var y = 2022; y <= 2026; y++) el("ff-year", yx(y), 262 + DY, String(y), true);
      el("ff-label", yx(2022), 300 + DY, "On the side", true);
      SIDE.forEach(function (s) { el("ff-card", yx(s.x), 322 + DY, "<div class='co'><span><b>" + s.t + "</b>" + s.s + "</span></div>"); });
      var st = el("ff-sticky", yx(2026) + 10, 330 + DY, '<span class="grip"></span><span contenteditable="true" spellcheck="false">Next up: product management 🚀</span>');
      st.style.transform = "rotate(3deg)";
      drawLinks();
      home();
    }
    function apply() {
      world.style.transform = "translate(" + view.x + "px," + view.y + "px) scale(" + view.z + ")";
      ink.style.transform = world.style.transform; ink.style.transformOrigin = "0 0";
      pct.textContent = Math.round(view.z * 100) + "%";
    }
    function fit() {
      var w = vp.clientWidth || 600, h = vp.clientHeight || 240, bw = yx(2027) + 40, bh = 440 + DY;
      view.z = Math.max(.3, Math.min(1, Math.min(w / bw, h / bh)));
      view.x = (w - bw * view.z) / 2; view.y = Math.max(0, (h - bh * view.z) / 2);
      apply();
    }
    function home() {
      var h = vp.clientHeight || 240;
      // start with the notes, role cards and role bars in view
      view.z = Math.max(.55, Math.min(1, h / (300 + DY))); view.x = 0; view.y = -4 * view.z;
      apply();
    }
    function zoomBy(f, cx, cy) {
      var nz = Math.max(.25, Math.min(2.5, view.z * f));
      cx = cx == null ? vp.clientWidth / 2 : cx; cy = cy == null ? vp.clientHeight / 2 : cy;
      view.x = cx - (cx - view.x) * (nz / view.z); view.y = cy - (cy - view.y) * (nz / view.z); view.z = nz; apply();
    }
    function toWorld(cx, cy) { var r = vp.getBoundingClientRect(); return { x: (cx - r.left - view.x) / view.z, y: (cy - r.top - view.y) / view.z }; }
    function centre() { var r = vp.getBoundingClientRect(); return toWorld(r.left + r.width / 2, r.top + r.height / 2); }
    function record(node) { history.push(node); future = []; }

    // Pan, drag and draw
    var drag = null;
    vp.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      var item = e.target.closest(".ff-el");
      if (penOn) {
        var p = toWorld(e.clientX, e.clientY), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", "M" + p.x + " " + p.y); ink.appendChild(path);
        drag = { mode: "pen", path: path, d: "M" + p.x + " " + p.y };
      } else if (item && !item.dataset.fixed) {
        if (e.target.closest("[contenteditable]") && !e.target.classList.contains("grip")) return;
        drag = { mode: "move", el: item, sx: e.clientX, sy: e.clientY, ox: parseFloat(item.style.left), oy: parseFloat(item.style.top) };
      } else {
        drag = { mode: "pan", sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y }; vp.classList.add("is-panning");
      }
      vp.setPointerCapture(e.pointerId); e.preventDefault();
    });
    vp.addEventListener("pointermove", function (e) {
      if (!drag) return;
      if (drag.mode === "pan") { view.x = drag.ox + e.clientX - drag.sx; view.y = drag.oy + e.clientY - drag.sy; apply(); }
      else if (drag.mode === "move") { drag.el.style.left = drag.ox + (e.clientX - drag.sx) / view.z + "px"; drag.el.style.top = drag.oy + (e.clientY - drag.sy) / view.z + "px"; drawLinks(); }
      else { var p = toWorld(e.clientX, e.clientY); drag.d += " L" + p.x.toFixed(1) + " " + p.y.toFixed(1); drag.path.setAttribute("d", drag.d); }
    });
    function end() { if (drag && drag.mode === "pen") record(drag.path); drag = null; vp.classList.remove("is-panning"); }
    vp.addEventListener("pointerup", end); vp.addEventListener("pointercancel", end);
    vp.addEventListener("wheel", function (e) {
      if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault();
      var r = vp.getBoundingClientRect(); zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    vp.addEventListener("keydown", function (e) {
      var s = 40, m = { ArrowLeft: [s, 0], ArrowRight: [-s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key];
      if (m && !e.target.isContentEditable) { e.preventDefault(); view.x += m[0]; view.y += m[1]; apply(); }
    });

    var SHAPES = {
      square: '<rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor"/>', circle: '<circle cx="12" cy="12" r="9" fill="currentColor"/>',
      triangle: '<path d="M12 3l10 18H2z" fill="currentColor"/>', star: '<path d="M12 2l3 6.3 6.9 1-5 4.8 1.2 6.9L12 17.8 5.9 21l1.2-6.9-5-4.8 6.9-1z" fill="currentColor"/>',
      bubble: '<path d="M3 4h18v12H10l-6 5v-5H3z" fill="currentColor"/>'
    };
    var colors = ["#ffe066", "#ffb3c7", "#b8f0c2", "#b3dcff", "#e0c8ff"], ci = 0;
    function add(kind, extra) {
      var c = centre(), x = c.x - 60 + (Math.random() * 40 - 20), y = c.y - 50 + (Math.random() * 30 - 15), n;
      if (kind === "sticky") { n = el("ff-sticky", x, y, '<span class="grip"></span><span contenteditable="true" spellcheck="false">Type here…</span>'); n.style.background = colors[ci++ % colors.length]; n.style.transform = "rotate(" + (Math.random() * 6 - 3).toFixed(1) + "deg)"; }
      if (kind === "text") n = el("ff-text", x, y, '<span contenteditable="true" spellcheck="false">Text</span>');
      if (kind === "shape") n = el("ff-shape", x, y, '<svg viewBox="0 0 24 24">' + SHAPES[extra] + "</svg>");
      if (kind === "photo") n = el("ff-photo", x, y, '<img alt="" src="' + extra + '">');
      record(n);
      var ed = $("[contenteditable]", n); if (ed) { ed.focus(); document.execCommand && document.execCommand("selectAll", false, null); }
    }
    function setPen(on) { penOn = on; vp.classList.toggle("is-pen", on); $('[data-ff="pen"]', tile).setAttribute("aria-pressed", on); }
    function closeShapes() { shapeMenu.hidden = true; shapeBtn.setAttribute("aria-expanded", "false"); }
    tile.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ff],[data-shape]"); if (!b) return;
      if (b.dataset.shape) { add("shape", b.dataset.shape); closeShapes(); return; }
      var a = b.dataset.ff;
      if (a !== "shape") closeShapes();
      if (a === "sticky" || a === "text") add(a);
      else if (a === "shape") { shapeMenu.hidden = !shapeMenu.hidden; shapeBtn.setAttribute("aria-expanded", !shapeMenu.hidden); }
      else if (a === "photo") file.click();
      else if (a === "pen") setPen(!penOn);
      else if (a === "undo") { var n = history.pop(); if (n) { n.remove(); future.push(n); } }
      else if (a === "redo") { var m = future.pop(); if (m) { (m.tagName.toLowerCase() === "path" ? ink : world).appendChild(m); history.push(m); } }
      else if (a === "reset") { setPen(false); build(); }
      else if (a === "zoom-in") zoomBy(1.2); else if (a === "zoom-out") zoomBy(1 / 1.2);
      else if (a === "zoom-reset") { view.z = 1; view.x = 0; view.y = -10; apply(); }
      else if (a === "zoom-fit") fit();
      else if (a === "expand") {
        var on = !grid.classList.contains("is-ff-expanded");
        grid.classList.toggle("is-ff-expanded", on); tile.classList.toggle("is-expanded", on);
        b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", on ? "Collapse the board" : "Expand the board");
        setTimeout(on ? fit : home, 60);
      }
    });
    file.addEventListener("change", function () {
      var f = file.files && file.files[0]; if (!f) return;
      add("photo", URL.createObjectURL(f)); file.value = "";
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeShapes(); if (penOn) setPen(false); } });
    build();
    if (window.ResizeObserver) { var lastW = 0; new ResizeObserver(function () { var w = vp.clientWidth; if (Math.abs(w - lastW) > 20) { lastW = w; home(); } }).observe(vp); }
  })();

  /* ---------- 7. Photo booth ---------- */
  (function () {
    var dlg = $(".booth"), video = $("video", dlg), canvas = $("canvas", dlg), msg = $(".booth-msg", dlg), stage = $(".booth-stage", dlg), snap = $(".booth-snap", dlg), stream = null;
    function stop() { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    function say(t) { msg.textContent = t; msg.hidden = !t; }
    $(".tile--photobooth").addEventListener("click", function () {
      if (grid.classList.contains("is-editing")) return;
      canvas.hidden = true; video.hidden = false; snap.disabled = true; say("Waiting for your camera…");
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say("Your browser can’t open the camera here."); return; }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false }).then(function (s) {
        stream = s; video.srcObject = s; video.play(); say(""); snap.disabled = false;
      }, function () { say("No camera access. That’s fine, you look great anyway."); });
    });
    // Size the stage to the camera's real shape, so there are no empty bars
    video.addEventListener("loadedmetadata", function () {
      if (video.videoWidth && video.videoHeight) stage.style.aspectRatio = video.videoWidth + " / " + video.videoHeight;
    });
    // Filters: shown live on the video, and baked into the snapshot
    var filter = "none";
    $$(".booth-filters button", dlg).forEach(function (b) {
      b.addEventListener("click", function () {
        filter = b.dataset.f;
        $$(".booth-filters button", dlg).forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
        video.style.filter = filter;
        if (!canvas.hidden) redraw();
      });
    });
    var bakes = "filter" in CanvasRenderingContext2D.prototype;
    function redraw() {
      var c = canvas.getContext("2d");
      c.filter = bakes ? filter : "none"; c.drawImage(video.hidden && canvas.dataset.snap ? snapImg : video, 0, 0);
      canvas.style.filter = bakes ? "" : filter; // older Safari: show it through CSS instead
    }
    var snapImg = document.createElement("canvas");
    snap.addEventListener("click", function () {
      if (!stream) return;
      if (!canvas.hidden) { canvas.hidden = true; video.hidden = false; snap.setAttribute("aria-label", "Take photo"); return; }
      canvas.width = snapImg.width = video.videoWidth; canvas.height = snapImg.height = video.videoHeight;
      snapImg.getContext("2d").drawImage(video, 0, 0); // the unfiltered frame, so the filter can still change after the shot
      canvas.dataset.snap = "1"; video.hidden = true; redraw();
      canvas.hidden = false; video.hidden = true; snap.setAttribute("aria-label", "Retake");
      stage.classList.remove("flash"); void stage.offsetWidth; stage.classList.add("flash");
    });
    $(".booth-close", dlg).addEventListener("click", function () { dlg.close ? dlg.close() : dlg.removeAttribute("open"); });
    dlg.addEventListener("close", stop);
  })();

  /* ---------- 8. Photos ---------- */
  // Slideshow like the iOS Photos widget. Each photo can carry its real details:
  //   loc    where it was taken, shown in the 📍 pill        e.g. "Abel Tasman, New Zealand"
  //   date   "YYYY-MM-DD"                                     e.g. "2019-02-25"
  //   device camera or phone                                   e.g. "Apple iPhone 13 Pro"
  //   lens   lens and aperture                                e.g. "Wide Camera — 26 mm f1.5"
  //   mp     megapixels (number)                              e.g. 12
  // PLACEHOLDER: the copies of these photos on the web have no camera data left in them, so these are
  // empty for now. Fill them in (or send the original files and they can be read from them).
  // The ⓘ button only appears for photos that have at least one detail; empty lines are hidden.
  (function () {
    var PHOTOS = [
      { f: "GaKXGJsXXeS95eKpKOGEkTxefOM.jpeg", alt: "Yarden and a companion in front of a fairytale castle", cap: "🏰 Castle day out", loc: "", date: "", device: "", lens: "", mp: null },
      { f: "8T1FMaLau23IyXmfbGOV7XsU.jpeg", alt: "Yarden presenting designs on a large screen in a meeting room", cap: "🖥️ Presenting designs", loc: "", date: "", device: "", lens: "", mp: null },
      { f: "ovGtckwASxkZDMm7pw3QGnc.jpg", alt: "A photo from Yarden’s camera roll", cap: "📷 Camera roll", loc: "", date: "", device: "", lens: "", mp: null },
      { f: "scMyXYHwfMLnxcPeXlfmSIEVI.webp", alt: "A photo from Yarden’s camera roll", cap: "📷 Camera roll", loc: "", date: "", device: "", lens: "", mp: null },
      { f: "mQXEHUtSWAaRmTWYPTYurAlwpTQ.webp", alt: "A photo from Yarden’s camera roll", cap: "📷 Camera roll", loc: "", date: "", device: "", lens: "", mp: null },
      { f: "FeLdyYMleYsPaksvNOagMzGLA.jpg", alt: "A photo from Yarden’s camera roll", cap: "📷 Camera roll", loc: "", date: "", device: "", lens: "", mp: null },
      { f: "cUW7CnlxKeQWTNU7iV0c2xES4I.jpg", alt: "A photo from Yarden’s camera roll", cap: "📷 Camera roll", loc: "", date: "", device: "", lens: "", mp: null }
    ];
    var tile = $(".tile--photos"), slides = $(".ph-slides", tile), dots = $(".ph-dots", tile);
    var infoBtn = $(".ph-info-button", tile), info = $(".ph-info", tile), i = 0, open = false, timer;

    // "2019-02-25" → "Monday 25th February 2019"
    function niceDate(iso) {
      var p = iso.split("-").map(Number), d = new Date(p[0], p[1] - 1, p[2]), n = p[2];
      var suf = (n % 10 === 1 && n !== 11) ? "st" : (n % 10 === 2 && n !== 12) ? "nd" : (n % 10 === 3 && n !== 13) ? "rd" : "th";
      return d.toLocaleDateString("en-GB", { weekday: "long" }) + " " + n + suf + " " + d.toLocaleDateString("en-GB", { month: "long" }) + " " + p[0];
    }

    slides.innerHTML = PHOTOS.map(function (p, k) {
      return '<figure class="ph-slide' + (k ? "" : " is-active") + '"><img ' + (k > 1 ? "data-src" : "src") + '="' + IMG + p.f + '?scale-down-to=1024" alt="' + esc(p.alt) + '" decoding="async">' +
        "<figcaption>" + esc(p.loc ? "📍 " + p.loc : p.cap) + "</figcaption></figure>";
    }).join("");
    dots.innerHTML = PHOTOS.map(function (_, k) { return "<span" + (k ? "" : ' class="is-active"') + "></span>"; }).join("");
    var figs = $$(".ph-slide", tile), dotEls = $$("span", dots);

    function fetchPhoto(fig) { var im = $("img[data-src]", fig); if (im) { im.src = im.dataset.src; im.removeAttribute("data-src"); } }
    function setOpen(v) { open = v; info.hidden = !v; infoBtn.setAttribute("aria-expanded", String(v)); tile.classList.toggle("is-showing-info", v); }
    function fillInfo() {
      var p = PHOTOS[i], lines = {
        ".ph-info-date": p.date && niceDate(p.date), ".ph-info-device": p.device,
        ".ph-info-lens": p.lens, ".ph-info-mp": p.mp && p.mp + " MP"
      };
      Object.keys(lines).forEach(function (sel) { var el = $(sel, info); el.textContent = lines[sel] || ""; el.hidden = !lines[sel]; });
      $(".ph-info-card", info).hidden = !(p.device || p.lens || p.mp);
      var has = !!(p.date || p.device || p.lens || p.mp);
      infoBtn.hidden = !has; tile.classList.toggle("has-info", has);
      if (!has) setOpen(false);
    }
    function show(n) {
      i = (n + PHOTOS.length) % PHOTOS.length;
      fetchPhoto(figs[i]); fetchPhoto(figs[(i + 1) % figs.length]);
      figs.forEach(function (f, k) { f.classList.toggle("is-active", k === i); });
      dotEls.forEach(function (d, k) { d.classList.toggle("is-active", k === i); });
      fillInfo();
    }
    function auto() { clearInterval(timer); if (!reduce) timer = setInterval(function () { if (!open) show(i + 1); }, 4500); }
    show(0); auto();
    $(".ph-next", tile).addEventListener("click", function () { show(i + 1); auto(); });
    infoBtn.addEventListener("click", function () { setOpen(!open); });
    tile.addEventListener("keydown", function (e) { if (e.key === "Escape" && open) { setOpen(false); infoBtn.focus(); } });
    tile.addEventListener("mouseenter", function () { clearInterval(timer); });
    tile.addEventListener("mouseleave", auto);
  })();

  /* ---------- 9. Spotify: Yarden's public playlists ---------- */
  (function () {
    var LISTS = [
      { id: "1a2GsN3ovpTnZwJeYLF8H8", n: "לילות ג׳אז אר-דקו שנות ה80", c: "86", img: "https://image-cdn-fa.spotifycdn.com/image/ab67706c0000d72cc872b1ce31ece6f9f677646d" },
      { id: "6vrkUgicuLp8Y3QYVMQkPf", n: "ג׳אז לערב בבית עם כוס יין", c: "92", img: "https://image-cdn-fa.spotifycdn.com/image/ab67706c0000d72c5476a1304e24cb732e423765" },
      { id: "4Sy7L7bx6MWK2skuJmAp81", n: "ג׳אז הארנב", c: "76", img: "https://mosaic.scdn.co/640/ab67616d00001e023e2013dc628576de57cd8462ab67616d00001e025ad07f59a7dd3d6641ba0807ab67616d00001e0297ad9375a2402988516531ecab67616d00001e02efdd47b5b18077a407a2fc0d" },
      { id: "5rh7YecHQSO4CtpvTlfSxR", n: "יאללה בואו נקפל אבל עם אווירה", c: "11", img: "https://mosaic.scdn.co/640/ab67616d00001e020d4097f733a9a2487c8e9cc5ab67616d00001e021d087a4740cfffbe4c16ef8aab67616d00001e02b0cb345930806c6a1eb1c050ab67616d00001e02c7ed51b9dc1014285cae2ae2" },
      { id: "6xYE5JOkUdk2VI0OmWLDpJ", n: "סיבוב בלילה גשום רחוק מהבית", c: "33", img: "https://image-cdn-fa.spotifycdn.com/image/ab67706c0000d72cb56b9cc3d78607dae722deed" },
      { id: "280eFlOISgDdW4VYknsEbf", n: "EMO PHASE TRIGGER", c: "91", img: "https://image-cdn-fa.spotifycdn.com/image/ab67706c0000d72c3aea4a2384e324fcf59de471" },
      { id: "1nU06ZQTKhdWtpZ98nuRiP", n: "Kaliya Leyom Ha'Ahava", c: "22", img: "https://image-cdn-fa.spotifycdn.com/image/ab67706c0000d72c971db3abb4708ea477046926" },
      { id: "7cFOxDQs63lpnQ0Cu9e0kU", n: "יום שישי, 14:32 בצהריים", c: "100+", img: "https://image-cdn-fa.spotifycdn.com/image/ab67706c0000d72c9c4834845ccc48399e1fd484" },
      { id: "0zB1CkjXWJgKnz4eeTaYhV", n: "Mix 2020", c: "44", img: "https://mosaic.scdn.co/640/ab67616d00001e02031296fef505043ebae9bcacab67616d00001e02ac575e11bed7a52bdaea89ddab67616d00001e02c94066aaf359f3a51d093441ab67616d00001e02cb38b8c34c09972fa8d3ca77" },
      { id: "3PGN6h2t9fMWlk5DJKFeJE", n: "תביא ת'חארבו דארב", c: "47", img: "https://mosaic.scdn.co/640/ab67616d00001e0224cea5106615b7acdc096e62ab67616d00001e02372e0c9b431497359000dc40ab67616d00001e02a662b86376cd6a1f97235d55ab67616d00001e02e8aba11e9b5e9265994469d8" },
      { id: "74xWYD7zvFVyG33J4EqmVI", n: "פלייליסט לנסיעות לילה מאוחרות", c: "45", img: "https://image-cdn-fa.spotifycdn.com/image/ab67706c0000d72c03497fd6171faea30036e4f4" },
      { id: "0wSxuegaRmcrKlwujUADkk", n: "סיבוב דאווין", c: "66", img: "https://image-cdn-fa.spotifycdn.com/image/ab67706c0000d72c54afe1ca7399d3b3f6a89aae" },
      { id: "2bFZHnbsT3u2TuASqXqbgM", n: "הארדקור מטאל הפחדות לא לבעלי לב חלש ורגישות לגלוטן בע\"מ", c: "250", img: "https://image-cdn-fa.spotifycdn.com/image/ab67706c0000d72c0b370bbc9c0a15102fdf0a7e" },
      { id: "59h9r2v7exve0MPNgg88kC", n: "מרסדס בנד של וודו", c: "13", img: "https://mosaic.scdn.co/640/ab67616d00001e0278d81f1cca7068d3c969aae1ab67616d00001e02a7e10ea95063c6c23737c39fab67616d00001e02cf1f4183e662472c9eb2a850ab67616d00001e02d8280fad33d50e4453f4fc9b" },
      { id: "77C6cIb8jnjMT6fVdcZHbm", n: "ימים רגועים בשנות השמונים", c: "76", img: "https://mosaic.scdn.co/640/ab67616d00001e020d47dd60341975a31a64ca5aab67616d00001e0218510fc3c3a97d910f5b4205ab67616d00001e024608c0e83ba873a98cc460acab67616d00001e02b796a6281aea52d69ed31b80" },
      { id: "7Af1EssHxRmrD1ZSNXx2uA", n: "מת על מטאל", c: "149", img: "https://mosaic.scdn.co/640/ab67616d00001e020ce52f4ba340a1e459e6a978ab67616d00001e022c8ceb2f9b28109b36d07bc4ab67616d00001e02347c0a40c1e3f0c890a6d9d6ab67616d00001e02c65f8d04502eeddbdd61fa71" },
      { id: "45AUKPzofGp1ANqPuFsjEP", n: "מאמו מאמו אה אה", c: "20", img: "https://mosaic.scdn.co/640/ab67616d00001e021b241ad401cce4e62aadfcf3ab67616d00001e02508b835b5dd68662ec44646aab67616d00001e0266a74de4b48539c8153b8ea1ab67616d00001e02e7dd15a884b28a3d10d91120" },
      { id: "1VhJOXgvglHlbvjFHUofEY", n: "הורים מטריאל", c: "92", img: "https://mosaic.scdn.co/640/ab67616d00001e021a2e4290b83a4c810d019fcdab67616d00001e0231539dc49b964e11ccc239a7ab67616d00001e02f4b17fd54436e996751943dbab67616d00001e02fa4c18fdbd1bf1a39b7b794f" },
      { id: "67MjUEtn6lPQ8LIgeJuRul", n: "נהג חדש", c: "8", img: "https://mosaic.scdn.co/640/ab67616d00001e0248763c87997be5de64a88dfbab67616d00001e027084456470ec4f5680b2ba15ab67616d00001e02b9fefd17a50526e979076913ab67616d00001e02e044383b1e22b432541ca31c" },
      { id: "01hmDGT1ZxbnULQHWFFEeC", n: "3DG For The Soul", c: "91", img: "https://mosaic.scdn.co/640/ab67616d00001e025d4bd2c345c95e847b586403ab67616d00001e02a3718617be6d4e106fbe7ad5ab67616d00001e02c28cddd9617ad1b21ec01920ab67616d00001e02e773763694ac5eb7f2aa0a37" },
      { id: "6PweBvPAtGaISSZu0xgT62", n: "מחרוזות מרנינות ביהודית צחה", c: "89", img: "https://mosaic.scdn.co/640/ab67616d00001e020e925b55d5b56399e80d699cab67616d00001e02327594d3482ad13a254a7aa7ab67616d00001e02bf602fcb8e5e638c4f6f88d1ab67616d00001e02f337a0cffb00955a005a7d2d" }
    ];
    var FALLBACK = ["#7a2b4a", "#27406b", "#5b4a1f", "#6b3a12", "#3b2a6b", "#1f5b4a"];
    var tile = $(".tile--spotify"), list = $(".sp-list", tile), box = $(".sp-table", tile), bar = $(".sp-progress i", tile);
    var cur = 0, playing = !reduce, prog = 0, last = 0, colors = {};
    function url(l) { return "https://open.spotify.com/playlist/" + l.id; }
    function cover(l) { return 'url("' + l.img + '") center / cover, #333'; }
    list.innerHTML = LISTS.map(function (l, k) {
      return '<li><button type="button" data-k="' + k + '" aria-label="Play ' + esc(l.n) + '">' +
        '<span class="num">' + (k + 1) + '</span><span class="art" style="background-image:url(&quot;' + l.img + '&quot;)"></span>' +
        '<span><b dir="auto">' + esc(l.n) + '</b><small>Yarden Zafrir</small></span><span class="cnt">' + esc(l.c) + "</span></button></li>";
    }).join("");

    // Tint the header with the cover's average colour; falls back to a preset if the image can't be read.
    function tint(l, k) {
      if (colors[l.id]) { tile.style.setProperty("--sp", colors[l.id]); return; }
      tile.style.setProperty("--sp", FALLBACK[k % FALLBACK.length]);
      var im = new Image(); im.crossOrigin = "anonymous";
      im.onload = function () {
        try {
          var c = document.createElement("canvas"); c.width = c.height = 8;
          var x = c.getContext("2d"); x.drawImage(im, 0, 0, 8, 8);
          var d = x.getImageData(0, 0, 8, 8).data, r = 0, g = 0, b = 0, n = d.length / 4, f = 0.72;
          for (var i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
          colors[l.id] = "rgb(" + Math.round(r / n * f) + "," + Math.round(g / n * f) + "," + Math.round(b / n * f) + ")";
          if (LISTS[cur] === l) tile.style.setProperty("--sp", colors[l.id]);
        } catch (e) { /* cross-origin image: keep the fallback */ }
      };
      im.src = l.img;
    }
    function renderNum() {
      $$("button", list).forEach(function (b, k) {
        b.classList.toggle("is-current", k === cur);
        $(".num", b).innerHTML = k === cur ? '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>' : String(k + 1);
      });
    }
    function setPlaying(p) {
      playing = p; tile.classList.toggle("is-paused", !p);
      $$(".sp-play, .sp-pp", tile).forEach(function (b) { b.setAttribute("aria-label", p ? "Pause" : "Play"); });
      renderNum();
    }
    function pick(k, scroll) {
      cur = (k + LISTS.length) % LISTS.length; prog = 0;
      var l = LISTS[cur];
      tile.style.setProperty("--cover", cover(l)); tint(l, cur);
      $(".sp-name", tile).textContent = l.n; $(".sp-name2", tile).textContent = l.n;
      $(".sp-count", tile).textContent = l.c ? l.c + " songs" : "Playlist";
      $(".sp-open", tile).setAttribute("href", url(l));
      renderNum();
      if (scroll) { var row = list.children[cur]; box.scrollTop = Math.max(0, row.offsetTop - list.offsetTop - 8); }
    }
    list.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; pick(+b.dataset.k); setPlaying(true); });
    tile.addEventListener("click", function (e) {
      var b = e.target.closest("[data-sp], .sp-play"); if (!b) return;
      var a = b.dataset.sp || "toggle";
      if (a === "toggle") setPlaying(!playing);
      if (a === "next") pick(cur + 1, true);
      if (a === "prev") pick(cur - 1, true);
    });
    (function frame(t) {
      if (playing && last) { prog += (t - last) / 30000; if (prog >= 1) pick(cur + 1, true); }
      last = t; bar.style.width = (prog * 100).toFixed(2) + "%"; requestAnimationFrame(frame);
    })(0);
    pick(0); setPlaying(playing);
  })();

  /* ---------- 10. Find My: walk the thinking route ---------- */
  (function () {
    var tile = $(".tile--findmy:not(.tile--maps)"), slide = $(".fm-slide", tile), map = $(".fm-map", slide), pin = $(".fm-pin", slide), dot = $(".fm-dot", slide);
    var route, walked, len = 0, t0 = null, LOOP = 48000;          // one lap every 48 s
    var zoom = 1, zoomTo = 1, pan = { x: 0, y: 0 }, panTo = { x: 0, y: 0 };
    fetch(map.dataset.src).then(function (r) { return r.text(); }).then(function (svg) {
      map.innerHTML = svg;
      route = $(".fm-route", map);
      len = route.getTotalLength();
      // A second copy of the route draws the part already walked
      walked = route.cloneNode(); walked.setAttribute("class", "fm-walked");
      route.parentNode.insertBefore(walked, route.nextSibling);
      walked.style.strokeDasharray = len + " " + len;
      tile.classList.add("is-ready");
      requestAnimationFrame(frame);
    }).catch(function () { tile.classList.add("is-ready"); });

    function toTile(p) {
      var svg = route.ownerSVGElement, r = slide.getBoundingClientRect();
      var pt = svg.createSVGPoint(); pt.x = p.x; pt.y = p.y; pt = pt.matrixTransform(svg.getScreenCTM());
      return { x: pt.x - r.left, y: pt.y - r.top, w: r.width, h: r.height };
    }
    function frame(ts) {
      if (t0 === null) t0 = ts;
      var f = reduce ? 0.12 : ((ts - t0) % LOOP) / LOOP, d = f * len;
      walked.style.strokeDashoffset = String(len - d);

      // Camera: ease the zoom, and pan just enough to keep the pin (which sits above the dot) inside the tile
      zoom += (zoomTo - zoom) * (reduce ? 1 : 0.12);
      map.style.transform = "translate(" + pan.x.toFixed(1) + "px," + pan.y.toFixed(1) + "px) scale(" + zoom.toFixed(3) + ")";
      var p = toTile(route.getPointAtLength(d));
      var pinH = p.w < 200 ? 56 : 70, side = 28, bottom = 56;
      var dx = Math.max(0, side - p.x) - Math.max(0, p.x - (p.w - side));
      var dy = Math.max(0, pinH - p.y) - Math.max(0, p.y - (p.h - bottom));
      var limX = p.w * (0.2 + 0.7 * (zoom - 1)), limY = p.h * (0.2 + 0.7 * (zoom - 1));
      panTo.x = Math.max(-limX, Math.min(limX, panTo.x + dx));
      panTo.y = Math.max(-limY, Math.min(limY, panTo.y + dy));
      pan.x += (panTo.x - pan.x) * (reduce ? 1 : 0.08);
      pan.y += (panTo.y - pan.y) * (reduce ? 1 : 0.08);

      dot.style.transform = pin.style.transform = "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px)";
      if (!reduce) requestAnimationFrame(frame);
    }
    function redraw() { if (route && reduce) { frame(0); frame(0); } }
    window.addEventListener("resize", redraw);
    $$("[data-fm]", tile).forEach(function (b) {
      b.addEventListener("click", function () {
        zoomTo = Math.max(1, Math.min(2.6, zoomTo * (b.dataset.fm === "in" ? 1.3 : 1 / 1.3)));
        if (zoomTo === 1) panTo = { x: 0, y: 0 };
        redraw();
      });
    });
  })();

  /* ---------- 10b. Maps: Haifa places (its own tile) ---------- */
  (function () {
    var tile = $(".tile--maps"), slide = tile && $(".fm-slide--places", tile);
    if (!slide) return;
    var map = $(".fm-map", slide), places = $$(".fm-place", slide);
    var nameEl = $("[data-fm-name]", slide), listEl = $("[data-fm-list]", slide);
    var defName = nameEl.innerHTML, defList = listEl.innerHTML, picked = null;
    var svg = null, loading = false, zoom = 1, zoomTo = 1, raf = 0, pan = { x: 0, y: 0 }, drag = null, dragged = false;

    // Load the Haifa map when the tile gets near the screen (it is the heavier of the two maps)
    function load() {
      if (loading) return; loading = true;
      fetch(map.dataset.src).then(function (r) { return r.text(); }).then(function (t) {
        map.innerHTML = t; svg = $("svg", map); slide.classList.add("is-ready"); place();
      }).catch(function () { slide.classList.add("is-ready"); });
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); } }, { rootMargin: "300px" });
      io.observe(tile);
    } else load();

    function place() {
      if (!svg) return;
      var r = slide.getBoundingClientRect(), m = svg.getScreenCTM(), pt = svg.createSVGPoint();
      places.forEach(function (p) {
        pt.x = +p.dataset.x; pt.y = +p.dataset.y;
        var q = pt.matrixTransform(m);
        p.style.transform = "translate(" + (q.x - r.left).toFixed(1) + "px," + (q.y - r.top).toFixed(1) + "px)";
      });
    }
    // Keep the map covering the whole tile: the map box is 140% of the tile (inset -20%), scaled around 38% / 52%
    function clamp() {
      var W = slide.clientWidth, H = slide.clientHeight;
      function lim(v, size, f) {
        var L0 = -0.2 * size, S = 1.4 * size, o = L0 + f * S;
        var lo = size - o - (L0 + S - o) * zoom, hi = -o - (L0 - o) * zoom;
        return Math.max(lo, Math.min(hi, v));
      }
      pan.x = lim(pan.x, W, 0.38); pan.y = lim(pan.y, H, 0.52);
    }
    function apply() {
      clamp();
      map.style.transform = "translate(" + pan.x.toFixed(1) + "px," + pan.y.toFixed(1) + "px) scale(" + zoom.toFixed(3) + ")";
      place();
    }
    function animate() {
      zoom += (zoomTo - zoom) * (reduce ? 1 : 0.15);
      if (Math.abs(zoomTo - zoom) < 0.002) zoom = zoomTo;
      apply();
      raf = zoom !== zoomTo ? requestAnimationFrame(animate) : 0;
    }
    function editing() { return !!tile.closest(".is-editing"); }
    slide.addEventListener("pointerdown", function (e) {
      if (e.button > 0 || editing() || e.target.closest("button, a")) return;
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y }; dragged = false;
    });
    slide.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!dragged && Math.abs(dx) + Math.abs(dy) < 5) return;
      if (!dragged) { dragged = true; slide.classList.add("is-panning"); try { slide.setPointerCapture(e.pointerId); } catch (_) {} }
      pan.x = drag.ox + dx; pan.y = drag.oy + dy; apply();
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null; slide.classList.remove("is-panning");
      setTimeout(function () { dragged = false; }, 0);   // let the click that ends a drag be ignored
    }
    slide.addEventListener("pointerup", endDrag);
    slide.addEventListener("pointercancel", endDrag);
    $$("[data-fm]", tile).forEach(function (b) {
      b.addEventListener("click", function () {
        zoomTo = Math.max(1, Math.min(4, zoomTo * (b.dataset.fm === "in" ? 1.4 : 1 / 1.4)));
        if (zoomTo === 1) pan = { x: 0, y: 0 };
        if (!raf) raf = requestAnimationFrame(animate);
      });
    });
    // The tile changes size when the grid reflows or the layout is edited; keep the pins on their spots
    if (window.ResizeObserver) new ResizeObserver(function () { apply(); }).observe(slide);
    else window.addEventListener("resize", apply);

    // Hover (or tap) a pin to see what it is
    function show(p) {
      nameEl.textContent = p.dataset.name;
      listEl.textContent = "Yarden's list";
    }
    function reset() { nameEl.innerHTML = defName; listEl.innerHTML = defList; }
    places.forEach(function (p) {
      p.addEventListener("pointerenter", function () { show(p); });
      p.addEventListener("pointerleave", function () { if (picked) show(picked); else reset(); });
      p.addEventListener("click", function (e) {
        e.stopPropagation();
        if (dragged) return;
        if (picked) picked.classList.remove("is-on");
        picked = picked === p ? null : p;
        if (picked) { picked.classList.add("is-on"); show(picked); } else reset();
      });
    });
    slide.addEventListener("click", function () { if (dragged) return; if (picked) { picked.classList.remove("is-on"); picked = null; reset(); } });
  })();

  /* ---------- 11. Contact: save vCard ---------- */
  $("[data-vcard]").addEventListener("click", function () {
    var v = ["BEGIN:VCARD", "VERSION:3.0", "N:Zafrir;Yarden;;;", "FN:Yarden Zafrir", "TITLE:Senior Product Designer",
      cfg.email && cfg.email.indexOf("example.com") < 0 ? "EMAIL:" + cfg.email : "", cfg.phone ? "TEL:" + cfg.phone : "",
      "URL:https://yardenzafrir.net/", "END:VCARD"].filter(Boolean).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([v], { type: "text/vcard" })); a.download = "yarden-zafrir.vcf";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast("Contact card saved");
  });

  /* ---------- 14. Shortcut ---------- */
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  if (!isMac) { $(".kc-key--mod").classList.add("is-word"); $$("[data-mod-glyph]").forEach(function (k) { k.textContent = "Ctrl"; }); }
  document.addEventListener("keydown", function (e) {
    // Press the matching keycap on the ⌘K tile while the real keys are held
    var key = e.key === "Meta" || e.key === "Control" ? ".kc-key--mod" : e.key.toLowerCase() === "k" ? ".kc-key--k" : null;
    if (key) $(key).classList.add("is-down");
  });
  document.addEventListener("keyup", function (e) {
    var key = e.key === "Meta" || e.key === "Control" ? ".kc-key--mod" : e.key.toLowerCase() === "k" ? ".kc-key--k" : null;
    if (key) $(key).classList.remove("is-down");
    if (e.key === "Meta" || e.key === "Control") $$(".kc-key").forEach(function (k) { k.classList.remove("is-down"); });
  });
  window.addEventListener("blur", function () { $$(".kc-key").forEach(function (k) { k.classList.remove("is-down"); }); });
  // Copy email: swap the copy icon for a tick for a moment
  var copyBtn = $(".ct-email [data-copy-email]");
  if (copyBtn) copyBtn.addEventListener("click", function () {
    copyBtn.classList.add("is-copied");
    setTimeout(function () { copyBtn.classList.remove("is-copied"); }, 1600);
  });

  /* ---------- 15. Live stats (this browser only) ---------- */
  (function () {
    var visits = (parseInt(store("yz-visits"), 10) || 0) + 1; store("yz-visits", visits);
    var taps = 0, t0 = Date.now();
    function set(k, v) { var n = $('[data-st="' + k + '"]'); if (n) n.textContent = v; return n; }
    set("visits", visits); set("visits-b", visits === 1 ? "first!" : "+1 today");
    grid.addEventListener("click", function (e) {
      if (e.target.closest(".tile--stats")) return;
      taps++; var n = set("taps", taps); n.classList.remove("bump"); void n.offsetWidth; n.classList.add("bump");
      var b = set("taps-b", "+" + taps); b.className = "up";
    });
    setInterval(function () { var s = Math.floor((Date.now() - t0) / 1000); set("time", Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0")); }, 1000);
  })();

  /* ---------- 16. Claude Code tokens: count up when the widget comes into view, and again on switching range ---------- */
  (function () {
    var nums = $$("[data-tk]");
    if (!nums.length) return;
    var tile = nums[0].closest(".tile");
    var still = !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function fmt(el, v) { var u = el.getAttribute("data-tk-unit") || "", dp = (el.getAttribute("data-tk").split(".")[1] || "").length; return v.toFixed(dp) + u; }
    function count() {
      if (still) { nums.forEach(function (el) { el.textContent = fmt(el, +el.getAttribute("data-tk")); }); return; }
      var t0 = null;
      requestAnimationFrame(function step(t) {
        if (!t0) t0 = t; var k = Math.min(1, (t - t0) / 1400), e = 1 - Math.pow(1 - k, 3);
        nums.forEach(function (el) { el.textContent = fmt(el, +el.getAttribute("data-tk") * e); });
        if (k < 1) requestAnimationFrame(step);
      });
    }

    // All time / To launch: every value keeps both versions in data-v-all and data-v-launch
    var seg = $$("[data-tk-set]", tile);
    seg.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var set = btn.getAttribute("data-tk-set");
        if (btn.getAttribute("aria-pressed") === "true") return;
        seg.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
        $$("[data-v-" + set + "]", tile).forEach(function (el) {
          var v = el.getAttribute("data-v-" + set);
          if (el.hasAttribute("data-tk")) {
            var unit = /[MB]$/.test(v) ? v.slice(-1) : "";
            el.setAttribute("data-tk", unit ? v.slice(0, -1) : v);
            if (unit) el.setAttribute("data-tk-unit", unit); else el.removeAttribute("data-tk-unit");
          } else el.textContent = v;
        });
        $$(".tk-bars[data-set]", tile).forEach(function (b) { b.hidden = b.getAttribute("data-set") !== set; });
        count();
      });
    });

    if (still) return;
    nums.forEach(function (el) { el.textContent = fmt(el, 0); });
    tile.classList.add("tk-wait");
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; io.disconnect();
      tile.classList.remove("tk-wait");
      count();
    }, { threshold: .4 });
    io.observe(tile);
  })();

  /* ---------- Login splash: type a password, unlock, reveal the page (on every load) ---------- */
  (function () {
    var root = document.documentElement, scr = document.querySelector(".boot-screen");
    if (!scr || !root.classList.contains("boot")) return;
    var dots = scr.querySelector(".boot-dots"), timers = [], done = false;
    function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function finish() {
      if (done) return; done = true;
      timers.forEach(clearTimeout);
      root.classList.add("boot-out");
      setTimeout(function () { root.classList.remove("boot", "boot-in", "boot-out"); scr.remove(); }, 700);
    }
    root.classList.add("boot-in");
    scr.addEventListener("click", finish);
    addEventListener("keydown", finish, { once: true });
    // Phones: an iOS lock screen. Today's date and time, Face ID in the Dynamic Island, the padlock opens, then it slides up
    if (matchMedia("(max-width: 640px)").matches) {
      var now = new Date();
      var tEl = scr.querySelector("[data-ios-time]"), dEl = scr.querySelector("[data-ios-date]");
      if (dEl) dEl.textContent = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
      if (tEl) {
        try {
          tEl.textContent = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).formatToParts(now)
            .filter(function (x) { return x.type === "hour" || x.type === "minute" || (x.type === "literal" && x.value.trim() === ":"); })
            .map(function (x) { return x.value.trim(); }).join("");
        } catch (e) { tEl.textContent = now.getHours() + ":" + String(now.getMinutes()).padStart(2, "0"); }
      }
      at(250, function () { scr.classList.add("is-scanning"); });      // the Face ID face
      at(950, function () { scr.classList.add("is-processing"); });    // a glowing ring spins in 3D (.8s)
      at(1620, function () { scr.classList.add("is-unlocked"); });     // check as the ring settles, padlock opens
      at(2150, function () { scr.classList.add("is-done"); });         // island shrinks back
      at(2650, finish);
      scr.addEventListener("touchmove", finish, { passive: true });
      return;
    }
    var N = 8;
    for (var k = 1; k <= N; k++) (function (k) { at(800 + k * 95, function () { scr.classList.add("is-typing"); dots.textContent = new Array(k + 1).join("●"); }); })(k);
    at(800 + N * 95 + 250, function () { scr.classList.add("is-unlocking"); });
    at(800 + N * 95 + 950, finish);
  })();

  /* ---------- Intro: the role word after "Product" cycles every few seconds ---------- */
  (function () {
    var box = document.querySelector(".role-rot");
    if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var w = box.querySelector(".role-rot__w"), roles = box.getAttribute("data-roles").split(","), i = 0;
    function width(word) { w.textContent = word; return w.getBoundingClientRect().width; }
    box.style.width = width(roles[0]) + "px";
    setInterval(function () {
      if (document.hidden) return;
      w.classList.add("is-out");
      setTimeout(function () {
        i = (i + 1) % roles.length;
        box.style.width = width(roles[i]) + "px";
        w.classList.remove("is-out"); w.classList.add("is-in");
        void w.offsetWidth;
        w.classList.remove("is-in");
      }, 320);
    }, 2600);
    window.addEventListener("resize", function () { box.style.width = width(roles[i]) + "px"; });
  })();

  /* ---------- Edit layout: drag a tile to move it (tapping two tiles to swap still works) ---------- */
  (function () {
    var btn = $(".edit-btn"), reset = $(".reset-btn"), hint = $(".edit-hint"), picked = null;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var d = null, justDragged = false, raf = 0;
    function save() { store("yz-layout-v20", JSON.stringify($$(".tile", grid).map(function (t) { return t.dataset.id; }))); }
    function editing() { return grid.classList.contains("is-editing"); }
    function unpick() { if (picked) { picked.classList.remove("is-picked"); picked = null; } }
    btn.addEventListener("click", function () {
      var on = !editing();
      grid.classList.toggle("is-editing", on); btn.setAttribute("aria-pressed", on);
      $("span", btn).textContent = on ? "Done" : "Edit Widgets"; reset.hidden = !on; hint.hidden = !on;
      unpick();
    });

    // Positions come from the layout (offsetLeft/Top ignore transforms), so running animations never confuse them
    var anims = new WeakMap();
    function tiles() { return $$(".tile", grid); }
    function rects() { var m = new Map(); tiles().forEach(function (t) { m.set(t, t.getBoundingClientRect()); }); return m; }
    // FLIP: move the DOM, then animate every other tile from where it is on screen now to its new slot
    function flip(before, skip) {
      if (reduce.matches) return;
      var g = grid.getBoundingClientRect();
      tiles().forEach(function (t) {
        if (t === skip) return;
        var o = before.get(t); if (!o) return;
        var run = anims.get(t); if (run) run.cancel();
        var dx = o.left - (g.left + t.offsetLeft), dy = o.top - (g.top + t.offsetTop);
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        anims.set(t, t.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(.2,.9,.3,1)" }));
      });
    }
    reset.addEventListener("click", function () { var r = rects(); applyOrder(DEFAULT_ORDER); flip(r); save(); toast("Layout reset"); });

    // Tap fallback (and keyboard Enter): tap one tile, then another, to swap them
    grid.addEventListener("click", function (e) {
      if (!editing()) return;
      var t = e.target.closest(".tile"); if (!t) return;
      e.preventDefault(); e.stopPropagation();
      if (justDragged) { justDragged = false; return; }
      if (!picked) { picked = t; t.classList.add("is-picked"); return; }
      if (picked !== t) {
        var r = rects(), a = picked, b = t, marker = document.createElement("i");
        grid.insertBefore(marker, a); grid.insertBefore(a, b); grid.insertBefore(b, marker); marker.remove(); flip(r); save();
      }
      unpick();
    }, true);

    // Drag: a mouse or pen starts after a small move; touch starts after a short press, so a swipe still scrolls the page.
    // Everything visual happens once per frame: follow the pointer, scroll near the edges, reorder.
    function place() {
      var g = grid.getBoundingClientRect();
      var x = d.px - d.gx - (g.left + d.el.offsetLeft), y = d.py - d.gy - (g.top + d.el.offsetTop);
      d.el.style.transform = "translate3d(" + x + "px," + y + "px,0) scale(1.03)";
      return g;
    }
    function reorder(g) {
      if (performance.now() < d.lock) return;
      var x = d.px - g.left, y = d.py - g.top, hit = null;
      tiles().forEach(function (t) {
        if (t === d.el) return;
        var l = t.offsetLeft, tp = t.offsetTop, w = t.offsetWidth, h = t.offsetHeight, ix = w * .18, iy = h * .18;
        if (x > l + ix && x < l + w - ix && y > tp + iy && y < tp + h - iy) hit = t;
      });
      if (!hit) { d.last = null; return; }
      if (hit === d.last) return;
      d.last = hit;
      var list = tiles(), from = list.indexOf(d.el), to = list.indexOf(hit), r = rects();
      grid.insertBefore(d.el, from < to ? hit.nextSibling : hit);
      flip(r, d.el);
      d.lock = performance.now() + 160;   // let the layout settle before the next swap, so tiles never ping-pong
      place();
    }
    function frame() {
      raf = 0;
      if (!d || !d.on) return;
      var edge = 80, v = 0;
      if (d.py < edge) v = -Math.ceil((edge - d.py) / 5);
      else if (d.py > innerHeight - edge) v = Math.ceil((d.py - (innerHeight - edge)) / 5);
      if (v) window.scrollBy(0, v);
      reorder(place());
      if (v) raf = requestAnimationFrame(frame);   // keep scrolling while held at an edge
    }
    function schedule() { if (!raf) raf = requestAnimationFrame(frame); }
    function start() {
      unpick();
      d.on = true; d.lock = 0;
      var run = anims.get(d.el); if (run) run.cancel();
      var r = d.el.getBoundingClientRect(); d.gx = d.sx - r.left; d.gy = d.sy - r.top;
      d.el.style.transformOrigin = d.gx + "px " + d.gy + "px";   // grow from the grab point, so it stays under the finger
      d.el.classList.add("is-dragging"); grid.classList.add("is-dragging-tile");
      if (d.touch && navigator.vibrate) navigator.vibrate(10);
      schedule();
    }
    function finish() {
      if (!d) return;
      var el = d.el, was = d.on; clearTimeout(d.timer); cancelAnimationFrame(raf); raf = 0; d = null;
      if (!was) return;
      justDragged = true; setTimeout(function () { justDragged = false; }, 0);
      var from = el.style.transform;
      el.style.transform = "";
      grid.classList.remove("is-dragging-tile");
      if (reduce.matches) { el.classList.remove("is-dragging"); el.style.transformOrigin = ""; save(); return; }
      el.classList.add("is-dropping"); el.classList.remove("is-dragging");
      var drop = el.animate([{ transform: from }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.9,.3,1)" });
      anims.set(el, drop);
      drop.onfinish = drop.oncancel = function () { el.classList.remove("is-dropping"); el.style.transformOrigin = ""; };
      save();
    }
    grid.addEventListener("pointerdown", function (e) {
      if (!editing() || e.button > 0 || d) return;
      var t = e.target.closest(".tile"); if (!t) return;
      d = { el: t, id: e.pointerId, sx: e.clientX, sy: e.clientY, px: e.clientX, py: e.clientY, on: false, last: null, lock: 0, touch: e.pointerType === "touch" };
      if (d.touch) d.timer = setTimeout(function () { if (d && !d.on) start(); }, 260);
    });
    window.addEventListener("pointermove", function (e) {
      if (!d || e.pointerId !== d.id) return;
      d.px = e.clientX; d.py = e.clientY;
      if (!d.on) {
        var moved = Math.abs(d.px - d.sx) + Math.abs(d.py - d.sy);
        if (d.touch) { if (moved > 10) { clearTimeout(d.timer); d = null; } return; } // a swipe: let the page scroll
        if (moved > 6) start(); else return;
      }
      schedule();
    });
    window.addEventListener("pointerup", function (e) { if (d && e.pointerId === d.id) finish(); });
    window.addEventListener("pointercancel", function (e) { if (d && e.pointerId === d.id) finish(); });
    window.addEventListener("blur", finish);
    // While a tile is held by touch, keep the page from scrolling under it
    grid.addEventListener("touchmove", function (e) { if (d && d.on) e.preventDefault(); }, { passive: false });
    grid.addEventListener("contextmenu", function (e) { if (editing()) e.preventDefault(); });
    grid.addEventListener("dragstart", function (e) { if (editing()) e.preventDefault(); });
  })();

  /* ---------- App switcher: reach every card with a mouse wheel or by dragging ---------- */
  $$(".sw-panel").forEach(function (p) {
    // A vertical wheel scrolls the cards sideways, until the row reaches its end
    p.addEventListener("wheel", function (e) {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      var max = p.scrollWidth - p.clientWidth;
      if (max <= 0 || (e.deltaY < 0 && p.scrollLeft <= 0) || (e.deltaY > 0 && p.scrollLeft >= max - 1)) return;
      e.preventDefault();
      p.scrollLeft += e.deltaY;
    }, { passive: false });
    // Drag with the mouse; a real drag doesn't open the card under the pointer
    var down = null, moved = false;
    p.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = { x: e.clientX, left: p.scrollLeft }; moved = false;
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      var dx = e.clientX - down.x;
      if (!moved && Math.abs(dx) > 5) { moved = true; p.classList.add("is-dragging"); }
      if (moved) p.scrollLeft = down.left - dx;
    });
    window.addEventListener("pointerup", function () {
      if (!down) return;
      down = null;
      setTimeout(function () { p.classList.remove("is-dragging"); }, 0);
    });
    p.addEventListener("click", function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    p.addEventListener("dragstart", function (e) { e.preventDefault(); });
  });

  /* ---------- Yarden's studio: the room is designed 440px tall, so scale it to fill the tile's height ---------- */
  (function () {
    var tile = $(".tile--studio"), frame = tile && $("iframe", tile), ROOM_H = 440;
    if (!frame) return;
    function fit() {
      var w = tile.clientWidth, h = tile.clientHeight, s, ty = 0;
      if (w < 600) {
        // Phones: keep the room's own narrow layout (about 400px wide) and crop the empty wall above and floor below
        s = Math.min(1, w / 400); ty = (h - ROOM_H * s) / 2;
        frame.style.width = (w / s) + "px"; frame.style.height = ROOM_H + "px";
      } else {
        s = h / ROOM_H;
        frame.style.width = (w / s) + "px"; frame.style.height = (h / s) + "px";
      }
      frame.style.transform = "translateY(" + ty + "px) scale(" + s + ")";
    }
    fit();
    if ("ResizeObserver" in window) new ResizeObserver(fit).observe(tile); else window.addEventListener("resize", fit);
    // An iframe still loading when this page appears cancels the page transition (the portrait
    // flying back from About), so the room only starts loading once the page is up and settled.
    function blank() { return !frame.getAttribute("src") || frame.getAttribute("src") === "about:blank"; }
    function load() { if (blank()) frame.src = frame.dataset.src; }
    function afterReveal() { Promise.resolve(window.yzReveal).then(load, load); }
    if (document.readyState === "complete") afterReveal(); else window.addEventListener("load", afterReveal);
    // Back here from the browser's page cache (the room was unloaded on the way out): reload it once the transition is over
    window.addEventListener("pagereveal", function (e) {
      if (!blank()) return;
      Promise.resolve(e.viewTransition && e.viewTransition.finished).then(load, load);
    });
    // The loaded room also cancels the transition on the way OUT, so links to the site's other pages
    // swap it for a blank page first (a frame or two), then leave
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target && a.target !== "_self" || a.hasAttribute("download") || a.origin !== location.origin) return;
      if (a.pathname === location.pathname || blank()) return;   // same page (anchors) or no room loaded
      e.preventDefault();
      var gone = false, go = function () { if (!gone) { gone = true; location.href = a.href; } };
      frame.addEventListener("load", go, { once: true });
      setTimeout(go, 150);
      frame.src = "about:blank";
    });
  })();
})();


/* The short version, for…: tabs for recruiters, hiring managers and engineers (arrow keys move between them) */
(function () {
  "use strict";
  var list = document.querySelector(".sv-tabs");
  if (!list) return;
  var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { select(t); });
    t.addEventListener("keydown", function (e) {
      var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
      if (j === null) return;
      e.preventDefault(); select(tabs[(j + tabs.length) % tabs.length], true);
    });
  });
})();


/* Weather, Chess.com and Duolingo tiles: live numbers from public data. The HTML already holds the numbers from the
   last publish (.claude/update-widgets.py), so if a request fails the tile simply keeps them. */
(function () {
  "use strict";
  function $(s, r) { return (r || document).querySelector(s); }
  function n(v) { return Number(v).toLocaleString("en-US"); }
  function text(sel, v, root) { var el = $(sel, root); if (el && v !== undefined && v !== null) el.textContent = v; }
  function getJSON(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }

  /* Weather in Haifa (Open-Meteo, no key needed) */
  var wx = $(".tile--weather");
  if (wx) {
    var ICON = {
      sun: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="6.5" fill="#ffd60a"/><g stroke="#ffd60a" stroke-width="2.4" stroke-linecap="round"><path d="M16 3v3.2M16 25.8V29M3 16h3.2M25.8 16H29M6.8 6.8l2.3 2.3M22.9 22.9l2.3 2.3M6.8 25.2l2.3-2.3M22.9 9.1l2.3-2.3"/></g></svg>',
      moon: '<svg viewBox="0 0 32 32"><path d="M21.5 22.8A10 10 0 0 1 13.2 5.5a10.5 10.5 0 1 0 13.3 13.3 10 10 0 0 1-5 4z" fill="#f2f2f7"/></svg>',
      cloud: '<svg viewBox="0 0 32 32"><path d="M9.5 25h14a5.5 5.5 0 0 0 .6-11A8 8 0 0 0 8.6 15.6 4.8 4.8 0 0 0 9.5 25z" fill="#fff"/></svg>',
      part: '<svg viewBox="0 0 32 32"><circle cx="12" cy="11" r="5.5" fill="#ffd60a"/><path d="M11.5 27h13a5 5 0 0 0 .5-10 7.3 7.3 0 0 0-14 1.6A4.4 4.4 0 0 0 11.5 27z" fill="#fff"/></svg>',
      partn: '<svg viewBox="0 0 32 32"><path d="M15 15.5A7 7 0 0 1 9.4 3.4a7.4 7.4 0 1 0 9.3 9.3 7 7 0 0 1-3.7 2.8z" fill="#f2f2f7"/><path d="M11.5 27h13a5 5 0 0 0 .5-10 7.3 7.3 0 0 0-14 1.6A4.4 4.4 0 0 0 11.5 27z" fill="#fff"/></svg>',
      rain: '<svg viewBox="0 0 32 32"><path d="M9.5 20h14a5.5 5.5 0 0 0 .6-11A8 8 0 0 0 8.6 10.6 4.8 4.8 0 0 0 9.5 20z" fill="#fff"/><g stroke="#64d2ff" stroke-width="2.2" stroke-linecap="round"><path d="M11 23.5l-1.2 3M16.5 23.5l-1.2 3M22 23.5l-1.2 3"/></g></svg>',
      storm: '<svg viewBox="0 0 32 32"><path d="M9.5 20h14a5.5 5.5 0 0 0 .6-11A8 8 0 0 0 8.6 10.6 4.8 4.8 0 0 0 9.5 20z" fill="#fff"/><path d="M17 20.5l-3.5 5h3l-1.5 4.5 5-6h-3l1.5-3.5z" fill="#ffd60a"/></svg>',
      snow: '<svg viewBox="0 0 32 32"><path d="M9.5 20h14a5.5 5.5 0 0 0 .6-11A8 8 0 0 0 8.6 10.6 4.8 4.8 0 0 0 9.5 20z" fill="#fff"/><g fill="#fff"><circle cx="11" cy="25" r="1.5"/><circle cx="16.5" cy="27" r="1.5"/><circle cx="22" cy="25" r="1.5"/></g></svg>',
      fog: '<svg viewBox="0 0 32 32"><g stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M6 12h20M4 17h24M7 22h18"/></g></svg>'
    };
    // WMO weather codes → [label, kind, icon]
    function describe(c, day) {
      if (c === 0) return [day ? "Sunny" : "Clear", "clear", day ? "sun" : "moon"];
      if (c === 1) return ["Mostly clear", "clear", day ? "part" : "partn"];
      if (c === 2) return ["Partly cloudy", "cloud", day ? "part" : "partn"];
      if (c === 3) return ["Cloudy", "cloud", "cloud"];
      if (c === 45 || c === 48) return ["Foggy", "cloud", "fog"];
      if (c >= 51 && c <= 57) return ["Drizzle", "rain", "rain"];
      if (c >= 61 && c <= 67) return [c === 61 ? "Light rain" : c === 65 ? "Heavy rain" : "Rain", "rain", "rain"];
      if (c >= 71 && c <= 77) return ["Snow", "cloud", "snow"];
      if (c >= 80 && c <= 82) return ["Rain showers", "rain", "rain"];
      if (c === 85 || c === 86) return ["Snow showers", "cloud", "snow"];
      if (c >= 95) return ["Thunderstorms", "storm", "storm"];
      return ["Weather", "cloud", "cloud"];
    }
    var url = "https://api.open-meteo.com/v1/forecast?latitude=32.794&longitude=34.9896&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FJerusalem&forecast_days=1";
    var loadWx = function () {
      getJSON(url).then(function (d) {
        var cur = d.current, day = cur.is_day === 1, info = describe(cur.weather_code, day);
        var t = Math.round(cur.temperature_2m), hi = Math.round(d.daily.temperature_2m_max[0]), lo = Math.round(d.daily.temperature_2m_min[0]);
        wx.setAttribute("data-wx", (day ? "day-" : "night-") + info[1]);
        text('[data-wx="temp"]', t + "°", wx);
        text('[data-wx="cond"]', info[0], wx);
        text('[data-wx="hl"]', "H:" + hi + "°  L:" + lo + "°", wx);
        $('[data-wx="icon"]', wx).innerHTML = ICON[info[2]];
        wx.setAttribute("aria-label", "Weather in Haifa: " + t + " degrees, " + info[0].toLowerCase() + ", high " + hi + ", low " + lo);
      }).catch(function () {
        if ($('[data-wx="temp"]', wx).textContent === "--°") text('[data-wx="cond"]', "Weather unavailable right now", wx);
      });
    };
    loadWx();
    setInterval(function () { if (!document.hidden) loadWx(); }, 15 * 60 * 1000);
  }

  /* Chess.com: rapid rating and best, the rapid record (win rate + wins / draws / losses bar) and the last game */
  var chs = $(".tile--chess");
  if (chs) {
    getJSON("https://api.chess.com/pub/player/yardenza/stats").then(function (d) {
      var r = d.chess_rapid; if (!r || !r.last) return;
      text('[data-chs="rating"]', r.last.rating, chs);
      if (r.best) text('[data-chs="best"]', r.best.rating, chs);
      var rec = r.record; if (!rec) return;
      var total = (rec.win || 0) + (rec.draw || 0) + (rec.loss || 0); if (!total) return;
      text('[data-chs="rate"]', Math.round(rec.win / total * 100) + "%", chs);
      ["win", "draw", "loss"].forEach(function (k) {
        text('[data-chs="' + k + '"]', n(rec[k] || 0), chs);
        var bar = $('[data-chs-bar="' + k + '"]', chs); if (bar) bar.style.setProperty("--n", rec[k] || 0);
      });
    }).catch(function () {});
    getJSON("https://api.chess.com/pub/player/yardenza/games/archives").then(function (d) {
      var url = (d.archives || []).slice(-1)[0];
      return url ? getJSON(url) : { games: [] };
    }).then(function (m) {
      var last = 0;
      (m.games || []).forEach(function (g) { if (g.end_time > last) last = g.end_time; });
      if (last) text('[data-chs="last"]', new Date(last * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" }), chs);
    }).catch(function () {});
  }

  /* Duolingo: current streak, the last five days (checked when they're part of the streak), total XP and the five biggest courses */
  var duo = $(".tile--duo");
  if (duo) {
    var week = $('[data-duo="week"]', duo), LET = ["S", "M", "T", "W", "T", "F", "S"];
    var ymd = function (d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
    var drawWeek = function (start, end) {
      if (!week || !start || !end) return;
      week.innerHTML = "";
      var now = new Date(), on = [];
      for (var k = 4; k >= 0; k--) { var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - k), s = ymd(d); on.push({ l: LET[d.getDay()], on: s >= start && s <= end }); }
      on.forEach(function (o, j) {
        var c = document.createElement("span"), l = document.createElement("small");
        c.className = "duo-day" + (o.on ? " is-on" : "") + (o.on && !(on[j - 1] && on[j - 1].on) ? " is-s" : "") + (o.on && !(on[j + 1] && on[j + 1].on) ? " is-e" : "");
        l.textContent = o.l; c.appendChild(l); c.appendChild(document.createElement("i")); week.appendChild(c);
      });
    };
    // redraw the baked week for today's date right away (the page may be days newer than the last publish)
    var since = $('[data-duo="since"]', duo);
    if (week && since) drawWeek(since.getAttribute("data-date"), week.getAttribute("data-end"));
    getJSON("https://www.duolingo.com/2017-06-30/users?username=yardenzafrir&fields=users%7BstreakData,totalXp,courses,currentCourseId%7D").then(function (d) {
      var u = d.users && d.users[0]; if (!u) return;
      var cs = u.streakData && u.streakData.currentStreak;
      if (cs && cs.length !== undefined) {
        text('[data-duo="streak"]', n(cs.length), duo);
        if (cs.startDate) {
          var p = cs.startDate.split("-"), dt = new Date(+p[0], +p[1] - 1, +p[2]);
          text('[data-duo="since"]', dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }), duo);
        }
        drawWeek(cs.startDate, cs.endDate);
      }
      if (u.totalXp) text('[data-duo="xp"]', n(u.totalXp), duo);
      // the current course is pinned on top when it's Chess (Duolingo shares no chess XP), then the five biggest
      // language courses
      var all = (u.courses || []).filter(function (c) { return c.xp > 0; }).sort(function (a, b) { return b.xp - a.xp; });
      var list = all.slice(0, 5);
      var box = $('[data-duo="courses"]', duo);
      if (list.length && box) {
        var max = list[0].xp, keepTop = $(".duo-row--top", box);
        box.innerHTML = "";
        if (/^CHESS/.test(u.currentCourseId || "")) {
          // the Chess row (with the Duolingo chess Elo, written in the HTML) is kept as it is
          if (keepTop) box.appendChild(keepTop);
        }
        list.forEach(function (c) {
          var row = document.createElement("span"), name = document.createElement("span"), xp = document.createElement("b");
          row.className = "duo-row"; row.style.setProperty("--p", Math.max(c.xp / max * 100, .1).toFixed(1) + "%");
          name.textContent = c.title; xp.textContent = n(c.xp);
          row.appendChild(name); row.appendChild(document.createElement("i")); row.appendChild(xp);
          box.appendChild(row);
        });
      }
    }).catch(function () {});
  }
})();

/* ---------- Press response (every widget that opens something, plus Office hours and Spotify) ----------
   The tile shrinks to .97 the moment a finger or mouse goes down, and springs back on release. */
(function () {
  "use strict";
  var grid = document.getElementById("grid");
  if (!grid) return;
  grid.querySelectorAll(':scope > a.tile, :scope > button.tile, :scope > [data-id="office"], :scope > [data-id="spotify"]').forEach(function (t) {
    t.addEventListener("pointerdown", function (e) {
      if (!e.isPrimary || grid.classList.contains("is-editing") || e.target.closest(".tile a:not(.tile), .tile button")) return;
      t.classList.add("is-pressed");
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { t.addEventListener(ev, function () { t.classList.remove("is-pressed"); }); });
  });
})();

/* ---------- Widget style: Full-color, Clear, Tinted (cycles; Tinted opens a hue picker) ---------- */
(function () {
  "use strict";
  var root = document.documentElement, btn = document.querySelector("[data-wstyle-toggle]");
  var pop = document.getElementById("wstyle-pop"), hue = document.getElementById("wstyle-hue"), live = document.getElementById("wstyle-live");
  if (!btn || !pop || !hue) return;
  var MODES = ["full", "clear", "tinted"], NAMES = { full: "Full-color", clear: "Clear", tinted: "Tinted" };
  function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function mode() { return root.getAttribute("data-wstyle") || "full"; }
  var h = parseInt(getComputedStyle(root).getPropertyValue("--tint-h"), 10);
  if (!(h >= 0 && h < 360)) h = 285;
  hue.value = h; root.style.setProperty("--tint-h", h);

  function label() {
    var m = mode(), next = MODES[(MODES.indexOf(m) + 1) % 3];
    btn.setAttribute("aria-label", "Widget style: " + NAMES[m] + ". Switch to " + NAMES[next]);
    btn.setAttribute("aria-expanded", pop.hidden ? "false" : "true");
  }
  function place() {
    var r = btn.getBoundingClientRect(), w = pop.offsetWidth || 240;
    var left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12);
    pop.style.left = left + "px"; pop.style.top = (r.bottom + 10) + "px";
  }
  function openPop(open) {
    pop.hidden = !open;
    if (open) { place(); }
    label();
  }
  function set(m) {
    if (m === "full") root.removeAttribute("data-wstyle"); else root.setAttribute("data-wstyle", m);
    store("yz-wstyle", m === "full" ? null : m);
    openPop(m === "tinted");
    label();
    if (live) live.textContent = "Widgets: " + NAMES[m];
  }
  btn.addEventListener("click", function () { set(MODES[(MODES.indexOf(mode()) + 1) % 3]); });
  hue.addEventListener("input", function () { root.style.setProperty("--tint-h", hue.value); store("yz-wtint", hue.value); });
  document.addEventListener("pointerdown", function (e) { if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) openPop(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !pop.hidden) { openPop(false); btn.focus(); } });
  addEventListener("resize", function () { if (!pop.hidden) place(); });
  addEventListener("scroll", function () { if (!pop.hidden) place(); }, { passive: true });

  // phones: sit inside the bar right after the theme button (main.js moves that one)
  var nav = document.querySelector(".topnav"), theme = document.querySelector("[data-theme-toggle]"), mq = matchMedia("(max-width: 640px)");
  function dock() {
    if (!nav || !theme) return;
    if (theme.parentNode === nav) { if (btn.previousSibling !== theme) nav.insertBefore(btn, theme.nextSibling); btn.classList.add("in-nav"); }
    else { if (btn.parentNode === nav) document.body.insertBefore(btn, nav); btn.classList.remove("in-nav"); }
    if (!pop.hidden) place();
  }
  dock();
  mq.addEventListener ? mq.addEventListener("change", dock) : mq.addListener(dock);
  label();
})();

/* ---------- Liquid glass rim: the highlight follows the pointer around the card's edge ---------- */
(function () {
  "use strict";
  var grid = document.getElementById("grid");
  if (!grid || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  grid.querySelectorAll(":scope > .tile").forEach(function (t) {
    var rim = document.createElement("span");
    rim.className = "glass-rim"; rim.setAttribute("aria-hidden", "true");
    t.appendChild(rim);
    var raf = 0, x = 0, y = 0;
    t.addEventListener("pointermove", function (e) {
      if (still.matches || !document.documentElement.hasAttribute("data-wstyle")) return;
      var r = t.getBoundingClientRect(); x = e.clientX - r.left; y = e.clientY - r.top;
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; t.style.setProperty("--mx", x + "px"); t.style.setProperty("--my", y + "px"); });
    });
  });
})();

/* ---------- Reminders: category cards switch the list; product rows open an example; tasks check off (kept until midnight) ---------- */
(function () {
  "use strict";
  var tile = document.querySelector(".tile--reminders");
  if (!tile) return;
  function all(sel) { return [].slice.call(tile.querySelectorAll(sel)); }
  var rows = all(".rm-row"), checks = all(".rm-check"), cards = all(".rm-card"), lists = all(".rm-list");
  var pane = tile.querySelector(".rm-main"), scroller = tile.querySelector(".rm-scroll");
  var title = tile.querySelector("[data-rm-title]"), count = tile.querySelector("[data-rm-count]");
  var foot = tile.querySelector("[data-rm-foot]"), empty = tile.querySelector("[data-rm-empty]"), live = tile.querySelector("[data-rm-live]");
  var NOTES = {
    all: foot.textContent,
    p: "These don’t get checked off. They repeat every project.",
    h: "",
    s: "",
    done: "Product reminders never end up here."
  };
  var KEY = "yz-reminders", today = new Date().toDateString(), view = "all";

  // Product: one example open at a time
  function closeAll() { rows.forEach(function (r) { r.setAttribute("aria-expanded", "false"); document.getElementById(r.getAttribute("aria-controls")).hidden = true; }); }
  rows.forEach(function (row) {
    row.addEventListener("click", function () {
      var open = row.getAttribute("aria-expanded") !== "true";
      closeAll();
      if (open) { row.setAttribute("aria-expanded", "true"); document.getElementById(row.getAttribute("aria-controls")).hidden = false; }
    });
  });

  // Tasks
  function isOn(c) { return c.getAttribute("aria-checked") === "true"; }
  function idOf(c) { return c.closest("[data-rm]").getAttribute("data-rm"); }
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY) || "null"); return s && s.d === today && s.v === 3 ? s.done : null; } catch (e) { return null; } }
  function save(done) { try { localStorage.setItem(KEY, JSON.stringify({ v: 3, d: today, done: done })); } catch (e) {} }
  function openIn(key) { return all('[data-list="' + key + '"] .rm-check').filter(function (c) { return !isOn(c); }).length; }

  function render() {
    var n = { p: rows.length, h: openIn("h"), s: openIn("s") };
    n.all = n.p + n.h + n.s;
    n.done = checks.filter(isOn).length;
    Object.keys(n).forEach(function (k) { var el = tile.querySelector('[data-rm-c="' + k + '"]'); if (el) el.textContent = n[k]; });
    count.textContent = n[view];

    // Show what the selected card holds
    lists.forEach(function (l) {
      var key = l.getAttribute("data-list"), any = false;
      [].slice.call(l.querySelectorAll(".rm-item")).forEach(function (it) {
        var show = view === "all" || view === key || (view === "done" && it.classList.contains("is-done"));
        it.hidden = !show; if (show) any = true;
      });
      l.hidden = !any;
    });
    var none = !lists.some(function (l) { return !l.hidden; });
    empty.hidden = !none;
    empty.textContent = view === "done" ? "Nothing completed yet." : "All done.";
    var note = NOTES[view];
    if (view === "all" && n.h + n.s === 0) note = "All checked. The product ones are back tomorrow.";
    foot.textContent = note;
    foot.hidden = !note;
  }

  var done = load();
  if (!done) done = checks.filter(function (c) { return c.closest("[data-rm-default]"); }).map(idOf);
  checks.forEach(function (c) {
    var item = c.closest("[data-rm]"), id = item.getAttribute("data-rm");
    function set(on) { c.setAttribute("aria-checked", String(on)); item.classList.toggle("is-done", on); }
    set(done.indexOf(id) > -1);
    c.addEventListener("click", function () {
      var on = !isOn(c);
      set(on);
      done = checks.filter(isOn).map(idOf);
      save(done);
      live.textContent = item.querySelector(".rm-title").textContent + (on ? ": done." : ": not done.");
      // In Completed, an unchecked task leaves after a beat, like the app
      if (view === "done" && !on) setTimeout(render, 450); else render();
    });
  });

  // Cards: a tablist with arrow keys
  function select(card, focus) {
    view = card.getAttribute("data-rm-view");
    cards.forEach(function (c) { var on = c === card; c.setAttribute("aria-selected", String(on)); c.tabIndex = on ? 0 : -1; });
    tile.setAttribute("data-view", view);
    pane.setAttribute("aria-labelledby", card.id);
    title.textContent = card.querySelector(".rm-cl").textContent;
    closeAll();
    scroller.scrollTop = 0;
    render();
    if (focus) card.focus();
  }
  cards.forEach(function (card, i) {
    card.addEventListener("click", function () { select(card); });
    card.addEventListener("keydown", function (e) {
      var k = e.key, j = null;
      if (k === "ArrowRight" || k === "ArrowDown") j = (i + 1) % cards.length;
      if (k === "ArrowLeft" || k === "ArrowUp") j = (i - 1 + cards.length) % cards.length;
      if (k === "Home") j = 0;
      if (k === "End") j = cards.length - 1;
      if (j !== null) { e.preventDefault(); select(cards[j], true); }
    });
  });
  render();
})();

/* ---------- Clock: World / Alarms switch, the four cities' times, and the alarm switches ---------- */
(function () {
  "use strict";
  var tile = document.querySelector(".tile--clock");
  if (!tile) return;
  function all(sel) { return [].slice.call(tile.querySelectorAll(sel)); }
  var views = all("[data-ck-view]"), panels = all("[data-ck-panel]"), cities = all("[data-tz]"), switches = all("[data-ck-alarm]");

  // View switch
  views.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var v = btn.getAttribute("data-ck-view");
      views.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
      panels.forEach(function (p) { p.hidden = p.getAttribute("data-ck-panel") !== v; });
      tile.setAttribute("data-view", v);
    });
  });

  // World clocks
  var fmts = {};
  function parts(tz, now) {
    if (!fmts[tz]) fmts[tz] = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
    var o = {};
    fmts[tz].formatToParts(now).forEach(function (p) { if (p.type !== "literal") o[p.type] = +p.value; });
    return o;
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function offsetLabel(p, now) {
    var asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    var diffMin = Math.round((asUTC - (now.getTime() - now.getMilliseconds())) / 60000) + now.getTimezoneOffset();
    var h = diffMin / 60, abs = Math.abs(h);
    return (h < 0 ? "−" : "+") + (abs % 1 ? abs.toFixed(1) : abs) + "h";
  }
  function tick() {
    var now = new Date(), here = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    cities.forEach(function (li) {
      var p = parts(li.getAttribute("data-tz"), now);
      var days = Math.round((Date.UTC(p.year, p.month - 1, p.day) - here) / 86400000);
      var day = days === 0 ? "Today" : days > 0 ? "Tomorrow" : "Yesterday";
      li.querySelector("[data-ck-time]").textContent = p.hour + ":" + pad(p.minute);
      li.querySelector("[data-ck-off]").textContent = day + ", " + offsetLabel(p, now);
    });
  }
  tick();
  // Refresh on each new minute
  setTimeout(function () { tick(); setInterval(tick, 60000); }, (60 - new Date().getSeconds()) * 1000 + 50);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });

  // Alarms: all on by default; the ones turned off are remembered
  var KEY = "yz-alarms", off = [];
  try { off = JSON.parse(localStorage.getItem(KEY) || "[]"); if (!Array.isArray(off)) off = []; } catch (e) { off = []; }
  function paint(sw) {
    var on = off.indexOf(sw.getAttribute("data-ck-alarm")) < 0;
    sw.setAttribute("aria-checked", String(on));
    sw.closest(".ck-alarm").classList.toggle("is-off", !on);
  }
  switches.forEach(function (sw) {
    paint(sw);
    sw.addEventListener("click", function () {
      var t = sw.getAttribute("data-ck-alarm"), i = off.indexOf(t);
      if (i < 0) off.push(t); else off.splice(i, 1);
      try { localStorage.setItem(KEY, JSON.stringify(off)); } catch (e) {}
      paint(sw);
    });
  });
})();

/* ---------- Tips: rotate every few seconds (the active dot's fill sets the pace), pause on hover, focus or off screen; picking a dot stops the rotation ---------- */
(function () {
  "use strict";
  var tile = document.querySelector(".tile--tips");
  if (!tile) return;
  var items = [].slice.call(tile.querySelectorAll(".tp-item")), dots = [].slice.call(tile.querySelectorAll("[data-tip-go]"));
  var list = tile.querySelector(".tp-list"), act = tile.querySelector("[data-tip-act]");
  var screens = [].slice.call(tile.querySelectorAll(".tp-scr"));
  var cur = 0, hover = false, focus = false, seen = true;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) tile.classList.add("is-stopped");

  function show(i) {
    cur = (i + items.length) % items.length;
    items.forEach(function (it, k) { it.hidden = k !== cur; });
    screens.forEach(function (sc, k) { sc.toggleAttribute("hidden", k !== cur); });
    dots.forEach(function (d, k) { if (k === cur) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current"); });
    var it = items[cur];
    act.textContent = it.getAttribute("data-label");
    act.hidden = !it.getAttribute("data-go") && !it.getAttribute("data-click");
  }
  function paused() { tile.classList.toggle("is-paused", hover || focus || !seen); }

  // The active dot's fill animation ends after the tip's time: move on
  tile.addEventListener("animationend", function (e) {
    if (e.animationName !== "tp-fill" || tile.classList.contains("is-stopped")) return;
    show(cur + 1);
  });
  dots.forEach(function (d) {
    d.addEventListener("click", function () {
      tile.classList.add("is-stopped");
      list.setAttribute("aria-live", "polite");
      show(+d.getAttribute("data-tip-go"));
    });
  });
  tile.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { hover = true; paused(); } });
  tile.addEventListener("pointerleave", function () { hover = false; paused(); });
  tile.addEventListener("focusin", function () { focus = true; paused(); });
  tile.addEventListener("focusout", function (e) { if (!tile.contains(e.relatedTarget)) { focus = false; paused(); } });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { seen = es[0].isIntersecting; paused(); }, { threshold: 0.4 }).observe(tile);
  }

  // A click anywhere on the card (not on a dot or the button) moves to the next tip
  tile.addEventListener("click", function (e) {
    if (tile.closest(".is-editing") || e.target.closest("button, a")) return;
    var sel = window.getSelection && window.getSelection();
    if (sel && String(sel).length) return;
    show(cur + 1);
  });

  // "Show me" / "Try it": scroll to the feature and ring it, or press it
  act.addEventListener("click", function () {
    if (tile.closest(".is-editing")) return;
    var it = items[cur], go = it.getAttribute("data-go"), click = it.getAttribute("data-click");
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var target = go && document.querySelector(go), btn = click && document.querySelector(click);
    if (target) {
      target.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
      target.classList.remove("is-tip-target"); void target.offsetWidth; target.classList.add("is-tip-target");
      setTimeout(function () { target.classList.remove("is-tip-target"); }, 1700);
      if (btn) setTimeout(function () { btn.click(); }, still ? 0 : 500);
    } else if (btn) btn.click();
  });
  show(0);
})();

/* ---------- Messages: open a conversation and watch the reply type itself ----------
   Only the rows and the Back button are clickable. Leaving stops the run; opening again replays it. */
(function () {
  "use strict";
  var tile = document.querySelector(".tile--messages");
  if (!tile) return;
  var list = tile.querySelector(".ms-list"), head = tile.querySelector(".ms-head"), thread = tile.querySelector(".ms-thread");
  var chat = tile.querySelector("[data-ms-chat]"), compose = tile.querySelector(".ms-compose"), draft = tile.querySelector("[data-ms-draft]");
  var back = tile.querySelector("[data-ms-back]"), whoAv = tile.querySelector("[data-ms-av]"), whoName = tile.querySelector("[data-ms-name]");
  var count = tile.querySelector(".ms-count");
  if (!list || !thread) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var run = 0, opener = null;

  // Key clicks while the reply types and a short swoosh when it sends: the same synthesised tick as the Siri portrait.
  // Audio starts only after a click on a message, which is what lets the browser play it.
  var actx = null, noise = null;
  function audio() {
    if (!actx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; actx = new C(); }
    if (actx.state === "suspended") actx.resume();
    return actx;
  }
  function tick(deep) {
    if (!actx) return;
    if (!noise) {
      noise = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.015), actx.sampleRate);
      var d = noise.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    }
    var s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
    s.buffer = noise; f.type = "bandpass"; f.frequency.value = (deep ? 1500 : 2600) * (0.9 + Math.random() * 0.2); f.Q.value = 1.4;
    g.gain.value = deep ? 0.22 : 0.16; s.connect(f).connect(g).connect(actx.destination); s.start();
  }
  function swoosh() {
    if (!actx) return;
    var t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(1500, t + 0.14);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.25);
  }

  var THREADS = {
    yasmin: { time: "21:04", inText: "Did you take the trash out?", steps: [{ out: "Man, I forgot. Sorry mami" }] },
    mom: { time: "19:30", inText: "Don’t forget to bring back those plastic boxes!!", steps: [{ out: "OK okkk" }, { out: "Can I keep just one? 🙈" }] },
    eli: { time: "18:47", inText: "Wanna grab a beer on Thursday?", steps: [{ out: "Hell yeah 🍻" }] },
    dad: { time: "18:12", inText: "👍", inEmoji: true, steps: [{ out: "😩", emoji: true }] },
    ben: { time: "16:05", inText: "Are we going to billiards at 20:00, yeah?", steps: [{ out: "Sure thing bro, count me in 🎱" }] },
    spam: { time: "10:21", inText: "A loan for you up to 20,000 ILS! Just 45% interest! 100% legit!", steps: [
      { note: "This sender isn’t in your contacts. <span class=\"is-red\">Report Junk</span>" },
      { note: "<b>Unknown Sender</b> was reported as junk and blocked.", block: "You blocked this sender" }
    ] }
  };

  function wait(ms, my) { return new Promise(function (res, rej) { setTimeout(function () { my === run ? res() : rej("stop"); }, reduce ? 0 : ms); }); }
  function el(tag, cls, html) { var e = document.createElement(tag); e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function txt(tag, cls, t) { var e = document.createElement(tag); e.className = cls; e.textContent = t; return e; }
  function bottom() { chat.scrollTop = chat.scrollHeight; }
  function setDraft(t) { draft.textContent = t; compose.classList.toggle("has-text", !!t); }
  function updateCount() {
    var n = list.querySelectorAll(".ms-row.is-unread").length;
    if (count) { count.textContent = n ? n + " unread" : ""; count.hidden = !n; }
  }

  function play(t, my) {
    var p = wait(700, my);
    t.steps.forEach(function (st) {
      p = p.then(function () {
        if (st.note) {
          var n = el("p", "ms-note" + (st.red ? " ms-note--red" : ""), st.note);
          chat.appendChild(n); bottom();
          if (st.block) { compose.classList.add("is-blocked"); setDraft(""); draft.textContent = st.block; }
          return wait(1300, my);
        }
        var chars = Array.from(st.out), i = 0;
        compose.classList.add("is-typing");
        function type() {
          if (reduce) { setDraft(st.out); return Promise.resolve(); }
          if (i >= chars.length) return Promise.resolve();
          i++; setDraft(chars.slice(0, i).join("")); tick(chars[i - 1] === " ");
          return wait(45 + Math.random() * 55, my).then(type);
        }
        return type().then(function () { return wait(380, my); }).then(function () {
          compose.classList.add("is-sending");
          setTimeout(function () { compose.classList.remove("is-sending"); }, 160);
          setDraft(""); compose.classList.remove("is-typing"); swoosh();
          var old = chat.querySelector(".ms-status"); if (old) old.remove();
          chat.appendChild(txt("p", "ms-b ms-b--out" + (st.emoji ? " ms-b--emoji" : ""), st.out));
          chat.appendChild(txt("p", "ms-status", "Delivered"));
          bottom();
          return wait(900, my);
        });
      });
    });
    p.catch(function () {});
  }

  function open(btn) {
    var t = THREADS[btn.dataset.ms];
    if (!t) return;
    run++; var my = run; opener = btn; audio();
    var av = btn.querySelector(".ms-av"), name = btn.querySelector(".ms-top b");
    whoAv.innerHTML = av ? av.innerHTML : ""; whoName.innerHTML = name ? name.innerHTML : "";
    thread.setAttribute("aria-label", "Conversation with " + (name ? name.textContent.trim() : ""));
    chat.innerHTML = ""; compose.className = "ms-compose"; setDraft("");
    var when = el("p", "ms-when"); when.innerHTML = "<b>Today</b> " + t.time; chat.appendChild(when);
    chat.appendChild(txt("p", "ms-b ms-b--in" + (t.inEmoji ? " ms-b--emoji" : ""), t.inText));
    if (btn.classList.contains("is-unread")) {
      btn.classList.remove("is-unread");
      var vh = btn.querySelector(".visually-hidden"); if (vh) vh.remove();
      updateCount();
    }
    tile.dataset.view = "thread";
    thread.hidden = false;
    list.inert = true;
    back.focus({ preventScroll: true });
    play(t, my);
  }

  function close() {
    if (thread.hidden) return;
    run++;
    thread.hidden = true;
    list.inert = false;
    tile.dataset.view = "list";
    if (opener) opener.focus({ preventScroll: true });
  }

  list.addEventListener("click", function (e) {
    var btn = e.target.closest(".ms-row");
    if (btn) open(btn);
  });
  back.addEventListener("click", close);
  tile.addEventListener("keydown", function (e) { if (e.key === "Escape" && !thread.hidden) { e.preventDefault(); close(); } });
})();

/* ---------- Podcasts: the header arrows page the cover shelf; they dim at either end ---------- */
(function () {
  "use strict";
  var tile = document.querySelector(".tile--podcasts");
  if (!tile) return;
  var list = tile.querySelector(".pc-list"), btns = [].slice.call(tile.querySelectorAll("[data-pc-dir]"));
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function sync() {
    var max = list.scrollWidth - list.clientWidth - 2;
    btns[0].disabled = list.scrollLeft <= 2;
    btns[1].disabled = list.scrollLeft >= max;
  }
  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      list.scrollBy({ left: +b.dataset.pcDir * list.clientWidth * 0.85, behavior: reduce ? "auto" : "smooth" });
    });
  });
  list.addEventListener("scroll", sync, { passive: true });
  window.addEventListener("resize", sync);
  sync();
})();

/* ---------- Podcasts: a mock player that moves through the shows on its own (same idea as the Spotify tile) ----------
   Each show "plays" for 40 seconds; the purple pill counts down a pretend episode length in Hebrew. */
(function () {
  "use strict";
  var tile = document.querySelector(".tile--podcasts");
  if (!tile || !tile.querySelector(".pc-player")) return;
  var items = [].slice.call(tile.querySelectorAll(".pc-item")), list = tile.querySelector(".pc-list");
  var art = tile.querySelector(".pc-now-art"), nowT = tile.querySelector(".pc-now-t"), nowS = tile.querySelector(".pc-now-s");
  var left = tile.querySelector(".pc-left"), bar = tile.querySelector(".pc-progress i"), pill = tile.querySelector(".pc-pill");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var MINS = [106, 52, 74, 41, 88, 63, 35, 57, 96, 28, 47, 69, 44, 81, 38];   // pretend episode lengths, in minutes
  var CYCLE = 40000, cur = 0, prog = 0, last = 0, playing = !reduce, shown = -1, hoverList = false;

  items.forEach(function (it) {
    var eq = document.createElement("span"); eq.className = "pc-eq"; eq.setAttribute("aria-hidden", "true");
    eq.innerHTML = "<i></i><i></i><i></i>"; it.querySelector(".pc-card").appendChild(eq);
    var view = document.createElement("span"); view.className = "pc-view"; view.setAttribute("aria-hidden", "true");
    view.innerHTML = 'View<svg viewBox="0 0 24 24"><path d="M8 16L16 8M9.5 8H16v6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; it.querySelector(".pc-card").appendChild(view);
  });
  list.addEventListener("pointerenter", function () { hoverList = true; });
  list.addEventListener("pointerleave", function () { hoverList = false; });

  function heb(m) {
    var h = Math.floor(m / 60), r = m % 60;
    if (!h) return r + " דק׳";
    var hw = h === 1 ? "שעה" : h === 2 ? "שעתיים" : h + " שעות";
    return r ? hw + " ו" + r + " דק׳" : hw;
  }
  function setLeft() {
    var m = Math.max(1, Math.ceil(MINS[cur % MINS.length] * (1 - prog)));
    if (m !== shown) { shown = m; left.textContent = heb(m); }
  }
  function pick(k, follow) {
    cur = (k + items.length) % items.length; prog = 0; shown = -1;
    var it = items[cur];
    art.src = it.querySelector(".pc-art").getAttribute("src");
    nowT.textContent = it.querySelector(".pc-title").textContent;
    nowS.textContent = it.querySelector(".pc-sub").textContent || "Podcast";
    items.forEach(function (x, i) { x.classList.toggle("is-current", i === cur); });
    setLeft();
    // keep the playing cover in view, unless someone is browsing the shelf
    if (follow && !hoverList) {
      var c = it.offsetLeft - list.offsetLeft, pad = parseFloat(getComputedStyle(list).paddingLeft) || 0;
      if (c < list.scrollLeft || c + it.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollTo({ left: c - pad, behavior: reduce ? "auto" : "smooth" });
    }
  }
  function setPlaying(p) {
    playing = p; tile.classList.toggle("is-paused", !p);
    pill.setAttribute("aria-label", p ? "Pause" : "Play");
  }
  tile.addEventListener("click", function (e) {
    var b = e.target.closest("[data-pc]"); if (!b) return;
    var a = b.dataset.pc;
    if (a === "toggle") setPlaying(!playing);
    if (a === "next") pick(cur + 1, true);
    if (a === "prev") pick(cur - 1, true);
  });
  (function frame(t) {
    if (playing && last) { prog += (t - last) / CYCLE; if (prog >= 1) pick(cur + 1, true); else setLeft(); }
    last = t; bar.style.width = (prog * 100).toFixed(2) + "%"; requestAnimationFrame(frame);
  })(0);
  pick(0, false); setPlaying(playing);
})();

/* ---------- Intro: hovering "AI early adopter" shows two LinkedIn post cards ---------- */
(function () {
  "use strict";
  var tag = document.querySelector(".ai-tag"), pop = document.getElementById("ai-posts");
  if (!tag || !pop) return;
  var hideT = null, showT = null;
  function place() {
    var r = tag.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    var left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12)), top = r.bottom + 10;
    if (top + h > window.innerHeight - 12 && r.top - h - 10 > 12) top = r.top - h - 10;
    pop.style.left = left + "px"; pop.style.top = top + "px";
  }
  function open() {
    clearTimeout(hideT); if (pop.classList.contains("is-open")) return;
    pop.hidden = false; place(); void pop.offsetWidth;
    pop.classList.add("is-open"); tag.setAttribute("aria-expanded", "true");
  }
  function close(now) {
    clearTimeout(showT); clearTimeout(hideT);
    hideT = setTimeout(function () {
      pop.classList.remove("is-open"); tag.setAttribute("aria-expanded", "false");
      setTimeout(function () { if (!pop.classList.contains("is-open")) pop.hidden = true; }, 250);
    }, now ? 0 : 180);
  }
  var hover = window.matchMedia("(hover: hover)");
  [tag, pop].forEach(function (el) {
    el.addEventListener("mouseenter", function () { if (!hover.matches) return; clearTimeout(hideT); showT = setTimeout(open, 80); });
    el.addEventListener("mouseleave", function () { if (hover.matches) close(); });
  });
  tag.addEventListener("click", function () { pop.classList.contains("is-open") ? close(true) : open(); });
  tag.addEventListener("focus", function () { if (hover.matches) open(); });
  document.addEventListener("focusin", function (e) { if (!tag.contains(e.target) && !pop.contains(e.target)) close(true); });
  document.addEventListener("click", function (e) { if (!tag.contains(e.target) && !pop.contains(e.target)) close(true); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && pop.classList.contains("is-open")) { close(true); tag.focus(); } });
  window.addEventListener("scroll", function () { if (pop.classList.contains("is-open")) place(); }, { passive: true });
  window.addEventListener("resize", function () { if (pop.classList.contains("is-open")) place(); });
})();
