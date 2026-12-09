/* ==========================================================================
   math-t1 — solve.js
   مساحة الحل: كتابة بالقلم/اللمس، أشكال هندسية، نقاط قياس متحركة،
   إظهار/إخفاء خطوات الحل، حفظ الشغل كصورة، ومقارنته بالحل النموذجي.
   كل حاجة محلية: مفيش أي طلب خارجي.
   ========================================================================== */
(function () {
  "use strict";
  var MT = window.MT || {};
  var root = document.getElementById("solve-root");
  var cv = document.getElementById("board");
  if (!root || !cv || !MT.exam) return;

  var AR = "٠١٢٣٤٥٦٧٨٩";
  function arNum(v, dec) {
    var s = typeof v === "number" ? (dec ? v.toFixed(dec) : String(Math.round(v))) : String(v);
    return s.replace(/[0-9]/g, function (d) { return AR[+d]; }).replace(".", "٫");
  }
  var UNIT = 40; /* ٤٠ بكسل = وحدة واحدة */

  var ctx = cv.getContext("2d");
  var S = {
    tool: "pen", color: "#151830", width: 3,
    items: [], pts: [], temp: null, drag: -1, drawing: false,
    boards: {}, rec: null, shot: null
  };

  /* ---------- لوحة الرسم ---------- */
  function fit() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function pos(e) {
    var r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function roundRect(x, y, w, h, r) {
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function chip(x, y, text, color) {
    ctx.font = "600 12px system-ui, -apple-system, 'Segoe UI', sans-serif";
    var tw = ctx.measureText(text).width, w = tw + 12, h = 20;
    ctx.fillStyle = "rgba(255,255,255,.94)";
    roundRect(x - w / 2, y - h / 2, w, h, 7); ctx.fill();
    ctx.strokeStyle = "#c9d0ea"; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = color || "#151830";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, x, y + 0.5);
  }

  function triApex(a, b) {
    return { x: (a.x + b.x) / 2, y: a.y - Math.abs(b.x - a.x) * 0.7 };
  }

  function paint(it) {
    ctx.strokeStyle = it.color; ctx.fillStyle = it.color;
    ctx.lineWidth = it.w; ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (it.type === "stroke") {
      if (it.pts.length === 1) {
        ctx.beginPath(); ctx.arc(it.pts[0].x, it.pts[0].y, it.w / 2, 0, Math.PI * 2); ctx.fill();
        return;
      }
      ctx.beginPath();
      ctx.moveTo(it.pts[0].x, it.pts[0].y);
      for (var i = 1; i < it.pts.length; i++) ctx.lineTo(it.pts[i].x, it.pts[i].y);
      ctx.stroke();
      return;
    }
    var a = it.a, b = it.b;
    ctx.beginPath();
    if (it.kind === "line") { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    else if (it.kind === "rect") { ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)); }
    else if (it.kind === "circle") {
      var r = Math.hypot(b.x - a.x, b.y - a.y);
      ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
    } else if (it.kind === "tri") {
      var c = triApex(a, b);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.closePath();
    }
    ctx.stroke();
  }

  function angDeg(v, p1, p2) {
    var a1 = Math.atan2(p1.y - v.y, p1.x - v.x), a2 = Math.atan2(p2.y - v.y, p2.x - v.x);
    var d = Math.abs(a1 - a2) * 180 / Math.PI;
    return d > 180 ? 360 - d : d;
  }

  function drawPts() {
    var P = S.pts;
    if (!P.length) return;
    /* خطوط القياس + الأطوال */
    ctx.save();
    ctx.setLineDash([5, 5]); ctx.lineWidth = 1.2; ctx.strokeStyle = "#8b93b8";
    for (var i = 0; i + 1 < P.length; i++) {
      ctx.beginPath(); ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(P[i + 1].x, P[i + 1].y); ctx.stroke();
    }
    if (P.length === 3) { ctx.beginPath(); ctx.moveTo(P[2].x, P[2].y); ctx.lineTo(P[0].x, P[0].y); ctx.stroke(); }
    ctx.restore();
    for (var j = 0; j + 1 < P.length; j++) {
      var mx = (P[j].x + P[j + 1].x) / 2, my = (P[j].y + P[j + 1].y) / 2;
      var d = Math.hypot(P[j + 1].x - P[j].x, P[j + 1].y - P[j].y) / UNIT;
      chip(mx, my - 14, arNum(d, 1) + " وحدة", "#42318f");
    }
    if (P.length === 3) {
      var d2 = Math.hypot(P[0].x - P[2].x, P[0].y - P[2].y) / UNIT;
      chip((P[0].x + P[2].x) / 2, (P[0].y + P[2].y) / 2 + 14, arNum(d2, 1) + " وحدة", "#42318f");
      var cx = (P[0].x + P[1].x + P[2].x) / 3, cy = (P[0].y + P[1].y + P[2].y) / 3;
      var names = ["أ", "ب", "جـ"];
      for (var k = 0; k < 3; k++) {
        var v = P[k], o1 = P[(k + 1) % 3], o2 = P[(k + 2) % 3];
        var ang = angDeg(v, o1, o2);
        var ux = (cx - v.x), uy = (cy - v.y), ul = Math.hypot(ux, uy) || 1;
        chip(v.x + ux / ul * 34, v.y + uy / ul * 34, "\u2066" + arNum(ang, 0) + "\u00b0\u2069", "#c2410c");
        void names;
      }
    }
    /* النقط نفسها */
    for (var q = 0; q < P.length; q++) {
      ctx.beginPath(); ctx.arc(P[q].x, P[q].y, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#42318f"; ctx.fill();
      ctx.beginPath(); ctx.arc(P[q].x, P[q].y, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#fff"; ctx.fill();
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "bottom";
      ctx.lineWidth = 3; ctx.strokeStyle = "#fff";
      ctx.strokeText(["أ", "ب", "جـ"][q], P[q].x, P[q].y - 11);
      ctx.fillStyle = "#42318f";
      ctx.fillText(["أ", "ب", "جـ"][q], P[q].x, P[q].y - 11);
    }
  }

  function draw() {
    var w = cv.clientWidth, h = cv.clientHeight;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore();
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#e4e8f7";
    for (var x = 24; x < w; x += 24) for (var y = 24; y < h; y += 24) ctx.fillRect(x, y, 1.5, 1.5);
    for (var i = 0; i < S.items.length; i++) paint(S.items[i]);
    if (S.temp) paint(S.temp);
    drawPts();
  }

  function near(p, a, tol) { return Math.hypot(p.x - a.x, p.y - a.y) <= (tol || 14); }

  function eraseAt(p) {
    for (var i = S.items.length - 1; i >= 0; i--) {
      var it = S.items[i], hit = false;
      if (it.type === "stroke") {
        for (var j = 0; j < it.pts.length; j++) if (near(p, it.pts[j], 12)) { hit = true; break; }
      } else if (near(p, it.a, 12) || near(p, it.b, 12)) hit = true;
      if (hit) { S.items.splice(i, 1); draw(); return; }
    }
  }

  cv.addEventListener("pointerdown", function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (err) { void err; }
    var p = pos(e);
    S.drawing = true;
    if (S.tool === "eraser") { eraseAt(p); return; }
    if (S.tool === "pts") {
      for (var i = 0; i < S.pts.length; i++) if (near(p, S.pts[i], 20)) { S.drag = i; draw(); return; }
      if (S.pts.length >= 3) S.pts.shift();
      S.pts.push({ x: p.x, y: p.y });
      S.drag = S.pts.length - 1;
      draw();
      return;
    }
    if (S.tool === "pen") S.temp = { type: "stroke", pts: [p], color: S.color, w: S.width };
    else S.temp = { type: "shape", kind: S.tool, a: p, b: p, color: S.color, w: S.width };
    draw();
  });

  cv.addEventListener("pointermove", function (e) {
    if (!S.drawing) return;
    e.preventDefault();
    var p = pos(e);
    if (S.tool === "eraser") { eraseAt(p); return; }
    if (S.tool === "pts") {
      if (S.drag >= 0 && S.pts[S.drag]) { S.pts[S.drag].x = p.x; S.pts[S.drag].y = p.y; draw(); }
      return;
    }
    if (!S.temp) return;
    if (S.temp.type === "stroke") S.temp.pts.push(p);
    else S.temp.b = p;
    draw();
  });

  function endDraw(e) {
    if (!S.drawing) return;
    S.drawing = false;
    S.drag = -1;
    if (S.temp) {
      var t = S.temp; S.temp = null;
      var big = t.type === "shape" ? Math.hypot(t.b.x - t.a.x, t.b.y - t.a.y) > 6 : t.pts.length > 1;
      if (big) S.items.push(t);
    }
    draw();
    if (e && e.pointerId !== undefined) { try { cv.releasePointerCapture(e.pointerId); } catch (err) { void err; } }
  }
  cv.addEventListener("pointerup", endDraw);
  cv.addEventListener("pointercancel", endDraw);

  /* ---------- الأدوات ---------- */
  var tips = {
    pen: "قلم: اسحب عشان تكتب أو ترسم خط.",
    eraser: "ممحاة: دوس على اللي عايز تشيله.",
    line: "خط: اسحب من نقطة لنقطة.",
    rect: "مستطيل: اسحب من ركن للركن المقابل.",
    tri: "مثلث: اسحب من القاعدة لفوق.",
    circle: "دايرة: اسحب من المركز للخارج.",
    pts: "نقاط القياس: دوس عشان تحط نقطة (لحد ٣)، واسحب أي نقطة عشان الأطوال والزوايا تتحدّث."
  };
  var tipEl = document.getElementById("board-tip");

  Array.prototype.forEach.call(document.querySelectorAll("[data-tool]"), function (b) {
    b.addEventListener("click", function () {
      S.tool = b.getAttribute("data-tool");
      Array.prototype.forEach.call(document.querySelectorAll("[data-tool]"), function (o) {
        o.classList.toggle("is-on", o === b);
      });
      if (tipEl) tipEl.textContent = tips[S.tool] || "";
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll(".swatch"), function (b) {
    b.style.setProperty("--sw", b.getAttribute("data-color"));
    b.addEventListener("click", function () {
      S.color = b.getAttribute("data-color");
      Array.prototype.forEach.call(document.querySelectorAll(".swatch"), function (o) {
        o.classList.toggle("is-on", o === b);
      });
    });
  });

  document.getElementById("btn-undo").addEventListener("click", function () {
    if (S.items.length) S.items.pop();
    else if (S.pts.length) S.pts.pop();
    draw();
  });
  document.getElementById("btn-clear").addEventListener("click", function () {
    S.items = []; S.pts = []; S.temp = null; draw();
  });

  /* ---------- حفظ كصورة ---------- */
  function download(name, url) {
    var a = document.createElement("a");
    a.href = url; a.download = name; a.rel = "noopener";
    document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); }, 0);
  }
  function shotName() {
    var id = S.rec ? S.rec.qid.replace(/[:]/g, "-") : "solve";
    return "حل-" + id + ".png";
  }
  document.getElementById("btn-save").addEventListener("click", function () {
    draw();
    download(shotName(), cv.toDataURL("image/png"));
  });

  /* ---------- خطوات الحل ---------- */
  function renderSteps(q) {
    var ol = document.getElementById("steps");
    ol.innerHTML = "";
    var sol = (q && q.solution) || [];
    if (!sol.length) {
      ol.innerHTML = '<li class="step"><p class="small muted" style="margin:0">السؤال ده مفيش له حل مفصّل في البنك — اكتب حلك فوق، وبعدين قارن بالتلميح.</p></li>';
      return;
    }
    sol.forEach(function (s, i) {
      var math = typeof s === "string" ? s : (s.math || "");
      var note = typeof s === "string" ? "" : (s.note || "");
      var li = document.createElement("li");
      li.className = "step";
      li.innerHTML = '<div class="step-head"><span class="step-n">' + arNum(i + 1) + "</span>" +
        (note ? '<span class="step-note">' + note + "</span>" : "") +
        '<button type="button" class="btn btn-sm btn-ghost step-toggle">أظهر الخطوة</button></div>' +
        '<p class="step-body math" hidden>' + math + "</p>";
      var btn = li.querySelector(".step-toggle"), body = li.querySelector(".step-body");
      btn.addEventListener("click", function () {
        var open = body.hidden;
        body.hidden = !open;
        li.classList.toggle("is-open", open);
        btn.textContent = open ? "إخفِ الخطوة" : "أظهر الخطوة";
      });
      ol.appendChild(li);
    });
    if (MT.bidi && MT.bidi.fix) { try { MT.bidi.fix(ol); } catch (err) { void err; } }
  }

  var revealAll = document.getElementById("btn-reveal-all");
  revealAll.addEventListener("click", function () {
    var bodies = Array.prototype.slice.call(document.querySelectorAll("#steps .step-body"));
    if (!bodies.length) return;
    var anyHidden = bodies.some(function (b) { return b.hidden; });
    bodies.forEach(function (b) {
      b.hidden = !anyHidden;
      var li = b.parentNode, btn = li.querySelector(".step-toggle");
      li.classList.toggle("is-open", anyHidden);
      if (btn) btn.textContent = anyHidden ? "إخفِ الخطوة" : "أظهر الخطوة";
    });
    revealAll.textContent = anyHidden ? "إخفاء كل الخطوات" : "إظهار كل الخطوات";
  });

  /* ---------- المقارنة ---------- */
  var cmpPanel = document.getElementById("cmp-panel");
  document.getElementById("btn-compare").addEventListener("click", function () {
    var q = S.rec && S.rec.q;
    draw();
    S.shot = cv.toDataURL("image/png");
    document.getElementById("cmp-shot").src = S.shot;
    var solBox = document.getElementById("cmp-sol");
    solBox.innerHTML = q && q.solution && q.solution.length
      ? "<ol>" + q.solution.map(function (s) {
          var math = typeof s === "string" ? s : (s.math || "");
          var note = typeof s === "string" ? "" : (s.note || "");
          return "<li><span class='math'>" + math + "</span>" + (note ? ' <span class="small muted">— ' + note + "</span>" : "") + "</li>";
        }).join("") + "</ol>" + (q.hint ? '<p class="sol-hint">تلميح: ' + MT.exam.cleanMath(q.hint) + "</p>" : "")
      : '<p class="small muted" style="margin:0">مفيش حل مفصّل للسؤال ده في البنك.</p>';
    if (MT.bidi && MT.bidi.fix) { try { MT.bidi.fix(solBox); } catch (err) { void err; } }
    cmpPanel.hidden = false;
    document.getElementById("steps-panel").hidden = true;
    if (cmpPanel.scrollIntoView) cmpPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.getElementById("btn-cmp-close").addEventListener("click", function () {
    cmpPanel.hidden = true;
    document.getElementById("steps-panel").hidden = false;
  });
  document.getElementById("btn-steps").addEventListener("click", function () {
    var p = document.getElementById("steps-panel");
    p.hidden = false; cmpPanel.hidden = true;
    if (p.scrollIntoView) p.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.getElementById("btn-cmp-save").addEventListener("click", function () {
    if (S.shot) download(shotName(), S.shot);
    else { draw(); download(shotName(), cv.toDataURL("image/png")); }
  });

  /* ---------- اختيار السؤال ---------- */
  var selL = document.getElementById("pick-lesson"), selQ = document.getElementById("pick-q");
  var IDX = MT.exam.index || {}, LESSON = MT.exam.lessons || {};

  function strip(html) {
    var d = document.createElement("div");
    d.innerHTML = html || "";
    return (d.textContent || "").replace(/\s+/g, " ").trim();
  }

  function lessonIds() {
    return Object.keys(LESSON).sort(function (a, b) {
      var pa = a.split("-").map(Number), pb = b.split("-").map(Number);
      return pa[0] - pb[0] || pa[1] - pb[1];
    });
  }

  function fillLessons() {
    selL.innerHTML = lessonIds().map(function (lid) {
      var t = (LESSON[lid] && LESSON[lid].title) || lid;
      return '<option value="' + lid + '">' + lid + " — " + t + "</option>";
    }).join("");
  }

  function fillQuestions(lid) {
    var qs = Object.keys(IDX).filter(function (k) { return IDX[k].lesson === lid; });
    qs.sort(function (a, b) { return a.localeCompare(b, "ar", { numeric: true }); });
    selQ.innerHTML = qs.map(function (k, i) {
      return '<option value="' + k + '">' + arNum(i + 1) + " — " + strip(IDX[k].q.text).slice(0, 46) + "</option>";
    }).join("");
  }

  function selectQ(qid) {
    var rec = IDX[qid];
    if (!rec) return;
    S.rec = rec;
    S.items = (S.boards[qid] && S.boards[qid].items) || [];
    S.pts = (S.boards[qid] && S.boards[qid].pts) || [];
    S.temp = null;
    selL.value = rec.lesson;
    fillQuestions(rec.lesson);
    selQ.value = qid;
    var qt = document.getElementById("q-text");
    qt.innerHTML = MT.exam.cleanMath(rec.q.text || "");
    var sk = document.getElementById("q-skill");
    sk.textContent = rec.skillTitle || "سؤال";
    var ln = document.getElementById("q-lesson");
    ln.href = "lesson-" + rec.lesson + ".html";
    ln.textContent = "الدرس " + rec.lesson;
    var hintBox = document.getElementById("q-hint-box");
    hintBox.hidden = true;
    hintBox.innerHTML = rec.q.hint ? MT.exam.cleanMath(rec.q.hint) : "مفيش تلميح للسؤال ده.";
    renderSteps(rec.q);
    cmpPanel.hidden = true;
    document.getElementById("steps-panel").hidden = false;
    revealAll.textContent = "إظهار كل الخطوات";
    if (MT.bidi && MT.bidi.fix) { try { MT.bidi.fix(qt); } catch (err) { void err; } }
    document.title = "مساحة الحل — " + (rec.skillTitle || rec.lesson);
    draw();
  }

  function remember() {
    if (S.rec) S.boards[S.rec.qid] = { items: S.items, pts: S.pts };
  }

  selL.addEventListener("change", function () {
    remember();
    fillQuestions(selL.value);
    if (selQ.value) selectQ(selQ.value);
  });
  selQ.addEventListener("change", function () {
    remember();
    selectQ(selQ.value);
  });
  document.getElementById("q-hint").addEventListener("click", function () {
    var b = document.getElementById("q-hint-box");
    b.hidden = !b.hidden;
  });

  /* ---------- التحميل ---------- */
  function fail(err) {
    root.innerHTML = '<div class="empty" style="margin-top:24px"><h2>تعذّر تحميل بيانات الأسئلة</h2>' +
      '<p class="small">' + (err && err.message ? err.message : "") + "</p>" +
      '<p><a class="btn" href="exams.html">مركز الامتحانات</a></p></div>';
    if (window.console) console.error(err);
  }

  MT.exam.load().then(function () {
    IDX = MT.exam.index || {};
    LESSON = MT.exam.lessons || {};
    fillLessons();
    var p = new URLSearchParams(location.search);
    var qid = p.get("q");
    var lid = p.get("lesson");
    if (!qid || !IDX[qid]) {
      var pick = null;
      if (lid && LESSON[lid]) {
        var pool = Object.keys(IDX).filter(function (k) { return IDX[k].lesson === lid; });
        pool.sort(function (a, b) { return a.localeCompare(b, "ar", { numeric: true }); });
        pick = pool[0] || null;
      }
      qid = pick || Object.keys(IDX)[0];
    }
    fit();
    if (qid) selectQ(qid);
  }).catch(fail);

  window.addEventListener("resize", fit);
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { fit(); });
    ro.observe(cv);
  }
})();
