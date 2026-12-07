/* بنك الأسئلة: تحميل بنك كل درس عند الحاجة، والفلترة، واختيار الأسئلة العشوائي أو التكيفي. */
(function () {
  "use strict";
  window.SCI_BANK = window.SCI_BANK || {};

  var loaded = {};
  var base = "assets/data/bank/lesson-";

  function loadLesson(lid, cb) {
    if (window.SCI_BANK[lid]) { cb(window.SCI_BANK[lid]); return; }
    if (loaded[lid]) { loaded[lid].push(cb); return; }
    loaded[lid] = [cb];
    var s = document.createElement("script");
    s.src = base + lid + ".js";
    s.onload = function () {
      var d = window.SCI_BANK[lid] || { lesson: lid, questions: [] };
      var q = loaded[lid] || []; delete loaded[lid];
      q.forEach(function (f) { f(d); });
    };
    s.onerror = function () {
      var q = loaded[lid] || []; delete loaded[lid];
      q.forEach(function (f) { f({ lesson: lid, questions: [] }); });
    };
    document.head.appendChild(s);
  }

  function lessonsMeta() { return (window.SCI_LESSONS && window.SCI_LESSONS.lessons) || []; }
  function lessonMeta(lid) {
    var L = lessonsMeta();
    for (var i = 0; i < L.length; i++) if (L[i].id === lid) return L[i];
    return null;
  }
  function conceptName(lid, cid) {
    var m = lessonMeta(lid);
    if (!m || !cid) return "";
    var n = parseInt(String(cid).replace("s", ""), 10);
    return m.sections[n - 1] || "";
  }

  function loadMany(ids, cb) {
    var out = [], left = ids.length;
    if (!left) { cb([]); return; }
    ids.forEach(function (lid) {
      loadLesson(lid, function (d) {
        out.push(d);
        if (--left === 0) {
          out.sort(function (a, b) {
            return ids.indexOf(a.lesson) - ids.indexOf(b.lesson);
          });
          cb(out);
        }
      });
    });
  }

  function allQuestions(banks) {
    var out = [];
    banks.forEach(function (b) {
      (b.questions || []).forEach(function (q) { out.push(q); });
    });
    return out;
  }

  function match(q, f) {
    if (f.lesson && q.lesson !== f.lesson) return false;
    if (f.unit && q.unit !== f.unit) return false;
    if (f.type && f.type.length && f.type.indexOf(q.type) < 0) return false;
    if (f.difficulty && f.difficulty.length && f.difficulty.indexOf(q.difficulty) < 0) return false;
    if (f.concept && q.concept !== f.concept) return false;
    if (f.skill && f.skill.length && f.skill.indexOf(q.skill) < 0) return false;
    return true;
  }

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* اختيار تكيفي: يبدأ حول مستوى الطالب، ويرفع الصعوبة مع الصواب وينزلها مع الخطأ،
     ويعطي أولوية للمفاهيم الضعيفة والأسئلة المستحقة للمراجعة. */
  function adaptive(all, limit, store) {
    var pool = all.slice();
    var rec = function (q) { return store ? store.qrec(q.id) : null; };
    var mastery = {};
    pool.forEach(function (q) {
      var r = rec(q);
      var key = q.lesson + ":" + q.concept;
      var m = mastery[key] || { c: 0, w: 0 };
      if (r) { m.c += r.c; m.w += r.w; }
      mastery[key] = m;
    });
    var weight = function (q) {
      var key = q.lesson + ":" + q.concept;
      var m = mastery[key];
      var w = 1 + (m.w * 1.6) - Math.min(m.c, 4) * 0.25;
      var r = rec(q);
      if (r && r.due && r.due <= Date.now()) w += 1.2;
      if (r && r.n > 2 && r.c / r.n > 0.8) w -= 0.4;
      return Math.max(0.2, w);
    };
    var out = [];
    var used = {};
    var level = 2;
    while (out.length < limit && pool.length) {
      var cands = pool.filter(function (q) { return !used[q.id]; });
      if (!cands.length) break;
      var near = cands.filter(function (q) { return Math.abs(q.difficulty - level) <= 1; });
      if (!near.length) near = cands;
      var total = 0, ws = near.map(function (q) { var w = weight(q); total += w; return w; });
      var x = Math.random() * total, pick = near[near.length - 1];
      for (var i = 0; i < near.length; i++) { x -= ws[i]; if (x <= 0) { pick = near[i]; break; } }
      used[pick.id] = 1;
      out.push(pick);
      var r = rec(pick);
      if (r && r.n) { level = r.c / r.n >= 0.6 ? Math.min(5, level + 1) : Math.max(1, level - 1); }
    }
    return out;
  }

  window.SCI_BANK_API = {
    loadLesson: loadLesson,
    loadMany: loadMany,
    allQuestions: allQuestions,
    lessonsMeta: lessonsMeta,
    lessonMeta: lessonMeta,
    conceptName: conceptName,
    match: match,
    shuffle: shuffle,
    adaptive: adaptive
  };
})();
