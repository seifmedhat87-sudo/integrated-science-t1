/* لوحة تقدم الطالب: تقرأ المخزن وبنك الأسئلة وتعرض الإنجاز والدرجات والمفاهيم الضعيفة. */
(function () {
  "use strict";
  var ST = window.SCI_STORE, API = window.SCI_BANK_API, L = window.SCI_LESSONS;
  if (!ST || !API || !L) return;

  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function mmss(sec) {
    sec = Math.round(sec || 0);
    var h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
    return h ? h + " س " + m + " د" : m + " د";
  }

  var s = ST.stats();
  var acc = s.answered ? Math.round((s.correct / s.answered) * 100) : 0;

  document.getElementById("stats").innerHTML = [
    ["أسئلة محلولة", s.answered],
    ["نسبة الإجابات الصحيحة", acc + "%"],
    ["وقت الدراسة", mmss(s.timeSec)],
    ["متوسط الاختبارات", s.exams ? s.avgExam + "%" : "—"],
    ["أيام نشاط", s.days]
  ].map(function (x) {
    return '<div class="stat"><b>' + esc(x[1]) + '</b><span>' + esc(x[0]) + '</span></div>';
  }).join("");

  /* تقدم الدروس لكل وحدة */
  var units = { u1: "النظام البيئي المائي", u2: "الغلاف الجوي" };
  var data = ST.data();
  var html = "";
  Object.keys(units).forEach(function (u) {
    var ls = L.lessons.filter(function (l) { return l.unit === u; });
    html += '<h3 class="unit-h"><a href="unit-' + u.replace("u", "") + '.html">' + esc(units[u]) + ' <span>صفحة الوحدة ›</span></a></h3><div class="lesson-grid">';
    ls.forEach(function (l) {
      var st = data.lessons[l.id] || {};
      var bank = (window.SCI_BANK[l.id] || {}).questions || null;
      var seen = st.seen || 0;
      var pct = st.pct || 0;
      html += '<a class="lesson-row" href="lesson-' + l.id + '.html">' +
        '<span class="lr-id">' + esc(l.id) + '</span>' +
        '<span class="lr-t">' + esc(l.title) + '</span>' +
        '<span class="lr-s">' + (seen ? seen + " سؤال · " + Math.round(((st.correct || 0) / seen) * 100) + "% صح" : "لسه مفتوحش") + '</span>' +
        '<span class="lr-p"><i style="width:' + Math.max(pct, seen ? 8 : 0) + '%"></i></span></a>';
    });
    html += '</div>';
  });
  document.getElementById("units").innerHTML = html;

  /* أضعف المفاهيم: من محاولات الأسئلة الحقيقية */
  var perQ = data.q;
  var agg = {};
  Object.keys(perQ).forEach(function (qid) {
    var lid = qid.split("-q")[0];
    var r = perQ[qid];
    var k = lid;
    agg[k] = agg[k] || { c: 0, n: 0 };
    agg[k].c += r.c; agg[k].n += r.n;
  });
  var rows = Object.keys(agg).map(function (k) {
    return { lid: k, c: agg[k].c, n: agg[k].n, r: agg[k].c / agg[k].n };
  }).filter(function (x) { return x.n >= 3; }).sort(function (a, b) { return a.r - b.r; }).slice(0, 6);
  if (rows.length) {
    document.getElementById("weak").innerHTML = '<ul class="weak-list">' + rows.map(function (x) {
      var m = API.lessonMeta(x.lid);
      return '<li><a href="exam.html?lesson=' + x.lid + '&mode=adaptive&count=10">' + esc(m ? m.title : x.lid) + '</a>' +
        '<span class="wl-p">' + Math.round(x.r * 100) + '%</span></li>';
    }).join("") + '</ul>';
  }

  /* آخر 14 يوم */
  var days = [], labels = [];
  for (var d = 13; d >= 0; d--) {
    var dt = new Date(); dt.setDate(dt.getDate() - d);
    var k = dt.getFullYear() + "-" + ("0" + (dt.getMonth() + 1)).slice(-2) + "-" + ("0" + dt.getDate()).slice(-2);
    var rec = data.days[k] || { a: 0, t: 0 };
    days.push(rec.a || 0);
    labels.push(k.slice(5));
  }
  if (window.Chart) {
    new Chart(document.getElementById("days"), {
      type: "bar",
      data: { labels: labels, datasets: [{ data: days, backgroundColor: "#0d6775", borderRadius: 4 }] },
      options: {
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } },
        maintainAspectRatio: false
      }
    });
  }

  /* المستحق للمراجعة */
  var dueCount = 0;
  Object.keys(data.q).forEach(function (qid) { if (data.q[qid].due && data.q[qid].due <= Date.now() && data.q[qid].w > 0) dueCount++; });
  document.getElementById("due").innerHTML = dueCount
    ? '<p>عندك <b>' + dueCount + '</b> سؤال مستحق للمراجعة النهاردة.</p><a class="btn btn-primary" href="exam.html?mode=review&count=' + Math.min(dueCount, 20) + '">راجعهم دلوقتي</a>'
    : '<p class="muted">مفيش حاجة مستحقة. المراجعة بتظهر بعد ما تحل وتغلط في أسئلة.</p>';

  /* آخر الاختبارات */
  var ex = (data.exams || []).slice(-6).reverse();
  if (ex.length) {
    document.getElementById("exams").innerHTML = '<table class="ex-table"><thead><tr><th>التاريخ</th><th>النوع</th><th>النتيجة</th><th>الوقت</th></tr></thead><tbody>' +
      ex.map(function (e) {
        var d = new Date(e.at);
        var t = d.getDate() + "/" + (d.getMonth() + 1);
        var mode = { practice: "تدريب", exam: "اختبار", adaptive: "تكيفي", review: "مراجعة" }[e.mode] || e.mode;
        return '<tr><td>' + t + '</td><td>' + mode + (e.lesson ? " · " + e.lesson : "") + '</td><td><b>' + e.pct + '%</b></td><td>' + mmss(e.sec) + '</td></tr>';
      }).join("") + '</tbody></table>';
  }

  document.getElementById("reset").onclick = function () {
    if (confirm("هتمسح كل تقدمك ودرجاتك من المتصفح. متأكد؟")) { ST.reset(); location.reload(); }
  };
})();
