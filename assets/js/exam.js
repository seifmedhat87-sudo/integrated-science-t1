/* محرك الاختبارات والتدريب: يدعم اختيار من متعدد، متعدد الإجابات، صح/خطأ، أكمل،
   ترتيب خطوات، وتوصيل. يقرأ الإعدادات من رابط الصفحة، ويحفظ كل محاولة في المخزن. */
(function () {
  "use strict";

  var API = window.SCI_BANK_API, ST = window.SCI_STORE;
  var root = document.getElementById("exam-root");
  if (!root || !API || !ST) return;

  var params = new URLSearchParams(location.search);
  var cfg = {
    lesson: params.get("lesson") || "",
    unit: params.get("unit") || "",
    count: parseInt(params.get("count") || "10", 10),
    mode: params.get("mode") || "practice",
    minutes: parseInt(params.get("minutes") || "0", 10),
    difficulty: (params.get("difficulty") || "").split(",").filter(Boolean).map(Number),
    types: (params.get("type") || "").split(",").filter(Boolean),
    concept: params.get("concept") || ""
  };

  var QS = [], i = 0, answers = [], startedAt = Date.now(), timerId = null, remaining = 0;

  var elTitle = document.getElementById("exam-title");
  var elSub = document.getElementById("exam-sub");
  var elBar = document.getElementById("exam-bar");
  var elCount = document.getElementById("exam-count");
  var elTimer = document.getElementById("exam-timer");
  var elBody = document.getElementById("exam-body");
  var elFoot = document.getElementById("exam-foot");

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function norm(s) {
    return String(s || "").trim()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[ًٌٍَُِّْ]/g, "")
      .replace(/\s+/g, " ")
      .replace(/[.,،؛:!؟?"'«»()]/g, "");
  }
  function typeName(t) {
    return { mcq: "اختيار من متعدد", multi: "متعدد الإجابات", tf: "صح أو خطأ", fill: "أكمل", order: "ترتيب خطوات", match: "توصيل" }[t] || t;
  }

  function scopeLessons() {
    if (cfg.lesson) return [cfg.lesson];
    var all = API.lessonsMeta();
    return all.filter(function (l) { return !cfg.unit || l.unit === cfg.unit; }).map(function (l) { return l.id; });
  }

  function start() {
    var ids = scopeLessons();
    API.loadMany(ids, function (banks) {
      var all = API.allQuestions(banks);
      var f = { lesson: cfg.lesson, unit: cfg.unit, type: cfg.types, difficulty: cfg.difficulty, concept: cfg.concept };
      var pool = all.filter(function (q) { return API.match(q, f); });

      if (cfg.mode === "review") {
        var due = ST.dueQuestions(pool.map(function (q) { return q.id; }), cfg.count);
        var byId = {};
        pool.forEach(function (q) { byId[q.id] = q; });
        QS = due.map(function (id) { return byId[id]; }).filter(Boolean);
        if (!QS.length) {
          QS = API.shuffle(pool.filter(function (q) {
            var r = ST.qrec(q.id); return r && r.w > 0;
          })).slice(0, cfg.count);
        }
        if (!QS.length) { empty("مفيش أسئلة مستحقة للمراجعة لسه. حل تدريب الأول وبعدها هتظهر هنا."); return; }
      } else if (cfg.mode === "adaptive") {
        QS = API.adaptive(pool, cfg.count, ST);
      } else {
        QS = API.shuffle(pool).slice(0, cfg.count);
      }

      if (!QS.length) { empty("مفيش أسئلة مطابقة للاختيارات دي."); return; }
      answers = QS.map(function () { return null; });
      var lm = cfg.lesson ? API.lessonMeta(cfg.lesson) : null;
      elTitle.textContent = cfg.mode === "review" ? "مراجعة الأخطاء" :
        cfg.mode === "adaptive" ? "تدريب تكيفي" : (lm ? lm.title : (cfg.unit === "u1" ? "الوحدة الأولى — النظام البيئي المائي" : cfg.unit === "u2" ? "الوحدة الثانية — الغلاف الجوي" : "اختبار شامل"));
      elSub.textContent = QS.length + " سؤال · " + (cfg.mode === "exam" ? "اختبار" : cfg.mode === "review" ? "مراجعة" : "تدريب بتصحيح فوري");
      if (cfg.minutes) {
        remaining = cfg.minutes * 60;
        tick();
        timerId = setInterval(tick, 1000);
      } else if (elTimer) elTimer.style.display = "none";
      render();
    });
  }

  function tick() {
    if (!elTimer) return;
    remaining--;
    var m = Math.floor(remaining / 60), s = remaining % 60;
    elTimer.textContent = (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
    if (remaining <= 0) { clearInterval(timerId); finish(true); }
  }

  function empty(msg) {
    if (elTitle) elTitle.textContent = "تدريب واختبارات";
    if (elSub) elSub.textContent = "";
    elBody.innerHTML = '<div class="exam-empty">' + esc(msg) + '</div>' +
      '<a class="btn btn-primary" href="index.html">رجوع للدروس</a>';
    elFoot.innerHTML = "";
  }

  function paintHead() {
    if (elBar) elBar.style.width = Math.round((i / QS.length) * 100) + "%";
    if (elCount) elCount.textContent = "السؤال " + (i + 1) + " من " + QS.length;
  }

  function render() {
    var q = QS[i];
    paintHead();
    var h = [];
    h.push('<div class="exam-card">');
    h.push('<div class="exam-meta"><span class="tag">' + esc(typeName(q.type)) + '</span>' +
      '<span class="tag tag-l">' + esc(API.lessonMeta(q.lesson) ? "درس " + q.lesson : "") + '</span>' +
      '<span class="tag tag-l">صعوبة ' + q.difficulty + '/5</span>' +
      (q.ref ? '<span class="tag tag-l">' + esc(q.ref) + '</span>' : '') + '</div>');
    h.push('<div class="exam-q">' + q.q + '</div>');
    var prev = answers[i];

    if (q.type === "mcq" || q.type === "multi") {
      h.push('<div class="opts" id="opts">');
      (q.opts || []).forEach(function (o, k) {
        var on = q.type === "multi" ? (prev && prev.indexOf(k) >= 0) : prev === k;
        h.push('<button class="opt' + (on ? " on" : "") + '" data-k="' + k + '" type="button">' +
          '<span class="k">' + "أبجد"[k] + '</span><span class="t">' + esc(o) + '</span></button>');
      });
      h.push('</div>');
    } else if (q.type === "tf") {
      h.push('<div class="opts opts-tf" id="opts">' +
        '<button class="opt' + (prev === 1 ? " on" : "") + '" data-k="1" type="button"><span class="t">صح</span></button>' +
        '<button class="opt' + (prev === 0 ? " on" : "") + '" data-k="0" type="button"><span class="t">خطأ</span></button></div>');
    } else if (q.type === "fill") {
      h.push('<div class="fill-row"><input id="fill-in" type="text" inputmode="text" autocomplete="off" placeholder="اكتب الإجابة هنا" value="' + esc(prev || "") + '"></div>');
    } else if (q.type === "order") {
      h.push('<p class="hint-line">اضغط الخطوات بالترتيب الصحيح.</p><div class="order-list" id="order-list"></div>');
    } else if (q.type === "match") {
      h.push('<p class="hint-line">اختار لكل عنصر ما يناسبه.</p><div class="match-list" id="match-list"></div>');
    }

    h.push('<div class="fb" id="fb" hidden></div>');
    h.push('</div>');
    elBody.innerHTML = h.join("");
    bind(q);
    paintFoot();
  }

  var orderPick = [];
  function bind(q) {
    var opts = document.getElementById("opts");
    if (opts) {
      opts.addEventListener("click", function (e) {
        var b = e.target.closest(".opt"); if (!b) return;
        var k = parseInt(b.dataset.k, 10);
        if (q.type === "multi") {
          var cur = answers[i] || [];
          var at = cur.indexOf(k);
          if (at >= 0) cur.splice(at, 1); else cur.push(k);
          answers[i] = cur.sort();
          b.classList.toggle("on");
        } else {
          answers[i] = k;
          [].forEach.call(opts.querySelectorAll(".opt"), function (x) { x.classList.remove("on"); });
          b.classList.add("on");
        }
        paintFoot();
      });
    }
    var fin = document.getElementById("fill-in");
    if (fin) {
      fin.addEventListener("input", function () { answers[i] = fin.value; paintFoot(); });
    }
    var ol = document.getElementById("order-list");
    if (ol) {
      orderPick = [];
      var items = API.shuffle((q.opts || []).map(function (t, k) { return { t: t, k: k }; }));
      ol.innerHTML = items.map(function (it, n) {
        return '<button class="ord" data-k="' + it.k + '" type="button"><span class="num"></span><span class="t">' + esc(it.t) + '</span></button>';
      }).join("");
      ol.addEventListener("click", function (e) {
        var b = e.target.closest(".ord"); if (!b) return;
        var k = parseInt(b.dataset.k, 10);
        var at = orderPick.indexOf(k);
        if (at >= 0) orderPick.splice(at, 1); else orderPick.push(k);
        answers[i] = orderPick.slice();
        [].forEach.call(ol.querySelectorAll(".ord"), function (x) {
          var pos = orderPick.indexOf(parseInt(x.dataset.k, 10));
          x.classList.toggle("on", pos >= 0);
          x.querySelector(".num").textContent = pos >= 0 ? (pos + 1) : "";
        });
        paintFoot();
      });
    }
    var ml = document.getElementById("match-list");
    if (ml) {
      var rights = API.shuffle((q.pairs || []).map(function (p) { return p[1]; }));
      ml.innerHTML = (q.pairs || []).map(function (p, n) {
        return '<div class="match-row"><span class="l">' + esc(p[0]) + '</span>' +
          '<select data-n="' + n + '"><option value="">— اختر —</option>' +
          rights.map(function (r) { return '<option value="' + esc(r) + '">' + esc(r) + '</option>'; }).join("") +
          '</select></div>';
      }).join("");
      ml.addEventListener("change", function () {
        var vals = [].map.call(ml.querySelectorAll("select"), function (s) { return s.value || null; });
        answers[i] = vals.some(function (v) { return v; }) ? vals : null;
        paintFoot();
      });
    }
  }

  function answeredNow() {
    var a = answers[i];
    if (a === null || a === undefined) return false;
    if (Array.isArray(a) && !a.length) return false;
    if (typeof a === "string" && !a.trim()) return false;
    return true;
  }

  function paintFoot() {
    var last = i === QS.length - 1;
    var h = '<button class="btn btn-ghost" id="prev"' + (i === 0 ? " disabled" : "") + '>السابق</button>';
    if (cfg.mode === "exam") {
      h += '<button class="btn btn-primary" id="next"' + (last ? ' style="display:none"' : "") + (answeredNow() ? "" : " disabled") + '>التالي</button>';
      if (last) h += '<button class="btn btn-primary" id="submit"' + (answeredNow() ? "" : " disabled") + '>سلّم الاختبار</button>';
    } else {
      h += '<button class="btn btn-primary" id="check"' + (answeredNow() ? "" : " disabled") + '>تحقق</button>';
      h += '<button class="btn btn-primary" id="next" style="display:none">' + (last ? "النتيجة" : "التالي") + '</button>';
    }
    elFoot.innerHTML = h;
    var p = document.getElementById("prev"), nx = document.getElementById("next"),
        ck = document.getElementById("check"), sb = document.getElementById("submit");
    if (p) p.onclick = function () { if (i > 0) { i--; render(); } };
    if (nx) nx.onclick = function () { if (i < QS.length - 1) { i++; render(); } else finish(); };
    if (ck) ck.onclick = check;
    if (sb) sb.onclick = function () { finish(); };
  }

  function grade(q, a) {
    if (q.type === "mcq") return a === q.a;
    if (q.type === "tf") return (a === 1) === (q.a === true || q.a === 1);
    if (q.type === "multi") {
      var want = (q.a || []).slice().sort().join(",");
      return (a || []).slice().sort().join(",") === want;
    }
    if (q.type === "fill") {
      var acc = Array.isArray(q.a) ? q.a : [q.a];
      var na = norm(a);
      return acc.some(function (x) { return norm(x) === na; });
    }
    if (q.type === "order") {
      var correct = (q.opts || []).map(function (_, k) { return k; }).join(",");
      return (a || []).join(",") === correct;
    }
    if (q.type === "match") {
      if (!a) return false;
      for (var n = 0; n < (q.pairs || []).length; n++) {
        if (norm(a[n]) !== norm(q.pairs[n][1])) return false;
      }
      return true;
    }
    return false;
  }

  function explain(q) {
    var h = "";
    if (q.type === "mcq" && q.opts && q.opts[q.a] != null) h += "<b>الإجابة: " + esc(q.opts[q.a]) + "</b><br>";
    if (q.type === "tf") h += "<b>الإجابة: " + (q.a === true || q.a === 1 ? "صح" : "خطأ") + "</b><br>";
    if (q.type === "multi") h += "<b>الإجابات: " + (q.a || []).map(function (k) { return esc(q.opts[k]); }).join(" · ") + "</b><br>";
    if (q.type === "fill") h += "<b>الإجابة: " + esc(Array.isArray(q.a) ? q.a[0] : q.a) + "</b><br>";
    if (q.type === "order") h += "<b>الترتيب: " + (q.opts || []).map(esc).join(" ← ") + "</b><br>";
    if (q.type === "match") h += "<b>التوصيل: " + (q.pairs || []).map(function (p) { return esc(p[0]) + " ← " + esc(p[1]); }).join(" · ") + "</b><br>";
    if (q.why) h += q.why;
    return h;
  }

  function check() {
    var q = QS[i], ok = grade(q, answers[i]);
    ST.answer(q.id, ok, { lesson: q.lesson });
    var fb = document.getElementById("fb");
    fb.hidden = false;
    fb.className = "fb show " + (ok ? "ok" : "bad");
    fb.innerHTML = '<div class="fb-h">' + (ok ? "إجابة صحيحة" : "إجابة غير صحيحة") + '</div>' + explain(q) +
      (q.ref ? '<div class="fb-ref">مرجع: ' + esc(q.ref) + '</div>' : '');
    var ck = document.getElementById("check"); if (ck) ck.style.display = "none";
    var nx = document.getElementById("next"); if (nx) nx.style.display = "";
    [].forEach.call(document.querySelectorAll(".opt"), function (b) {
      b.disabled = true;
      var k = parseInt(b.dataset.k, 10);
      var good = q.type === "multi" ? (q.a || []).indexOf(k) >= 0 : (q.type === "tf" ? (q.a === true || q.a === 1) === (k === 1) : k === q.a);
      if (good) b.classList.add("good");
      else if (b.classList.contains("on")) b.classList.add("wrong");
    });
  }

  function finish(byTimer) {
    if (timerId) clearInterval(timerId);
    var right = 0, byConcept = {};
    QS.forEach(function (q, n) {
      var ok;
      if (cfg.mode === "practice") { ok = grade(q, answers[n]); }
      else { ok = grade(q, answers[n]); }
      if (ok) right++;
      var key = q.lesson + ":" + q.concept;
      var c = byConcept[key] || { c: 0, n: 0, name: API.conceptName(q.lesson, q.concept), lesson: q.lesson, cid: q.concept };
      c.n++; if (ok) c.c++;
      byConcept[key] = c;
      if (cfg.mode !== "practice" && answers[n] !== null) ST.answer(q.id, ok, { lesson: q.lesson });
    });
    var pct = Math.round((right / QS.length) * 100);
    var secs = Math.round((Date.now() - startedAt) / 1000);
    ST.addTime(cfg.lesson || "", secs);
    ST.recordExam({ at: Date.now(), pct: pct, n: QS.length, right: right, lesson: cfg.lesson, unit: cfg.unit, mode: cfg.mode, sec: secs });

    var weak = Object.keys(byConcept).map(function (k) { return byConcept[k]; })
      .filter(function (c) { return c.c < c.n; })
      .sort(function (a, b) { return (a.c / a.n) - (b.c / b.n); }).slice(0, 5);

    var h = ['<div class="exam-result">'];
    h.push('<div class="score-ring" style="--p:' + pct + '"><b>' + pct + '%</b><span>' + right + ' من ' + QS.length + '</span></div>');
    h.push('<p class="res-line">' + (byTimer ? "انتهى الوقت. " : "") + 'الوقت المستغرق ' + Math.floor(secs / 60) + ' د ' + (secs % 60) + ' ث</p>');
    if (weak.length) {
      h.push('<h3>مفاهيم محتاجة مراجعة</h3><ul class="weak">');
      weak.forEach(function (c) {
        h.push('<li><a href="exam.html?lesson=' + c.lesson + '&concept=' + encodeURIComponent(c.cid || '') +
          '&count=10&mode=practice">' + esc(c.name || ("درس " + c.lesson)) + '</a> <span>' + c.c + '/' + c.n + '</span></li>');
      });
      h.push('</ul>');
    }
    h.push('<div class="res-actions"><a class="btn btn-primary" href="progress.html">لوحة تقدمي</a>' +
      '<a class="btn btn-ghost" href="' + (cfg.lesson ? "lesson-" + cfg.lesson + ".html" : "index.html") + '">رجوع</a>' +
      '<button class="btn btn-ghost" id="again">اختبار جديد</button></div>');
    h.push('</div>');
    elBody.innerHTML = h.join("");
    elFoot.innerHTML = "";
    if (elBar) elBar.style.width = "100%";
    if (elCount) elCount.textContent = "خلصت";
    document.getElementById("again").onclick = function () { location.reload(); };
  }

  setInterval(function () {
    if (document.visibilityState === "visible") ST.addTime(cfg.lesson || "", 20);
  }, 20000);

  start();
})();
