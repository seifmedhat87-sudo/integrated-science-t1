/* المعمل الافتراضي: ست محطات تجريب بمتغيرات حقيقية + دفتر تجارب محفوظ في المتصفح.
   العلاقات مأخوذة من دروس الكتاب: الضغط ρgh، ذوبانية الغازات مع الحرارة،
   المناطق الضوئية (0–200–1000 م)، سرعة الإفلات Vrms، والحرارة النوعية Q = mcΔT. */
(function () {
  "use strict";
  var KEY = "sci2:lab";
  var host = document.getElementById("lab-stations");
  if (!host) return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function num(x, d) {
    d = d == null ? 1 : d;
    var s = Number(x).toFixed(d);
    if (s.indexOf(".") > -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function svg(inner) {
    return '<svg class="lab-svg" viewBox="0 0 320 190" preserveAspectRatio="xMidYMid meet" role="img">' + inner + '</svg>';
  }
  function txt(x, y, s, opt) {
    opt = opt || {};
    return '<text x="' + x + '" y="' + y + '" font-size="' + (opt.size || 11) + '" fill="' + (opt.fill || "var(--ink-3)") +
      '" text-anchor="middle">' + esc(s) + '</text>';
  }

  /* ---------- المحطات ---------- */
  var stations = [
    {
      id: "osmosis",
      title: "الأسموزية: نافذة الخلية والماء",
      lesson: "4-1",
      lessonTitle: "المحاليل المائية وخواصها",
      desc: "غيّر تركيز المذاب داخل الخلية وخارجها، وشوف الماء بيمشي في أي اتجاه، وهل الخلية تنتفخ أو تنكمش.",
      inputs: [
        { k: "cin", label: "تركيز المذاب داخل الخلية", min: 0, max: 1, step: 0.05, val: 0.3, unit: "مول/لتر", d: 2 },
        { k: "cout", label: "تركيز المذاب خارج الخلية", min: 0, max: 1, step: 0.05, val: 0.1, unit: "مول/لتر", d: 2 }
      ],
      compute: function (v) {
        var diff = v.cout - v.cin, dir, verdict, cls = "";
        if (diff > 0.03) { dir = "من الخلية للخارج"; verdict = "الوسط الخارجي أعلى تركيزًا، فالماء بيخرج من الخلية والخلية بتنكمش."; cls = "warn"; }
        else if (diff < -0.03) { dir = "من الخارج للخلية"; verdict = "الوسط الخارجي أقل تركيزًا، فالماء بيدخل الخلية والخلية بتنتفخ."; }
        else { dir = "اتزان تقريبًا"; verdict = "التركيزان متقاربان، ومعدل دخول الماء وخروجه متساوٍ تقريبًا."; }
        var vol = Math.max(58, Math.min(148, 100 - diff * 70));
        return {
          vol: vol, diff: diff,
          rows: [["فرق التركيز", num(Math.abs(diff), 2) + " مول/لتر"], ["اتجاه الماء", dir], ["حجم الخلية النسبي", num(vol, 0) + "%"]],
          verdict: verdict, cls: cls
        };
      },
      draw: function (v, o) {
        var r = 58 * (o.vol / 100), cx = 105, cy = 92;
        var arrows = "";
        if (o.diff > 0.03) {
          arrows = '<path d="M215 92 L285 92" stroke="var(--bad)" stroke-width="3" fill="none"/>' +
            '<path d="M285 92 l-10 -6 v12 z" fill="var(--bad)"/>' + txt(250, 80, "خروج الماء", { fill: "var(--bad)" });
        } else if (o.diff < -0.03) {
          arrows = '<path d="M285 92 L215 92" stroke="var(--acc)" stroke-width="3" fill="none"/>' +
            '<path d="M215 92 l10 -6 v12 z" fill="var(--acc)"/>' + txt(250, 80, "دخول الماء", { fill: "var(--acc-ink)" });
        } else {
          arrows = txt(250, 88, "اتزان");
        }
        return svg(
          '<rect x="0" y="0" width="320" height="190" fill="var(--acc-soft)"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="' + r.toFixed(1) + '" fill="var(--card)" stroke="var(--acc)" stroke-width="3"/>' +
          '<circle cx="' + (cx + r * 0.18).toFixed(1) + '" cy="' + (cy - r * 0.12).toFixed(1) + '" r="' + (r * 0.26).toFixed(1) + '" fill="var(--acc)" opacity=".22"/>' +
          txt(cx, cy + r + 16, "خلية") +
          arrows +
          txt(160, 180, "داخل " + num(v.cin, 2) + " · خارج " + num(v.cout, 2) + " مول/لتر"));
      },
      record: function (v, o) { return "داخل " + num(v.cin, 2) + " وخارج " + num(v.cout, 2) + " مول/لتر ← " + o.rows[1][1]; }
    },
    {
      id: "gas",
      title: "ذوبانية الغازات مع درجة حرارة الماء",
      lesson: "7-1",
      lessonTitle: "تأثير غازات الهواء الجوي على البيئات المائية",
      desc: "سخّن الماء أو برّده وشوف كمية الغاز المذاب بتتغير إزاي، وأثرها على الكائنات اللي بتتنفس بالخياشيم.",
      inputs: [
        { k: "t", label: "درجة حرارة الماء", min: 0, max: 40, step: 1, val: 20, unit: "°م", d: 0 },
        { k: "gas", label: "الغاز", type: "select", val: "O2", options: [["O2", "أكسجين O₂"], ["CO2", "ثاني أكسيد كربون CO₂"]] }
      ],
      compute: function (v) {
        var o2 = v.gas === "O2";
        var base = o2 ? 14.6 : 3300, k = o2 ? 0.0165 : 0.030;
        var s = base * Math.exp(-k * v.t);
        var pct = (s / base) * 100;
        var verdict, cls = "";
        if (o2) {
          if (s < 6) { verdict = "الأكسجين المذاب أقل من 6 ملجم/لتر: إجهاد للكائنات المائية، والأسماك بتبدأ تطلع على السطح."; cls = "warn"; }
          else { verdict = "الأكسجين المذاب كافي لتنفس الكائنات المائية."; }
        } else {
          verdict = "ثاني أكسيد الكربون أعلى ذوبانية من الأكسجين بمرات، والزيادة بتزود حموضة الماء وبتضغط على الكائنات.";
        }
        return {
          s: s, pct: pct, o2: o2,
          rows: [["الذوبانية", num(o2 ? s : s / 1000, 2) + (o2 ? " ملجم/لتر" : " جم/لتر")],
                 ["نسبة من ذوبانية 0°م", num(pct, 0) + "%"],
                 ["حالة الماء", v.t >= 30 ? "دافئ" : v.t <= 10 ? "بارد" : "معتدل"]],
          verdict: verdict, cls: cls
        };
      },
      draw: function (v, o) {
        var bubbles = Math.max(1, Math.round((o.pct / 100) * 10)), b = "", i;
        for (i = 0; i < bubbles; i++) {
          var bx = 60 + (i * 37) % 190, by = 160 - (i % 5) * 17;
          b += '<circle cx="' + bx + '" cy="' + by + '" r="' + (2 + (i % 3)) + '" fill="var(--card)" opacity=".9"/>';
        }
        var fishColor = (!o.o2 || o.s >= 6) ? "var(--acc)" : "var(--bad)";
        var heatH = 8 + (v.t / 40) * 46;
        return svg(
          '<rect x="0" y="0" width="320" height="190" fill="var(--card)"/>' +
          '<rect x="45" y="34" width="230" height="136" rx="10" fill="var(--card)" stroke="var(--rule)" stroke-width="2"/>' +
          '<rect x="47" y="76" width="226" height="92" rx="8" fill="var(--acc)" opacity=".20"/>' +
          b +
          '<ellipse cx="150" cy="126" rx="26" ry="14" fill="' + fishColor + '"/>' +
          '<path d="M176 126 l16 -9 v18 z" fill="' + fishColor + '"/>' +
          '<circle cx="138" cy="122" r="2.5" fill="var(--card)"/>' +
          '<rect x="34" y="118" width="12" height="52" rx="6" fill="var(--well-2)"/>' +
          '<rect x="37" y="' + (168 - heatH) + '" width="6" height="' + heatH + '" rx="3" fill="var(--bad)"/>' +
          txt(160, 24, num(v.t, 0) + "°م", { fill: "var(--ink)" }));
      },
      record: function (v, o) { return (v.gas === "O2" ? "أكسجين" : "ثاني أكسيد كربون") + " عند " + num(v.t, 0) + "°م ← " + o.rows[0][1]; }
    },
    {
      id: "light",
      title: "الضوء مع العمق والمناطق الضوئية",
      lesson: "8-1",
      lessonTitle: "تأثير الضوء والإشعاع الشمسي",
      desc: "انزل بالعمق وزوّد عكارة الماء، وشوف شدة الضوء بتقل إزاي والمنطقة الضوئية بتتغير إمتى.",
      inputs: [
        { k: "d", label: "العمق", min: 0, max: 1200, step: 10, val: 50, unit: "م", d: 0 },
        { k: "turb", label: "عكارة الماء", min: 0, max: 100, step: 5, val: 10, unit: "%", d: 0 }
      ],
      compute: function (v) {
        var k = 0.046 * (1 + (v.turb / 100) * 1.2);
        var I = 100 * Math.exp(-k * v.d);
        var zone = v.d <= 200 ? "المنطقة المضاءة: 0–200 م" : v.d <= 1000 ? "المنطقة الشفقية: 200–1000 م" : "المنطقة المظلمة: بعد 1000 م";
        var colors = v.d < 20 ? "كل ألوان الطيف لسه موجودة"
          : v.d < 60 ? "الأحمر بدأ يمتص الأول"
            : v.d < 150 ? "الأحمر والبرتقالي والأصفر"
              : v.d < 400 ? "كمان الأخضر بدأ يمتص" : "الأزرق هو اللي بينفذ أعمق";
        var verdict, cls = "";
        if (v.d > 200) { verdict = "مفيش ضوء كافي للبناء الضوئي، والكائنات هنا بتعتمد على مواد عضوية هابطة من فوق."; cls = "warn"; }
        else { verdict = "الضوء كافي، والطحالب والكائنات المنتجة بتقدر تعمل بناء ضوئي في المدى ده."; }
        return {
          I: I, d: v.d,
          rows: [["شدة الضوء", num(I, I < 1 ? 2 : 1) + "% من السطح"], ["المنطقة الضوئية", zone], ["الألوان", colors]],
          verdict: verdict, cls: cls
        };
      },
      draw: function (v, o) {
        var top = 24, bottom = 168, span = bottom - top;
        var yOf = function (d) { return top + (Math.min(d, 1200) / 1200) * span; };
        var light = Math.max(0, Math.min(1, o.I / 100));
        var y = yOf(v.d);
        return svg(
          '<rect x="0" y="0" width="320" height="190" fill="var(--card)"/>' +
          '<rect x="45" y="' + top + '" width="230" height="' + span + '" rx="8" fill="var(--acc-soft)"/>' +
          '<rect x="45" y="' + top + '" width="230" height="' + span + '" rx="8" fill="var(--acc)" opacity="' + (0.08 + light * 0.42).toFixed(2) + '"/>' +
          '<circle cx="160" cy="14" r="9" fill="#f0c24b"/>' +
          '<line x1="45" y1="' + yOf(200) + '" x2="275" y2="' + yOf(200) + '" stroke="var(--ink-3)" stroke-width="1" stroke-dasharray="4 4" opacity=".7"/>' +
          '<line x1="45" y1="' + yOf(1000) + '" x2="275" y2="' + yOf(1000) + '" stroke="var(--ink-3)" stroke-width="1" stroke-dasharray="4 4" opacity=".7"/>' +
          txt(160, yOf(200) - 5, "200 م: نهاية المنطقة المضاءة") +
          txt(160, yOf(1000) - 5, "1000 م: بداية المنطقة المظلمة") +
          '<line x1="45" y1="' + y + '" x2="275" y2="' + y + '" stroke="var(--bad)" stroke-width="2"/>' +
          txt(160, 184, "العمق الحالي " + num(v.d, 0) + " م · شدة الضوء " + num(o.I, o.I < 1 ? 2 : 1) + "%", { fill: "var(--ink)", size: 11 }));
      },
      record: function (v, o) { return "عمق " + num(v.d, 0) + " م وعكارة " + num(v.turb, 0) + "% ← " + o.rows[0][1]; }
    },
    {
      id: "pressure",
      title: "الضغط المائي وكيس العوم",
      lesson: "9-1",
      lessonTitle: "تأثير الضغط المائي على الكائنات الحية",
      desc: "الضغط = وزن عمود السائل على وحدة المساحات، وبيزيد بالعمق وبكثافة الماء. شوف الضغط وحجم كيس العوم مع العمق.",
      inputs: [
        { k: "d", label: "العمق", min: 0, max: 1000, step: 10, val: 100, unit: "م", d: 0 },
        { k: "rho", label: "نوع الماء", type: "select", val: "1025", options: [["1025", "ماء بحر (كثافة أعلى)"], ["1000", "ماء بحيرة عذبة"]] }
      ],
      compute: function (v) {
        var rho = parseFloat(v.rho);
        var extra = rho * 9.8 * v.d / 1000;
        var atm = 1 + extra / 101.325;
        var bladder = 100 / atm;
        return {
          atm: atm, bladder: bladder, d: v.d,
          rows: [["الضغط الكلي", num(atm, atm < 10 ? 1 : 0) + " ضغط جوي"],
                 ["زيادة الضغط عن السطح", num(extra, 0) + " كيلوباسكال"],
                 ["حجم كيس العوم", num(bladder, 0) + "% من حجمه عند السطح"]],
          verdict: v.d > 200 ? "كل 10 م بتزود ضغطًا إضافيًا مقداره ضغط جوي تقريبًا، فكيس العوم بيتقلّص، والكائنات بتحتاج مثانة غازية أو هيكل يدعمها."
            : "الضغط قريب من ضغط السطح، والأثر على كيس العوم محدود.",
          cls: v.d > 200 ? "warn" : ""
        };
      },
      draw: function (v, o) {
        var top = 24, span = 144, y = top + (Math.min(v.d, 1000) / 1000) * span;
        var br = Math.max(3.5, 20 / Math.sqrt(o.atm));
        return svg(
          '<rect x="0" y="0" width="320" height="190" fill="var(--card)"/>' +
          '<rect x="35" y="' + top + '" width="185" height="' + span + '" rx="8" fill="var(--acc)" opacity=".18" stroke="var(--rule)"/>' +
          '<line x1="35" y1="' + y + '" x2="220" y2="' + y + '" stroke="var(--acc)" stroke-width="2" stroke-dasharray="5 4"/>' +
          '<ellipse cx="120" cy="' + y + '" rx="30" ry="15" fill="var(--acc)"/>' +
          '<circle cx="118" cy="' + (y - 2) + '" r="' + br.toFixed(1) + '" fill="var(--card)" stroke="var(--acc-ink)" stroke-width="2"/>' +
          '<path d="M150 ' + y + ' l14 -8 v16 z" fill="var(--acc)"/>' +
          txt(268, y + 4, num(o.atm, o.atm < 10 ? 1 : 0) + " ضغط جوي", { fill: "var(--ink)" }) +
          txt(160, 184, "العمق " + num(v.d, 0) + " م · كثافة " + num(parseFloat(v.rho), 0) + " كجم/م³"));
      },
      record: function (v, o) { return "عمق " + num(v.d, 0) + " م في " + (v.rho === "1025" ? "ماء بحر" : "ماء بحيرة") + " ← " + o.rows[0][1]; }
    },
    {
      id: "escape",
      title: "سرعة الإفلات: مين يحتفظ بغلافه؟",
      lesson: "1-2",
      lessonTitle: "مكونات وطبقات الغلاف الجوي",
      desc: "السرعة الفعالة للجزيء بتعتمد على كتلته وعلى درجة الحرارة. قرّبها من سرعة الإفلات وشوف الغاز بيفلت ولا لأ.",
      inputs: [
        { k: "gas", label: "الغاز", type: "select", val: "28", options: [["2", "هيدروجين H₂ (كتلة 2)"], ["4", "هيليوم He (كتلة 4)"], ["28", "نيتروجين N₂ (كتلة 28)"], ["32", "أكسجين O₂ (كتلة 32)"], ["44", "ثاني أكسيد كربون CO₂ (كتلة 44)"]] },
        { k: "T", label: "درجة حرارة الغلاف العلوي", min: 100, max: 1500, step: 25, val: 1000, unit: "كلفن", d: 0 }
      ],
      compute: function (v) {
        var M = parseFloat(v.gas) / 1000;
        var vrms = Math.sqrt(3 * 8.314 * v.T / M);
        var vesc = 11200;
        var ratio = vrms / vesc;
        var escapes = ratio > 0.17;
        return {
          vrms: vrms, ratio: ratio, escapes: escapes,
          rows: [["السرعة الفعالة Vrms", num(vrms, 0) + " م/ث"],
                 ["سرعة إفلات الأرض", "11,200 م/ث"],
                 ["النسبة Vrms ÷ الإفلات", num(ratio * 100, 0) + "%"]],
          verdict: escapes ? "السرعة الفعالة قريبة من سرعة الإفلات، فالغاز ده بيقدر يفلت من الغلاف الجوي مع الوقت."
            : "السرعة الفعالة أقل بكتير من سرعة الإفلات، فالأرض بتحتفظ بالغاز ده في غلافها.",
          cls: escapes ? "warn" : ""
        };
      },
      draw: function (v, o) {
        var n = o.escapes ? 9 : 2, dots = "", i;
        for (i = 0; i < n; i++) {
          var dx = 130 + (i * 23) % 70, dy = 120 - i * 11;
          dots += '<circle cx="' + dx + '" cy="' + dy + '" r="3" fill="' + (o.escapes ? "var(--bad)" : "var(--acc)") + '"/>';
        }
        return svg(
          '<rect x="0" y="0" width="320" height="190" fill="var(--card)"/>' +
          '<circle cx="160" cy="140" r="62" fill="var(--acc)" opacity=".25"/>' +
          '<circle cx="160" cy="140" r="40" fill="var(--acc)" opacity=".45"/>' +
          txt(160, 145, "الأرض", { fill: "var(--ink)", size: 12 }) +
          dots +
          txt(160, 20, "السرعة الفعالة " + num(o.vrms, 0) + " م/ث", { fill: "var(--ink)" }) +
          txt(160, 182, "سرعة الإفلات من الأرض 11,200 م/ث · النسبة " + num(o.ratio * 100, 0) + "%"));
      },
      record: function (v, o) { return "غاز كتلته " + v.gas + " عند " + num(v.T, 0) + " كلفن ← السرعة الفعالة " + num(o.vrms, 0) + " م/ث"; }
    },
    {
      id: "heat",
      title: "الحرارة النوعية: ماء ولا رمل؟",
      lesson: "3-1",
      lessonTitle: "الخواص الفيزيائية للماء",
      desc: "نفس كمية الحرارة على كتلتين متساويتين من الماء والرمل: مين ترتفع حرارته أسرع؟ (Q = الكتلة × الحرارة النوعية × فرق الحرارة)",
      inputs: [
        { k: "Q", label: "كمية الحرارة المضافة", min: 500, max: 20000, step: 500, val: 5000, unit: "جول", d: 0 },
        { k: "m", label: "الكتلة", min: 100, max: 1000, step: 50, val: 500, unit: "جم", d: 0 },
        { k: "mat", label: "المادة", type: "select", val: "4.18", options: [["4.18", "ماء (حرارة نوعية عالية)"], ["0.8", "رمل (حرارة نوعية أقل)"]] }
      ],
      compute: function (v) {
        var c = parseFloat(v.mat);
        var dT = v.Q / (v.m * c);
        var final = 25 + dT;
        var isWater = c > 2;
        return {
          dT: dT, isWater: isWater,
          rows: [["فرق الحرارة ΔT", num(dT, 1) + " °م"],
                 ["درجة الحرارة النهائية", num(final, 1) + " °م · بداية من 25 °م"],
                 ["الحرارة النوعية", num(c, 2) + " جول/جم·°م"]],
          verdict: isWater ? "الماء حرارته النوعية عالية، فبيرتفع في حرارته ببطء وبيبرد ببطء، وده اللي بيخلي حرارة السواحل أهدى من اليابسة."
            : "الرمل حرارته النوعية أقل، فبيتسخن أسرع من الماء بنفس كمية الحرارة، وده سبب نسيم البحر في الصيف.",
          cls: ""
        };
      },
      draw: function (v, o) {
        var h = 12 + Math.min(104, (o.dT / 40) * 104);
        var top = 42, bottom = 166;
        return svg(
          '<rect x="0" y="0" width="320" height="190" fill="var(--card)"/>' +
          '<rect x="70" y="' + top + '" width="110" height="' + (bottom - top) + '" rx="10" fill="var(--acc-soft)" stroke="var(--rule)" stroke-width="2"/>' +
          '<rect x="72" y="' + (bottom - h) + '" width="106" height="' + h + '" rx="8" fill="var(--acc)" opacity=".35"/>' +
          '<rect x="215" y="26" width="16" height="140" rx="8" fill="var(--card)" stroke="var(--rule)" stroke-width="2"/>' +
          '<rect x="219" y="' + (160 - h) + '" width="8" height="' + h + '" rx="4" fill="var(--bad)"/>' +
          '<circle cx="223" cy="166" r="11" fill="var(--bad)"/>' +
          txt(125, 182, o.isWater ? "ماء" : "رمل", { fill: "var(--ink)" }) +
          txt(258, 100, "ΔT " + num(o.dT, 1) + "°م", { fill: "var(--ink)" }));
      },
      record: function (v, o) { return (v.mat === "4.18" ? "ماء" : "رمل") + " · " + num(v.Q, 0) + " جول على " + num(v.m, 0) + " جم ← ΔT " + num(o.dT, 1) + "°م"; }
    }
  ];

  /* ---------- دفتر التجارب ---------- */
  function readNB() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{"entries":[]}'); } catch (e) { return { entries: [] }; }
  }
  function writeNB(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  function stamp(d) {
    var p = function (x) { return (x < 10 ? "0" : "") + x; };
    return p(d.getDate()) + "/" + p(d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  var state = {};
  stations.forEach(function (s) {
    state[s.id] = {};
    s.inputs.forEach(function (i) { state[s.id][i.k] = i.val; });
  });

  function renderNotebook() {
    var nb = document.getElementById("lab-notebook");
    if (!nb) return;
    var d = readNB();
    if (!d.entries.length) {
      nb.innerHTML = '<p class="nb-empty">دفتر التجارب فاضي. غيّر متغير في أي محطة واضغط «سجّل المحاولة» عشان تتحفظ.</p>';
    } else {
      var rows = d.entries.slice().reverse().map(function (e, idx) {
        var n = d.entries.length - idx;
        return '<tr><td class="n">' + n + '</td><td>' + esc(e.title) + '</td><td>' + esc(e.rec) + '</td><td class="n">' + esc(e.time) + '</td></tr>';
      }).join("");
      nb.innerHTML = '<table class="nb-table"><thead><tr><th>#</th><th>المحطة</th><th>القياس</th><th>الوقت</th></tr></thead><tbody>' + rows + '</tbody></table>';
    }
    var cnt = document.getElementById("nb-count");
    if (cnt) cnt.textContent = d.entries.length + " تجربة محفوظة";
  }

  /* ---------- بناء الصفحة ---------- */
  var html = "";
  stations.forEach(function (s) {
    html += '<section class="station" id="st-' + s.id + '">' +
      '<div class="st-head"><h2>' + esc(s.title) + '</h2>' +
      '<a class="st-link" href="lesson-' + esc(s.lesson) + '.html">درس ' + esc(s.lesson) + ' · ' + esc(s.lessonTitle) + ' ›</a></div>' +
      '<p class="st-desc">' + esc(s.desc) + '</p>' +
      '<div class="st-body"><div class="st-fig" id="fig-' + s.id + '"></div><div>' +
      '<div class="st-ctl">';
    s.inputs.forEach(function (i) {
      html += '<div class="ctl"><label for="in-' + s.id + '-' + i.k + '">' + esc(i.label) +
        '<b id="val-' + s.id + '-' + i.k + '"></b></label>';
      if (i.type === "select") {
        html += '<select id="in-' + s.id + '-' + i.k + '">' + i.options.map(function (o) {
          return '<option value="' + esc(o[0]) + '"' + (o[0] === i.val ? " selected" : "") + '>' + esc(o[1]) + '</option>';
        }).join("") + '</select>';
      } else {
        html += '<input type="range" id="in-' + s.id + '-' + i.k + '" min="' + i.min + '" max="' + i.max + '" step="' + i.step + '" value="' + i.val + '">';
      }
      html += '</div>';
    });
    html += '</div><div class="readouts" id="ro-' + s.id + '"></div>' +
      '<div class="verdict" id="vd-' + s.id + '"></div>' +
      '<div class="st-actions"><button class="btn btn-primary" type="button" data-save="' + s.id + '">سجّل المحاولة</button>' +
      '<button class="btn btn-ghost" type="button" data-reset="' + s.id + '">إعادة الضبط</button></div>' +
      '</div></div></section>';
  });
  host.innerHTML = html;

  function update(s) {
    var v = state[s.id], o = s.compute(v);
    s.inputs.forEach(function (i) {
      var b = document.getElementById("val-" + s.id + "-" + i.k);
      if (!b) return;
      if (i.type === "select") {
        var pick = i.options.filter(function (x) { return x[0] === String(v[i.k]); })[0] || ["", ""];
        b.textContent = pick[1].split(" ")[0];
      } else {
        b.textContent = num(v[i.k], i.d == null ? 0 : i.d) + " " + i.unit;
      }
    });
    var fig = document.getElementById("fig-" + s.id);
    if (fig) fig.innerHTML = s.draw(v, o);
    var ro = document.getElementById("ro-" + s.id);
    if (ro) ro.innerHTML = o.rows.map(function (r) {
      return '<div class="ro"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
    }).join("");
    var vd = document.getElementById("vd-" + s.id);
    if (vd) { vd.textContent = o.verdict; vd.className = "verdict " + (o.cls || ""); }
    s._o = o;
  }

  stations.forEach(function (s) {
    s.inputs.forEach(function (i) {
      var el = document.getElementById("in-" + s.id + "-" + i.k);
      if (!el) return;
      el.addEventListener("input", function () { state[s.id][i.k] = el.value; update(s); });
      el.addEventListener("change", function () { state[s.id][i.k] = el.value; update(s); });
    });
    update(s);
  });

  host.addEventListener("click", function (e) {
    var save = e.target.getAttribute && e.target.getAttribute("data-save");
    var reset = e.target.getAttribute && e.target.getAttribute("data-reset");
    if (save) {
      var s = stations.filter(function (x) { return x.id === save; })[0];
      if (!s) return;
      var nb = readNB();
      nb.entries.push({
        station: s.id, title: s.title, rec: s.record(state[s.id], s._o),
        time: stamp(new Date()), at: Date.now()
      });
      if (nb.entries.length > 200) nb.entries = nb.entries.slice(-200);
      writeNB(nb); renderNotebook();
    }
    if (reset) {
      var st = stations.filter(function (x) { return x.id === reset; })[0];
      if (!st) return;
      st.inputs.forEach(function (i) {
        state[st.id][i.k] = i.val;
        var el = document.getElementById("in-" + st.id + "-" + i.k);
        if (el) el.value = i.val;
      });
      update(st);
    }
  });

  var clr = document.getElementById("nb-clear");
  if (clr) clr.addEventListener("click", function () {
    if (!confirm("مسح كل تجارب دفتر المعمل؟")) return;
    writeNB({ entries: [] }); renderNotebook();
  });
  var exp = document.getElementById("nb-export");
  if (exp) exp.addEventListener("click", function () {
    var d = readNB();
    var lines = ["المحطة,القياس,الوقت"];
    d.entries.forEach(function (e) { lines.push('"' + e.title + '","' + e.rec + '","' + e.time + '"'); });
    var blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "lab-notebook.csv";
    document.body.appendChild(a); a.click(); a.remove();
  });

  renderNotebook();
})();
