/* أدوات الصفحة: كشف العناصر عند التمرير، تقدم الطالب، ومكوّنات تفاعلية مشتركة. */
(function () {
  "use strict";

  /* ---------- كشف تدريجي ---------- */
  var revs = document.querySelectorAll(".reveal");
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if ("IntersectionObserver" in window && revs.length && !reduced) {
    document.documentElement.classList.add("anim");
    setTimeout(function () { revs.forEach(function (r) { r.classList.add("in"); }); }, 1600);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    revs.forEach(function (r) { io.observe(r); });
  } else {
    revs.forEach(function (r) { r.classList.add("in"); });
  }

  /* ---------- تقدم الطالب ---------- */
  var LESSONS = 14;
  function doneList() {
    var out = [];
    for (var k = 1; k <= LESSONS; k++) {
      var id = lessonId(k);
      var v = null;
      try { v = localStorage.getItem("sci:" + id + ":done"); } catch (e) {}
      if (v !== null) out.push({ id: id, pct: parseInt(v, 10) || 0 });
    }
    return out;
  }
  function lessonId(k) { return ["11", "21", "31", "41", "51", "61", "71", "81", "91", "101", "12", "22", "32", "42"][k - 1]; }

  function paintHome() {
    var d = doneList();
    var bar = document.querySelector("[data-progress-bar]");
    var txt = document.querySelector("[data-progress-text]");
    if (bar) bar.style.width = Math.round((d.length / LESSONS) * 100) + "%";
    if (txt) txt.innerHTML = "أكملت <b>" + d.length + "</b> من " + LESSONS + " درس";
    document.querySelectorAll("[data-lesson-card]").forEach(function (c) {
      var id = c.getAttribute("data-lesson-card");
      var v = null;
      try { v = localStorage.getItem("sci:" + id + ":done"); } catch (e) {}
      if (v !== null) {
        c.classList.add("done");
        var go = c.querySelector(".go");
        if (go) go.textContent = "راجع الدرس (نتيجتك " + v + "%)";
      }
    });
  }
  paintHome();
  document.addEventListener("quiz:finished", paintHome);

  /* ---------- إعدادات Chart.js المشتركة ---------- */
  function chartReady() { return typeof window.Chart !== "undefined"; }
  function baseOpts() {
    if (!chartReady()) return {};
    Chart.defaults.font.family = "Tajawal, 'Noto Naskh Arabic', sans-serif";
    Chart.defaults.font.size = 13;
    Chart.defaults.color = "#39424a";
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { rtl: true, textDirection: "rtl", labels: { boxWidth: 12, padding: 14, usePointStyle: true } } }
    };
  }

  var SCI = {};

  /* مخطط دائري: توزيع مياه الأرض */
  SCI.doughnut = function (canvas, items) {
    if (!chartReady() || !canvas) return;
    var o = baseOpts();
    new Chart(canvas, {
      type: "doughnut",
      data: {
        labels: items.map(function (x) { return x[0]; }),
        datasets: [{
          data: items.map(function (x) { return x[1]; }),
          backgroundColor: items.map(function (x) { return x[2]; }),
          borderColor: "#ffffff", borderWidth: 2, hoverOffset: 6
        }]
      },
      options: Object.assign(o, {
        cutout: "58%",
        plugins: Object.assign(o.plugins, {
          tooltip: {
            rtl: true, textDirection: "rtl",
            callbacks: { label: function (c) { return " " + c.label + ": " + c.parsed + "٪"; } }
          }
        })
      })
    });
  };

  /* مخطط خطي: كثافة الماء مع الحرارة */
  SCI.densityChart = function (canvas, pts) {
    if (!chartReady() || !canvas) return;
    var o = baseOpts();
    new Chart(canvas, {
      type: "line",
      data: {
        labels: pts.map(function (p) { return p[0]; }),
        datasets: [{
          label: "الكثافة (g/cm³)",
          data: pts.map(function (p) { return p[1]; }),
          borderColor: "#6b3fa0", backgroundColor: "rgba(107,63,160,.10)",
          borderWidth: 3, tension: .35, fill: true,
          pointRadius: pts.map(function (p) { return p[0] === 4 ? 6 : 3; }),
          pointBackgroundColor: pts.map(function (p) { return p[0] === 4 ? "#6b3fa0" : "#ffffff"; }),
          pointBorderColor: "#6b3fa0", pointBorderWidth: 2
        }]
      },
      options: Object.assign(o, {
        plugins: Object.assign(o.plugins, {
          legend: { display: false },
          tooltip: {
            rtl: true, textDirection: "rtl",
            callbacks: { title: function (c) { return "عند " + c[0].label + "°م"; }, label: function (c) { return " الكثافة: " + c.parsed.y + " g/cm³"; } }
          }
        }),
        scales: {
          x: { title: { display: true, text: "درجة الحرارة (°م)" }, grid: { color: "#eee8db" } },
          y: { title: { display: true, text: "الكثافة (g/cm³)" }, min: 0.99, max: 1.001, grid: { color: "#eee8db" } }
        }
      })
    });
  };

  /* مقياس pH تفاعلي */
  SCI.phScale = function (root) {
    if (!root) return;
    var range = root.querySelector("input[type=range]");
    var val = root.querySelector("[data-ph-val]");
    var kind = root.querySelector("[data-ph-kind]");
    var read = root.querySelector("[data-ph-read]");
    var marker = root.querySelector("[data-ph-marker]");
    function upd() {
      var v = parseFloat(range.value);
      var t, k, c;
      if (v < 7) { t = "المحلول حمضي: تركيز H⁺ أكبر من تركيز OH⁻"; k = "حمضي"; c = "#c2560c"; }
      else if (v > 7) { t = "المحلول قاعدي: تركيز OH⁻ أكبر من تركيز H⁺"; k = "قاعدي"; c = "#1c6f9c"; }
      else { t = "متعادل: تركيز H⁺ يساوي تركيز OH⁻"; k = "متعادل"; c = "#2f7d4f"; }
      val.textContent = v.toFixed(0);
      kind.textContent = k;
      kind.style.color = c;
      read.textContent = t;
      if (marker) marker.style.insetInlineStart = (v / 14) * 100 + "%";
    }
    range.addEventListener("input", upd);
    upd();
  };

  /* مستكشف مراحل دورة الماء: يبرز مجموعة داخل الرسم */
  SCI.stages = function (root, svgId) {
    if (!root) return;
    var tabs = root.querySelectorAll("[data-stage]");
    var title = root.querySelector("[data-stage-title]");
    var body = root.querySelector("[data-stage-body]");
    var svg = document.getElementById(svgId);
    function clear() {
      if (!svg) return;
      svg.querySelectorAll("[data-hot]").forEach(function (n) { n.removeAttribute("data-hot"); n.style.opacity = ""; });
    }
    tabs.forEach(function (t) {
      t.addEventListener("click", function () {
        tabs.forEach(function (x) { x.setAttribute("aria-selected", "false"); });
        t.setAttribute("aria-selected", "true");
        title.textContent = t.getAttribute("data-title");
        body.textContent = t.getAttribute("data-body");
        clear();
        if (!svg) return;
        var g = svg.querySelector('[data-g="' + t.getAttribute("data-stage") + '"]');
        if (g) {
          svg.querySelectorAll("g[data-g]").forEach(function (n) { if (n !== g) n.style.opacity = ".25"; });
          g.style.opacity = "1";
        }
      });
    });
    if (tabs.length) {
      var t0 = tabs[0];
      t0.setAttribute("aria-selected", "true");
      title.textContent = t0.getAttribute("data-title");
      body.textContent = t0.getAttribute("data-body");
    }
  };

  /* جزيء الماء ثلاثي الأبعاد */
  SCI.molecule3D = function (hostId) {
    var host = document.getElementById(hostId);
    if (!host) return;
    if (typeof window.$3Dmol === "undefined") {
      host.innerHTML = '<div class="fallback">المشهد ثلاثي الأبعاد يحتاج ملف assets/lib/3Dmol-min.js داخل مجلد الموقع.</div>';
      return;
    }
    var xyz = "3\nwater\nO 0.000 0.000 0.117\nH 0.757 0.586 -0.469\nH -0.757 0.586 -0.469";
    try {
      var viewer = $3Dmol.createViewer(host, { backgroundColor: "#0f1c24" });
      viewer.addModel(xyz, "xyz");
      viewer.setStyle({ elem: "O" }, { sphere: { color: "#e2554c", scale: 0.46 }, stick: { radius: 0.17, color: "#cfdbe2" } });
      viewer.setStyle({ elem: "H" }, { sphere: { color: "#e8f1f6", scale: 0.34 }, stick: { radius: 0.17, color: "#cfdbe2" } });
      viewer.zoomTo();
      viewer.zoom(2.05);
      viewer.render();
      setTimeout(function () { try { viewer.resize(); viewer.zoomTo(); viewer.zoom(2.05); viewer.render(); } catch (e) {} }, 350);
      var btn = document.querySelector("[data-spin]");
      if (btn) {
        var on = true;
        viewer.spin("y", 0.8);
        btn.addEventListener("click", function () {
          if (on) { viewer.spin(false); btn.textContent = "أدر الجزيء"; }
          else { viewer.spin("y", 0.8); btn.textContent = "أوقف الدوران"; }
          on = !on;
        });
      }
    } catch (e) {
      host.innerHTML = '<div class="fallback">تعذّر تشغيل المشهد ثلاثي الأبعاد في هذا المتصفح.</div>';
    }
  };

  /* حاسبة الحرارة النوعية Q = m c Δt */
  SCI.heatSim = function (root) {
    if (!root) return;
    var MAT = { water: ["الماء", 4186], al: ["الألومنيوم", 900], cu: ["النحاس", 390] };
    var sel = root.querySelector("[data-mat]");
    var mass = root.querySelector("[data-mass]");
    var q = root.querySelector("[data-q]");
    var massOut = root.querySelector("[data-mass-out]");
    var qOut = root.querySelector("[data-q-out]");
    var res = root.querySelector("[data-res]");
    var cmp = root.querySelector("[data-cmp]");
    function upd() {
      var m = parseFloat(mass.value), Q = parseFloat(q.value) * 1000;
      var c = MAT[sel.value][1];
      var dT = Q / (m * c);
      massOut.textContent = m.toFixed(1) + " kg";
      qOut.textContent = (Q / 1000).toFixed(0) + " kJ";
      res.innerHTML = "حرارة <b>" + MAT[sel.value][0] + "</b> ترتفع بمقدار <b>" + dT.toFixed(1) + "°م</b>" +
        ' <span dir="ltr" style="display:block;font-size:13px;color:#5d666d;margin-top:4px">' +
        "Δt = Q ÷ (m · c) = " + (Q / 1000) + " kJ ÷ (" + m.toFixed(1) + " kg × " + c + " J/kg.K) = " + dT.toFixed(1) + " K</span>";
      if (cmp) {
        cmp.innerHTML = Object.keys(MAT).map(function (k) {
          var d = Q / (m * MAT[k][1]);
          var w = Math.min(100, (d / 40) * 100);
          return '<div style="margin:6px 0"><span style="font-family:Tajawal;font-size:13px;color:#39424a">' +
            MAT[k][0] + " — " + d.toFixed(1) + "°م</span>" +
            '<div style="height:8px;background:#ece7da;border-radius:999px;overflow:hidden"><i style="display:block;height:100%;width:' +
            w + "%;background:" + (k === "water" ? "#0d6775" : k === "al" ? "#8d4d16" : "#6b3fa0") + '"></i></div></div>';
        }).join("");
      }
    }
    [sel, mass, q].forEach(function (x) { x.addEventListener("input", upd); x.addEventListener("change", upd); });
    upd();
  };

  /* معادلات KaTeX */
  SCI.math = function () {
    if (typeof window.katex === "undefined") return;
    document.querySelectorAll("[data-tex]").forEach(function (el) {
      try {
        katex.render(el.getAttribute("data-tex"), el, { throwOnError: false, displayMode: false });
      } catch (e) {}
    });
  };

  window.SCI = SCI;
})();

/* إصلاح اتجاه النسب المئوية داخل النص العربي */
(function(){
  var RE=/(\d[\d.,]*\s*%)/;
  var skip={SCRIPT:1,STYLE:1,CODE:1,PRE:1,SVG:1,TEXTAREA:1,NOSCRIPT:1};
  function walk(node){
    for(var i=node.childNodes.length-1;i>=0;i--){
      var n=node.childNodes[i];
      if(n.nodeType===3){
        var t=n.nodeValue;
        if(RE.test(t)){
          var parts=t.split(RE), frag=document.createDocumentFragment();
          for(var k=0;k<parts.length;k++){
            var piece=parts[k];
            if(!piece) continue;
            if(k%2===1){
              var sp=document.createElement('span');
              sp.setAttribute('dir','ltr'); sp.style.unicodeBidi='isolate';
              sp.textContent=piece; frag.appendChild(sp);
            } else frag.appendChild(document.createTextNode(piece));
          }
          node.replaceChild(frag,n);
        }
      } else if(n.nodeType===1 && !skip[n.nodeName.toUpperCase()] && !n.hasAttribute('dir')){
        walk(n);
      }
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){walk(document.body);});
  else walk(document.body);
})();
