/* الوضع الداكن: يقرأ الاختيار المحفوظ ويطبّقه قبل الرسم، ويضيف زر تبديل في الشريط العلوي. */
(function () {
  "use strict";
  var KEY = "sci2:theme";
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function apply(t) {
    document.documentElement.setAttribute("data-theme", t);
    var m = document.querySelector('meta[name="color-scheme"]');
    if (m) m.setAttribute("content", t === "dark" ? "dark light" : "light dark");
  }
  var cur = saved();
  if (!cur) cur = (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
  apply(cur);
  function inject() {
    var bar = document.querySelector(".topbar-in");
    if (!bar || document.getElementById("theme-btn")) return;
    var b = document.createElement("button");
    b.id = "theme-btn"; b.type = "button"; b.className = "theme-btn";
    function label() {
      b.textContent = document.documentElement.getAttribute("data-theme") === "dark" ? "☀️ فاتح" : "🌙 داكن";
      b.setAttribute("aria-label", "تبديل الوضع الداكن");
    }
    label();
    b.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
      label();
    });
    var spacer = bar.querySelector(".spacer");
    if (spacer && spacer.nextSibling) bar.insertBefore(b, spacer.nextSibling); else bar.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inject); else inject();
})();
