/* ==========================================================================
   math-t1 — calc.js
   آلات حاسبة الدرس: معادلة الدرجة الثانية (بالمميز والجذرين خطوة بخطوة)
   والنسب المثلثية (بالزاوية المرجعية والقيم المضبوطة).
   ========================================================================== */
(function () {
  "use strict";

  var MT = window.MT;
  var ui = MT.ui;
  var ar = ui.ar;

  function fnum(v) {
    if (!isFinite(v)) return "—";
    var r = Math.round(v * 1000) / 1000;
    return ar(String(r));
  }
  function frac(a, b) {
    /* كسر رأسي مبسّط */
    return '<span class="frac"><span class="num">' + a + '</span><span class="den">' + b + "</span></span>";
  }
  function term(coef, sym) {
    if (coef === 0) return "";
    var sign = coef < 0 ? " − " : " + ";
    var abs = Math.abs(coef);
    var num = abs === 1 ? "" : ar(abs);
    return sign + num + sym;
  }

  /* ---------------- معادلة الدرجة الثانية ---------------- */
  function quadratic(host) {
    host.className = "calc";
    host.innerHTML =
      '<div class="calc-head"><h4>آلة حاسبة: معادلة الدرجة الثانية</h4>' +
      '<span class="chip chip-primary">أ س² + ب س + جـ = ٠</span></div>' +
      '<div class="calc-body">' +
      '<div class="calc-inputs">' +
      '<div class="field"><label for="qa">أ</label><input id="qa" type="number" value="1" step="any" inputmode="decimal"></div>' +
      '<div class="field"><label for="qb">ب</label><input id="qb" type="number" value="-5" step="any" inputmode="decimal"></div>' +
      '<div class="field"><label for="qc">جـ</label><input id="qc" type="number" value="6" step="any" inputmode="decimal"></div>' +
      '<button type="button" class="btn" data-solve>احلل</button>' +
      "</div>" +
      '<div class="calc-out" data-out></div>' +
      '<p class="calc-note">الأرقام في الحقول بالأرقام اللاتينية (1, 2, 3) والناتج يظهر بالأرقام العربية.</p>' +
      "</div>";

    var a = host.querySelector("#qa");
    var b = host.querySelector("#qb");
    var c = host.querySelector("#qc");
    var out = host.querySelector("[data-out]");

    function solve() {
      var A = parseFloat(ui.en(a.value));
      var B = parseFloat(ui.en(b.value));
      var C = parseFloat(ui.en(c.value));
      if (!isFinite(A) || !isFinite(B) || !isFinite(C)) {
        out.innerHTML = '<span class="muted">اكتب الأرقام الثلاثة الأول.</span>';
        return;
      }
      if (A === 0) {
        out.innerHTML = '<span class="muted">لو أ = ٠ يبقى المعادلة من الدرجة الأولى: س = −جـ / ب = <b>' +
          fnum(-C / B) + "</b></span>";
        return;
      }
      var D = B * B - 4 * A * C;
      var steps = [];
      steps.push("نكتب المعادلة: " + ar(A) + " س²" + term(B, "س") + term(C, "") + " = ٠");
      steps.push("نحسب المميز: Δ = ب² − ٤أجـ = (" + ar(B) + ")² − ٤(" + ar(A) + ")(" + ar(C) + ") = " + fnum(D));
      var html = '<div class="co-row"><span>المميز Δ = <b>' + fnum(D) + "</b></span>";
      if (D > 0) {
        html += '<span class="chip chip-ok">جذران حقيقيان مختلفان</span></div>';
        var r1 = (-B + Math.sqrt(D)) / (2 * A);
        var r2 = (-B - Math.sqrt(D)) / (2 * A);
        steps.push("بما أن Δ > ٠ فالمعادلة لها جذران حقيقيان مختلفان.");
        steps.push("س = (−ب ± √Δ) / ٢أ = (" + ar(-B) + " ± √" + fnum(D) + ") / " + ar(2 * A));
        steps.push("س₁ = " + fnum(r1) + " ، س₂ = " + fnum(r2));
        html += '<div class="co-row"><span>س₁ = <b>' + fnum(r1) + "</b></span><span>س₂ = <b>" + fnum(r2) + "</b></span></div>";
      } else if (D === 0) {
        html += '<span class="chip chip-info">جذران حقيقيان متساويان</span></div>';
        var r = -B / (2 * A);
        steps.push("بما أن Δ = ٠ فالمعادلة لها جذران حقيقيان متساويان.");
        steps.push("س = −ب / ٢أ = " + fnum(r));
        html += '<div class="co-row"><span>س = <b>' + fnum(r) + "</b></span></div>";
      } else {
        html += '<span class="chip chip-bad">لا يوجد جذران حقيقيان (جذران مركبان)</span></div>';
        var re = -B / (2 * A);
        var im = Math.sqrt(-D) / (2 * A);
        steps.push("بما أن Δ < ٠ فالمعادلة ليس لها حلول حقيقية، وحلاها مركبان.");
        steps.push("√Δ = √(" + fnum(D) + ") = " + fnum(Math.sqrt(-D)) + " ت");
        steps.push("س = (" + ar(-B) + " ± " + fnum(Math.sqrt(-D)) + " ت) / " + ar(2 * A));
        steps.push("س₁ = " + fnum(re) + " + " + fnum(Math.abs(im)) + " ت ، س₂ = " + fnum(re) + " − " + fnum(Math.abs(im)) + " ت");
        html += '<div class="co-row"><span>س₁ = <b>' + fnum(re) + " + " + fnum(Math.abs(im)) + " ت</b></span>" +
          '<span>س₂ = <b>' + fnum(re) + " − " + fnum(Math.abs(im)) + " ت</b></span></div>";
      }
      html += '<ul class="co-steps">' + steps.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ul>";
      out.innerHTML = html;
    }

    host.querySelector("[data-solve]").addEventListener("click", solve);
    [a, b, c].forEach(function (inp) {
      inp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") solve(); });
    });
    solve();
  }

  /* ---------------- النسب المثلثية ---------------- */
  var EXACT = {
    0: { sin: "٠", cos: "١", tan: "٠" },
    30: { sin: "١/٢", cos: "√٣/٢", tan: "١/√٣" },
    45: { sin: "√٢/٢", cos: "√٢/٢", tan: "١" },
    60: { sin: "√٣/٢", cos: "١/٢", tan: "√٣" },
    90: { sin: "١", cos: "٠", tan: "غير معرّفة" },
    120: { sin: "√٣/٢", cos: "−١/٢", tan: "−√٣" },
    135: { sin: "√٢/٢", cos: "−√٢/٢", tan: "−١" },
    150: { sin: "١/٢", cos: "−√٣/٢", tan: "−١/√٣" },
    180: { sin: "٠", cos: "−١", tan: "٠" },
    210: { sin: "−١/٢", cos: "−√٣/٢", tan: "١/√٣" },
    225: { sin: "−√٢/٢", cos: "−√٢/٢", tan: "١" },
    240: { sin: "−√٣/٢", cos: "−١/٢", tan: "√٣" },
    270: { sin: "−١", cos: "٠", tan: "غير معرّفة" },
    300: { sin: "−√٣/٢", cos: "١/٢", tan: "−√٣" },
    315: { sin: "−√٢/٢", cos: "√٢/٢", tan: "−١" },
    330: { sin: "−١/٢", cos: "√٣/٢", tan: "−١/√٣" },
    360: { sin: "٠", cos: "١", tan: "٠" }
  };

  function quadrant(deg) {
    var d = ((deg % 360) + 360) % 360;
    if (d === 0 || d === 90 || d === 180 || d === 270) return "على محور";
    if (d < 90) return "الأول";
    if (d < 180) return "الثاني";
    if (d < 270) return "الثالث";
    return "الرابع";
  }
  function refAngle(deg) {
    var d = ((deg % 360) + 360) % 360;
    if (d <= 90) return d;
    if (d <= 180) return 180 - d;
    if (d <= 270) return d - 180;
    return 360 - d;
  }

  function trig(host) {
    host.className = "calc";
    host.innerHTML =
      '<div class="calc-head"><h4>آلة حاسبة: النسب المثلثية</h4>' +
      '<span class="chip chip-primary">جا، جتا، ظا</span></div>' +
      '<div class="calc-body">' +
      '<div class="calc-inputs">' +
      '<div class="field"><label for="tval">الزاوية</label><input id="tval" type="number" value="30" step="any" inputmode="decimal"></div>' +
      '<div class="field"><label for="tunit">الوحدة</label>' +
      '<select id="tunit"><option value="deg">درجة</option><option value="rad">راديان</option><option value="pi">مضاعف π</option></select></div>' +
      '<button type="button" class="btn" data-solve>احسب</button>' +
      "</div>" +
      '<div class="calc-out" data-out></div>' +
      '<p class="calc-note">جرّب ٣٠، ٤٥، ٦٠ بالدرجات — أو ٠٫٥ مع الوحدة «مضاعف π» يعني π/٢.</p>' +
      "</div>";

    var val = host.querySelector("#tval");
    var unit = host.querySelector("#tunit");
    var out = host.querySelector("[data-out]");

    function solve() {
      var v = parseFloat(ui.en(val.value));
      if (!isFinite(v)) { out.innerHTML = '<span class="muted">اكتب زاوية.</span>'; return; }
      var deg = unit.value === "deg" ? v : unit.value === "rad" ? (v * 180) / Math.PI : v * 180;
      deg = ((deg % 360) + 360) % 360;
      var key = Math.round(deg);
      var exact = Math.abs(deg - key) < 0.01 ? EXACT[key % 360] : null;
      var r = (deg * Math.PI) / 180;
      var s = Math.sin(r), c = Math.cos(r), t = Math.tan(r);
      var steps = [];
      steps.push("الزاوية = " + fnum(deg) + "° تقع في الربع " + quadrant(deg));
      steps.push("الزاوية المرجعية = " + fnum(refAngle(deg)) + "°");
      steps.push("إشارة جا: " + (s >= 0 ? "موجبة" : "سالبة") + " · إشارة جتا: " + (c >= 0 ? "موجبة" : "سالبة") + " · إشارة ظا: " + (t >= 0 ? "موجبة" : "سالبة"));
      if (exact) steps.push("قيم مضبوطة من جدول الزوايا الخاصة.");
      out.innerHTML =
        '<div class="co-row">' +
        "<span>جا " + fnum(deg) + "° = <b>" + (exact ? exact.sin : fnum(s)) + "</b></span>" +
        "<span>جتا = <b>" + (exact ? exact.cos : fnum(c)) + "</b></span>" +
        "<span>ظا = <b>" + (exact ? exact.tan : Math.abs(t) > 50 ? "غير معرّفة تقريبًا" : fnum(t)) + "</b></span>" +
        "</div>" +
        '<div class="co-row"><span class="small muted">بالقياس الدائري: ' + fnum(r) + " راديان</span></div>" +
        '<ul class="co-steps">' + steps.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
    }
    host.querySelector("[data-solve]").addEventListener("click", solve);
    val.addEventListener("keydown", function (ev) { if (ev.key === "Enter") solve(); });
    unit.addEventListener("change", solve);
    solve();
  }

  MT.calc = { quadratic: quadratic, trig: trig };
})();
