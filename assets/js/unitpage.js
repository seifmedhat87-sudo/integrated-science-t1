/* صفحة الوحدة: تبني خريطة المفاهيم من assets/data/unitmap.js،
   وتضيف تقدم الطالب في كل درس من المخزن. */
(function () {
  "use strict";
  var host = document.getElementById("cmap");
  var unit = host ? host.getAttribute("data-unit") : "";
  var MAP = (window.SCI_UNITMAP || {})[unit];
  var ST = window.SCI_STORE;
  var L = window.SCI_LESSONS;

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function data() { return ST ? ST.data() : { lessons: {} }; }
  function lessonState(lid) {
    var st = (data().lessons || {})[lid] || {};
    var seen = st.seen || 0;
    var pct = st.pct || 0;
    var acc = seen ? Math.round(((st.correct || 0) / seen) * 100) : 0;
    return { seen: seen, pct: pct, acc: acc };
  }

  /* ---- خريطة المفاهيم ---- */
  if (host && MAP) {
    var html = '<div class="cmap-root"><span class="k">الوحدة</span><b>' + esc(MAP.title) + '</b></div>' +
      '<div class="cmap-bus"></div><div class="cmap-clusters">';
    MAP.clusters.forEach(function (cl) {
      html += '<div class="cmap-cluster"><div class="cl-head">' + esc(cl.name) + '</div>';
      cl.lessons.forEach(function (l) {
        var s = lessonState(l.id);
        html += '<div class="cl-lesson">' +
          '<a class="cl-l" href="lesson-' + esc(l.id) + '.html" data-lesson="' + esc(l.id) + '">' +
          '<i>' + esc(l.id) + '</i><span>' + esc(l.title) + '</span></a>' +
          '<div class="cl-s" data-lesson-state="' + esc(l.id) + '">' +
          (s.seen ? s.seen + ' سؤال · ' + s.acc + '% صح' : 'لسه مفتوحش') + '</div>' +
          '<div class="chips">';
        l.concepts.forEach(function (c) {
          html += '<a class="chip" href="exam.html?lesson=' + esc(l.id) + '&concept=' + esc(c.c) +
            '&mode=practice&count=8">' + esc(c.label) + '</a>';
        });
        html += '</div></div>';
      });
      html += '</div>';
    });
    html += '</div><div class="cmap-note">اضغط على أي مفهوم عشان تحل تدريب على القسم ده لوحده، أو على اسم الدرس عشان تفتحه.</div>';
    host.innerHTML = html;
  }

  /* ---- قائمة دروس الوحدة + شريط تقدم الوحدة ---- */
  var listHost = document.getElementById("unit-lessons");
  if (listHost && MAP && L) {
    var ids = [];
    MAP.clusters.forEach(function (cl) { cl.lessons.forEach(function (l) { ids.push(l.id); }); });
    var done = 0, out = "";
    ids.forEach(function (lid) {
      var meta = null;
      for (var i = 0; i < L.lessons.length; i++) if (L.lessons[i].id === lid) meta = L.lessons[i];
      var s = lessonState(lid);
      if (s.seen) done++;
      out += '<a class="ul-row" href="lesson-' + esc(lid) + '.html">' +
        '<span class="id">' + esc(lid) + '</span>' +
        '<span class="t">' + esc(meta ? meta.title : lid) + '</span>' +
        '<span class="p"><i style="width:' + (s.seen ? Math.max(s.pct, 8) : 0) + '%"></i></span>' +
        '<span class="s">' + (s.seen ? s.seen + ' سؤال · ' + s.acc + '%' : 'لسه') + '</span></a>';
    });
    listHost.innerHTML = out;
    var bar = document.getElementById("uprog-bar"), num = document.getElementById("uprog-n");
    if (bar) bar.style.width = Math.round((done / ids.length) * 100) + '%';
    if (num) num.textContent = 'خلّصت ' + done + ' من ' + ids.length + ' درس';
  }
})();
