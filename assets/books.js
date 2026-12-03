/* Books: language filters and the book card. Without JavaScript every book shows and each
   one links straight to a search for it. */
(function () {
  "use strict";
  var books = window.YZ_BOOKS || [];
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---------- Theme toggle sits inside the nav on phones (same as the other pages) ---------- */
  var themeBtn = $(".theme-toggle"), nav = $(".topnav"), mqPhone = window.matchMedia("(max-width: 640px)");
  function placeTheme() {
    if (mqPhone.matches) { nav.insertBefore(themeBtn, nav.firstChild); themeBtn.classList.add("in-nav"); }
    else { document.body.insertBefore(themeBtn, nav); themeBtn.classList.toggle("in-nav", false); }
  }
  if (themeBtn && nav) { placeTheme(); mqPhone.addEventListener ? mqPhone.addEventListener("change", placeTheme) : mqPhone.addListener(placeTheme); }

  /* ---------- Filters: one category shelf, or all of them ---------- */
  var chips = $$(".bs-chip"), shelves = $$(".bs-shelf"), live = $("[data-bk-live]"), count = $("[data-bk-count]");
  function filter(key, announce) {
    var shown = 0, name = "";
    chips.forEach(function (c) {
      var on = c.dataset.filter === key;
      c.setAttribute("aria-pressed", String(on));
      if (on) name = c.firstChild.textContent.trim();
    });
    shelves.forEach(function (sh) { var on = key === "all" || sh.dataset.cat === key; sh.hidden = !on; if (on) shown += $$(".bs-item", sh).length; });
    var label = shown + (shown === 1 ? " book" : " books");
    if (count) count.textContent = label;
    if (announce && live) live.textContent = key === "all" ? "Showing all " + label : "Showing " + label + " in " + name;
    try { history.replaceState(null, "", key === "all" ? location.pathname : "#" + key); } catch (e) {}
  }
  chips.forEach(function (c) { c.addEventListener("click", function () { filter(c.dataset.filter, true); }); });
  var start = location.hash.slice(1);
  if (start && chips.some(function (c) { return c.dataset.filter === start; })) filter(start, false);

  /* ---------- Book card ---------- */
  var card = $(".bs-card");
  if (!card || typeof card.showModal !== "function") return;
  var coverBox = $("[data-bk-cover]", card), langEl = $("[data-bk-lang]", card), titleEl = $("#bs-card-title"),
      authorEl = $("[data-bk-author]", card), find = $("[data-bk-find]", card), opener = null;

  function setDir(el, lang) {
    if (lang === "he") { el.setAttribute("lang", "he"); el.setAttribute("dir", "rtl"); }
    else { el.removeAttribute("lang"); el.removeAttribute("dir"); }
  }
  function open(i, from) {
    var b = books[i]; if (!b) return;
    opener = from;
    var cover = from.querySelector(".bs-cover").cloneNode(true);
    coverBox.textContent = ""; coverBox.appendChild(cover);
    langEl.textContent = (b.cat ? b.cat + " \u00b7 " : "") + (b.lang === "he" ? "Hebrew" : "English");
    titleEl.textContent = b.t; setDir(titleEl, "en");
    authorEl.textContent = b.a; setDir(authorEl, "en");
    var orig = $("[data-bk-orig]", card);
    if (orig) { orig.hidden = !b.o; $("span", orig).textContent = b.o || ""; }
    find.href = b.url;
    card.showModal();
    titleEl.focus();
  }
  $$(".bs-link").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // let people open the search in a new tab
      e.preventDefault(); open(Number(a.dataset.book), a);
    });
  });
  $(".bs-close", card).addEventListener("click", function () { card.close(); });
  card.addEventListener("click", function (e) { if (e.target === card) card.close(); });
  card.addEventListener("close", function () { if (opener) opener.focus(); });
})();
