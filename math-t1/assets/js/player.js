/* ==========================================================================
   math-t1 — player.js
   مشغل الصوت + تظليل الفقرة التي تُقرأ.
   يعتمد على عناصر <audio data-seg="n1" data-dur="" src="audio/1-1/n1.mp3">
   الموجودة في صفحة الدرس، وعلى [data-narr="n1"] على الكتل التي تُقرأ.
   ========================================================================== */
(function () {
  "use strict";

  var MT = window.MT;
  var ui = MT.ui;
  var store = MT.store;

  var SPEEDS = [1, 1.25, 1.5, 0.75];

  var Player = {
    lessonId: "",
    segs: [],
    audios: {},
    i: 0,
    rate: 1,
    auto: true,
    ready: false,
    dock: null,
    ui: {},
    missing: {},

    /* ------------------------------------------------------------------ */
    init: function (opts) {
      var self = this;
      this.lessonId = opts.lessonId;
      this.segs = opts.segments || [];
      if (!this.segs.length) return;

      this.dock = opts.dock || document.getElementById("player-dock");
      if (!this.dock) return;

      document.querySelectorAll("audio[data-seg]").forEach(function (a) {
        self.audios[a.getAttribute("data-seg")] = a;
        a.addEventListener("loadedmetadata", function () { if (self.current() === a) self.paint(); });
        a.addEventListener("timeupdate", function () { if (self.current() === a) self.paint(); });
        a.addEventListener("ended", function () { self.onEnded(a); });
        a.addEventListener("error", function () { self.onError(a); });
      });

      this.ui = {
        play: this.dock.querySelector('[data-dock="play"]'),
        prev: this.dock.querySelector('[data-dock="prev"]'),
        next: this.dock.querySelector('[data-dock="next"]'),
        title: this.dock.querySelector(".dock-title"),
        sub: this.dock.querySelector(".dock-sub"),
        seek: this.dock.querySelector(".dock-seek"),
        fill: this.dock.querySelector(".dock-seek > i"),
        time: this.dock.querySelector(".dock-time"),
        speed: this.dock.querySelector('[data-dock="speed"]'),
        close: this.dock.querySelector('[data-dock="close"]')
      };

      if (this.ui.play) this.ui.play.addEventListener("click", function () { self.toggle(); });
      if (this.ui.next) this.ui.next.addEventListener("click", function () { self.next(true); });
      if (this.ui.prev) this.ui.prev.addEventListener("click", function () { self.prev(); });
      if (this.ui.speed) this.ui.speed.addEventListener("click", function () { self.cycleSpeed(); });
      if (this.ui.close) this.ui.close.addEventListener("click", function () { self.pause(); self.dock.hidden = true; });

      if (this.ui.seek) {
        var seek = this.ui.seek;
        var drag = false;
        var move = function (ev) {
          if (!drag) return;
          var r = seek.getBoundingClientRect();
          /* RTL: البداية على اليمين */
          var frac = (r.right - ev.clientX) / r.width;
          self.seekTo(Math.min(1, Math.max(0, frac)));
        };
        seek.addEventListener("pointerdown", function (ev) {
          drag = true;
          seek.setPointerCapture(ev.pointerId);
          move(ev);
        });
        seek.addEventListener("pointermove", move);
        seek.addEventListener("pointerup", function (ev) {
          drag = false;
          try { seek.releasePointerCapture(ev.pointerId); } catch (e) {}
        });
        seek.addEventListener("pointercancel", function () { drag = false; });
      }

      /* أزرار «استمع» على الكتل */
      document.addEventListener("click", function (ev) {
        var btn = ev.target.closest("[data-play-seg]");
        if (!btn) return;
        ev.preventDefault();
        var seg = btn.getAttribute("data-play-seg");
        var idx = self.indexOf(seg);
        if (idx < 0) return;
        if (idx === self.i && !self.current().paused) self.pause();
        else self.load(idx, true);
      });

      /* مسافة للتشغيل/الإيقاف */
      document.addEventListener("keydown", function (ev) {
        if (ev.key !== " " && ev.code !== "Space") return;
        var t = ev.target;
        if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
        if (t && t.tagName === "BUTTON") return;
        if (!self.dock || self.dock.hidden) return;
        ev.preventDefault();
        self.toggle();
      });

      this.ready = true;
      this.load(0, false);
    },

    /* ------------------------------------------------------------------ */
    current: function () {
      var seg = this.segs[this.i];
      return seg ? this.audios[seg.n] : null;
    },
    indexOf: function (n) {
      for (var k = 0; k < this.segs.length; k++) if (this.segs[k].n === n) return k;
      return -1;
    },
    duration: function () {
      var a = this.current();
      if (!a) return 0;
      if (isFinite(a.duration) && a.duration > 0) return a.duration;
      var d = parseFloat(a.getAttribute("data-dur"));
      return isFinite(d) && d > 0 ? d : 0;
    },

    /* ------------------------------------------------------------------ */
    load: function (i, autoplay) {
      if (i < 0 || i >= this.segs.length) return;
      var self = this;
      this.pause();
      this.highlight(null);
      this.i = i;
      var seg = this.segs[i];
      var a = this.audios[seg.n];
      if (this.dock) this.dock.hidden = false;
      if (this.ui.title) this.ui.title.textContent = ui.ar(seg.n.replace(/^n/, "")) + ". " + seg.title;
      if (this.ui.sub) {
        this.ui.sub.textContent = "المقطع " + ui.ar(i + 1) + " من " + ui.ar(this.segs.length);
      }
      this.paint();
      if (!a) return;
      if (a.error || a.getAttribute("data-missing") === "1") return;
      if (autoplay) {
        this.highlight(seg.n);
        var p = a.play();
        if (p && p.catch) {
          p.catch(function () {
            /* تشغيل مرفوض من المتصفح أو ملف غير موجود */
            if (!self.missing[seg.n]) {
              self.missing[seg.n] = true;
              ui.toast("مش لاقي ملف الصوت " + seg.audio + " — ضيفه في فولدر audio ثم جرّب تاني");
            }
          });
        }
        this.setPlayIcon(true);
      }
    },

    play: function () {
      var a = this.current();
      if (!a) return;
      var seg = this.segs[this.i];
      this.highlight(seg.n);
      var p = a.play();
      if (p && p.catch) {
        p.catch(function () {
          if (!Player.missing[seg.n]) {
            Player.missing[seg.n] = true;
            ui.toast("مش لاقي ملف الصوت " + seg.audio + " — ضيفه في فولدر audio ثم جرّب تاني");
          }
          Player.setPlayIcon(false);
        });
      }
      this.setPlayIcon(true);
    },

    pause: function () {
      var a = this.current();
      if (a && !a.paused) a.pause();
      this.setPlayIcon(false);
    },

    toggle: function () {
      var a = this.current();
      if (!a) return;
      if (a.paused) this.play();
      else { this.pause(); this.highlight(this.segs[this.i].n, false); }
    },

    next: function (userAction) {
      if (this.i < this.segs.length - 1) this.load(this.i + 1, userAction ? true : this.auto);
      else {
        this.pause();
        this.highlight(null);
        ui.toast("خلصت كل مقاطع الدرس");
      }
    },

    prev: function () {
      var a = this.current();
      if (a && a.currentTime > 4) { a.currentTime = 0; this.paint(); return; }
      if (this.i > 0) this.load(this.i - 1, true);
    },

    seekTo: function (frac) {
      var a = this.current();
      var d = this.duration();
      if (!a || !d) return;
      a.currentTime = Math.max(0, Math.min(d - 0.05, frac * d));
      this.paint();
    },

    cycleSpeed: function () {
      var k = SPEEDS.indexOf(this.rate);
      this.rate = SPEEDS[(k + 1) % SPEEDS.length];
      var a = this.current();
      if (a) a.playbackRate = this.rate;
      if (this.ui.speed) this.ui.speed.textContent = ui.ar(this.rate) + "×";
      ui.toast("سرعة القراءة: " + ui.ar(this.rate) + "×", 1200);
    },

    /* ------------------------------------------------------------------ */
    onEnded: function (a) {
      var seg = this.segs[this.i];
      if (!seg) return;
      store.markSeg(this.lessonId, seg.n, true);
      this.markBlockDone(seg.n);
      this.highlight(seg.n, false);
      document.dispatchEvent(new CustomEvent("mt:segend", { detail: { seg: seg.n, lesson: this.lessonId } }));
      if (this.i < this.segs.length - 1) {
        this.load(this.i + 1, true);
      } else {
        this.setPlayIcon(false);
        this.paint();
        ui.toast("خلصت كل مقاطع الدرس ✔");
      }
    },

    onError: function (a) {
      var seg = a.getAttribute("data-seg");
      a.setAttribute("data-missing", "1");
      if (!this.missing[seg]) {
        this.missing[seg] = true;
        ui.toast("مش لاقي ملف الصوت " + (a.getAttribute("src") || seg) + " — ضيفه في فولدر audio ثم جرّب تاني", 4000);
      }
      this.setPlayIcon(false);
    },

    /* ------------------------------------------------------------------ */
    highlight: function (n, on) {
      document.querySelectorAll(".blk.is-playing").forEach(function (el) {
        if (n === null || el.getAttribute("data-narr") !== n) el.classList.remove("is-playing");
      });
      if (!n || on === false) return;
      var first = null;
      document.querySelectorAll('[data-narr="' + n + '"]').forEach(function (el) {
        el.classList.add("is-playing");
        if (!first) first = el;
      });
      if (first) {
        var r = first.getBoundingClientRect();
        var top = 70;
        var bottom = window.innerHeight - 130;
        if (r.top < top || r.bottom > bottom) {
          first.scrollIntoView({ block: "center", behavior: "smooth" });
        }
      }
    },

    markBlockDone: function (n) {
      document.querySelectorAll('[data-narr="' + n + '"]').forEach(function (el) {
        el.classList.add("is-done");
      });
    },

    setPlayIcon: function (playing) {
      if (!this.ui.play) return;
      this.ui.play.setAttribute("aria-label", playing ? "إيقاف مؤقت" : "تشغيل");
      this.ui.play.innerHTML = playing
        ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.87l10-6.5a1 1 0 0 0 0-1.74l-10-6.5A1 1 0 0 0 8 5.5Z"/></svg>';
    },

    paint: function () {
      var a = this.current();
      var d = this.duration();
      var t = a ? a.currentTime : 0;
      var pct = d ? Math.min(100, (t / d) * 100) : 0;
      if (this.ui.fill) this.ui.fill.style.width = pct + "%";
      if (this.ui.time) this.ui.time.textContent = ui.fmtTime(t) + " / " + (d ? ui.fmtTime(d) : "--:--");
      var playing = a && !a.paused;
      this.setPlayIcon(playing);
      if (this.ui.seek) this.ui.seek.setAttribute("aria-valuenow", Math.round(pct));
    }
  };

  MT.player = Player;
})();
