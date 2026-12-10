/* About: a Notes window. Section rows scroll the note and follow what's on screen; on wide
   screens the toolbar button hides both sidebars; the compose button opens a temporary note. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---------- Theme toggle sits inside the nav on phones (same as the homepage) ---------- */
  var themeBtn = $(".theme-toggle"), nav = $(".topnav"), mqPhone = window.matchMedia("(max-width: 640px)");
  function placeTheme() {
    if (mqPhone.matches) { nav.insertBefore(themeBtn, nav.firstChild); themeBtn.classList.add("in-nav"); }
    else { document.body.insertBefore(themeBtn, nav); themeBtn.classList.remove("in-nav"); }
  }
  placeTheme(); mqPhone.addEventListener ? mqPhone.addEventListener("change", placeTheme) : mqPhone.addListener(placeTheme);

  /* ---------- Notes ---------- */
  var win = $(".ab-window"), editor = $(".ab-editor"), doc = $(".ab-document"), draft = $(".ab-draft");
  var rows = $$('.ab-row[href^="#"]'), draftRow = $(".ab-row--draft");
  var sections = rows.map(function (r) { return document.getElementById(r.hash.slice(1)); });
  var mqWide = window.matchMedia("(min-width: 701px)");   // below this the page scrolls, not the editor
  var held = null, holdTimer = 0, frame = 0;

  function select(row) { $$(".ab-row").forEach(function (r) { r.classList.toggle("is-selected", r === row); }); }
  function hold(sec) { held = sec; clearTimeout(holdTimer); holdTimer = setTimeout(function () { held = null; }, 1000); }

  // Scroll only the note (the page itself stays put), or the page on phones where the note isn't a scroller
  function goTo(sec, smooth) {
    var behavior = smooth && !reduce ? "smooth" : "auto";
    if (mqWide.matches) editor.scrollTo({ top: sec.getBoundingClientRect().top - editor.getBoundingClientRect().top + editor.scrollTop - 28, behavior: behavior });
    else window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY - 72, behavior: behavior });
  }
  function showAbout(row, sec) {
    doc.hidden = false; draft.hidden = true; select(row);
    if (sec) { hold(sec); requestAnimationFrame(function () { goTo(sec, true); }); }
    history.replaceState(null, "", row.hash);
  }
  rows.forEach(function (row, i) {
    row.addEventListener("click", function (e) { e.preventDefault(); showAbout(row, sections[i]); });
  });

  // One row is lit: the last section whose top has passed a line a quarter of the way down
  function onScreen() {
    var box = mqWide.matches ? editor.getBoundingClientRect() : { top: 0, height: window.innerHeight };
    var scroller = mqWide.matches ? editor : document.scrollingElement;
    if (scroller.scrollTop + (mqWide.matches ? editor.clientHeight : window.innerHeight) >= scroller.scrollHeight - 2) return sections[sections.length - 1];
    var line = box.top + box.height * 0.25, cur = sections[0];
    for (var i = 0; i < sections.length; i++) { if (sections[i].getBoundingClientRect().top > line) break; cur = sections[i]; }
    return cur;
  }
  function sync() {
    frame = 0;
    if (!draft.hidden) return;
    var sec = onScreen();
    if (held) { if (sec !== held) return; held = null; }
    var row = rows[sections.indexOf(sec)];
    if (row && !row.classList.contains("is-selected")) select(row);
  }
  function onScroll() { if (!frame) frame = requestAnimationFrame(sync); }
  editor.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });

  // Opened with a section in the address (about.html#writing): go straight there
  if (location.hash) {
    var start = rows.filter(function (r) { return r.hash === location.hash; })[0];
    if (start) { select(start); var s0 = sections[rows.indexOf(start)]; hold(s0); goTo(s0, false); }
  }

  /* ---------- Hide the sidebars (wide screens) ---------- */
  var toggle = $(".ab-sidebar-toggle");
  toggle.addEventListener("click", function () {
    var hidden = win.classList.toggle("is-sidebar-hidden");
    toggle.setAttribute("aria-expanded", String(!hidden));
    toggle.setAttribute("aria-label", hidden ? "Show Notes sidebars" : "Hide Notes sidebars");
  });

  /* ---------- Temporary note (lives only in this page) ---------- */
  var compose = $(".ab-compose"), title = $(".ab-draft-title"), body = $(".ab-draft-body"), made = false;
  function setCount(n) {
    var label = n + " notes";
    $(".ab-note-count").textContent = label; $(".ab-folder-count").textContent = n; $(".ab-account small").textContent = label;
  }
  function showDraft() {
    if (!made) { made = true; draftRow.hidden = false; setCount(rows.length + 1); compose.setAttribute("aria-label", "Open temporary note"); }
    doc.hidden = true; draft.hidden = false; editor.scrollTop = 0; select(draftRow);
    if (!mqWide.matches) window.scrollTo(0, 0);
    history.replaceState(null, "", location.pathname);
    requestAnimationFrame(function () { title.focus(); });
  }
  compose.addEventListener("click", showDraft);
  draftRow.addEventListener("click", showDraft);
  /* ---------- Pictures open bigger ---------- */
  var box = $(".ab-lightbox"), boxImg = box && $("img", box), opener = null;
  $$(".ab-pic").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (!box || typeof box.showModal !== "function") { window.open(btn.dataset.full, "_blank", "noopener"); return; }
      opener = btn; boxImg.src = btn.dataset.full; boxImg.alt = $("img", btn).alt; box.showModal();
    });
  });
  if (box && typeof box.showModal === "function") {
    $(".ab-lightbox-close", box).addEventListener("click", function () { box.close(); });
    box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
    box.addEventListener("close", function () { if (opener) opener.focus(); });
  }

  $(".ab-draft-back").addEventListener("click", function () { showAbout(rows[0], sections[0]); });
  title.addEventListener("input", function () { $("strong", draftRow).textContent = title.value.trim() || "New Note"; });
  body.addEventListener("input", function () {
    var t = body.innerText.trim().replace(/\s+/g, " ");
    $("span", draftRow).textContent = t ? t.slice(0, 90) : "Start typing…";
  });
})();

/* The subtitle: the role word after "Product" cycles, like the home page intro */
(function () {
  var box = document.querySelector(".ab-eyebrow .role-rot");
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

/* ---------- Story time: tap a polaroid to see the photo in full ---------- */
(function () {
  "use strict";
  var box = document.querySelector(".ab-storybox"), btns = [].slice.call(document.querySelectorAll(".ab-polaroid-btn"));
  if (!box || !btns.length) return;
  var img = box.querySelector("img"), when = box.querySelector(".ab-storybox-when"), title = box.querySelector(".ab-storybox-title");
  var prev = box.querySelector(".ab-storybox-prev"), next = box.querySelector(".ab-storybox-next"), at = 0, opener = null;
  function info(b) { var it = b.closest(".ab-story-item"); return { when: it.querySelector(".ab-story-when").textContent, title: it.querySelector("h3").textContent }; }
  btns.forEach(function (b) { var i = info(b); b.setAttribute("aria-label", "View photo: " + i.when + ", " + i.title); });
  function show(i) {
    at = Math.max(0, Math.min(btns.length - 1, i));
    var b = btns[at], d = info(b);
    img.src = b.querySelector("img").getAttribute("src"); img.alt = d.title + " (" + d.when + ")";
    when.textContent = d.when; title.textContent = d.title;
    prev.disabled = at === 0; next.disabled = at === btns.length - 1;
    if (img.complete && img.naturalWidth) fit(); else img.onload = fit;
  }
  // Size the photo to fit the screen, so the frame hugs it
  function fit() {
    if (!img.naturalWidth) return;
    var mw = Math.min(820, window.innerWidth - 56), mh = window.innerHeight - 150;
    img.style.width = Math.round(Math.min(img.naturalWidth, mw, mh * img.naturalWidth / img.naturalHeight)) + "px";
  }
  window.addEventListener("resize", function () { if (box.open) fit(); });
  btns.forEach(function (b, i) {
    b.addEventListener("click", function () {
      opener = b; show(i);
      if (typeof box.showModal === "function") box.showModal(); else window.open(img.src, "_blank", "noopener");
    });
  });
  box.querySelector(".ab-storybox-close").addEventListener("click", function () { box.close(); });
  prev.addEventListener("click", function () { show(at - 1); });
  next.addEventListener("click", function () { show(at + 1); });
  box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
  box.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { show(at - 1); e.preventDefault(); }
    else if (e.key === "ArrowRight") { show(at + 1); e.preventDefault(); }
  });
  box.addEventListener("close", function () { if (opener) opener.focus(); });
})();
