/* ==========================================================================
   math-t1 — lesson.js
   يرسم صفحة الدرس من ملف JSON (بيانات)، ويشغّل الأدوات المركّبة.
   ========================================================================== */
(function () {
  "use strict";

  var MT = window.MT;
  var ui = MT.ui;
  var store = MT.store;
  var ar = ui.ar;

  var ICON = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.87l10-6.5a1 1 0 0 0 0-1.74l-10-6.5A1 1 0 0 0 8 5.5Z"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>',
    tip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V15h8v-1.5A6 6 0 0 0 12 3Z"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 4 2.5 20h19L12 4Z"/><path d="M12 10v4M12 17h.01"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 5v14a2 2 0 0 0 2 2h14V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2Z"/><path d="M8 7h8M8 11h8"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7v-1.6a3.4 3.4 0 0 0 0-3.8V8.5Z"/></svg>'
  };

  function h(html) {
    var t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  /* ---------------- الكتل ---------------- */
  function blockShell(b, secId, n) {
    var el = document.createElement("div");
    el.className = "blk";
    el.id = secId + "-b" + n;
    el.setAttribute("data-block", b.type || "para");
    el.setAttribute("data-anchor", secId + "-b" + n);
    if (b.narr) {
      el.classList.add("is-narratable");
      el.setAttribute("data-narr", b.narr);
    }
    return el;
  }

  function listenBtn(seg) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "listen-btn";
    b.setAttribute("data-play-seg", seg);
    b.setAttribute("aria-label", "استمع للفقرة");
    b.title = "استمع للفقرة";
    b.innerHTML = ICON.play;
    return b;
  }

  function renderSteps(steps, key, lessonId) {
    var wrap = document.createElement("div");
    wrap.className = "steps";
    wrap.setAttribute("data-steps", key);
    var ol = document.createElement("ol");
    steps.forEach(function (s, i) {
      var li = document.createElement("li");
      li.className = "step";
      li.setAttribute("data-step", i + 1);
      li.innerHTML =
        '<span class="step-num">' + ar(i + 1) + "</span>" +
        '<div class="step-body"><span class="math">' + (s.math || "") + "</span>" +
        (s.note ? '<span class="step-note">' + s.note + "</span>" : "") +
        "</div>";
      ol.appendChild(li);
    });
    wrap.appendChild(ol);
    var actions = document.createElement("div");
    actions.className = "steps-actions";
    actions.innerHTML =
      '<button type="button" class="btn btn-sm" data-next-step>الخطوة اللي بعدها</button>' +
      '<button type="button" class="btn btn-sm btn-ghost" data-all-steps>اعرض كل الخطوات</button>' +
      '<span class="steps-count">٠ من ' + ar(steps.length) + "</span>";
    wrap.appendChild(actions);

    var shown = 0;
    var saved = store.getStep(lessonId, key);
    var items = ol.querySelectorAll(".step");
    var countEl = actions.querySelector(".steps-count");
    var nextBtn = actions.querySelector("[data-next-step]");

    function show(upTo) {
      shown = Math.min(items.length, upTo);
      items.forEach(function (li, i) {
        li.classList.toggle("is-shown", i < shown);
      });
      countEl.textContent = ar(shown) + " من " + ar(items.length);
      if (shown >= items.length) {
        nextBtn.disabled = true;
        nextBtn.textContent = "خلصت الخطوات ✔";
      }
      store.setStep(lessonId, key, shown);
    }
    nextBtn.addEventListener("click", function () { show(shown + 1); });
    actions.querySelector("[data-all-steps]").addEventListener("click", function () { show(items.length); });
    show(saved > 0 ? saved : 1);
    return wrap;
  }

  function renderBlock(b, secId, n, ctx) {
    var el = blockShell(b, secId, n);
    var type = b.type || "para";

    if (type === "para" || type === "html") {
      el.innerHTML = b.html || "";
      if (b.narr) el.appendChild(listenBtn(b.narr));
      return el;
    }

    if (type === "math") {
      el.className = "blk";
      el.innerHTML = '<div class="math-block ' + (b.rtl ? "rtl" : "ltr") + '">' + b.html + "</div>" +
        (b.caption ? '<p class="tiny muted mb-0">' + b.caption + "</p>" : "");
      return el;
    }

    if (type === "callout") {
      var variant = b.variant || "note";
      var icons = { note: ICON.note, tip: ICON.tip, warn: ICON.warn, book: ICON.book, history: ICON.history };
      el.className = "callout callout-" + variant;
      el.setAttribute("data-block", "callout");
      el.innerHTML =
        "<h4><span class=\"co-icon\">" + (icons[variant] || ICON.note) + "</span>" + (b.title || "") + "</h4>" +
        "<div>" + (b.html || "") + "</div>";
      if (b.narr) {
        el.classList.add("is-narratable");
        el.setAttribute("data-narr", b.narr);
        el.appendChild(listenBtn(b.narr));
      }
      return el;
    }

    if (type === "example") {
      el.className = "example";
      el.setAttribute("data-block", "example");
      if (b.narr) {
        el.classList.add("is-narratable");
        el.setAttribute("data-narr", b.narr);
      }
      var head = '<div class="example-head"><span class="ex-badge">' + (b.badge || "مثال " + ar(b.no)) + "</span>" +
        "<h4>" + (b.title || "") + "</h4>" +
        (b.source ? '<span class="chip chip-soon">' + b.source + "</span>" : "") +
        "</div>";
      var body = '<div class="example-body">' + (b.html || "") + "</div>";
      el.innerHTML = head + body;
      var bodyEl = el.querySelector(".example-body");
      if (b.steps && b.steps.length) {
        bodyEl.appendChild(renderSteps(b.steps, "ex-" + (b.no || n), ctx.lessonId));
      }
      if (b.answer) {
        var ans = document.createElement("div");
        ans.className = "answer-box";
        ans.innerHTML = "<strong>الإجابة:</strong> <span class=\"math\">" + b.answer + "</span>";
        bodyEl.appendChild(ans);
      }
      if (b.narr) el.querySelector(".example-head").appendChild(listenBtn(b.narr));
      return el;
    }

    if (type === "figure") {
      el.className = "figure";
      el.setAttribute("data-block", "figure");
      el.innerHTML =
        '<img src="' + b.src + '" alt="' + (b.alt || "") + '" loading="lazy" width="' + (b.w || "") + '" height="' + (b.h || "") + '">' +
        (b.caption ? "<figcaption>" + b.caption + (b.source ? '<span class="fig-src">' + b.source + "</span>" : "") + "</figcaption>" : "");
      return el;
    }

    if (type === "figpanel") {
      el.className = "fig-panel";
      el.setAttribute("data-block", "figpanel");
      el.innerHTML =
        '<div class="fig-head"><h4>' + (b.title || "") + "</h4>" +
        (b.hint ? '<span class="chip chip-primary">' + b.hint + "</span>" : "") + "</div>" +
        '<div class="fig-stage" data-fig="' + b.fig + '"></div>' +
        '<div class="fig-controls-slot"></div>' +
        '<div class="fig-readout-slot"></div>';
      el.querySelector(".fig-controls-slot").className = "fig-controls-wrap";
      return el;
    }

    if (type === "table") {
      el.setAttribute("data-block", "table");
      var head = "<tr>" + (b.head || []).map(function (c) { return "<th>" + c + "</th>"; }).join("") + "</tr>";
      var rows = (b.rows || []).map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td" + (/class=/.test(c) ? "" : "") + ">" + c + "</td>"; }).join("") + "</tr>";
      }).join("");
      el.innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead>' + head + "</thead><tbody>" + rows + "</tbody></table></div>" +
        (b.caption ? '<p class="tiny muted mb-0">' + b.caption + "</p>" : "");
      return el;
    }

    if (type === "activity") {
      el.className = "activity";
      el.setAttribute("data-block", "activity");
      el.innerHTML = "<h4>" + (b.title || "جرّب بنفسك") + "</h4><ol>" +
        (b.items || []).map(function (it) { return "<li>" + it + "</li>"; }).join("") + "</ol>" +
        (b.note ? '<p class="tiny muted mb-0">' + b.note + "</p>" : "");
      return el;
    }

    if (type === "list") {
      el.setAttribute("data-block", "list");
      el.innerHTML = (b.title ? "<h4>" + b.title + "</h4>" : "") +
        "<ol>" + (b.items || []).map(function (it) { return "<li>" + it + "</li>"; }).join("") + "</ol>";
      return el;
    }

    if (type === "terms") {
      el.setAttribute("data-block", "terms");
      var items = b.items || [];
      el.innerHTML = "<h4>مصطلحات الدرس</h4>" + '<div class="terms-grid">' + items.map(function (t, i) {
        return '<div class="term">' +
          '<div class="term-ar">' + t.ar + "</div>" +
          '<div class="term-en">' + t.en + '<button type="button" class="speak-btn" data-speak="' + (t.en || "") + '" data-lang="en-US" aria-label="نطق المصطلح بالإنجليزية">' + ICON.speaker + "</button></div>" +
          '<div class="term-def">' + (t.def || "") + "</div>" +
          "</div>";
      }).join("") + "</div>";
      return el;
    }

    if (type === "mount") {
      el.setAttribute("data-block", "mount");
      el.setAttribute("data-mount", b.mount);
      if (b.mode) el.setAttribute("data-mode", b.mode);
      if (b.count) el.setAttribute("data-count", b.count);
      if (b.title) el.setAttribute("data-title", b.title);
      el.innerHTML = '<p class="muted small">جارٍ التحميل…</p>';
      return el;
    }

    el.innerHTML = b.html || "";
    return el;
  }

  /* ---------------- الأقسام ---------------- */
  function renderSection(sec, index, ctx) {
    var wrap = document.createElement("section");
    wrap.className = "sec";
    wrap.id = sec.id;
    var head = document.createElement("div");
    head.className = "sec-head";
    head.innerHTML = '<span class="sec-num">' + ar(index + 1) + "</span><h2>" + sec.title + '</h2><span class="sec-line"></span>';
    wrap.appendChild(head);
    var blocks = document.createElement("div");
    blocks.className = "blocks";
    (sec.blocks || []).forEach(function (b, i) {
      blocks.appendChild(renderBlock(b, sec.id, i + 1, ctx));
    });
    wrap.appendChild(blocks);
    return wrap;
  }

  /* ---------------- تشغيل الأدوات ---------------- */
  /* كل أداة بتشتغل معزولة: لو واحدة وقعت، الباقي بيكمل والدرس مايتلغيش */
  function guard(host, label, fn) {
    try {
      fn();
    } catch (e) {
      console.warn("MT tool failed: " + label, e);
      if (host && host.setAttribute) {
        host.innerHTML = '<p class="muted small">تعذّر تحميل الأداة دي. جرّب تحديث الصفحة.</p>';
      }
    }
  }

  function mountTools(root, ctx) {
    /* الرسومات */
    root.querySelectorAll("[data-fig]").forEach(function (stage) {
      guard(stage, "fig:" + stage.getAttribute("data-fig"), function () {
        var panel = stage.closest(".fig-panel");
        MT.figs.mount(stage, stage.getAttribute("data-fig"), {
          controls: panel ? panel.querySelector(".fig-controls-wrap") : null,
          readout: panel ? panel.querySelector(".fig-readout-slot") : null
        });
      });
    });

    /* الاختبارات */
    root.querySelectorAll('[data-mount="quiz"]').forEach(function (host) {
      guard(host, "quiz", function () {
        MT.quiz.mount(host, {
          bank: ctx.bank,
          lessonId: ctx.lessonId,
          mode: host.getAttribute("data-mode") || "quick",
          count: parseInt(host.getAttribute("data-count") || "10", 10),
          title: host.getAttribute("data-title") || ""
        });
      });
    });

    /* البطاقات */
    root.querySelectorAll('[data-mount="flashcards"]').forEach(function (host) {
      guard(host, "flashcards", function () {
        MT.flashcards.mount(host, { cards: ctx.laws.cards || [], lessonId: ctx.lessonId });
      });
    });

    /* كارت القوانين */
    root.querySelectorAll('[data-mount="lawsheet"]').forEach(function (host) {
      guard(host, "lawsheet", function () {
        host.innerHTML = MT.flashcards.sheet(ctx.laws, ctx.lesson);
      });
    });

    /* الآلات الحاسبة */
    root.querySelectorAll('[data-mount="calc-quadratic"]').forEach(function (host) {
      guard(host, "calc-quadratic", function () { MT.calc.quadratic(host); });
    });
    root.querySelectorAll('[data-mount="calc-trig"]').forEach(function (host) {
      guard(host, "calc-trig", function () { MT.calc.trig(host); });
    });

    /* لوحة التقدم */
    root.querySelectorAll('[data-mount="progress"]').forEach(function (host) {
      guard(host, "progress", function () {
        MT.progress.panel(host, ctx.lessonId, ctx.lesson, ctx.bank, ctx.laws);
      });
    });
  }

  /* ---------------- الرسم الكامل ---------------- */
  function render(data) {
    var L = data.lesson;
    var ctx = {
      lessonId: L.id,
      lesson: L,
      bank: data.bank,
      laws: data.laws,
      terms: data.terms
    };
    document.body.setAttribute("data-lesson", L.id);
    document.title = L.title + " — رياضيات أولى ثانوي";

    var shell = document.getElementById("lesson-root");
    shell.innerHTML = "";

    var toc = document.createElement("aside");
    toc.className = "lesson-toc no-print";
    toc.innerHTML = '<h2>محتويات الدرس</h2><ol></ol>' +
      '<div class="toc-tools">' +
      '<button type="button" class="btn btn-sm btn-ghost" data-action="focus">وضع التركيز</button>' +
      '<button type="button" class="btn btn-sm btn-ghost" data-action="print">طباعة كارت القوانين</button>' +
      '<a class="btn btn-sm btn-ghost" href="solve.html?lesson=' + L.id + '">مساحة الحل</a>' +
      "</div>";
    var tocOl = toc.querySelector("ol");

    var main = document.createElement("main");
    main.className = "lesson-main";

    /* الغلاف */
    var hero = document.createElement("header");
    hero.className = "lesson-hero";
    hero.innerHTML =
      '<div class="crumb"><a href="library.html">الفهرس</a><span>›</span>' +
      "<span>الوحدة " + ar(L.unit) + ": " + L.unitTitle + "</span><span>›</span>" +
      "<span>الدرس " + L.id + "</span></div>" +
      "<h1>" + L.title + "</h1>" +
      '<div class="title-en">' + (L.titleEn || "") + "</div>" +
      '<div class="hero-meta">' +
      '<span class="chip chip-primary">الصف الأول الثانوي</span>' +
      '<span class="chip">الفصل الدراسي الأول</span>' +
      '<span class="chip">صفحات الكتاب ' + (L.bookPages || "") + "</span>" +
      '<span class="chip chip-accent">' + ar(L.minutes || 25) + " دقيقة</span>" +
      "</div>" +
      '<div class="objectives"><h3>هنتعلم إيه؟</h3><ul>' +
      (L.objectives || []).map(function (o) { return "<li>" + o + "</li>"; }).join("") +
      "</ul></div>" +
      '<div class="hero-progress">' +
      '<span class="hp-pct" data-progress-pct>٠٪</span>' +
      '<div class="bar"><i data-progress-bar></i></div>' +
      '<span class="hp-label" data-progress-label>لسه ما بدأتش</span>' +
      "</div>";
    main.appendChild(hero);

    /* الأقسام */
    (L.sections || []).forEach(function (sec, i) {
      main.appendChild(renderSection(sec, i, ctx));
      var li = document.createElement("li");
      li.innerHTML = '<a href="#' + sec.id + '">' + sec.title + "</a>";
      tocOl.appendChild(li);
    });

    shell.appendChild(toc);
    shell.appendChild(main);

    /* المشغل السفلي */
    var dock = document.createElement("div");
    dock.className = "player-dock";
    dock.id = "player-dock";
    dock.innerHTML =
      '<div class="dock-inner">' +
      '<div class="dock-main-row">' +
      '<button type="button" class="dock-btn main" data-dock="play" aria-label="تشغيل">' + ICON.play + "</button>" +
      '<button type="button" class="dock-btn" data-dock="prev" aria-label="المقطع السابق">' +
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h2v14H7zM20 5.6v12.8a1 1 0 0 1-1.55.83l-8.1-6.4a1 1 0 0 1 0-1.66l8.1-6.4A1 1 0 0 1 20 5.6Z"/></svg></button>' +
      '<button type="button" class="dock-btn" data-dock="next" aria-label="المقطع التالي">' +
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15 5h2v14h-2zM4 5.6v12.8a1 1 0 0 0 1.55.83l8.1-6.4a1 1 0 0 0 0-1.66l-8.1-6.4A1 1 0 0 0 4 5.6Z"/></svg></button>' +
      "</div>" +
      '<div class="dock-meta"><span class="dock-title">—</span>' +
      '<span class="dock-sub"></span>' +
      '<div class="dock-seek" role="slider" aria-label="موضع التشغيل" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>' +
      "</div>" +
      '<div class="dock-side"><span class="dock-time">--:--</span>' +
      '<button type="button" class="dock-speed" data-dock="speed">١×</button>' +
      '<button type="button" class="dock-btn" data-dock="close" aria-label="إخفاء المشغل">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
      "</div></div>";
    document.body.appendChild(dock);

    /* عناصر الصوت: واحد لكل مقطع */
    var audioWrap = document.createElement("div");
    audioWrap.hidden = true;
    audioWrap.id = "narr-audio";
    (L.narration || []).forEach(function (s) {
      var a = document.createElement("audio");
      a.setAttribute("data-seg", s.n);
      a.setAttribute("data-dur", s.dur == null ? "" : s.dur);
      a.preload = "none";
      a.src = s.audio;
      audioWrap.appendChild(a);
    });
    document.body.appendChild(audioWrap);

    /* تشغيل الأدوات */
    mountTools(document, ctx);

    /* المشغل */
    MT.player.init({
      lessonId: L.id,
      segments: (L.narration || []).map(function (s) {
        return { n: s.n, title: s.title, audio: s.audio };
      }),
      dock: dock
    });

    /* استعادة التظليل للمقاطع المكتملة */
    (L.narration || []).forEach(function (s) {
      if (store.segDone(L.id, s.n)) {
        document.querySelectorAll('[data-narr="' + s.n + '"]').forEach(function (el) {
          el.classList.add("is-done");
        });
      }
    });

    /* فهرس الأقسام + تتبع التمرير */
    var links = toc.querySelectorAll("a");
    var sections = main.querySelectorAll(".sec");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          links.forEach(function (a) {
            a.classList.toggle("is-active", a.getAttribute("href") === "#" + en.target.id);
          });
        });
      }, { rootMargin: "-72px 0px -70% 0px" });
      sections.forEach(function (s) { io.observe(s); });
    }

    toc.querySelector('[data-action="focus"]').addEventListener("click", function () {
      MT.focus.toggle();
    });
    toc.querySelector('[data-action="print"]').addEventListener("click", function () {
      MT.printCard(L.id);
    });

    document.dispatchEvent(new CustomEvent("mt:lessonready", { detail: { lesson: L.id } }));
  }

  MT.lesson = { render: render };
})();
