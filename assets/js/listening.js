/* =====================================================================
   وضع الاستماع: مشغّل صوت + تزامن الأقسام والرسومات مع الكلام.
   يعتمد على كتلة إعداد في الصفحة: <script id="listen-config" type="application/json">
   لا يعمل شيء هنا لو الكتلة غير موجودة، فلا يتأثر أي درس آخر.
   ===================================================================== */
(function () {
  "use strict";

  var cfgEl = document.getElementById("listen-config");
  var root = document.getElementById("listen");
  if (!cfgEl || !root) return;

  var cfg;
  try { cfg = JSON.parse(cfgEl.textContent); } catch (e) { return; }

  var audio = document.getElementById("listen-audio");
  var playBtn = document.getElementById("lp-play");
  var seek = document.getElementById("lp-seek");
  var curEl = document.getElementById("lp-cur");
  var durEl = document.getElementById("lp-dur");
  var rateBtn = document.getElementById("lp-rate");
  var backBtn = document.getElementById("lp-back");
  var fwdBtn = document.getElementById("lp-fwd");
  var mediaEl = document.getElementById("lp-media");
  var badgeEl = document.getElementById("lp-badge");
  var titleEl = document.getElementById("lp-title");
  var pointsEl = document.getElementById("lp-points");
  var chipsEl = document.getElementById("lp-chips");
  var hintEl = document.getElementById("lp-hint");

  var secs = cfg.sections || {};
  var segs = (cfg.segments || []).slice().sort(function (a, b) { return a.t - b.t; });
  var chips = {};
  var curSec = null, curIdx = -1, scrubbing = false, restoreT = null;
  var rates = [1, 1.15, 1.3, 1.5], rateI = 0;
  var KEY = "sci:listen:" + (cfg.key || "lesson");
  var topbar = document.querySelector(".topbar");

  function fmt(s) {
    if (!isFinite(s) || s < 0) return "—";
    s = Math.round(s);
    var m = Math.floor(s / 60), x = s % 60;
    return m + ":" + (x < 10 ? "0" : "") + x;
  }
  function secEl(id) { return document.getElementById(id); }

  /* ---------- موضع المشغّل تحت الشريط العلوي ---------- */
  function place() {
    if (!topbar) return;
    var h = topbar.getBoundingClientRect().height || 0;
    root.style.top = Math.round(h) + "px";
  }

  /* ---------- شرائح الأقسام ---------- */
  if (chipsEl) {
    var seen = {};
    segs.forEach(function (s) {
      if (seen[s.section]) return;
      seen[s.section] = 1;
      var meta = secs[s.section] || {};
      var b = document.createElement("button");
      b.type = "button";
      b.className = "lp-chip";
      b.setAttribute("data-sec", s.section);
      var n = document.createElement("span"); n.className = "n"; n.textContent = meta.badge || "";
      var t = document.createElement("span"); t.className = "t"; t.textContent = meta.title || s.section;
      b.appendChild(n); b.appendChild(t);
      b.addEventListener("click", function () {
        jumpTo(s.t + 0.02);
        if (audio.paused) play();
      });
      chipsEl.appendChild(b);
      chips[s.section] = b;
    });
  }

  /* ---------- المسرح: رسم القسم الحالي ---------- */
  function renderStage(sec) {
    var meta = secs[sec] || {};
    if (badgeEl) badgeEl.textContent = meta.badge || "";
    if (titleEl) titleEl.textContent = meta.title || "";
    if (pointsEl) {
      pointsEl.innerHTML = "";
      (meta.points || []).forEach(function (p) {
        var li = document.createElement("li");
        li.textContent = p;
        pointsEl.appendChild(li);
      });
    }
    if (!mediaEl) return;
    mediaEl.innerHTML = "";
    var host = secEl(sec);
    var svg = host ? host.querySelector("figure.fig svg") : null;
    if (svg) {
      var c = svg.cloneNode(true);
      c.removeAttribute("id");
      c.setAttribute("aria-hidden", "true");
      c.removeAttribute("role");
      mediaEl.appendChild(c);
      mediaEl.hidden = false;
      return;
    }
    if (meta.chart && meta.chart.length) {
      var wrap = document.createElement("div");
      wrap.className = "lp-bars";
      meta.chart.forEach(function (row) {
        var r = document.createElement("div");
        r.className = "lp-barrow";
        var lbl = document.createElement("span"); lbl.textContent = row[0];
        var bar = document.createElement("i"); bar.style.width = Math.max(3, Number(row[1]) || 3) + "%";
        var val = document.createElement("b"); val.textContent = row[2];
        r.appendChild(lbl); r.appendChild(bar); r.appendChild(val);
        wrap.appendChild(r);
      });
      mediaEl.appendChild(wrap);
      mediaEl.hidden = false;
      return;
    }
    mediaEl.hidden = true;
  }

  function ensureVisible(el) {
    if (!el) return;
    var r = el.getBoundingClientRect();
    var topLimit = (root.getBoundingClientRect().height || 90) + 30;
    if (r.top < topLimit || r.top > window.innerHeight - 120) {
      try { el.scrollIntoView({ behavior: "smooth", block: "start" }); }
      catch (e) { el.scrollIntoView(); }
    }
  }

  function setSection(sec, scroll) {
    if (!sec || sec === curSec) return;
    curSec = sec;
    var prev = document.querySelector(".lesson-body section.is-speaking");
    if (prev) prev.classList.remove("is-speaking");
    var el = secEl(sec);
    if (el) el.classList.add("is-speaking");
    Object.keys(chips).forEach(function (k) { chips[k].classList.toggle("on", k === sec); });
    renderStage(sec);
    if (scroll) ensureVisible(el);
  }

  /* ---------- تشغيل ---------- */
  function play() {
    var p = audio.play();
    if (p && p.catch) p.catch(function () {
      if (hintEl) hintEl.textContent = "الملف الصوتي مش متاح دلوقتي.";
    });
  }
  function toggle() { if (audio.paused) play(); else audio.pause(); }
  function jumpTo(t) {
    if (!isFinite(audio.duration)) { restoreT = t; return; }
    audio.currentTime = Math.max(0, Math.min(audio.duration - 0.2, t));
  }

  if (playBtn) playBtn.addEventListener("click", toggle);
  if (backBtn) backBtn.addEventListener("click", function () { jumpTo(audio.currentTime - 10); });
  if (fwdBtn) fwdBtn.addEventListener("click", function () { jumpTo(audio.currentTime + 10); });
  if (rateBtn) rateBtn.addEventListener("click", function () {
    rateI = (rateI + 1) % rates.length;
    audio.playbackRate = rates[rateI];
    rateBtn.textContent = String(rates[rateI]).replace(".", "٫") + "×";
  });

  if (seek) {
    var startScrub = function () { scrubbing = true; };
    var endScrub = function () {
      scrubbing = false;
      if (audio.duration) jumpTo(seek.value / 1000 * audio.duration);
    };
    seek.addEventListener("pointerdown", startScrub);
    seek.addEventListener("pointerup", endScrub);
    seek.addEventListener("input", function () {
      if (audio.duration) curEl.textContent = fmt(seek.value / 1000 * audio.duration);
    });
    seek.addEventListener("change", endScrub);
  }

  audio.addEventListener("play", function () {
    root.classList.add("is-playing");
    document.body.classList.add("listen-playing");
    if (playBtn) { playBtn.setAttribute("data-state", "playing"); playBtn.setAttribute("aria-label", "إيقاف مؤقت"); }
  });
  audio.addEventListener("pause", function () {
    root.classList.remove("is-playing");
    root.classList.remove("is-compact");
    document.body.classList.remove("listen-playing");
    if (playBtn) { playBtn.setAttribute("data-state", "paused"); playBtn.setAttribute("aria-label", "تشغيل"); }
  });

  audio.addEventListener("loadedmetadata", function () {
    if (durEl) durEl.textContent = fmt(audio.duration);
    var t = null;
    var q = (location.search.match(/[?&]t=([0-9.]+)/) || [])[1];
    if (q) t = parseFloat(q);
    else if (restoreT !== null) t = restoreT;
    else {
      try { var s = localStorage.getItem(KEY); if (s) t = parseFloat(s); } catch (e) {}
    }
    if (t && isFinite(t) && t > 3 && t < audio.duration - 5) {
      pendingSeek = t;
      audio.currentTime = t;
      if (hintEl && !q) hintEl.textContent = "بنكمل من آخر موضع وقفت عنده.";
    }
    restoreT = null;
    if (/[?&]play=1/.test(location.search)) play();
  });

  var pendingSeek = null;
  function applyPending() {
    if (pendingSeek === null || audio.readyState < 1) return;
    var t = pendingSeek;
    pendingSeek = null;
    try { audio.currentTime = t; } catch (e) {}
  }
  audio.addEventListener("loadedmetadata", applyPending);
  audio.addEventListener("canplay", applyPending);

  var lastSave = 0;
  audio.addEventListener("timeupdate", function () {
    if (!audio.duration) return;
    var t = audio.currentTime;
    if (!scrubbing) {
      var idx = 0;
      for (var i = 0; i < segs.length; i++) { if (segs[i].t <= t + 0.06) idx = i; }
      if (idx !== curIdx) {
        curIdx = idx;
        if (segs[idx]) setSection(segs[idx].section, !audio.paused);
      }
      seek.value = Math.round(t / audio.duration * 1000);
      curEl.textContent = fmt(t);
    }
    if (t - lastSave > 5) {
      lastSave = t;
      try { localStorage.setItem(KEY, String(Math.round(t))); } catch (e) {}
    }
  });

  audio.addEventListener("error", function () {
    if (hintEl) hintEl.textContent = "ملف الصوت مش متحمّل. تأكد إن ملفات الموقع كاملة.";
  });

  /* ---------- تصغير المشغّل أثناء التمرير ---------- */
  window.addEventListener("scroll", function () {
    if (window.scrollY > 160) root.classList.add("is-compact");
    else root.classList.remove("is-compact");
  }, { passive: true });

  document.addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT|BUTTON/.test(tag)) return;
    if (e.code === "Space") { e.preventDefault(); toggle(); }
    else if (e.code === "ArrowLeft") { jumpTo(audio.currentTime + 10); }
    else if (e.code === "ArrowRight") { jumpTo(audio.currentTime - 10); }
  });

  window.addEventListener("resize", place);
  place();
  if (segs.length) setSection(segs[0].section, false);

  /* واجهة صغيرة للاختبار الآلي (لقطات الشاشة) */
  window.LISTEN = {
    seek: function (t) { jumpTo(t); },
    play: play,
    pause: function () { audio.pause(); },
    state: function () { return { t: audio.currentTime, sec: curSec, idx: curIdx, dur: audio.duration }; }
  };
})();
