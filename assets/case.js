/* Case studies: the header buttons pick a reading mode (main.js) and then jump to the story;
   on phones the theme toggle sits inside the nav, as on the homepage. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var themeBtn = document.querySelector(".theme-toggle"), nav = document.querySelector(".topnav"), mqPhone = window.matchMedia("(max-width: 640px)");
  function placeTheme() {
    if (mqPhone.matches) { nav.insertBefore(themeBtn, nav.firstChild); themeBtn.classList.add("in-nav"); }
    else { document.body.insertBefore(themeBtn, nav); themeBtn.classList.remove("in-nav"); }
  }
  if (themeBtn && nav) { placeTheme(); mqPhone.addEventListener ? mqPhone.addEventListener("change", placeTheme) : mqPhone.addListener(placeTheme); }

  document.querySelectorAll("[data-jump]").forEach(function (b) {
    b.addEventListener("click", function () {
      var target = document.querySelector(b.getAttribute("data-jump"));
      if (!target) return;
      var top = target.getBoundingClientRect().top + window.scrollY - 88;
      window.scrollTo({ top: top, behavior: reduce ? "auto" : "smooth" });
    });
  });
})();

/* Pictures in the story open bigger in a dialog, with their caption; Esc, the close button or a click outside closes it */
(function () {
  "use strict";
  var box = document.querySelector(".cs-lightbox");
  var btns = Array.prototype.slice.call(document.querySelectorAll(".cs-fig-btn"));
  if (!btns.length) return;
  if (!box || typeof box.showModal !== "function") {
    btns.forEach(function (b) { b.addEventListener("click", function () { window.open(b.dataset.full, "_blank", "noopener"); }); });
    return;
  }
  var img = box.querySelector("img"), cap = box.querySelector(".cs-lightbox-cap"), opener = null;
  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      var thumb = b.querySelector("img"), fc = b.closest("figure") && b.closest("figure").querySelector("figcaption");
      opener = b; img.src = b.dataset.full; img.alt = thumb ? thumb.alt : "";
      cap.textContent = fc ? fc.textContent : "";
      box.setAttribute("aria-label", fc ? fc.textContent : (thumb ? thumb.alt : "Image"));
      box.scrollTop = 0; box.showModal();
    });
  });
  box.querySelector(".cs-lightbox-close").addEventListener("click", function () { box.close(); });
  box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
  box.addEventListener("close", function () { img.removeAttribute("src"); if (opener) opener.focus(); });
})();


/* The sidebar (notes and information) can be taller than the window. Stick it by its bottom edge then,
   so scrolling the story still reveals all of it. */
(function () {
  "use strict";
  var side = document.querySelector(".cs2-side");
  if (!side || !window.ResizeObserver) return;
  function fit() {
    side.style.top = Math.min(96, window.innerHeight - side.offsetHeight - 24) + "px";
  }
  new ResizeObserver(fit).observe(side);
  window.addEventListener("resize", fit);
  fit();
})();

/* Switching Summary / Full story keeps "The story" header exactly where it was on screen */
(function () {
  "use strict";
  var head = document.querySelector(".cs2-story-head");
  if (!head) return;
  head.addEventListener("click", function (e) {
    var b = e.target.closest("[data-read-mode]");
    if (!b || !e.isTrusted) return; // programmatic switches (e.g. "Read the full story") do their own scrolling
    var before = head.getBoundingClientRect().top;
    requestAnimationFrame(function () {
      var diff = head.getBoundingClientRect().top - before;
      if (Math.abs(diff) > 0.5) window.scrollBy({ top: diff, behavior: "auto" });
    });
  }, true);
})();
