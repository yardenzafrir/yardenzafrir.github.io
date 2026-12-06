/* Writing: lists the posts in window.YZ_POSTS (writing-data.js). Subject filters redraw the
   latest post, the grid and the list; any post opens in a reader sheet (writing.html#post-<id>). */
(function () {
  "use strict";
  var posts = window.YZ_POSTS || [];
  if (!posts.length) return;
  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  function when(p) { return fmt.format(new Date(p.date + "T00:00:00Z")); }
  function he(e) { e.lang = "he"; e.dir = "rtl"; return e; }
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';

  /* ---------- Theme toggle sits inside the nav on phones (same as the other pages) ---------- */
  var themeBtn = $(".theme-toggle"), nav = $(".topnav"), mqPhone = window.matchMedia("(max-width: 640px)");
  function placeTheme() {
    if (mqPhone.matches) { nav.insertBefore(themeBtn, nav.firstChild); themeBtn.classList.add("in-nav"); }
    else { document.body.insertBefore(themeBtn, nav); themeBtn.classList.remove("in-nav"); }
  }
  if (themeBtn && nav) { placeTheme(); mqPhone.addEventListener ? mqPhone.addEventListener("change", placeTheme) : mqPhone.addListener(placeTheme); }

  /* ---------- Filters ---------- */
  var tags = ["Career", "UX thinking", "Lessons"].filter(function (t) { return posts.some(function (p) { return p.tag === t; }); });
  var current = "All", filters = $(".wr-filters"), live = $(".wr-live");
  ["All"].concat(tags).forEach(function (t) {
    var n = t === "All" ? posts.length : posts.filter(function (p) { return p.tag === t; }).length;
    var b = el("button", "wr-chip"); b.type = "button"; b.dataset.tag = t; b.setAttribute("aria-pressed", String(t === current));
    b.append(t + " "); b.appendChild(el("span", "", String(n)));
    b.addEventListener("click", function () {
      if (current === t) return;
      current = t;
      filters.querySelectorAll(".wr-chip").forEach(function (c) { c.setAttribute("aria-pressed", String(c === b)); });
      render();
      live.textContent = (t === "All" ? "Showing all " : "Showing " + t + ": ") + n + (n === 1 ? " post" : " posts");
    });
    filters.appendChild(b);
  });

  /* Lines from the posts, word for word, for the quote cards. One per post; a quote only shows
     if its text really is in that post, and only while its post is in the current filter. */
  var QUOTES = [
    { id: "7396150683630112768", text: "תיק עבודות הוא לא תערוכה של יופי, הוא הוכחה לחשיבה." },
    { id: "7292942126911311873", text: "עיצוב שלא מתחשב במדדים עסקיים הוא עיצוב חצי־גמור." },
    { id: "7017732879405174784", text: "בסוף כל אחד יודע לשמוע, לא כל אחד יודע להקשיב, ורק מעטים יודעים להקשיב נכון!" },
    { id: "7295032964583743489", text: "לשים לב לפרטים הקטנים זה מה שעושה את ההבדל" },
    { id: "7102213038417620992", text: "למצוא פתרונות פשוטים לבעיות מורכבות. או בגדול - לפתור בעיות." },
    { id: "7393222534239809536", text: "להקשיב, לשאול, ללמוד - ואז לעצב מתוך עומק והבנה, לא רק מתוך השראה." },
    { id: "7064472104703827968", text: "צריך לזכור שחברות הן קודם עסק, ועסק מחפש מומחים." }
  ].map(function (q) {
    q.post = posts.filter(function (p) { return p.id === q.id && p.blocks.join("\n").indexOf(q.text) > -1; })[0];
    return q;
  }).filter(function (q) { return q.post; });
  // Order of tiles after the latest post: c = next post, q = quote, Q = wide quote
  var PATTERN = ["c", "c", "c", "q", "c", "q", "Q", "c", "q"];
  // The big tile: this post when it's in the current filter, otherwise the latest one
  var PINNED = "7295032964583743489";

  function link(p, cls) { var a = el("a", cls); a.href = "#post-" + p.id; a.dataset.post = p.id; return a; }
  function pic(src, cls, eager) { var i = el("img", cls); i.src = src; i.alt = ""; i.decoding = "async"; if (!eager) i.loading = "lazy"; return i; }
  // Posts with an illustration show it on the thumbnail; the post's own photo fades in on hover or focus
  function img(p, eager) {
    if (!p.art) return pic(p.img, "", eager);
    var f = document.createDocumentFragment();
    f.appendChild(pic(p.art, "wr-art", eager)); f.appendChild(pic(p.img, "wr-photo"));
    return f;
  }

  function cardTile(p) {
    var a = link(p, "wr-card");
    var box = el("span", "wr-card-img"); box.appendChild(img(p)); a.appendChild(box);
    var txt = el("span", "wr-card-text");
    txt.appendChild(el("span", "wr-kicker", p.tag + " · " + p.min + " min"));
    txt.appendChild(he(el("h3", "", p.title)));
    a.appendChild(txt);
    return a;
  }
  function quoteTile(q, wide) {
    var a = link(q.post, "wr-quote" + (wide ? " wr-quote--wide" : ""));
    a.appendChild(el("span", "wr-kicker", "From the posts · " + q.post.tag));
    a.appendChild(he(el("blockquote", "", "\"" + q.text + "\"")));
    var src = el("small"); src.append("From "); src.appendChild(he(el("span", "", q.post.title))); a.appendChild(src);
    return a;
  }

  function render() {
    var list = posts.filter(function (p) { return current === "All" || p.tag === current; });
    // Featured (pinned) post, large; falls back to the latest
    var f = $(".wr-feature"), pinned = list.filter(function (p) { return p.id === PINNED; })[0], lead = pinned || list[0];
    f.textContent = ""; f.href = "#post-" + lead.id; f.dataset.post = lead.id;
    f.appendChild(img(lead, true));
    var panel = el("span", "wr-feature-panel");
    panel.appendChild(el("span", "wr-kicker", (pinned ? "Featured" : "Most recent") + " · " + lead.tag));
    panel.appendChild(he(el("h2", "", lead.title)));
    panel.appendChild(he(el("p", "", lead.excerpt)));
    panel.appendChild(el("span", "wr-when", lead.min + " min read · " + when(lead)));
    var arrow = el("span", "wr-arrow"); arrow.innerHTML = ARROW; panel.appendChild(arrow);
    f.appendChild(panel);
    // The next posts, with quotes from the posts mixed in
    var grid = $(".wr-bento");
    Array.prototype.slice.call(grid.querySelectorAll(".wr-card, .wr-quote")).forEach(function (n) { n.remove(); });
    var cards = list.filter(function (p) { return p !== lead; }).slice(0, 5), quotes = QUOTES.filter(function (q) { return list.indexOf(q.post) > -1; }).slice(0, 4);
    for (var k = 0; cards.length || quotes.length; k++) {
      var kind = PATTERN[k % PATTERN.length], wantQuote = kind !== "c";
      if (wantQuote && !quotes.length) wantQuote = false;
      if (!wantQuote && !cards.length) wantQuote = true;
      if (wantQuote) grid.appendChild(quoteTile(quotes.shift(), kind === "Q"));
      else grid.appendChild(cardTile(cards.shift()));
    }
    // Everything, by year
    $(".wr-count").textContent = list.length + (list.length === 1 ? " post" : " posts") + ", newest first";
    var years = $(".wr-years"); years.textContent = "";
    var byYear = {};
    list.forEach(function (p) { var y = p.date.slice(0, 4); (byYear[y] = byYear[y] || []).push(p); });
    Object.keys(byYear).sort().reverse().forEach(function (y) {
      var g = el("div", "wr-year"), ul = el("ul");
      g.appendChild(el("h3", "", y));
      byYear[y].forEach(function (p) {
        var li = el("li"), a = link(p, "wr-row");
        a.appendChild(he(el("span", "wr-row-title", p.title)));
        a.appendChild(el("span", "wr-row-tag", p.tag));
        a.appendChild(el("span", "wr-row-date", when(p).replace(/ \d{4}$/, "")));
        a.appendChild(el("span", "wr-row-min", p.min + " min"));
        li.appendChild(a); ul.appendChild(li);
      });
      g.appendChild(ul); years.appendChild(g);
    });
  }
  render();

  /* ---------- Reader ---------- */
  var dlg = $(".wr-reader"), body = $(".wr-reader-body"), opener = null, openId = null;
  var canModal = dlg && typeof dlg.showModal === "function";
  var flipBtn = $(".wr-reader-flip");
  if (flipBtn) flipBtn.addEventListener("click", function () {
    var p = posts.filter(function (x) { return x.id === openId; })[0]; if (!p || !p.art) return;
    var photo = flipBtn.getAttribute("aria-pressed") !== "true";
    flipBtn.setAttribute("aria-pressed", String(photo));
    flipBtn.setAttribute("aria-label", photo ? "Show the illustration" : "Show the post's photo");
    var im = $(".wr-reader-img"); im.src = photo ? p.img : p.art; im.classList.toggle("is-art", !photo);
  });
  function fill(p) {
    openId = p.id;
    $(".wr-reader-meta").textContent = p.tag + " · " + p.min + " min · " + when(p);
    var im = $(".wr-reader-img"), flip = $(".wr-reader-flip");
    im.src = p.art || p.img; im.classList.toggle("is-art", !!p.art);
    flip.disabled = !p.art; flip.setAttribute("aria-pressed", "false");
    if (p.art) flip.setAttribute("aria-label", "Show the post's photo"); else flip.removeAttribute("aria-label");
    $("#wr-reader-title").textContent = p.title;
    var t = $(".wr-reader-text"); t.textContent = "";
    p.blocks.forEach(function (b) {
      if (b === "//") { t.appendChild(el("p", "wr-sep", "//")); return; }
      if (b === ".") { t.appendChild(el("div", "wr-gap")); return; }
      var para = el("p");
      b.split("\n").forEach(function (line, i) { if (i) para.appendChild(document.createElement("br")); para.append(line); });
      t.appendChild(para);
    });
    $(".wr-reader-out").href = p.url;
    var i = posts.indexOf(p);
    dlg.querySelector('[data-step="-1"]').disabled = i === 0;
    dlg.querySelector('[data-step="1"]').disabled = i === posts.length - 1;
    body.scrollTop = 0;
    history.replaceState(null, "", "#post-" + p.id);
  }
  function open(id, from) {
    var p = posts.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    if (!canModal) { window.open(p.url, "_blank", "noopener"); return; }
    opener = from || null; fill(p);
    if (!dlg.open) dlg.showModal();
    $("[data-close]", dlg).focus();
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-post]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); open(a.dataset.post, a);
  });
  if (canModal) {
    $("[data-close]", dlg).addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });   // a click on the backdrop
    dlg.querySelectorAll("[data-step]").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = posts.map(function (p) { return p.id; }).indexOf(openId) + Number(b.dataset.step);
        if (posts[i]) fill(posts[i]);
      });
    });
    dlg.addEventListener("close", function () {
      history.replaceState(null, "", location.pathname + location.search);
      if (opener && document.contains(opener)) opener.focus();
    });
  }
  var m = location.hash.match(/^#post-(\d+)$/);
  if (m) open(m[1]);
})();
