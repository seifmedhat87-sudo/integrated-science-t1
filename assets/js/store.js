/* مخزن تقدم الطالب: يحفظ كل محاولة سؤال، وإتقان المفاهيم، والوقت، والدرجات.
   كل شيء في localStorage تحت مفتاح واحد قابل للتصدير والاسترجاع. */
(function () {
  "use strict";
  var KEY = "sci2:store";
  var DEF = { v: 1, q: {}, lessons: {}, days: {}, exams: [], created: Date.now() };

  function blank() { return JSON.parse(JSON.stringify(DEF)); }

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      var s = JSON.parse(raw);
      if (!s || s.v !== 1) return blank();
      s.q = s.q || {}; s.lessons = s.lessons || {}; s.days = s.days || {}; s.exams = s.exams || [];
      return s;
    } catch (e) { return blank(); }
  }

  var S = read();
  var dirty = false;

  function save() {
    dirty = false;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }
  setInterval(function () { if (dirty) save(); }, 4000);
  window.addEventListener("pagehide", function () { if (dirty) save(); });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden" && dirty) save();
  });

  function dayKey(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
  }

  /* مراجعة متباعدة مبسطة (SM-2): الإجابة الصحيحة توسّع الفاصل، والخطأ يرجّعه لبكرة. */
  function sched(rec, ok) {
    rec.ef = rec.ef || 2.5;
    rec.ivl = rec.ivl || 0;
    if (ok) {
      rec.ef = Math.min(3.0, rec.ef + 0.08);
      rec.ivl = rec.ivl < 1 ? 1 : rec.ivl < 3 ? 3 : Math.round(rec.ivl * rec.ef);
    } else {
      rec.ef = Math.max(1.4, rec.ef - 0.22);
      rec.ivl = 1;
    }
    var d = new Date();
    d.setDate(d.getDate() + rec.ivl);
    rec.due = d.getTime();
    return rec;
  }

  var Store = {
    data: function () { return S; },

    answer: function (qid, ok, meta) {
      meta = meta || {};
      var r = S.q[qid] || { n: 0, c: 0, w: 0 };
      r.n++; if (ok) r.c++; else r.w++;
      r.last = Date.now();
      sched(r, ok);
      S.q[qid] = r;
      var dk = dayKey();
      var d = S.days[dk] || { a: 0, c: 0, t: 0 };
      d.a++; if (ok) d.c++;
      S.days[dk] = d;
      if (meta.lesson) {
        var L = S.lessons[meta.lesson] || { seen: 0, correct: 0, time: 0, last: 0 };
        L.seen++; if (ok) L.correct++;
        L.last = Date.now();
        S.lessons[meta.lesson] = L;
      }
      dirty = true; save();
    },

    addTime: function (lesson, seconds) {
      if (!seconds || seconds < 1) return;
      seconds = Math.min(seconds, 900);
      var dk = dayKey();
      var d = S.days[dk] || { a: 0, c: 0, t: 0 };
      d.t += seconds; S.days[dk] = d;
      if (lesson) {
        var L = S.lessons[lesson] || { seen: 0, correct: 0, time: 0, last: 0 };
        L.time = (L.time || 0) + seconds; L.last = Date.now();
        S.lessons[lesson] = L;
      }
      dirty = true;
    },

    markLesson: function (lesson, pct) {
      var L = S.lessons[lesson] || { seen: 0, correct: 0, time: 0, last: 0 };
      L.pct = Math.max(L.pct || 0, pct || 0);
      L.last = Date.now();
      S.lessons[lesson] = L;
      dirty = true; save();
    },

    recordExam: function (rec) {
      S.exams.push(rec);
      if (S.exams.length > 200) S.exams = S.exams.slice(-200);
      dirty = true; save();
    },

    dueQuestions: function (ids, limit) {
      var now = Date.now(), out = [];
      for (var i = 0; i < ids.length; i++) {
        var r = S.q[ids[i]];
        if (r && r.due && r.due <= now && r.w > 0) out.push({ id: ids[i], due: r.due });
      }
      out.sort(function (a, b) { return a.due - b.due; });
      return out.slice(0, limit || 20).map(function (x) { return x.id; });
    },

    qrec: function (qid) { return S.q[qid] || null; },

    stats: function () {
      var total = 0, correct = 0, time = 0, days = Object.keys(S.days).length;
      for (var k in S.q) { total += S.q[k].n; correct += S.q[k].c; }
      for (var d in S.days) time += S.days[d].t || 0;
      var ex = S.exams || [];
      var avg = 0;
      if (ex.length) { var s = 0; for (var i = 0; i < ex.length; i++) s += ex[i].pct; avg = Math.round(s / ex.length); }
      return { answered: total, correct: correct, timeSec: time, days: days, exams: ex.length, avgExam: avg };
    },

    reset: function () { S = blank(); save(); },

    exportJSON: function () { return JSON.stringify(S); }
  };

  window.SCI_STORE = Store;
})();
