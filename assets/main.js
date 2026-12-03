(function () {
  "use strict";
  var root = document.documentElement;
  var base = document.body.getAttribute("data-root") || "";
  var cfg = window.SITE_CONFIG || {};

  /* ---------- Storage helpers ---------- */
  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { return null; }
  }

  /* ---------- Contact details from config ---------- */
  document.querySelectorAll("[data-email-link]").forEach(function (a) { if (cfg.email) a.href = "mailto:" + cfg.email; });
  document.querySelectorAll("[data-email-text]").forEach(function (s) { if (cfg.email) s.textContent = cfg.email; });
  document.querySelectorAll("[data-phone-link]").forEach(function (a) { if (cfg.phone) a.href = "tel:" + cfg.phone.replace(/[^+\d]/g, ""); });
  document.querySelectorAll("[data-phone-text]").forEach(function (s) { if (cfg.phone) s.textContent = cfg.phone; });

  /* ---------- Theme ---------- */
  var savedTheme = store("yz-theme");
  if (savedTheme === "light" || savedTheme === "dark") root.setAttribute("data-theme", savedTheme);

  function currentTheme() {
    var t = root.getAttribute("data-theme");
    if (t) return t;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function syncThemeButton() {
    var btn = document.querySelector("[data-theme-toggle]");
    if (!btn) return;
    var next = currentTheme() === "dark" ? "light" : "dark";
    btn.setAttribute("aria-label", "Switch to " + next + " mode");
  }
  function toggleTheme() {
    var next = currentTheme() === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    store("yz-theme", next);
    syncThemeButton();
  }
  var themeBtn = document.querySelector("[data-theme-toggle]");
  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);
  syncThemeButton();

  /* ---------- Profile pictures follow the portrait (pixel art or photo, switched by Siri on Home) ---------- */
  var AVATARS = { pixel: base + "assets/yarden-pixel.jpg", photo: base + "assets/yarden-portrait.jpg" };
  window.yzSetAvatars = function (look) {
    if (!AVATARS[look]) look = "pixel";
    document.querySelectorAll("img[data-avatar]").forEach(function (img) {
      if (img.getAttribute("src") !== AVATARS[look]) img.src = AVATARS[look];
      if (img.dataset.avatar === "labelled") img.alt = look === "photo" ? "Photo of Yarden" : "Pixel-art portrait of Yarden";
    });
  };
  (function () {
    var portrait = document.querySelector(".tile--avatar[data-look], .ab-portrait[data-look]"), look = "pixel";
    if (portrait) look = portrait.dataset.look;   // Home and About decide their own look on load
    else { try { look = sessionStorage.getItem("yz-look") || "pixel"; } catch (e) {} }
    window.yzSetAvatars(look);
  })();

  /* ---------- Toast ---------- */
  var toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  document.body.appendChild(toast);
  var toastTimer;
  window.showToast = showToast;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("is-visible"); }, 2200);
  }

  /* ---------- Copy email ---------- */
  document.querySelectorAll("[data-copy-email]").forEach(function (el) {
    el.addEventListener("click", function () {
      var text = cfg.email || "";
      var fallback = function () { window.location.href = "mailto:" + text; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { showToast("Email copied to clipboard"); }, fallback);
      } else { fallback(); }
    });
  });

  /* ---------- Tabs (ARIA tablist with arrow keys) ---------- */
  document.querySelectorAll("[role='tablist']:not(.mail-tabs):not([data-own-tabs])").forEach(function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll("[role='tab']"));
    var isFilter = list.getAttribute("data-mode") === "filter";
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        var panelId = t.getAttribute("aria-controls");
        var panel = panelId && document.getElementById(panelId);
        if (panel && !isFilter) panel.hidden = !on;
      });
      if (focus) tab.focus();
      if (isFilter) {
        var filter = tab.getAttribute("data-filter");
        var target = document.getElementById(list.getAttribute("data-target"));
        if (target) {
          target.querySelectorAll("[data-tags]").forEach(function (card) {
            var tags = card.getAttribute("data-tags").split(" ");
            card.hidden = !(filter === "all" || tags.indexOf(filter) !== -1);
          });
        }
      }
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { select(tab, false); });
      tab.addEventListener("keydown", function (e) {
        var idx = null;
        if (e.key === "ArrowRight") idx = (i + 1) % tabs.length;
        if (e.key === "ArrowLeft") idx = (i - 1 + tabs.length) % tabs.length;
        if (e.key === "Home") idx = 0;
        if (e.key === "End") idx = tabs.length - 1;
        if (idx !== null) { e.preventDefault(); select(tabs[idx], true); }
      });
    });
  });

  /* ---------- Summary / full story toggle ---------- */
  var modeBtns = document.querySelectorAll("[data-read-mode]");
  function setMode(mode) {
    document.body.classList.toggle("is-summary", mode === "summary");
    modeBtns.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-read-mode") === mode ? "true" : "false"); });
    store("yz-read-mode", mode);
  }
  if (modeBtns.length) {
    modeBtns.forEach(function (b) { b.addEventListener("click", function () { setMode(b.getAttribute("data-read-mode")); }); });
    setMode("summary");   // every case study opens on the summary; "Full story" is one click away
  }

  /* ---------- Scroll spy (nav + toc) ---------- */
  function spy(links, rootMargin) {
    var map = {};
    links.forEach(function (a) {
      var id = (a.getAttribute("href") || "").split("#")[1];
      var sec = id && document.getElementById(id);
      if (sec) map[id] = { link: a, sec: sec };
    });
    var ids = Object.keys(map);
    if (!ids.length || !("IntersectionObserver" in window)) return;
    var visible = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { visible[en.target.id] = en.isIntersecting; });
      var active = null;
      for (var i = 0; i < ids.length; i++) { if (visible[ids[i]]) { active = ids[i]; break; } }
      ids.forEach(function (id) {
        var on = id === active;
        map[id].link.classList.toggle("is-active", on);
        if (map[id].link.closest(".nav")) {
          if (on) map[id].link.setAttribute("aria-current", "true");
          else map[id].link.removeAttribute("aria-current");
        }
      });
    }, { rootMargin: rootMargin });
    ids.forEach(function (id) { io.observe(map[id].sec); });
  }
  spy(Array.prototype.slice.call(document.querySelectorAll(".nav a[href^='#']")), "-35% 0px -60% 0px");
  spy(Array.prototype.slice.call(document.querySelectorAll(".toc a")), "-20% 0px -70% 0px");

  /* ---------- Reveal on scroll ---------- */
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var reveals = document.querySelectorAll(".reveal");
  if (!reduce && "IntersectionObserver" in window) {
    root.classList.add("js");
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); rio.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    reveals.forEach(function (el) { rio.observe(el); });
  }

  /* ---------- Spotlight search (⌘K) ---------- */
  var onHome = !!document.querySelector(".tile--office");
  var isDark = function () { return document.documentElement.getAttribute("data-theme") === "dark" || (!document.documentElement.getAttribute("data-theme") && window.matchMedia("(prefers-color-scheme: dark)").matches); };
  var HOME_ACTIONS = {
    officehours: function () {
      var tile = document.querySelector(".tile--office");
      if (!tile) return;
      tile.scrollIntoView({ block: "center", behavior: lessMotion() ? "auto" : "smooth" });
      setTimeout(function () {
        var slot = tile.querySelector(".ch-slot");
        if (slot && slot.getAttribute("aria-expanded") !== "true") slot.click();
      }, lessMotion() ? 0 : 450);
    }
  };
  function lessMotion() { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function onHomepage(name) { if (onHome) HOME_ACTIONS[name](); else window.location.href = base + "index.html?spotlight=" + name; }

  var items = [
    { id: "officehours", g: "Actions", e: "📅", t: "Book office hours", s: "A free 30 min video chat with Yarden", a: "Book", w: "office hours book call chat meeting advice calendar", run: function () { onHomepage("officehours"); } },
    { id: "theme", g: "Actions", e: "🌗", get t() { return isDark() ? "Turn on light mode" : "Turn on dark mode"; }, s: "Change how the site looks", a: "Switch", w: "dark light mode theme appearance", run: toggleTheme },
    { g: "Actions", e: "✉️", t: "Email Yarden", s: cfg.email || "", a: "Write an email", w: "email contact mail message", u: "mailto:" + (cfg.email || "") },
    { g: "Actions", e: "📋", t: "Copy Yarden’s email address", s: cfg.email || "", a: "Copy", w: "copy email clipboard", run: function () {
      if (navigator.clipboard) navigator.clipboard.writeText(cfg.email || "").then(function () { showToast("Email address copied"); }, function () { showToast(cfg.email || ""); });
      else showToast(cfg.email || "");
    } },
    { id: "home", g: "Pages", e: "🏠", t: "Home", s: "Back to the widgets", w: "home start", u: base + "index.html" },
    { id: "about", g: "Pages", e: "👋", t: "About", s: "Who Yarden is, in short", w: "about background bio", u: base + "about.html" },
    { id: "writing", g: "Pages", e: "✍️", t: "Writing", s: "Posts on UX and product, in Hebrew", w: "writing posts blog linkedin thoughts", u: base + "writing.html" },
    { id: "archive", g: "Pages", e: "💬", t: "Archive", s: "Side projects and old work, as a chat", w: "archive side projects logos marketing foly reporto dazn ivory", u: base + "archive.html" },
    { id: "books", g: "Pages", e: "📚", t: "Books", s: "The books on my shelf", w: "books reading shelf library read", u: base + "books.html" },
    { id: "projects", g: "Pages", e: "🗂️", t: "Projects", s: "Selected case studies", w: "projects work case studies portfolio", u: base + "projects.html" },
    { g: "Case studies", e: "🐦", t: "Hummingbird", s: "Legacy platform", w: "case study", u: base + "work/hummingbird.html" },
    { g: "Case studies", e: "🎨", t: "Retina UI", s: "Design system", w: "case study", u: base + "work/retina.html" },
    { g: "Case studies", e: "⚙️", t: "Scenarios", s: "Automation framework", w: "case study", u: base + "work/scenarios.html" },
    { g: "Case studies", e: "⌨️", t: "K70M keypad", s: "Hardware interface", w: "case study", u: base + "work/k70m.html" },
    { g: "Case studies", e: "🧠", t: "FACTS", s: "Growth & retention", w: "case study app", u: base + "work/facts.html" },
    { id: "cv", g: "Links", e: "📄", t: "Download CV", s: "PDF", a: "Open PDF", w: "cv resume pdf", u: cfg.cv, x: true },
    { id: "linkedin", g: "Links", e: "💼", t: "LinkedIn", s: "Posts and profile", a: "Open linkedin.com", w: "linkedin posts profile writing", u: cfg.linkedin, x: true }
  ];
  function byId(id) { return items.filter(function (i) { return i.id === id; })[0]; }
  function suggestions() {
    return [{ group: "Siri Suggestions", items: ["officehours", "theme", "about", "projects", "linkedin", "cv"].map(byId).filter(Boolean) }];
  }
  function search(raw) {
    var q = raw.trim().toLowerCase(), groups = [], seen = {};
    items.forEach(function (it) {
      if ((it.t + " " + it.s + " " + it.w + " " + it.g).toLowerCase().indexOf(q) === -1) return;
      if (!seen[it.g]) { seen[it.g] = { group: it.g, items: [] }; groups.push(seen[it.g]); }
      seen[it.g].items.push(it);
    });
    return groups;
  }

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function icon(it) { var i = el("span", "sl-icon sl-icon--emoji", it.e); i.setAttribute("aria-hidden", "true"); return i; }

  var dialog = el("dialog", "spotlight");
  dialog.setAttribute("aria-label", "Spotlight Search");
  dialog.innerHTML =
    '<div class="sl-panel">' +
      '<div class="sl-bar">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20 20"/></svg>' +
        '<input class="sl-input" type="text" role="combobox" aria-expanded="true" aria-controls="sl-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Spotlight Search" aria-label="Spotlight Search">' +
        '<button class="sl-cancel" type="button">Cancel</button>' +
      '</div>' +
      '<div class="sl-body"><div class="sl-list" id="sl-list" role="listbox" aria-label="Results"></div><div class="sl-preview" aria-hidden="true"></div></div>' +
      '<p class="sl-sr" role="status" aria-live="polite"></p>' +
    '</div>';
  document.body.appendChild(dialog);
  var input = dialog.querySelector(".sl-input"), list = dialog.querySelector(".sl-list");
  var preview = dialog.querySelector(".sl-preview"), live = dialog.querySelector(".sl-sr");
  var rows = [], selected = 0;

  function render() {
    var raw = input.value, groups = raw.trim() ? search(raw) : suggestions();
    rows = []; list.innerHTML = "";
    groups.forEach(function (g, gi) {
      var box = el("div", "sl-group"); box.setAttribute("role", "group");
      var head = el("p", "sl-group-name", g.group); head.id = "sl-g" + gi;
      box.setAttribute("aria-labelledby", head.id); box.appendChild(head);
      g.items.forEach(function (it) {
        var n = rows.length; rows.push(it);
        var row = el("div", "sl-row"); row.id = "sl-r" + n; row.setAttribute("data-n", n); row.setAttribute("role", "option");
        var text = el("span", "sl-text");
        text.appendChild(el("span", "sl-title", it.t));
        if (it.s) text.appendChild(el("span", "sl-sub", it.s));
        row.appendChild(icon(it)); row.appendChild(text);
        if (it.x) row.appendChild(el("span", "sl-out", "↗"));
        box.appendChild(row);
      });
      list.appendChild(box);
    });
    dialog.classList.toggle("has-results", rows.length > 0);
    live.textContent = raw.trim() ? (rows.length ? rows.length + " result" + (rows.length === 1 ? "" : "s") : "No results") : "";
    select(Math.min(selected, Math.max(0, rows.length - 1)), false);
  }
  function select(n, scroll) {
    selected = n;
    list.querySelectorAll(".sl-row.is-selected").forEach(function (r) { r.classList.remove("is-selected"); r.setAttribute("aria-selected", "false"); });
    var row = document.getElementById("sl-r" + n);
    if (!row) { input.removeAttribute("aria-activedescendant"); preview.innerHTML = ""; return; }
    row.classList.add("is-selected"); row.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", row.id);
    if (scroll !== false) row.scrollIntoView({ block: "nearest" });
    showPreview(rows[n]);
  }
  function showPreview(it) {
    var box = el("div", "sl-pv");
    var ic = icon(it); box.appendChild(ic);
    box.appendChild(el("p", "sl-pv-title", it.t));
    if (it.s) box.appendChild(el("p", "sl-pv-text", it.s));
    var hint = el("p", "sl-pv-hint"); hint.appendChild(el("kbd", "", "↵"));
    hint.appendChild(document.createTextNode(" " + (it.a || "Open")));
    box.appendChild(hint);
    preview.innerHTML = ""; preview.appendChild(box);
  }
  function run(n) {
    var it = rows[n]; if (!it) return;
    close();
    if (it.run) { it.run(); return; }
    if (it.x) window.open(it.u, "_blank", "noopener"); else window.location.href = it.u;
  }
  function close() { if (dialog.open) dialog.close(); }
  function openPalette() {
    if (dialog.open) return;
    input.value = ""; selected = 0; render();
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    input.focus();
  }
  input.addEventListener("input", function () { selected = 0; render(); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (rows.length) select((selected + 1) % rows.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); if (rows.length) select((selected - 1 + rows.length) % rows.length); }
    if (e.key === "Enter") { e.preventDefault(); run(selected); }
  });
  list.addEventListener("mousemove", function (e) { var r = e.target.closest(".sl-row"); if (r && +r.getAttribute("data-n") !== selected) select(+r.getAttribute("data-n"), false); });
  list.addEventListener("click", function (e) { var r = e.target.closest(".sl-row"); if (r) run(+r.getAttribute("data-n")); });
  dialog.querySelector(".sl-cancel").addEventListener("click", close);
  dialog.addEventListener("click", function (e) { if (e.target === dialog) close(); });
  document.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); dialog.open ? close() : openPalette(); }
  });
  document.querySelectorAll("[data-palette]").forEach(function (b) { b.addEventListener("click", openPalette); });
  // Arrived from another page's Spotlight with a homepage-only action
  var want = new URLSearchParams(window.location.search).get("spotlight");
  if (want && onHome && HOME_ACTIONS[want]) window.addEventListener("load", function () { setTimeout(HOME_ACTIONS[want], 300); });

  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  document.querySelectorAll("[data-mod-key]").forEach(function (k) { k.textContent = isMac ? "⌘K" : "Ctrl K"; });

  /* ---------- Footer year ---------- */
  document.querySelectorAll("[data-year]").forEach(function (y) { y.textContent = new Date().getFullYear(); });
})();

/* Segmented controls: one sliding thumb under the selected option (see styles.css). It follows aria-selected
   and aria-pressed, so it works however the selection changes: clicks, arrow keys or code. */
(function () {
  "use strict";
  document.querySelectorAll(".segmented, .sv-tabs").forEach(function (box) {
    var thumb = document.createElement("span");
    thumb.className = "seg-thumb no-anim"; thumb.setAttribute("aria-hidden", "true");
    box.insertBefore(thumb, box.firstChild);
    box.classList.add("has-thumb");
    function place(animate) {
      var on = box.querySelector('button[aria-selected="true"], button[aria-pressed="true"]');
      if (!on) { thumb.style.width = "0"; return; }
      if (!animate) thumb.classList.add("no-anim");
      thumb.style.left = on.offsetLeft + "px";
      thumb.style.width = on.offsetWidth + "px";
      if (!animate) { void thumb.offsetWidth; thumb.classList.remove("no-anim"); }
    }
    place(false);
    new MutationObserver(function () { place(true); }).observe(box, { subtree: true, attributes: true, attributeFilter: ["aria-selected", "aria-pressed"] });
    if (window.ResizeObserver) new ResizeObserver(function () { place(false); }).observe(box);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place(false); });
  });
})();


/* Projects or Home <-> case study: only the icon of the project you open (or come back from) travels.
   Nothing carries a fixed view-transition-name; we name just that one icon at navigation time. */
(function () {
  "use strict";
  var NAME = "cs-icon";
  function page(u) { try { return new URL(u, location.href).pathname.replace(/\/index\.html$/, "/"); } catch (e) { return ""; } }
  function isCase(p) { return /\/work\/[^/]+\.html$/.test(p); }
  function isProjects(p) { return /\/projects\.html$/.test(p); }
  function isHome(p) { return /\/$/.test(p); }
  // The icon on this page that stands for the case study at path p
  function iconFor(p) {
    var here = page(location.href);
    if (isCase(here) && page(here) === p) return document.querySelector(".cs2-head .cs2-icon");
    if (isProjects(here)) {
      var links = document.querySelectorAll(".pj-story[href]");
      for (var i = 0; i < links.length; i++) if (page(links[i].href) === p) return links[i].querySelector(".pj-icon");
    }
    if (isHome(here)) {
      var tiles = document.querySelectorAll("a.tile[href]");
      for (var j = 0; j < tiles.length; j++) if (page(tiles[j].href) === p) return tiles[j].querySelector(".fc-icon");
    }
    return null;
  }
  function name(el, vt) {
    if (!el) return;
    el.style.viewTransitionName = NAME;
    if (vt && vt.finished) vt.finished.finally(function () { el.style.viewTransitionName = ""; });
  }
  function hub(p) { return isProjects(p) || isHome(p); }
  function paired(a, b) { return (hub(a) && isCase(b)) || (isCase(a) && hub(b)); }
  // Came to a case study from Home: its back link returns Home (so the icon can fly back into its widget)
  (function () {
    var back = document.querySelector(".cs2-back");
    if (!back || !isCase(page(location.href))) return;
    var from = "";
    try { if (document.referrer && new URL(document.referrer).origin === location.origin) from = page(document.referrer); } catch (e) {}
    try { if (from) sessionStorage.setItem("yz-case-from:" + page(location.href), isHome(from) ? "home" : "other"); else from = sessionStorage.getItem("yz-case-from:" + page(location.href)) === "home" ? "/" : ""; } catch (e) {}
    if (!isHome(from)) return;
    back.setAttribute("href", "../index.html");
    var label = back.lastChild;
    if (label && label.nodeType === 3) label.textContent = "Home";
  })();
  // Old page: name the icon for the project we're going to (Projects) or the one we're on (case study)
  window.addEventListener("pageswap", function (e) {
    if (!e.viewTransition || !e.activation || !e.activation.entry) return;
    var from = page(location.href), to = page(e.activation.entry.url);
    if (!paired(from, to)) return;
    name(iconFor(isCase(to) ? to : from), e.viewTransition);
  });
  // New page: name the matching icon
  window.addEventListener("pagereveal", function (e) {
    if (!e.viewTransition || !window.navigation || !navigation.activation || !navigation.activation.from) return;
    var from = page(navigation.activation.from.url), here = page(location.href);
    if (!paired(from, here)) return;
    name(iconFor(isCase(here) ? here : from), e.viewTransition);
  });
})();


/* ---------- Phones: the top bar becomes the current page + a menu button; the links open as a list ---------- */
(function () {
  "use strict";
  var nav = document.querySelector(".topnav");
  if (!nav) return;
  var mq = window.matchMedia("(max-width: 640px)");
  var links = Array.prototype.slice.call(nav.querySelectorAll(".topnav-link"));
  var active = nav.querySelector(".topnav-link.is-active") || nav.querySelector('.topnav-link[aria-current="page"]');
  var label = active ? active.childNodes[0].textContent.trim() : "Menu";
  if (!nav.id) nav.id = "site-nav";

  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "nav-burger";
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", nav.id);
  btn.innerHTML = '<span class="nav-burger-label">' + label + '</span>' +
    '<span class="nav-burger-icon" aria-hidden="true"><i></i><i></i><i></i></span>' +
    '<span class="visually-hidden">: open menu</span>';
  nav.appendChild(btn);

  function setOpen(open) {
    nav.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.querySelector(".visually-hidden").textContent = open ? ": close menu" : ": open menu";
  }
  btn.addEventListener("click", function () { setOpen(!nav.classList.contains("is-open")); });
  links.forEach(function (a) { a.addEventListener("click", function () { setOpen(false); }); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.classList.contains("is-open")) { setOpen(false); btn.focus(); }
  });
  document.addEventListener("click", function (e) {
    if (nav.classList.contains("is-open") && !nav.contains(e.target)) setOpen(false);
  });

  // the theme button lives inside the bar on phones, on every page
  var theme = document.querySelector(".theme-toggle");
  function place() {
    if (!mq.matches) setOpen(false);
    if (!theme) return;
    if (mq.matches) { if (theme.parentNode !== nav) nav.insertBefore(theme, nav.firstChild); theme.classList.add("in-nav"); }
    else if (theme.parentNode === nav) { document.body.insertBefore(theme, nav); theme.classList.remove("in-nav"); }
  }
  place();
  mq.addEventListener ? mq.addEventListener("change", place) : mq.addListener(place);
})();
