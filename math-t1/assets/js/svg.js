/* ==========================================================================
   math-t1 — svg.js
   مكتبة الرسومات المتحركة (SVG حقيقي، بدون صور وبدون مكتبات خارجية).
   الاستخدام:  MT.figs.mount(stageEl, "complexPlane", {controls: el, readout: el})
   الأسماء المتاحة: complexPlane | powersCycle | conjugate | unitCircle |
                    functionPlot | quadraticExplore | draggableTriangle |
                    draggableAngle | setNest
   ========================================================================== */
(function () {
  "use strict";

  var MT = window.MT;
  var ui = MT.ui;
  var NS = "http://www.w3.org/2000/svg";

  /* ---------------- أدوات صغيرة ---------------- */
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (attrs[k] === null || attrs[k] === undefined) continue;
        n.setAttribute(k, attrs[k]);
      }
    }
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, x, y, str, cls, anchor) {
    var t = el("text", { x: x, y: y, class: cls || "svg-label", "text-anchor": anchor || "middle" }, parent);
    t.textContent = str;
    return t;
  }
  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }
  function frame(host, w, h, label) {
    clear(host);
    return el("svg", { viewBox: "0 0 " + w + " " + h, role: "img", "aria-label": label || "" }, host);
  }
  function ctrlRow(host) {
    var row = document.createElement("div");
    row.className = "fig-controls";
    if (host) host.appendChild(row);
    return row;
  }
  function slider(parent, o) {
    var wrap = document.createElement("label");
    var span = document.createElement("span");
    span.textContent = o.label;
    var inp = document.createElement("input");
    inp.type = "range";
    inp.min = o.min; inp.max = o.max; inp.step = o.step || 1;
    inp.value = o.value;
    inp.setAttribute("aria-label", o.label);
    var out = document.createElement("output");
    var fmt = o.format || function (v) { return ui.ar(v); };
    out.textContent = fmt(o.value);
    inp.addEventListener("input", function () {
      var v = parseFloat(inp.value);
      out.textContent = fmt(v);
      o.onInput(v);
    });
    wrap.appendChild(span);
    wrap.appendChild(inp);
    wrap.appendChild(out);
    parent.appendChild(wrap);
    return { input: inp, output: out, set: function (v) { inp.value = v; out.textContent = fmt(v); } };
  }
  function button(parent, label, onClick, primary) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-sm" + (primary ? "" : " btn-ghost");
    b.textContent = label;
    b.addEventListener("click", onClick);
    parent.appendChild(b);
    return b;
  }
  function readout(host) {
    var d = document.createElement("div");
    d.className = "fig-readout";
    if (host) host.appendChild(d);
    return d;
  }
  function setReadout(host, html) {
    if (host) host.innerHTML = html;
  }

  /* محاور وشبكة */
  function axes(svg, o) {
    var g = el("g", {}, svg);
    var i;
    for (i = o.min; i <= o.max; i++) {
      if (i === 0) continue;
      el("line", { x1: o.X(i), y1: o.top, x2: o.X(i), y2: o.bottom, class: "svg-grid" }, g);
    }
    for (i = o.ymin; i <= o.ymax; i++) {
      if (i === 0) continue;
      el("line", { x1: o.left, y1: o.Y(i), x2: o.right, y2: o.Y(i), class: "svg-grid" }, g);
    }
    el("line", { x1: o.left, y1: o.Y(0), x2: o.right, y2: o.Y(0), class: "svg-axis" }, g);
    el("line", { x1: o.X(0), y1: o.bottom, x2: o.X(0), y2: o.top, class: "svg-axis" }, g);
    /* أسهم */
    el("path", { d: "M" + (o.right - 9) + " " + (o.Y(0) - 4) + " L" + o.right + " " + o.Y(0) + " L" + (o.right - 9) + " " + (o.Y(0) + 4), class: "svg-axis", fill: "none" }, g);
    el("path", { d: "M" + (o.X(0) - 4) + " " + (o.top + 9) + " L" + o.X(0) + " " + o.top + " L" + (o.X(0) + 4) + " " + (o.top + 9), class: "svg-axis", fill: "none" }, g);
    if (o.xLabel !== false) txt(g, o.right - 6, o.Y(0) + 18, o.xLabel || "س", "svg-label");
    if (o.yLabel !== false) txt(g, o.X(0) - 14, o.top + 8, o.yLabel || "ص", "svg-label");
    if (o.tickLabels !== false) {
      for (i = o.min; i <= o.max; i++) {
        if (i === 0 || Math.abs(i) > 3) continue;
        txt(g, o.X(i), o.Y(0) + 15, ui.ar(i), "svg-label-sm");
      }
    }
    return g;
  }

  /* ---------------- ١) تمثيل العدد المركب على المستوى ---------------- */
  function complexPlane(stage, opts) {
    opts = opts || {};
    var W = 360, H = 330, cx = 176, cy = 168, S = 34;
    var svg = frame(stage, W, H, "تمثيل العدد المركب على المستوى");
    var box = { min: -4, max: 4, ymin: -4, ymax: 4, left: 18, right: 344, top: 12, bottom: 300 };
    box.X = function (v) { return cx + v * S; };
    box.Y = function (v) { return cy - v * S; };
    axes(svg, box);
    txt(svg, 344, cy + 34, "الجزء الحقيقي (أ)", "svg-label-sm", "end");
    txt(svg, cx + 12, 20, "الجزء التخيلي (ب)", "svg-label-sm", "start");

    var dashX = el("line", { class: "svg-vec-2" }, svg);
    var dashY = el("line", { class: "svg-vec-2" }, svg);
    var vec = el("line", { class: "svg-vec" }, svg);
    var g = el("g", {}, svg);
    var dot = el("circle", { r: 7, class: "svg-pt" }, g);
    var lab = txt(g, 0, -14, "", "svg-label");

    var state = { a: opts.a || 2, b: opts.b || 3 };
    function update() {
      var x = box.X(state.a), y = box.Y(state.b);
      vec.setAttribute("x1", cx); vec.setAttribute("y1", cy);
      vec.setAttribute("x2", x); vec.setAttribute("y2", y);
      dashX.setAttribute("x1", x); dashX.setAttribute("y1", cy);
      dashX.setAttribute("x2", x); dashX.setAttribute("y2", y);
      dashY.setAttribute("x1", cx); dashY.setAttribute("y1", y);
      dashY.setAttribute("x2", x); dashY.setAttribute("y2", y);
      g.setAttribute("transform", "translate(" + x + "," + y + ")");
      lab.textContent = "ع = " + ui.ar(state.a) + " + " + ui.ar(state.b) + " ت";
      setReadout(opts.readout,
        "<span>أ = <b>" + ui.ar(state.a) + "</b></span>" +
        "<span>ب = <b>" + ui.ar(state.b) + "</b></span>" +
        "<span>|ع| = <b>" + ui.ar(Math.sqrt(state.a * state.a + state.b * state.b).toFixed(2)) + "</b></span>");
    }
    var row = ctrlRow(opts.controls);
    slider(row, { label: "أ (حقيقي)", min: -4, max: 4, step: 1, value: state.a, onInput: function (v) { state.a = v; update(); } });
    slider(row, { label: "ب (تخيلي)", min: -4, max: 4, step: 1, value: state.b, onInput: function (v) { state.b = v; update(); } });
    update();
    return { update: update };
  }

  /* ---------------- ٢) دورة قوى ت ---------------- */
  function powersCycle(stage, opts) {
    opts = opts || {};
    var W = 320, H = 320, cx = 160, cy = 160, R = 108;
    var svg = frame(stage, W, H, "قوى العدد ت على دائرة الوحدة");
    el("circle", { cx: cx, cy: cy, r: R, fill: "none", class: "svg-axis" }, svg);
    el("line", { x1: cx - R - 14, y1: cy, x2: cx + R + 14, y2: cy, class: "svg-grid" }, svg);
    el("line", { x1: cx, y1: cy - R - 14, x2: cx, y2: cy + R + 14, class: "svg-grid" }, svg);
    var pts = [
      { k: 0, x: 1, y: 0, label: "١" },
      { k: 1, x: 0, y: 1, label: "ت" },
      { k: 2, x: -1, y: 0, label: "−١" },
      { k: 3, x: 0, y: -1, label: "−ت" }
    ];
    var groups = [];
    pts.forEach(function (p) {
      var g = el("g", {}, svg);
      el("circle", { cx: cx + p.x * R, cy: cy - p.y * R, r: 7, class: "svg-pt" }, g);
      txt(g, cx + p.x * (R + 26), cy - p.y * (R + 20) + 5, p.label, "svg-label");
      groups.push(g);
    });
    var arm = el("line", { class: "svg-vec", x1: cx, y1: cy, x2: cx + R, y2: cy }, svg);
    var head = el("circle", { cx: cx + R, cy: cy, r: 9, class: "svg-handle", style: "cursor:default" }, svg);
    var big = txt(svg, cx, cy + 46, "", "svg-label");
    var state = { k: 0 };
    var names = ["ت⁰ = ١", "ت¹ = ت", "ت² = −١", "ت³ = −ت", "ت⁴ = ١"];
    function update() {
      var k = state.k % 4;
      var p = pts[k];
      arm.setAttribute("x2", cx + p.x * R);
      arm.setAttribute("y2", cy - p.y * R);
      head.setAttribute("cx", cx + p.x * R);
      head.setAttribute("cy", cy - p.y * R);
      groups.forEach(function (g, i) { g.style.opacity = i === k ? 1 : 0.35; });
      big.textContent = names[state.k] + (state.k === 4 ? " (دورة كاملة)" : "");
      setReadout(opts.readout, "<span>الدورة الحالية: <b>" + names[state.k] + "</b></span><span>كل ٤ قوى نرجع لنفس النقطة</span>");
    }
    var row = ctrlRow(opts.controls);
    button(row, "الخطوة اللي بعدها", function () { state.k = (state.k + 1) % 5; update(); }, true);
    button(row, "ابدأ من الأول", function () { state.k = 0; update(); });
    update();
    return { update: update };
  }

  /* ---------------- ٣) العددان المترافقان ---------------- */
  function conjugate(stage, opts) {
    opts = opts || {};
    var W = 360, H = 300, cx = 180, cy = 150, S = 30;
    var svg = frame(stage, W, H, "العددان المترافقان");
    var box = { min: -5, max: 5, ymin: -4, ymax: 4, left: 16, right: 344, top: 12, bottom: 276 };
    box.X = function (v) { return cx + v * S; };
    box.Y = function (v) { return cy - v * S; };
    axes(svg, box);
    var z = { a: 4, b: 3 };
    var gz = el("g", {}, svg);
    el("circle", { r: 7, class: "svg-pt" }, gz);
    txt(gz, 0, -13, "٤ + ٣ت", "svg-label");
    var gz2 = el("g", {}, svg);
    el("circle", { r: 7, class: "svg-pt", style: "fill:var(--info)" }, gz2);
    txt(gz2, 0, 22, "٤ − ٣ت", "svg-label");
    var link = el("line", { class: "svg-vec-2" }, svg);
    function update() {
      var x1 = box.X(z.a), y1 = box.Y(z.b), y2 = box.Y(-z.b);
      gz.setAttribute("transform", "translate(" + x1 + "," + y1 + ")");
      gz2.setAttribute("transform", "translate(" + x1 + "," + y2 + ")");
      link.setAttribute("x1", x1); link.setAttribute("y1", y1);
      link.setAttribute("x2", x1); link.setAttribute("y2", y2);
      setReadout(opts.readout,
        "<span>المجموع: <b>" + ui.ar(2 * z.a) + "</b> (حقيقي)</span>" +
        "<span>الضرب: <b>" + ui.ar(z.a * z.a + z.b * z.b) + "</b> (حقيقي)</span>");
    }
    var row = ctrlRow(opts.controls);
    slider(row, { label: "أ", min: -5, max: 5, step: 1, value: z.a, onInput: function (v) { z.a = v; update(); } });
    slider(row, { label: "ب", min: -4, max: 4, step: 1, value: z.b, onInput: function (v) { z.b = v; update(); } });
    update();
    return { update: update };
  }

  /* ---------------- ٤) دائرة الوحدة (جا، جتا، ظا) ---------------- */
  function unitCircle(stage, opts) {
    opts = opts || {};
    var W = 380, H = 340, cx = 170, cy = 190, R = 120;
    var svg = frame(stage, W, H, "دائرة الوحدة");
    el("circle", { cx: cx, cy: cy, r: R, fill: "none", class: "svg-axis" }, svg);
    el("line", { x1: cx - R - 20, y1: cy, x2: cx + R + 30, y2: cy, class: "svg-grid" }, svg);
    el("line", { x1: cx, y1: cy - R - 20, x2: cx, y2: cy + R + 20, class: "svg-grid" }, svg);
    var arc = el("path", { fill: "none", stroke: "var(--gold)", "stroke-width": 2 }, svg);
    var radius = el("line", { class: "svg-vec" }, svg);
    var sinSeg = el("line", { stroke: "var(--accent)", "stroke-width": 3, "stroke-linecap": "round" }, svg);
    var cosSeg = el("line", { stroke: "var(--info)", "stroke-width": 3, "stroke-linecap": "round" }, svg);
    var pt = el("circle", { r: 7, class: "svg-pt" }, svg);
    var tanSeg = el("line", { stroke: "var(--ok)", "stroke-width": 2, "stroke-dasharray": "5 4" }, svg);
    var tanBase = el("line", { x1: cx + R, y1: cy - R - 10, x2: cx + R, y2: cy + R + 10, stroke: "var(--line-strong)", "stroke-dasharray": "3 4" }, svg);
    var labSin = txt(svg, 0, 0, "جا", "svg-label-sm");
    var labCos = txt(svg, 0, 0, "جتا", "svg-label-sm");
    var labTan = txt(svg, 0, 0, "ظا", "svg-label-sm");
    var state = { deg: 40 };

    function radOf(deg) { return (deg * Math.PI) / 180; }
    function piLabel(deg) {
      var fracs = [[0, "٠"], [30, "π/٦"], [45, "π/٤"], [60, "π/٣"], [90, "π/٢"], [120, "٢π/٣"], [135, "٣π/٤"], [150, "٥π/٦"], [180, "π"], [210, "٧π/٦"], [225, "٥π/٤"], [240, "٤π/٣"], [270, "٣π/٢"], [300, "٥π/٣"], [315, "٧π/٤"], [330, "١١π/٦"], [360, "٢π"]];
      for (var i = 0; i < fracs.length; i++) if (fracs[i][0] === deg) return fracs[i][1];
      return null;
    }
    function exact(v, kind) {
      var table = {
        sin: { 0: "٠", 30: "١/٢", 45: "√٢/٢", 60: "√٣/٢", 90: "١", 120: "√٣/٢", 135: "√٢/٢", 150: "١/٢", 180: "٠" },
        cos: { 0: "١", 30: "√٣/٢", 45: "√٢/٢", 60: "١/٢", 90: "٠", 120: "−١/٢", 135: "−√٢/٢", 150: "−√٣/٢", 180: "−١" }
      };
      var base = v % 180;
      if (table[kind] && table[kind][base] !== undefined) return table[kind][base];
      return null;
    }
    function update() {
      var deg = state.deg;
      var r = radOf(deg);
      var x = cx + R * Math.cos(r);
      var y = cy - R * Math.sin(r);
      var s = Math.sin(r), c = Math.cos(r), t = Math.tan(r);
      radius.setAttribute("x2", x); radius.setAttribute("y2", y);
      pt.setAttribute("cx", x); pt.setAttribute("cy", y);
      sinSeg.setAttribute("x1", x); sinSeg.setAttribute("y1", cy);
      sinSeg.setAttribute("x2", x); sinSeg.setAttribute("y2", y);
      cosSeg.setAttribute("x1", cx); cosSeg.setAttribute("y1", cy);
      cosSeg.setAttribute("x2", x); cosSeg.setAttribute("y2", cy);
      var large = deg > 180 ? 1 : 0;
      arc.setAttribute("d", "M" + (cx + 40) + " " + cy + " A40 40 0 " + large + " 0 " + (cx + 40 * Math.cos(r)) + " " + (cy - 40 * Math.sin(r)));
      labSin.setAttribute("x", x + (c >= 0 ? 12 : -12));
      labSin.setAttribute("y", (cy + y) / 2);
      labCos.setAttribute("x", (cx + x) / 2);
      labCos.setAttribute("y", cy + (s >= 0 ? 16 : -8));
      if (Math.abs(t) < 3.2) {
        tanSeg.setAttribute("x1", cx + R); tanSeg.setAttribute("y1", cy);
        tanSeg.setAttribute("x2", cx + R); tanSeg.setAttribute("y2", cy - R * t);
        tanSeg.style.opacity = 1;
        labTan.setAttribute("x", cx + R + 18);
        labTan.setAttribute("y", cy - (R * t) / 2);
      } else {
        tanSeg.style.opacity = 0;
        labTan.style.opacity = 0;
      }
      var p = piLabel(deg);
      var sinT = exact(deg, "sin") || (deg > 180 && deg < 360 ? "−" + (exact(360 - deg, "sin") || Math.abs(s).toFixed(3)) : s.toFixed(3));
      var cosT = exact(deg, "cos") || c.toFixed(3);
      setReadout(opts.readout,
        "<span>الزاوية: <b>" + ui.ar(deg) + "°</b></span>" +
        "<span>بالقياس الدائري: <b>" + (p ? p : ui.ar((deg / 180).toFixed(2)) + "π") + "</b></span>" +
        "<span>جا = <b>" + sinT + "</b></span>" +
        "<span>جتا = <b>" + cosT + "</b></span>" +
        "<span>ظا = <b>" + (Math.abs(t) > 8 ? "غير معرّف تقريبًا" : ui.ar(t.toFixed(2))) + "</b></span>");
    }
    var row = ctrlRow(opts.controls);
    slider(row, { label: "الزاوية", min: 0, max: 360, step: 5, value: state.deg, format: function (v) { return ui.ar(v) + "°"; }, onInput: function (v) { state.deg = v; update(); } });
    update();
    return { update: update };
  }

  /* ---------------- ٥) رسم الدالة التربيعية ---------------- */
  function functionPlot(stage, opts) {
    opts = opts || {};
    var W = 380, H = 300;
    var box = { min: -6, max: 6, ymin: -5, ymax: 7, left: 20, right: 362, top: 14, bottom: 272 };
    var sx = (box.right - box.left) / (box.max - box.min);
    var sy = (box.bottom - box.top) / (box.ymax - box.ymin);
    box.X = function (v) { return box.left + (v - box.min) * sx; };
    box.Y = function (v) { return box.bottom - (v - box.ymin) * sy; };
    var svg = frame(stage, W, H, "التمثيل البياني للدالة التربيعية");
    axes(svg, box);
    var path = el("path", { class: "svg-curve" }, svg);
    var rootsG = el("g", {}, svg);
    var state = { a: 1, b: 0, c: -4 };

    function buildPath() {
      var d = "", started = false;
      for (var x = box.min; x <= box.max + 0.001; x += 0.08) {
        var y = state.a * x * x + state.b * x + state.c;
        if (y < box.ymin - 2 || y > box.ymax + 2) { started = false; continue; }
        var px = box.X(x), py = box.Y(y);
        d += (started ? " L" : " M") + px.toFixed(1) + " " + py.toFixed(1);
        started = true;
      }
      return d;
    }
    function update(animate) {
      var d = buildPath();
      path.setAttribute("d", d);
      if (animate) {
        var len = 1400;
        path.style.transition = "none";
        path.style.strokeDasharray = len;
        path.style.strokeDashoffset = len;
        /* إعادة التدفق ثم الحركة */
        void path.getBoundingClientRect();
        path.style.transition = "stroke-dashoffset 1.4s ease";
        path.style.strokeDashoffset = 0;
      }
      clear(rootsG);
      var disc = state.b * state.b - 4 * state.a * state.c;
      var info = "<span>Δ = ب² − ٤أجـ = <b>" + ui.ar(disc) + "</b></span>";
      if (state.a !== 0 && disc >= 0) {
        var r1 = (-state.b + Math.sqrt(disc)) / (2 * state.a);
        var r2 = (-state.b - Math.sqrt(disc)) / (2 * state.a);
        [r1, r2].forEach(function (r) {
          if (r < box.min || r > box.max) return;
          el("circle", { cx: box.X(r), cy: box.Y(0), r: 5, class: "svg-pt" }, rootsG);
          txt(rootsG, box.X(r), box.Y(0) - 10, ui.ar(r.toFixed(1)), "svg-label-sm");
        });
        info += "<span>الجذران: <b>" + ui.ar(r1.toFixed(2)) + "</b> و <b>" + ui.ar(r2.toFixed(2)) + "</b></span>";
      } else {
        info += "<span>لا يوجد جذران حقيقيان (الجذران مركبان)</span>";
      }
      setReadout(opts.readout, info);
    }
    var row = ctrlRow(opts.controls);
    slider(row, { label: "أ", min: -3, max: 3, step: 1, value: state.a, onInput: function (v) { state.a = v; update(true); } });
    slider(row, { label: "ب", min: -6, max: 6, step: 1, value: state.b, onInput: function (v) { state.b = v; update(true); } });
    slider(row, { label: "جـ", min: -6, max: 6, step: 1, value: state.c, onInput: function (v) { state.c = v; update(true); } });
    update(true);
    return { update: update };
  }

  /* ---------------- ٦) استكشاف المعادلة التربيعية (رأس قابل للسحب) ---------------- */
  function quadraticExplore(stage, opts) {
    opts = opts || {};
    var W = 380, H = 320;
    var box = { min: -6, max: 6, ymin: -6, ymax: 8, left: 20, right: 362, top: 14, bottom: 292 };
    var sx = (box.right - box.left) / (box.max - box.min);
    var sy = (box.bottom - box.top) / (box.ymax - box.ymin);
    box.X = function (v) { return box.left + (v - box.min) * sx; };
    box.Y = function (v) { return box.bottom - (v - box.ymin) * sy; };
    box.invX = function (px) { return (px - box.left) / sx + box.min; };
    box.invY = function (py) { return (box.ymax - (py - box.top) / sy); };
    var svg = frame(stage, W, H, "استكشاف المعادلة التربيعية: اسحب رأس المنحنى");
    axes(svg, box);
    var path = el("path", { class: "svg-curve" }, svg);
    var handle = el("circle", { r: 9, class: "svg-handle" }, svg);
    var state = { a: 1, h: 0, k: -4 };

    function abc() {
      return { a: state.a, b: -2 * state.a * state.h, c: state.a * state.h * state.h + state.k };
    }
    function draw() {
      var q = abc(), d = "", started = false;
      for (var x = box.min; x <= box.max + 0.001; x += 0.08) {
        var y = q.a * x * x + q.b * x + q.c;
        if (y < box.ymin - 3 || y > box.ymax + 3) { started = false; continue; }
        d += (started ? " L" : " M") + box.X(x).toFixed(1) + " " + box.Y(y).toFixed(1);
        started = true;
      }
      path.setAttribute("d", d);
      handle.setAttribute("cx", box.X(state.h));
      handle.setAttribute("cy", box.Y(state.k));
      var disc = q.b * q.b - 4 * q.a * q.c;
      setReadout(opts.readout,
        "<span>أ = <b>" + ui.ar(q.a) + "</b></span>" +
        "<span>ب = <b>" + ui.ar(q.b) + "</b></span>" +
        "<span>جـ = <b>" + ui.ar(q.c) + "</b></span>" +
        "<span>الرأس = (<b>" + ui.ar(state.h.toFixed(1)) + "</b> ، <b>" + ui.ar(state.k.toFixed(1)) + "</b>)</span>" +
        "<span>Δ = <b>" + ui.ar(disc.toFixed(1)) + "</b></span>");
    }
    var drag = false;
    function toSvg(ev) {
      var pt = svg.createSVGPoint();
      pt.x = ev.clientX; pt.y = ev.clientY;
      var p = pt.matrixTransform(svg.getScreenCTM().inverse());
      return { x: p.x, y: p.y };
    }
    handle.addEventListener("pointerdown", function (ev) {
      drag = true;
      handle.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    });
    handle.addEventListener("pointermove", function (ev) {
      if (!drag) return;
      var p = toSvg(ev);
      state.h = Math.max(-5, Math.min(5, box.invX(p.x)));
      state.k = Math.max(-5, Math.min(7, box.invY(p.y)));
      draw();
    });
    handle.addEventListener("pointerup", function (ev) {
      drag = false;
      try { handle.releasePointerCapture(ev.pointerId); } catch (e) {}
    });
    var row = ctrlRow(opts.controls);
    slider(row, { label: "أ", min: -2, max: 2, step: 0.5, value: state.a, onInput: function (v) { state.a = v === 0 ? 0.5 : v; draw(); } });
    draw();
    return { update: draw };
  }

  /* ---------------- ٧) مثلث قابل للسحب ---------------- */
  function draggableTriangle(stage, opts) {
    opts = opts || {};
    var W = 360, H = 320;
    var svg = frame(stage, W, H, "مثلث قابل للسحب");
    var poly = el("polygon", { class: "svg-shape" }, svg);
    var handles = [], labels = [], sideLabels = [];
    var pts = [{ x: 70, y: 250 }, { x: 290, y: 250 }, { x: 190, y: 70 }];
    var names = ["أ", "ب", "جـ"];
    for (var i = 0; i < 3; i++) {
      handles.push(el("circle", { r: 10, class: "svg-handle" }, svg));
      labels.push(txt(svg, 0, 0, names[i], "svg-label"));
      sideLabels.push(txt(svg, 0, 0, "", "svg-label-sm"));
    }
    function dist(p, q) { return Math.hypot(p.x - q.x, p.y - q.y); }
    function angleAt(a, b, c) {
      var ab = Math.hypot(b.x - a.x, b.y - a.y), ac = Math.hypot(c.x - a.x, c.y - a.y), bc = Math.hypot(c.x - b.x, c.y - b.y);
      var cosv = (ab * ab + ac * ac - bc * bc) / (2 * ab * ac);
      return (Math.acos(Math.max(-1, Math.min(1, cosv))) * 180) / Math.PI;
    }
    function draw() {
      poly.setAttribute("points", pts.map(function (p) { return p.x + "," + p.y; }).join(" "));
      pts.forEach(function (p, k) {
        handles[k].setAttribute("cx", p.x);
        handles[k].setAttribute("cy", p.y);
        labels[k].setAttribute("x", p.x + (k === 2 ? 0 : k === 0 ? -16 : 16));
        labels[k].setAttribute("y", p.y + (k === 2 ? -18 : 22));
      });
      for (var k = 0; k < 3; k++) {
        var p = pts[k], q = pts[(k + 1) % 3];
        sideLabels[k].setAttribute("x", (p.x + q.x) / 2);
        sideLabels[k].setAttribute("y", (p.y + q.y) / 2 - 6);
        sideLabels[k].textContent = ui.ar((dist(p, q) / 40).toFixed(1)) + " و";
      }
      var A = angleAt(pts[0], pts[1], pts[2]);
      var B = angleAt(pts[1], pts[2], pts[0]);
      var C = 180 - A - B;
      setReadout(opts.readout,
        "<span>∠أ = <b>" + ui.ar(A.toFixed(0)) + "°</b></span>" +
        "<span>∠ب = <b>" + ui.ar(B.toFixed(0)) + "°</b></span>" +
        "<span>∠جـ = <b>" + ui.ar(C.toFixed(0)) + "°</b></span>" +
        "<span>المجموع = <b>" + ui.ar((A + B + C).toFixed(0)) + "°</b></span>");
    }
    var dragging = -1;
    function toSvg(ev) {
      var pt = svg.createSVGPoint();
      pt.x = ev.clientX; pt.y = ev.clientY;
      var p = pt.matrixTransform(svg.getScreenCTM().inverse());
      return { x: Math.max(14, Math.min(W - 14, p.x)), y: Math.max(14, Math.min(H - 14, p.y)) };
    }
    handles.forEach(function (h, k) {
      h.addEventListener("pointerdown", function (ev) { dragging = k; h.setPointerCapture(ev.pointerId); ev.preventDefault(); });
      h.addEventListener("pointermove", function (ev) {
        if (dragging !== k) return;
        pts[k] = toSvg(ev);
        draw();
      });
      h.addEventListener("pointerup", function (ev) {
        dragging = -1;
        try { h.releasePointerCapture(ev.pointerId); } catch (e) {}
      });
    });
    draw();
    return { update: draw };
  }

  /* ---------------- ٨) زاوية قابلة للسحب ---------------- */
  function draggableAngle(stage, opts) {
    opts = opts || {};
    var W = 340, H = 300, ox = 70, oy = 230, R = 150;
    var svg = frame(stage, W, H, "زاوية قابلة للسحب");
    el("line", { x1: ox, y1: oy, x2: ox + R + 20, y2: oy, class: "svg-axis" }, svg);
    var arm = el("line", { class: "svg-vec" }, svg);
    var arc = el("path", { fill: "none", stroke: "var(--gold)", "stroke-width": 2 }, svg);
    var handle = el("circle", { r: 10, class: "svg-handle" }, svg);
    var label = txt(svg, 0, 0, "", "svg-label");
    var state = { deg: 40 };
    function draw() {
      var r = (state.deg * Math.PI) / 180;
      var x = ox + R * Math.cos(r), y = oy - R * Math.sin(r);
      arm.setAttribute("x1", ox); arm.setAttribute("y1", oy);
      arm.setAttribute("x2", x); arm.setAttribute("y2", y);
      handle.setAttribute("cx", x); handle.setAttribute("cy", y);
      var large = state.deg > 180 ? 1 : 0;
      arc.setAttribute("d", "M" + (ox + 50) + " " + oy + " A50 50 0 " + large + " 0 " + (ox + 50 * Math.cos(r)) + " " + (oy - 50 * Math.sin(r)));
      label.setAttribute("x", ox + 72 * Math.cos(r / 2));
      label.setAttribute("y", oy - 72 * Math.sin(r / 2));
      label.textContent = ui.ar(state.deg.toFixed(0)) + "°";
      var kind = state.deg < 90 ? "حادة" : state.deg === 90 ? "قائمة" : state.deg < 180 ? "منفرجة" : state.deg === 180 ? "مستقيمة" : "منعكسة";
      setReadout(opts.readout, "<span>القياس: <b>" + ui.ar(state.deg.toFixed(0)) + "°</b></span><span>الزاوية: <b>" + kind + "</b></span>");
    }
    var dragging = false;
    function toSvg(ev) {
      var pt = svg.createSVGPoint();
      pt.x = ev.clientX; pt.y = ev.clientY;
      var p = pt.matrixTransform(svg.getScreenCTM().inverse());
      return p;
    }
    handle.addEventListener("pointerdown", function (ev) { dragging = true; handle.setPointerCapture(ev.pointerId); ev.preventDefault(); });
    handle.addEventListener("pointermove", function (ev) {
      if (!dragging) return;
      var p = toSvg(ev);
      var a = (Math.atan2(oy - p.y, p.x - ox) * 180) / Math.PI;
      state.deg = Math.max(0, Math.min(360, a < 0 ? a + 360 : a));
      draw();
    });
    handle.addEventListener("pointerup", function (ev) {
      dragging = false;
      try { handle.releasePointerCapture(ev.pointerId); } catch (e) {}
    });
    draw();
    return { update: draw };
  }

  /* ---------------- ٩) مجموعات الأعداد المتداخلة ---------------- */
  function setNest(stage, opts) {
    opts = opts || {};
    var W = 380, H = 300;
    var svg = frame(stage, W, H, "مجموعات الأعداد");
    var defs = [
      { label: "ع", note: "الأعداد المركبة: كل عدد على الصورة أ + ب ت", x: 10, y: 8, w: 360, h: 284 },
      { label: "ح", note: "الأعداد الحقيقية: كل الأعداد على خط الأعداد", x: 40, y: 38, w: 300, h: 224 },
      { label: "ن", note: "الأعداد النسبية: على صورة كسر أ/ب", x: 70, y: 68, w: 240, h: 164 },
      { label: "ص", note: "الأعداد الصحيحة: …، −٢، −١، ٠، ١، ٢، …", x: 100, y: 98, w: 180, h: 104 },
      { label: "ط", note: "الأعداد الطبيعية: ٠، ١، ٢، ٣، …", x: 130, y: 128, w: 120, h: 44 }
    ];
    var note = txt(svg, W / 2, H - 6, "", "svg-label-sm");
    var rects = defs.map(function (d, i) {
      var g = el("g", { style: "cursor:pointer" }, svg);
      var r = el("rect", {
        x: d.x, y: d.y, width: d.w, height: d.h, rx: 14,
        fill: i % 2 ? "var(--surface-2)" : "var(--surface)",
        stroke: "var(--primary)", "stroke-width": i === 0 ? 2.4 : 1.4,
        "stroke-dasharray": i === 0 ? "6 4" : "none"
      }, g);
      txt(g, d.x + d.w - 16, d.y + 22, d.label, "svg-label", "end");
      g.addEventListener("click", function () {
        note.textContent = d.note;
        rects.forEach(function (rr, k) { rr.style.opacity = k === i ? 1 : 0.5; });
      });
      g.addEventListener("animationend", function () {});
      return g;
    });
    rects.forEach(function (g, i) {
      g.style.opacity = 0;
      g.style.transition = "opacity .4s ease " + i * 0.08 + "s";
      setTimeout(function () { g.style.opacity = 1; }, 30);
    });
    note.textContent = "اضغط على أي مجموعة تشوف تعريفها";
    return {};
  }

  var registry = {
    complexPlane: complexPlane,
    powersCycle: powersCycle,
    conjugate: conjugate,
    unitCircle: unitCircle,
    functionPlot: functionPlot,
    quadraticExplore: quadraticExplore,
    draggableTriangle: draggableTriangle,
    draggableAngle: draggableAngle,
    setNest: setNest
  };

  MT.figs = {
    names: Object.keys(registry),
    mount: function (stage, name, opts) {
      if (!stage) return null;
      var fn = registry[name];
      if (!fn) {
        stage.innerHTML = '<p class="muted small">رسم غير معروف: ' + name + "</p>";
        return null;
      }
      try {
        return fn(stage, opts || {});
      } catch (e) {
        stage.innerHTML = '<p class="muted small">تعذّر رسم الشكل.</p>';
        return null;
      }
    }
  };
})();
