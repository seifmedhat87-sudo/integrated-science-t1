/* ==========================================================================
   math-t1 — progress.js
   صفحات: مركز الامتحانات، التقارير، لوحة التقدم، تحديد المستوى.
   ========================================================================== */
(function () {
  "use strict";

  var MT = window.MT;
  var ui = MT.ui, ar = ui.ar, exam = MT.exam;

  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو",
                "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  function dateStr(ts) {
    if (!ts) return "—";
    var d = new Date(ts);
    return ar(d.getDate()) + " " + MONTHS[d.getMonth()] + " " + ar(d.getFullYear());
  }
  function timeStr(ts) {
    var d = new Date(ts);
    var h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? "ص" : "م";
    h = h % 12; if (h === 0) h = 12;
    return ar(h) + ":" + ar(m < 10 ? "0" + m : m) + " " + ap;
  }
  function secStr(ms) {
    if (!ms) return "—";
    if (ms < 1000) return "أقل من ثانية";
    var s = Math.round(ms / 1000);
    if (s < 60) return ar(s) + " ث";
    var m = Math.floor(s / 60), r = s % 60;
    return ar(m) + " د " + ar(r < 10 ? "0" + r : r) + " ث";
  }
  function pct(n) { return ar(Math.round(n)) + "٪"; }

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function lessonOrder() { return Object.keys(exam.lessons); }

  /* ====================== المركز ====================== */
  function hub(root) {
    var A = exam.data.assessments, P = exam.data.papers, S = exam.store;
    var attempts = S.attempts();
    var queue = S.queueList();
    var nextRev = S.nextReview();
    var last = attempts.length ? attempts[attempts.length - 1] : null;

    var html = '<section class="ex-hero">' +
      '<span class="chip chip-accent">امتحانات · تشخيص · تقارير</span>' +
      '<h1>اختبر نفسك، واعرف غلطك فين بالظبط</h1>' +
      '<p class="lead mb-0">اختبار لكل درس ولكل وحدة، امتحانات شهرية، ونماذج ترم كاملة على مواصفات ٢٠٢٦/٢٠٢٧. ' +
      'كل سؤال غلط بيطلعلك اسم الخطأ والخطوة اللي حصل فيها وسببه وتلميح، وسؤال مشابه تتأكد بيه إن المشكلة اتعالجت.</p>' +
      '<div class="row">' +
      '<a class="btn" href="dashboard.html">لوحة التقدم</a>' +
      '<a class="btn btn-ghost" href="diagnostic.html">اختبار تحديد المستوى</a>' +
      '<a class="btn btn-ghost" href="solve.html">مساحة الحل</a>' +
      (queue.length ? '<a class="btn btn-ghost" href="exam.html?retest=1&m=practice">إعادة الأسئلة الغلط (' + ar(queue.length) + ")</a>" : "") +
      "</div></section>";

    var stats = '<div class="stat-grid" style="margin:4px 0 20px">' +
      '<div class="stat"><div class="st-num">' + ar(attempts.length) + '</div><div class="st-label">محاولة مسجّلة</div></div>' +
      '<div class="stat"><div class="st-num">' + ar(queue.length) + '</div><div class="st-label">سؤال في طابور الإعادة</div></div>' +
      '<div class="stat"><div class="st-num">' + (last ? pct(last.pct) : "—") + '</div><div class="st-label">آخر نتيجة</div></div>' +
      '<div class="stat"><div class="st-num">' + (nextRev ? dateStr(nextRev) : "—") + '</div><div class="st-label">موعد المراجعة القادمة</div></div>' +
      "</div>";
    html += stats;

    /* اختبارات الدروس */
    html += '<section class="ex-section"><h2>اختبار على كل درس</h2>' +
      '<p class="sub">' + ar(A.quizzes.length) + ' اختبار — ١٠ أسئلة في ١٥ دقيقة، بوضع بزمن أو وضع تدريب.</p><div class="ex-grid">';
    var byUnit = {};
    A.quizzes.forEach(function (q) { (byUnit[q.unit] = byUnit[q.unit] || []).push(q); });
    Object.keys(byUnit).forEach(function (u) {
      var unit = null;
      exam.data.skills.units.forEach(function (x) { if (String(x.no) === String(u)) unit = x; });
      html += '<div style="grid-column:1/-1;margin-top:6px"><span class="chip chip-primary">الوحدة ' + ar(u) + " — " + (unit ? unit.title : "") + "</span></div>";
      byUnit[u].forEach(function (q) {
        var done = attempts.filter(function (a) { return a.assessmentId === q.id; });
        var best = done.reduce(function (m, a) { return Math.max(m, a.pct); }, 0);
        html += '<article class="assess' + (done.length ? " is-done" : "") + '">' +
          "<h3>" + q.title + "</h3>" +
          '<div class="meta"><span class="chip">' + ar(q.count) + " سؤال</span>" +
          '<span class="chip">' + ar(q.minutes) + " دقيقة</span>" +
          (done.length ? '<span class="chip chip-ok">أفضل نتيجة ' + pct(best) + "</span>" : '<span class="chip chip-soon">لسه ما جربتهوش</span>') +
          "</div>" +
          '<div class="acts">' +
          '<a class="btn btn-sm" href="exam.html?a=' + q.id + '&m=timed">بزمن</a>' +
          '<a class="btn btn-sm btn-ghost" href="exam.html?a=' + q.id + '&m=practice">تدريب</a>' +
          "</div></article>";
      });
    });
    html += "</div></section>";

    /* اختبارات الوحدات */
    html += '<section class="ex-section"><h2>اختبار على كل وحدة</h2><div class="ex-grid">';
    A.unitTests.forEach(function (q) {
      var done = attempts.filter(function (a) { return a.assessmentId === q.id; });
      var best = done.reduce(function (m, a) { return Math.max(m, a.pct); }, 0);
      html += '<article class="assess' + (done.length ? " is-done" : "") + '">' +
        "<h3>" + q.title + "</h3>" +
        '<div class="meta"><span class="chip">' + ar(q.count) + " سؤال</span>" +
        '<span class="chip">' + ar(q.minutes) + " دقيقة</span>" +
        '<span class="chip chip-info">' + ar(q.lessons.length) + " دروس</span>" +
        (done.length ? '<span class="chip chip-ok">أفضل ' + pct(best) + "</span>" : "") +
        "</div>" +
        '<div class="acts"><a class="btn btn-sm" href="exam.html?a=' + q.id + '&m=timed">بزمن</a>' +
        '<a class="btn btn-sm btn-ghost" href="exam.html?a=' + q.id + '&m=practice">تدريب</a></div></article>';
    });
    html += "</div></section>";

    /* الشهرية */
    html += '<section class="ex-section"><h2>الامتحانات الشهرية</h2>' +
      '<p class="sub">١٥ مفردة × درجة واحدة = ١٥ درجة، على أجزاء المنهج المقررة في كل شهر.</p><div class="ex-grid">';
    A.monthly.forEach(function (q) {
      html += '<article class="assess"><h3>' + q.title + "</h3>" +
        '<div class="meta"><span class="chip">' + ar(q.count) + " سؤال</span>" +
        '<span class="chip">' + ar(q.minutes) + " دقيقة</span>" +
        '<span class="chip chip-info">' + ar(q.marks) + " درجة</span></div>" +
        '<p class="small muted mb-0">' + q.scope + "</p>" +
        '<div class="acts"><a class="btn btn-sm" href="exam.html?a=' + q.id + '&m=timed">بزمن</a>' +
        '<a class="btn btn-sm btn-ghost" href="exam.html?a=' + q.id + '&m=practice">تدريب</a></div></article>';
    });
    html += "</div></section>";

    /* نماذج الترم */
    var spec = P.spec;
    html += '<section class="ex-section"><h2>نماذج امتحان الترم</h2>' +
      '<p class="sub">مطابقة لمواصفات العام الدراسي ' + spec.schoolYear + ": " +
      ar(spec.mcq.count) + " مفردة اختيار من متعدد (" + ar(spec.mcq.marks) + " درجة) + " +
      ar(spec.essay.count) + " أسئلة مقالية (" + ar(spec.essay.marks) + " درجة) = " + ar(spec.total) +
      " درجة، والزمن " + ar(Math.round(spec.minutes / 60)) + " ساعات.</p><div class=\"ex-grid\">";
    P.papers.forEach(function (p) {
      var done = attempts.filter(function (a) { return a.assessmentId === p.id; });
      var best = done.reduce(function (m, a) { return Math.max(m, a.pct); }, 0);
      html += '<article class="assess' + (done.length ? " is-done" : "") + '"><h3>' + p.title + "</h3>" +
        '<div class="meta"><span class="chip">' + ar(p.mcq.length) + " اختيار</span>" +
        '<span class="chip">' + ar(p.essay.length) + " مقالي</span>" +
        '<span class="chip chip-info">' + ar(p.marks) + " درجة</span>" +
        '<span class="chip">' + ar(Math.round(p.minutes / 60)) + " ساعات</span>" +
        (done.length ? '<span class="chip chip-ok">أفضل ' + pct(best) + "</span>" : "") + "</div>" +
        '<div class="acts"><a class="btn btn-sm" href="exam.html?p=' + p.id + '&m=timed">ابدأ النموذج</a>' +
        '<a class="btn btn-sm btn-ghost" href="exam.html?p=' + p.id + '&m=practice">تدريب</a></div></article>';
    });
    html += "</div></section>";

    /* آخر المحاولات */
    if (attempts.length) {
      html += '<section class="ex-section"><h2>آخر محاولاتك</h2><div class="panel"><table class="time-table">' +
        "<thead><tr><th>الاختبار</th><th>الوضع</th><th>النتيجة</th><th>التاريخ</th><th></th></tr></thead><tbody>";
      attempts.slice(-8).reverse().forEach(function (a) {
        html += "<tr><td>" + a.title + "</td><td>" + (a.mode === "timed" ? "بزمن" : "تدريب") + "</td>" +
          '<td class="num">' + ar(a.marks) + " من " + ar(a.maxMarks) + " (" + pct(a.pct) + ")</td>" +
          "<td>" + dateStr(a.endedAt) + "</td>" +
          '<td><a class="btn btn-sm btn-ghost" href="result.html?attempt=' + a.id + '">التقرير</a></td></tr>';
      });
      html += "</tbody></table></div></section>";
    }

    root.innerHTML = html;
  }

  /* ====================== مشغّل الامتحان ====================== */
  function runner(root) {
    root.innerHTML = "";
    var cfg = exam.resolve();
    if (!cfg) {
      root.innerHTML = '<div class="empty"><p>مفيش اختبار محدد.</p><p><a class="btn" href="exams.html">ارجع لمركز الامتحانات</a></p></div>';
      return;
    }
    if (!cfg.items.length) {
      root.innerHTML = '<div class="empty"><p>مفيش أسئلة متاحة لهذا الاختبار دلوقتي.</p>' +
        '<p><a class="btn" href="exams.html">ارجع لمركز الامتحانات</a></p></div>';
      return;
    }
    var head = el("div", "ex-hero");
    head.innerHTML = '<span class="chip chip-accent">' + (cfg.mode === "timed" ? "وضع بزمن" : "وضع تدريب") + "</span>" +
      "<h1>" + cfg.title + "</h1>" +
      '<p class="mb-0">' + ar(cfg.items.length) + " سؤال" +
      (cfg.mode === "timed" ? " — الزمن " + ar(cfg.minutes) + " دقيقة، والتسليم تلقائي عند انتهاء الوقت." :
        " — بدون مؤقت، التلميح متاح، والتصحيح فوري بعد كل سؤال.") + "</p>";
    root.appendChild(head);
    var host = el("div");
    root.appendChild(host);
    exam.session(host, cfg);
  }

  /* ====================== التقرير ====================== */
  function result(root) {
    var id = exam.param("attempt");
    var a = id ? exam.store.attempt(id) : (exam.store.attempts().slice(-1)[0] || null);
    if (!a) {
      root.innerHTML = '<div class="empty"><p>مفيش تقرير بالمعرّف ده.</p><p><a class="btn" href="exams.html">مركز الامتحانات</a></p></div>';
      return;
    }
    if (a.kind === "diagnostic") return diagnosticResult(root, a);

    var answered = a.items.filter(function (i) { return i.choice >= 0 || i.type === "essay"; }).length;
    var wrong = a.items.filter(function (i) { return !i.correct; });
    var avgMs = 0, n = 0;
    a.items.forEach(function (i) { if (i.ms) { avgMs += i.ms; n++; } });
    avgMs = n ? avgMs / n : 0;

    var html = '<section class="report-head">' +
      '<div class="score-ring" style="--pct:' + a.pct + '"><span>' + pct(a.pct) + "</span></div>" +
      "<div><h1>" + a.title + "</h1>" +
      '<div class="meta">' +
      '<span class="chip chip-primary">' + ar(a.marks) + " من " + ar(a.maxMarks) + "</span>" +
      '<span class="chip">' + (a.mode === "timed" ? "وضع بزمن" : "وضع تدريب") + "</span>" +
      '<span class="chip">' + dateStr(a.endedAt) + " — " + timeStr(a.endedAt) + "</span>" +
      '<span class="chip">' + secStr(a.durationSec * 1000) + "</span>" +
      (a.timedOut ? '<span class="chip chip-soon">انتهى الوقت</span>' : "") +
      "</div></div></section>";

    html += '<div class="stat-grid" style="margin-bottom:16px">' +
      '<div class="stat"><div class="st-num">' + ar(a.items.length) + '</div><div class="st-label">أسئلة</div></div>' +
      '<div class="stat"><div class="st-num">' + ar(a.items.length - wrong.length) + '</div><div class="st-label">صح</div></div>' +
      '<div class="stat"><div class="st-num">' + ar(wrong.length) + '</div><div class="st-label">غلط</div></div>' +
      '<div class="stat"><div class="st-num">' + ar(a.items.length - answered) + '</div><div class="st-label">بدون إجابة</div></div>' +
      '<div class="stat"><div class="st-num">' + secStr(avgMs) + '</div><div class="st-label">متوسط زمن السؤال</div></div>' +
      "</div>";

    /* حسب المهارة */
    var sk = Object.keys(a.perSkill || {});
    if (sk.length) {
      html += '<section class="ex-section"><h2>الأداء حسب المهارة</h2><ul class="skill-list">';
      sk.sort(function (x, y) { return (a.perSkill[x].c / a.perSkill[x].t) - (a.perSkill[y].c / a.perSkill[y].t); });
      sk.forEach(function (sid) {
        var s = a.perSkill[sid], p = Math.round(100 * s.c / s.t);
        var name = exam.skills[sid] ? exam.skills[sid].title : sid;
        var lesson = exam.skills[sid] ? exam.skills[sid].lesson : "";
        html += '<li class="skill-row ' + (p >= 80 ? "is-strong" : p < 50 ? "is-weak" : "") + '">' +
          '<span class="sr-name">' + name + (lesson ? ' <a class="small muted" href="lesson-' + lesson + '.html">(الدرس ' + lesson + ")</a>" : "") + "</span>" +
          '<span class="sr-num">' + (s.t < 3 ? '<span class="chip chip-soon">عينة صغيرة</span> ' : pct(p) + " ") + "(" + ar(s.c) + " من " + ar(s.t) + ")</span>" +
          '<div class="bar"><i style="width:' + p + '%"></i></div></li>';
      });
      html += "</ul></section>";
    }

    /* الأخطاء والتشخيص */
    html += '<section class="ex-section"><h2>تشخيص الأخطاء</h2>';
    if (!wrong.length) {
      html += '<div class="empty">مفيش أخطاء في المحاولة دي. جرّب اختبار أصعب أو نموذج ترم كامل.</div>';
    } else {
      html += '<p class="sub">كل سؤال غلط جنبه الخطوة اللي حصل فيها الخطأ، وسببه، وتلميح صغير، وسؤال مشابه.</p><ul class="err-list">';
      wrong.forEach(function (it, idx) {
        var d = exam.diagnoseItem(it);
        if (!d) return;
        html += '<li class="err-item">' +
          '<p class="eq"><b>' + ar(idx + 1) + ")</b> " + exam.cleanMath(d.text) + "</p>" +
          '<p class="ans">إجابتك: <b>' + (exam.cleanMath(d.chosen) || "بدون إجابة") + "</b> — الصح: <b>" + exam.cleanMath(d.right) + "</b>" +
          (d.skill ? ' <span class="chip">' + d.skill + "</span>" : "") + "</p>" +
          '<div class="diag"><div class="diag-head"><span class="badge">تشخيص</span>' +
          (d.name ? d.name : "الخطأ: " + d.why) + "</div>" +
          '<ul class="diag-list">' +
          '<li><b>الخطوة</b><span>' + (d.step || "راجع الحل النموذجي") + "</span></li>" +
          (d.why ? '<li><b>سبب الخطأ</b><span>' + d.why + "</span></li>" : "") +
          (d.hint ? '<li><b>تلميح</b><span>' + d.hint + "</span></li>" : "") +
          "</ul>" +
          '<div class="diag-acts">' +
          (d.sim ? '<button class="btn btn-sm" data-sim="' + d.qid + '">سؤال مشابه للتأكد</button>' : "") +
          '<button class="btn btn-sm btn-ghost" data-sol="' + d.qid + '">الحل النموذجي</button>' +
          '<a class="btn btn-sm btn-ghost" href="solve.html?q=' + encodeURIComponent(d.qid) + '">مساحة الحل</a>' +
          "</div><div data-solbox></div></div></li>";
      });
      html += "</ul>";
    }
    html += "</section>";

    /* أزمنة الأسئلة */
    html += '<section class="ex-section"><h2>زمن كل سؤال</h2><div class="panel"><table class="time-table">' +
      "<thead><tr><th>#</th><th>السؤال</th><th>الزمن</th><th>الحالة</th></tr></thead><tbody>";
    a.items.forEach(function (it, i) {
      var q = exam.qOf(it.qid);
      var txt = q ? String(q.q.text).replace(/<[^>]+>/g, " ").slice(0, 60) : (it.essayId || "");
      html += "<tr><td>" + ar(i + 1) + "</td><td>" + txt + "…</td>" +
        '<td class="num">' + secStr(it.ms) + "</td>" +
        "<td>" + (it.correct ? '<span class="chip chip-ok">صح</span>' : '<span class="chip chip-soon">غلط</span>') + "</td></tr>";
    });
    html += "</tbody></table></div></section>";

    /* أزرار */
    html += '<div class="row no-print" style="margin-top:18px">' +
      (wrong.filter(function (i) { return i.type === "mcq"; }).length ?
        '<a class="btn" href="exam.html?retest=1&m=practice">إعادة الأسئلة الغلط (' + ar(wrong.filter(function (i) { return i.type === "mcq"; }).length) + ")</a>" : "") +
      '<a class="btn btn-ghost" href="dashboard.html">لوحة التقدم</a>' +
      '<a class="btn btn-ghost" href="exams.html">مركز الامتحانات</a>' +
      '<a class="btn btn-ghost" href="solve.html">مساحة الحل</a>' +
      '<button class="btn btn-ghost" onclick="window.print()">طباعة</button>' +
      "</div>";

    root.innerHTML = html;

    root.querySelectorAll("[data-sim]").forEach(function (b) {
      b.addEventListener("click", function () {
        var qid = b.getAttribute("data-sim");
        var sim = exam.similarTo(qid);
        if (!sim) return;
        location.href = "exam.html?skill=" + encodeURIComponent(exam.qOf(sim).skill) + "&m=practice";
      });
    });
    root.querySelectorAll("[data-sol]").forEach(function (b) {
      b.addEventListener("click", function () {
        var q = exam.qOf(b.getAttribute("data-sol"));
        var box = b.closest(".diag").querySelector("[data-solbox]");
        if (box.innerHTML) { box.innerHTML = ""; return; }
        box.innerHTML = '<div class="sol-box"><strong>الحل النموذجي:</strong>' + exam.solutionHTML(q.q) + "</div>";
      });
    });
  }

  /* ====================== نتيجة تحديد المستوى ====================== */
  function buildPlan(items) {
    var D = exam.data.diagnostic;
    var order = lessonOrder();
    var byLesson = {};
    items.forEach(function (it) {
      var sk = exam.skills[it.skill];
      if (!sk) return;
      var L = byLesson[sk.lesson] || (byLesson[sk.lesson] = { total: 0, ok: 0, skills: [] });
      L.total++; if (it.correct) L.ok++;
      L.skills.push({ id: it.skill, title: sk.title, correct: it.correct });
    });
    var out = [];
    var seen = {};
    function push(o) { if (!seen[o.text]) { seen[o.text] = 1; out.push(o); } }

    order.forEach(function (lid) {
      var L = byLesson[lid];
      if (!L) return;
      var acc = 100 * L.ok / L.total;
      if (acc >= D.passMark) return;
      var deps = D.deps[lid] || [];
      var weakDep = null;
      deps.forEach(function (d) { if (byLesson[d] && 100 * byLesson[d].ok / byLesson[d].total < D.passMark) weakDep = d; });
      /* مهارة ضعيفة → اللي بعدها */
      var lessonsSkills = (exam.lessons[lid].skills || []);
      L.skills.forEach(function (s) {
        if (s.correct) return;
        var idx = -1;
        lessonsSkills.forEach(function (x, k) { if (x.id === s.id) idx = k; });
        var nextSkill = idx > -1 && lessonsSkills[idx + 1] ? lessonsSkills[idx + 1].title : null;
        if (nextSkill) {
          push({ text: D.message.replace("{before}", s.title).replace("{after}", nextSkill),
                 lesson: lid, skill: s.id, kind: "skill" });
        } else if (weakDep) {
          push({ text: D.message.replace("{before}", exam.lessons[weakDep].title).replace("{after}", exam.lessons[lid].title),
                 lesson: weakDep, skill: null, kind: "lesson" });
        } else {
          push({ text: "تحتاج إلى مراجعة " + s.title + " (الدرس " + lid + ")", lesson: lid, skill: s.id, kind: "skill" });
        }
      });
      if (!L.skills.some(function (s) { return !s.correct; })) {
        push({ text: "تحتاج إلى مراجعة الدرس " + lid + " — " + exam.lessons[lid].title,
               lesson: lid, skill: null, kind: "lesson" });
      }
    });
    if (!out.length) {
      out.push({ text: "أساسك سليم في الوحدات اللي اختبرناها — ابدأ باختبار وحدة كامل عشان نتأكد.", lesson: null, skill: null, kind: "ok" });
    }
    return { at: Date.now(), items: out, count: items.length };
  }

  function diagnosticResult(root, a) {
    var items = a.items.map(function (it) { return { skill: it.skill, correct: it.correct }; });
    var plan = buildPlan(items);
    exam.store.setPlan(plan);
    var html = '<section class="report-head">' +
      '<div class="score-ring" style="--pct:' + a.pct + '"><span>' + pct(a.pct) + "</span></div>" +
      "<div><h1>نتيجة تحديد المستوى</h1>" +
      '<div class="meta"><span class="chip chip-primary">' + ar(a.marks) + " من " + ar(a.maxMarks) + "</span>" +
      '<span class="chip">' + dateStr(a.endedAt) + "</span>" +
      '<span class="chip">' + ar(plan.items.length) + " خطوة في الخطة</span></div></div></section>";
    html += '<section class="ex-section"><h2>مسار المراجعة المقترح</h2>' +
      '<p class="sub">مرتّب من الأساس للمهارة الأعلى. ابدأ من أول خطوة.</p><ul class="plan-list">';
    plan.items.forEach(function (p, i) {
      html += '<li class="' + (i === 0 ? "is-first" : "") + '"><span class="n">' + ar(i + 1) + "</span><div>" + p.text +
        (p.lesson ? '<div class="go"><a class="btn btn-sm btn-ghost" href="lesson-' + p.lesson + '.html">راجع الدرس ' + p.lesson + "</a>" +
          (p.skill ? ' <a class="btn btn-sm btn-ghost" href="exam.html?skill=' + encodeURIComponent(p.skill) + '&m=practice">تدريب على المهارة</a>' : "") + "</div>" : "") +
        "</div></li>";
    });
    html += "</ul></section>";
    html += '<div class="row" style="margin-top:16px"><a class="btn" href="dashboard.html">لوحة التقدم</a>' +
      '<a class="btn btn-ghost" href="exams.html">مركز الامتحانات</a>' +
      '<a class="btn btn-ghost" href="solve.html">مساحة الحل</a></div>';
    root.innerHTML = html;
  }

  /* ====================== لوحة التقدم ====================== */
  function dashboard(root) {
    var S = exam.store, attempts = S.attempts(), st = S.state();
    var plan = S.plan();

    if (!attempts.length) {
      root.innerHTML = '<section class="ex-hero"><span class="chip chip-accent">لوحة التقدم</span>' +
        "<h1>لسه مفيش بيانات</h1><p class=\"lead mb-0\">ابدأ باختبار تحديد المستوى (١٢ سؤال، ١٢ دقيقة) عشان نرسم مسار مراجعتك، أو جرّب اختبار درس.</p>" +
        '<div class="row"><a class="btn" href="diagnostic.html">اختبار تحديد المستوى</a><a class="btn btn-ghost" href="exams.html">مركز الامتحانات</a><a class="btn btn-ghost" href="solve.html">مساحة الحل</a></div></section>';
      return;
    }

    /* إتقان المهارات */
    var skills = [];
    Object.keys(st.skills).forEach(function (id) {
      var s = st.skills[id];
      if (!s.seen) return;
      /* إتقان = نسبة الإجابات الصح الحقيقية. العيّنة الصغيرة بتتوسم بدل ما تتلوّن بنسبة مضللة */
      var mastery = s.seen ? Math.round(100 * s.correct / s.seen) : 0;
      skills.push({ id: id, name: exam.skills[id] ? exam.skills[id].title : id,
                    lesson: exam.skills[id] ? exam.skills[id].lesson : "", mastery: mastery,
                    seen: s.seen, due: s.due, interval: s.interval });
    });
    skills.sort(function (a, b) { return a.mastery - b.mastery; });
    var solid = skills.filter(function (s) { return s.seen >= 3; });
    var base = solid.length ? solid : skills;
    var overall = base.length ? Math.round(base.reduce(function (m, s) { return m + s.mastery; }, 0) / base.length) : 0;

    /* أكثر ٣ أخطاء متكررة */
    var errs = {};
    attempts.forEach(function (a) {
      a.items.forEach(function (it) {
        if (it.correct || it.type === "essay") return;
        var d = exam.diagOf(it.qid, it.choice);
        if (!d) return;
        var key = d.m === "general" ? (d.name || d.why) : d.name;
        if (!errs[key]) errs[key] = { n: 0, step: d.step };
        errs[key].n++;
      });
    });
    var top = Object.keys(errs).map(function (k) { return { name: k, n: errs[k].n, step: errs[k].step }; })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, 3);

    /* دروس تحتاج مراجعة */
    var byLesson = {};
    attempts.forEach(function (a) {
      a.items.forEach(function (it) {
        if (!it.skill || it.type === "essay") return;
        var lid = exam.skills[it.skill] ? exam.skills[it.skill].lesson : null;
        if (!lid) return;
        var L = byLesson[lid] || (byLesson[lid] = { c: 0, t: 0 });
        L.t++; if (it.correct) L.c++;
      });
    });
    var needReview = Object.keys(byLesson).map(function (lid) {
      return { lesson: lid, acc: Math.round(100 * byLesson[lid].c / byLesson[lid].t), t: byLesson[lid].t,
               title: exam.lessons[lid] ? exam.lessons[lid].title : lid };
    }).filter(function (x) { return x.acc < 70; }).sort(function (a, b) { return a.acc - b.acc; });

    /* متوسط زمن الحل */
    var ms = 0, n = 0;
    attempts.forEach(function (a) { a.items.forEach(function (it) { if (it.ms) { ms += it.ms; n++; } }); });
    var avg = n ? ms / n : 0;

    /* مستواه مقارنة بنفسه */
    var last = attempts[attempts.length - 1];
    var prev = attempts.slice(-6, -1);
    var prevAvg = prev.length ? Math.round(prev.reduce(function (m, a) { return m + a.pct; }, 0) / prev.length) : null;
    var delta = prevAvg == null ? null : last.pct - prevAvg;
    var trend = attempts.slice(-8).map(function (a) { return a.pct; });

    /* موعد المراجعة */
    var nextRev = S.nextReview();
    var queue = S.queueList();
    var dueNow = queue.filter(function (q) { return q.due <= Date.now(); }).length;

    var html = '<section class="ex-hero"><span class="chip chip-accent">لوحة التقدم</span>' +
      "<h1>مستواك الحالي: " + pct(overall) + " إتقان</h1>" +
      '<p class="mb-0">' + ar(skills.length) + " مهارة اتدرّبت عليها، " + ar(attempts.length) + " محاولة، " +
      "ومتوسط زمن السؤال " + secStr(avg) + '.</p><div class="row"><a class="btn btn-sm btn-ghost" href="solve.html">مساحة الحل</a></div></section>';

    html += '<div class="stat-grid" style="margin-bottom:16px">' +
      '<div class="stat"><div class="st-num">' + pct(overall) + '</div><div class="st-label">متوسط الإتقان</div></div>' +
      '<div class="stat"><div class="st-num">' + ar(queue.length) + '</div><div class="st-label">أسئلة في طابور الإعادة</div></div>' +
      '<div class="stat"><div class="st-num">' + (nextRev ? dateStr(nextRev) : "—") + '</div><div class="st-label">المراجعة القادمة</div></div>' +
      '<div class="stat"><div class="st-num">' + secStr(avg) + '</div><div class="st-label">متوسط زمن السؤال</div></div>' +
      "</div>";

    html += '<div class="dash-grid">';

    /* مقارنة بنفسه */
    html += '<section class="panel"><h2>مقارنة بأدائك السابق</h2>' +
      '<p class="hint">بنقارنك بنفسك، مش بطلاب تانيين.</p>';
    if (prevAvg == null) {
      html += '<p class="small muted">دي أول محاولة — المحاولة الجاية هتتقارن بدي.</p>';
    } else {
      html += '<div class="kv"><span class="k">آخر محاولة</span><span class="v">' + pct(last.pct) + "</span></div>" +
        '<div class="kv"><span class="k">متوسط اللي قبله</span><span class="v">' + pct(prevAvg) + "</span></div>" +
        '<p class="small" style="margin:10px 0 0">' +
        (delta > 0 ? "أعلى من متوسطك السابق بـ " + ar(delta) + " نقطة ✔" :
         delta < 0 ? "أقل من متوسطك السابق بـ " + ar(Math.abs(delta)) + " نقطة — عادي، راجع الأخطاء وارجع تاني." :
         "زي متوسطك السابق بالظبط.") + "</p>";
    }
    if (trend.length > 1) {
      html += '<div class="trend">' + trend.map(function (p, i) {
        return '<i class="' + (i === trend.length - 1 ? "is-last" : "") + '" style="height:' + Math.max(6, p) + '%"></i>';
      }).join("") + "</div>" + '<p class="small muted mb-0">آخر ' + ar(trend.length) + " محاولة (بالترتيب).</p>";
    }
    html += "</section>";

    /* أكثر ٣ أخطاء */
    html += '<section class="panel"><h2>أكثر ٣ أخطاء متكررة</h2><p class="hint">الخطأ اللي بيتكرر أكتر هو أول حاجة تصلحها.</p>';
    if (!top.length) html += '<p class="small muted">مفيش أخطاء مسجّلة — كل إجاباتك صح.</p>';
    else {
      html += '<ul class="top-err">' + top.map(function (t) {
        return "<li><span>" + t.name + (t.step ? '<br><span class="small muted">' + t.step + "</span>" : "") + '</span><span class="cnt">' + ar(t.n) + " مرة</span></li>";
      }).join("") + "</ul>";
    }
    html += "</section>";

    /* موعد المراجعة */
    html += '<section class="panel"><h2>موعد المراجعة القادمة</h2>' +
      '<p class="hint">جدول تباعد: ١، ٣، ٧، ١٦ يوم، وبيتقصر لو النتيجة ضعيفة.</p>';
    if (nextRev) {
      var days = Math.ceil((nextRev - Date.now()) / 86400000);
      html += '<div class="kv"><span class="k">الموعد</span><span class="v">' + dateStr(nextRev) + "</span></div>" +
        '<p class="small" style="margin:8px 0 0">' + (days > 0 ? "فاضل " + ar(days) + " يوم." : "المراجعة مستحقة النهارده.") + "</p>";
    } else html += '<p class="small muted">لسه ما اتدربتش على مهارة كفاية.</p>';
    if (queue.length) {
      html += '<div class="row" style="margin-top:12px"><a class="btn btn-sm" href="exam.html?retest=1&m=practice">إعادة الأسئلة الغلط (' +
        ar(queue.length) + ")</a></div>" + (dueNow ? '<p class="small muted" style="margin-top:6px">' + ar(dueNow) + " منهم مستحق النهارده.</p>" : "");
    }
    html += "</section>";

    /* دروس تحتاج مراجعة */
    html += '<section class="panel"><h2>دروس تحتاج مراجعة</h2><p class="hint">أقل من ٧٠٪ إجابات صح.</p>';
    if (!needReview.length) html += '<p class="small muted">مفيش دروس ضعيفة — كمّل تدريب.</p>';
    else {
      html += '<ul class="skill-list">' + needReview.slice(0, 6).map(function (x) {
        return '<li class="skill-row is-weak"><span class="sr-name"><a href="lesson-' + x.lesson + '.html">' + x.title + "</a></span>" +
          '<span class="sr-num">' + (x.t < 3 ? '<span class="chip chip-soon">عينة صغيرة</span> ' : pct(x.acc) + " ") + "من " + ar(x.t) + " سؤال</span>" +
          '<div class="bar"><i style="width:' + x.acc + '%"></i></div></li>';
      }).join("") + "</ul>";
    }
    html += "</section>";

    /* إتقان المهارات */
    html += '<section class="panel"><h2>نسبة إتقان كل مهارة</h2><p class="hint">مرتبة من الأضعف للأقوى.</p>';
    if (!skills.length) html += '<p class="small muted">لسه ما فيش مهارات مسجّلة.</p>';
    else {
      html += '<ul class="skill-list">' + skills.slice(0, 12).map(function (s) {
        return '<li class="skill-row ' + (s.mastery >= 80 ? "is-strong" : s.mastery < 50 ? "is-weak" : "") + '">' +
          '<span class="sr-name">' + s.name + ' <a class="small muted" href="lesson-' + s.lesson + '.html">(' + s.lesson + ")</a></span>" +
          '<span class="sr-num">' + (s.seen < 3 ? '<span class="chip chip-soon">عينة صغيرة</span> ' : pct(s.mastery) + " ") +
            "من " + ar(s.seen) + " سؤال</span>" +
          '<div class="bar"><i style="width:' + s.mastery + '%"></i></div></li>';
      }).join("") + "</ul>";
      if (skills.length > 12) html += '<p class="small muted" style="margin-top:8px">وأول ' + ar(skills.length - 12) + " مهارة أقوى مخفيين هنا.</p>";
    }
    html += "</section>";

    /* الخطة */
    html += '<section class="panel"><h2>خطة المراجعة</h2>';
    if (!plan) {
      html += '<p class="small muted">اعمل اختبار تحديد المستوى عشان تطلع خطة مرتّبة.</p>' +
        '<div class="row"><a class="btn btn-sm" href="diagnostic.html">تحديد المستوى</a></div>';
    } else {
      html += '<ul class="plan-list">' + plan.items.slice(0, 4).map(function (p, i) {
        return '<li class="' + (i === 0 ? "is-first" : "") + '"><span class="n">' + ar(i + 1) + "</span><div>" + p.text + "</div></li>";
      }).join("") + "</ul>" +
        '<div class="row" style="margin-top:10px"><a class="btn btn-sm btn-ghost" href="diagnostic.html">إعادة تحديد المستوى</a></div>';
    }
    html += "</section>";

    html += "</div>"; /* dash-grid */

    html += '<div class="row" style="margin-top:18px"><a class="btn" href="exams.html">مركز الامتحانات</a>' +
      '<a class="btn btn-ghost" href="solve.html">مساحة الحل</a>' +
      '<button class="btn btn-ghost" id="ex-reset">مسح كل البيانات</button></div>';

    root.innerHTML = html;
    var rb = root.querySelector("#ex-reset");
    if (rb) rb.addEventListener("click", function () {
      if (window.confirm("هيتمسح كل تقدمك على الجهاز ده. متأكد؟")) { exam.store.reset(); location.reload(); }
    });
  }

  /* ====================== تحديد المستوى ====================== */
  function diagnostic(root) {
    var D = exam.data.diagnostic;
    var plan = exam.store.plan();
    var html = '<section class="ex-hero"><span class="chip chip-accent">تحديد المستوى</span>' +
      "<h1>اختبار قصير يبني خطة مراجعتك</h1>" +
      '<p class="lead">' + ar(D.count) + " سؤال في " + ar(D.minutes) + " دقيقة، بيمسّوا كل الوحدات. " +
      "النتيجة مش درجة — النتيجة مسار مرتّب يقولك تبدأ من فين، وبإيه قبل إيه.</p>" +
      '<div class="row"><a class="btn btn-lg" href="exam.html?d=1">ابدأ الاختبار</a>' +
      '<a class="btn btn-lg btn-ghost" href="dashboard.html">لوحة التقدم</a></div></section>';

    html += '<section class="ex-section"><h2>بيغطي إيه؟</h2><div class="ex-grid">';
    var seenUnit = {};
    D.items.forEach(function (it) {
      var sk = exam.skills[it.skill];
      if (!sk) return;
      if (seenUnit[sk.unit]) return;
      seenUnit[sk.unit] = 1;
      html += '<article class="assess"><h3>الوحدة ' + ar(sk.unit) + " — " + (exam.data.skills.units.filter(function (u) { return u.no === sk.unit; })[0] || {}).title + "</h3>" +
        '<div class="meta"><span class="chip">' + ar(D.items.filter(function (x) { return exam.skills[x.skill] && exam.skills[x.skill].unit === sk.unit; }).length) + " أسئلة</span></div></article>";
    });
    html += "</div></section>";

    if (plan) {
      html += '<section class="ex-section"><h2>خطتك الحالية</h2><p class="sub">من آخر محاولة تحديد مستوى (' + dateStr(plan.at) + ").</p><ul class=\"plan-list\">";
      plan.items.forEach(function (p, i) {
        html += '<li class="' + (i === 0 ? "is-first" : "") + '"><span class="n">' + ar(i + 1) + "</span><div>" + p.text +
          (p.lesson ? '<div class="go"><a class="btn btn-sm btn-ghost" href="lesson-' + p.lesson + '.html">راجع الدرس</a>' +
            (p.skill ? ' <a class="btn btn-sm btn-ghost" href="exam.html?skill=' + encodeURIComponent(p.skill) + '&m=practice">تدريب</a>' : "") + "</div>" : "") +
          "</div></li>";
      });
      html += "</ul></section>";
    }
    root.innerHTML = html;
  }

  MT.pages = { hub: hub, runner: runner, result: result, dashboard: dashboard, diagnostic: diagnostic,
               buildPlan: buildPlan };
})();
