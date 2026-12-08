/* ==========================================================================
   math-t1 — store.js
   الحالة المحفوظة (localStorage) + أدوات واجهة مشتركة.
   يُحمَّل أول ملف قبل أي ملف آخر.
   ========================================================================== */
(function () {
  "use strict";

  var MT = (window.MT = window.MT || {});
  var KEY = "mt.v1";
  var memory = null;

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return memory || {};
    }
  }
  var state = read();
  if (!state || typeof state !== "object") state = {};

  function write() {
    memory = state;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* الوضع الخاص أو التخزين ممتلئ: نكمل في الذاكرة فقط */
    }
  }

  function lessonState(id) {
    if (!state.lessons) state.lessons = {};
    var L = state.lessons[id];
    if (!L) {
      L = state.lessons[id] = {};
    }
    L.segs = L.segs || {};
    L.steps = L.steps || {};
    L.cards = L.cards || {};
    L.mistakes = L.mistakes || [];
    L.quiz = L.quiz || { best: 0, total: 0, attempts: 0, last: null };
    return L;
  }

  /* ---------------- أدوات واجهة ---------------- */
  var AR_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

  var ui = {
    /** تحويل الأرقام إلى أرقام عربية-هندية */
    ar: function (value) {
      return String(value).replace(/[0-9]/g, function (d) {
        return AR_DIGITS[+d];
      });
    },
    /** الأرقام اللاتينية (للآلات الحاسبة والحقول) */
    en: function (value) {
      return String(value).replace(/[٠-٩]/g, function (d) {
        return String(AR_DIGITS.indexOf(d));
      });
    },
    /** إنشاء عنصر */
    el: function (tag, attrs, html) {
      var node = document.createElement(tag);
      if (attrs) {
        Object.keys(attrs).forEach(function (k) {
          if (k === "class") node.className = attrs[k];
          else if (k === "text") node.textContent = attrs[k];
          else node.setAttribute(k, attrs[k]);
        });
      }
      if (html != null) node.innerHTML = html;
      return node;
    },
    /** رسالة قصيرة أسفل الشاشة */
    toast: function (msg, ms) {
      var box = document.getElementById("mt-toast");
      if (!box) {
        box = ui.el("div", { id: "mt-toast", class: "toast", role: "status", "aria-live": "polite" });
        document.body.appendChild(box);
      }
      box.textContent = msg;
      box.classList.add("is-on");
      clearTimeout(ui._toastTimer);
      ui._toastTimer = setTimeout(function () {
        box.classList.remove("is-on");
      }, ms || 2600);
    },
    /** مؤقت لإرسال الأحداث */
    debounce: function (fn, wait) {
      var t;
      return function () {
        var args = arguments, self = this;
        clearTimeout(t);
        t = setTimeout(function () { fn.apply(self, args); }, wait || 200);
      };
    },
    /** خلط مصفوفة (نسخة جديدة) */
    shuffle: function (arr) {
      var a = arr.slice();
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
      }
      return a;
    },
    /** بحث نصي مبسّط: إزالة التشكيل وتوحيد الحروف */
    normalize: function (text) {
      return String(text || "")
        .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
        .replace(/[أإآٱ]/g, "ا")
        .replace(/ى/g, "ي")
        .replace(/ة/g, "ه")
        .replace(/[٠-٩]/g, function (d) { return String(AR_DIGITS.indexOf(d)); })
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
    },
    fmtTime: function (sec) {
      if (!isFinite(sec) || sec < 0) return "--:--";
      var m = Math.floor(sec / 60);
      var s = Math.floor(sec % 60);
      return ui.ar(m) + ":" + ui.ar(s < 10 ? "0" + s : s);
    }
  };

  /* ---------------- المتجر ---------------- */
  var store = {
    state: function () { return state; },

    lesson: lessonState,

    /* --- التقدم الصوتي --- */
    markSeg: function (lessonId, seg, done) {
      var L = lessonState(lessonId);
      L.segs[seg] = done === false ? 0 : 1;
      write();
    },
    segDone: function (lessonId, seg) {
      return !!lessonState(lessonId).segs[seg];
    },

    /* --- الخطوات المعروضة --- */
    setStep: function (lessonId, key, index) {
      var L = lessonState(lessonId);
      L.steps[key] = Math.max(L.steps[key] || 0, index);
      write();
    },
    getStep: function (lessonId, key) {
      return lessonState(lessonId).steps[key] || 0;
    },

    /* --- الاختبارات --- */
    recordQuiz: function (lessonId, res) {
      var L = lessonState(lessonId);
      L.quiz.attempts = (L.quiz.attempts || 0) + 1;
      L.quiz.total = res.total;
      L.quiz.last = { score: res.score, total: res.total, at: Date.now(), mode: res.mode || "quick" };
      if (res.score > (L.quiz.best || 0)) L.quiz.best = res.score;
      if (res.wrong && res.wrong.length) {
        res.wrong.forEach(function (id) {
          if (L.mistakes.indexOf(id) === -1) L.mistakes.push(id);
        });
      }
      write();
    },
    mistakes: function (lessonId) {
      return lessonState(lessonId).mistakes.slice();
    },
    clearMistake: function (lessonId, qid) {
      var L = lessonState(lessonId);
      var i = L.mistakes.indexOf(qid);
      if (i > -1) { L.mistakes.splice(i, 1); write(); }
    },
    addMistake: function (lessonId, qid) {
      var L = lessonState(lessonId);
      if (L.mistakes.indexOf(qid) === -1) { L.mistakes.push(qid); write(); }
    },

    /* --- البطاقات: تكرار متباعد (SM-2 مبسّط) --- */
    card: function (lessonId, cardId) {
      var L = lessonState(lessonId);
      if (!L.cards[cardId]) L.cards[cardId] = { ease: 2.5, interval: 0, reps: 0, due: 0 };
      return L.cards[cardId];
    },
    reviewCard: function (lessonId, cardId, grade) {
      var c = store.card(lessonId, cardId);
      var DAY = 86400000;
      if (grade === 0) {
        c.reps = 0;
        c.interval = 0;
        c.ease = Math.max(1.3, c.ease - 0.2);
        c.due = Date.now() + 10 * 60 * 1000; /* بعد ١٠ دقائق */
      } else {
        c.reps += 1;
        if (grade === 1) {
          c.ease = Math.max(1.3, c.ease - 0.15);
          c.interval = Math.max(1, (c.interval || 1) * 1.2);
        } else if (grade === 2) {
          c.interval = Math.max(1, (c.interval || 1) * c.ease);
        } else {
          c.ease = Math.min(3.2, c.ease + 0.15);
          c.interval = Math.max(2, (c.interval || 1) * c.ease * 1.3);
        }
        c.due = Date.now() + Math.round(c.interval) * DAY;
      }
      write();
      return c;
    },
    dueCards: function (lessonId, ids) {
      var now = Date.now();
      return ids.filter(function (id) {
        var c = store.card(lessonId, id);
        return !c.due || c.due <= now;
      });
    },

    /* --- المظهر --- */
    theme: function (value) {
      if (value) { state.theme = value; write(); }
      return state.theme || null;
    },

    /* --- إعادة الضبط --- */
    reset: function () {
      state = {};
      write();
    }
  };

  MT.ui = ui;
  MT.store = store;
})();
