/* ==========================================================================
   math-t1 — app.js
   الوظائف المشتركة: تحميل البيانات، المظهر (نهاري/ليلي)، البحث، وضع التركيز
   ومؤقت ٢٥ دقيقة، حساب التقدم، الطباعة، وتشغيل صفحات: الدرس / الفهرس / البداية.
   ========================================================================== */
(function () {
  "use strict";

  var MT = window.MT;
  var ui = MT.ui;
  var store = MT.store;
  var ar = ui.ar;

  var ICON = {
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/></svg>',
    focus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>'
  };

  /* ====================== تحميل البيانات ====================== */
  var cache = {};
  function loadData(name) {
    if (cache[name]) return Promise.resolve(cache[name]);
    return fetch("data/" + name + ".json", { cache: "no-cache" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        cache[name] = data;
        return data;
      })
      .catch(function () {
        var emb = window.MT_EMBED || {};
        if (emb[name]) {
          cache[name] = emb[name];
          return emb[name];
        }
        throw new Error("تعذّر تحميل data/" + name + ".json");
      });
  }
  MT.data = { load: loadData };

  /* ====================== المظهر ====================== */
  function applyTheme(theme, save) {
    document.documentElement.setAttribute("data-theme", theme);
    if (save) store.theme(theme);
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      var dark = theme === "dark";
      b.setAttribute("aria-pressed", dark ? "true" : "false");
      b.setAttribute("aria-label", dark ? "الوضع النهاري" : "الوضع الليلي");
      b.title = dark ? "الوضع النهاري" : "الوضع الليلي";
      b.innerHTML = dark ? ICON.sun : ICON.moon;
    });
  }

  function initTheme() {
    var saved = store.theme();
    var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved || (prefersDark ? "dark" : "light"), false);
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      b.addEventListener("click", function () {
        var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        applyTheme(next, true);
      });
    });
  }

  /* ====================== وضع التركيز + مؤقت ====================== */
  var POM = { total: 25 * 60, left: 25 * 60, running: false, timer: null };

  function chime() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = 680;
      g.gain.value = 0.06;
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      setTimeout(function () {
        o.frequency.value = 880;
      }, 380);
      setTimeout(function () {
        try { o.stop(); ctx.close(); } catch (e) {}
      }, 900);
    } catch (e) {}
  }

  function buildTimer() {
    if (document.getElementById("focus-timer")) return;
    var el = document.createElement("div");
    el.className = "focus-timer";
    el.id = "focus-timer";
    el.hidden = true;
    el.innerHTML =
      '<span class="ft-time" data-ft-time>٢٥:٠٠</span>' +
      '<button type="button" class="btn btn-sm" data-ft="toggle">ابدأ</button>' +
      '<button type="button" class="btn btn-sm btn-ghost" data-ft="reset" aria-label="تصفير المؤقت">تصفير</button>';
    document.body.appendChild(el);

    el.querySelector('[data-ft="toggle"]').addEventListener("click", function () {
      POM.running = !POM.running;
      this.textContent = POM.running ? "إيقاف" : "ابدأ";
      if (POM.running) {
        clearInterval(POM.timer);
        POM.timer = setInterval(function () {
          POM.left -= 1;
          paintTimer();
          if (POM.left <= 0) {
            clearInterval(POM.timer);
            POM.running = false;
            el.classList.add("is-done");
            el.querySelector('[data-ft="toggle"]').textContent = "ابدأ";
            ui.toast("خلصت ٢٥ دقيقة تركيز — خد بريك ٥ دقايق ☕", 5000);
            chime();
          }
        }, 1000);
      } else {
        clearInterval(POM.timer);
      }
    });
    el.querySelector('[data-ft="reset"]').addEventListener("click", function () {
      clearInterval(POM.timer);
      POM.running = false;
      POM.left = POM.total;
      el.classList.remove("is-done");
      el.querySelector('[data-ft="toggle"]').textContent = "ابدأ";
      paintTimer();
    });
    paintTimer();
  }

  function paintTimer() {
    var el = document.getElementById("focus-timer");
    if (!el) return;
    var m = Math.floor(Math.max(0, POM.left) / 60);
    var s = Math.max(0, POM.left) % 60;
    el.querySelector("[data-ft-time]").textContent = ar(m < 10 ? "0" + m : m) + ":" + ar(s < 10 ? "0" + s : s);
  }

  var focus = {
    on: false,
    toggle: function () {
      this.on = !this.on;
      document.body.classList.toggle("focus-mode", this.on);
      buildTimer();
      var el = document.getElementById("focus-timer");
      if (el) el.hidden = !this.on;
      document.querySelectorAll("[data-focus-toggle]").forEach(function (b) {
        b.setAttribute("aria-pressed", focus.on ? "true" : "false");
      });
      ui.toast(focus.on ? "وضع التركيز شغال — المؤقت ٢٥ دقيقة" : "قفلنا وضع التركيز", 1800);
      if (focus.on && !POM.running) {
        var t = document.getElementById("focus-timer");
        if (t) t.scrollIntoView({ block: "nearest" });
      }
    }
  };
  MT.focus = focus;

  /* ====================== البحث ====================== */
  var search = {
    index: null,
    init: function () {
      var input = document.getElementById("site-search");
      var box = document.getElementById("search-results");
      if (!input || !box) return;
      loadData("search-index")
        .then(function (idx) {
          search.index = idx;
        })
        .catch(function () {
          search.index = [];
        });

      var run = ui.debounce(function () {
        var q = ui.normalize(input.value);
        if (q.length < 2) {
          box.hidden = true;
          box.innerHTML = "";
          return;
        }
        var terms = q.split(" ").filter(Boolean);
        var hits = (search.index || [])
          .map(function (item) {
            var hay = ui.normalize((item.t || "") + " " + (item.s || "") + " " + (item.x || ""));
            var score = 0;
            for (var i = 0; i < terms.length; i++) {
              var pos = hay.indexOf(terms[i]);
              if (pos === -1) return null;
              score += 1;
              if (ui.normalize(item.t || "").indexOf(terms[i]) > -1) score += 2;
            }
            return { item: item, score: score };
          })
          .filter(Boolean)
          .sort(function (a, b) { return b.score - a.score; })
          .slice(0, 8);

        if (!hits.length) {
          box.innerHTML = '<div class="sr-empty">مفيش نتائج لـ «' + input.value + '». جرّب كلمة تانية زي: مميز، مترافق، قوى.</div>';
          box.hidden = false;
          return;
        }
        box.innerHTML = hits.map(function (hit) {
          var it = hit.item;
          var snip = it.x || "";
          var lower = ui.normalize(snip);
          var first = terms[0] || "";
          var at = lower.indexOf(first);
          if (at > 60) snip = "…" + snip.slice(at - 30, at + 90);
          else snip = snip.slice(0, 120);
          return '<a href="' + it.u + '">' +
            '<span class="sr-title">' + it.t + "</span>" +
            '<span class="sr-meta">' + (it.s ? it.s + " · " : "") + (it.k || "") + "</span>" +
            '<span class="sr-snip">' + snip + "</span></a>";
        }).join("");
        box.hidden = false;
      }, 140);

      input.addEventListener("input", run);
      input.addEventListener("focus", function () { if (input.value.length > 1) run(); });
      input.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape") { box.hidden = true; input.blur(); }
      });
      document.addEventListener("click", function (ev) {
        if (!ev.target.closest(".search")) box.hidden = true;
      });
    }
  };

  /* ====================== حساب التقدم ====================== */
  var progress = {
    compute: function (lessonId, lesson, bank, laws) {
      var segs = (lesson && lesson.narration) || [];
      var segsDone = segs.filter(function (s) { return store.segDone(lessonId, s.n); }).length;
      var qs = (bank && bank.questions) || [];
      var L = store.lesson(lessonId);
      var best = Math.min(L.quiz.best || 0, qs.length || 1);
      var cards = (laws && laws.cards) || [];
      var cardsDone = cards.filter(function (c) { return store.card(lessonId, c.id).reps > 0; }).length;
      var segR = segs.length ? segsDone / segs.length : 0;
      var quizR = qs.length ? best / qs.length : 0;
      var cardR = cards.length ? cardsDone / cards.length : 0;
      var pct = Math.round((segR * 0.4 + quizR * 0.4 + cardR * 0.2) * 100);
      return {
        pct: pct,
        parts: [
          { label: "المقاطع الصوتية", done: segsDone, total: segs.length, ratio: segR },
          { label: "أفضل نتيجة في الاختبار", done: best, total: qs.length, ratio: quizR },
          { label: "بطاقات القوانين", done: cardsDone, total: cards.length, ratio: cardR }
        ]
      };
    },

    hero: function (p) {
      var pctEl = document.querySelector("[data-progress-pct]");
      var barEl = document.querySelector("[data-progress-bar]");
      var labEl = document.querySelector("[data-progress-label]");
      if (pctEl) pctEl.textContent = ar(p.pct) + "٪";
      if (barEl) barEl.style.width = p.pct + "%";
      if (labEl) {
        labEl.textContent = p.pct >= 100 ? "خلصت الدرس ✔" : p.pct >= 60 ? "فاضل شوية وتخلص" : p.pct > 0 ? "ماشي في السليم" : "لسه ما بدأتش";
      }
    },

    panel: function (host, lessonId, lesson, bank, laws) {
      var p = progress.compute(lessonId, lesson, bank, laws);
      host.innerHTML =
        '<div class="progress-panel">' +
        '<div class="pp-head"><h3>تقدمك في الدرس</h3><span class="spacer"></span><span class="pp-pct">' + ar(p.pct) + "٪</span></div>" +
        '<div class="pp-parts">' + p.parts.map(function (part) {
          return '<div class="pp-part"><span>' + part.label + "</span><b>" + ar(part.done) + " / " + ar(part.total) + "</b>" +
            '<div class="bar"><i style="width:' + Math.round(part.ratio * 100) + '%"></i></div></div>';
        }).join("") + "</div>" +
        '<p class="tiny muted mb-0">النسبة = ٤٠٪ سماع المقاطع + ٤٠٪ أفضل نتيجة اختبار + ٢٠٪ مراجعة البطاقات. محفوظة على جهازك.</p>' +
        "</div>";
      progress.hero(p);
    }
  };
  MT.progress = progress;

  /* ====================== الطباعة ====================== */
  MT.printCard = function () {
    var src = document.querySelector('[data-mount="lawsheet"]');
    if (!src) {
      ui.toast("مفيش كارت قوانين في الصفحة دي");
      return;
    }
    var box = document.getElementById("print-card");
    if (!box) {
      box = document.createElement("div");
      box.id = "print-card";
      document.body.appendChild(box);
    }
    box.innerHTML = src.innerHTML;
    document.body.classList.add("print-card");
    var done = function () {
      document.body.classList.remove("print-card");
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    setTimeout(function () {
      window.print();
      setTimeout(done, 800);
    }, 80);
  };

  /* ====================== صفحات ====================== */
  function markNav() {
    var page = document.body.getAttribute("data-page");
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      if (a.getAttribute("data-nav") === page) a.setAttribute("aria-current", "page");
    });
  }

  function wireFocusButtons() {
    document.querySelectorAll("[data-focus-toggle]").forEach(function (b) {
      b.innerHTML = ICON.focus;
      b.addEventListener("click", function () { focus.toggle(); });
    });
  }

  function refreshProgress(ctx) {
    var p = progress.compute(ctx.lessonId, ctx.lesson, ctx.bank, ctx.laws);
    progress.hero(p);
    var host = document.querySelector('[data-mount="progress"]');
    if (host) progress.panel(host, ctx.lessonId, ctx.lesson, ctx.bank, ctx.laws);
  }

  function errorCard(err) {
    return '<div class="card"><h2>تعذّر تحميل بيانات الدرس</h2>' +
      '<p class="muted">' + (err && err.message ? err.message : "") + "</p>" +
      '<p class="small">لو بتفتح الملف مباشرة من الجهاز، شغّل سيرفر محلي بسيط:<br><code dir="ltr">python3 -m http.server</code> ثم افتح <code dir="ltr">http://localhost:8000/</code></p></div>';
  }

  var boot = {
    lesson: function (id) {
      var names = ["lesson-" + id, "bank-" + id, "laws-" + id, "terms-" + id];
      Promise.all(names.map(function (n) { return loadData(n); }))
        .then(function (res) {
          var ctx = { lessonId: id, lesson: res[0], bank: res[1], laws: res[2], terms: res[3] };
          try {
            MT.lesson.render({ lesson: res[0], bank: res[1], laws: res[2], terms: res[3] });
          } catch (err) {
            console.error("MT.lesson.render failed", err);
            var r = document.getElementById("lesson-root");
            if (r && !r.querySelector(".sec")) r.innerHTML = errorCard(err);
          }
          try {
            refreshProgress(ctx);
          } catch (err2) {
            console.error("progress failed", err2);
          }
          ["mt:segend", "mt:quizdone", "mt:cardreviewed"].forEach(function (ev) {
            document.addEventListener(ev, function () {
              try { refreshProgress(ctx); } catch (e) { console.error(e); }
            });
          });
        })
        .catch(function (err) {
          var root = document.getElementById("lesson-root");
          if (root) root.innerHTML = errorCard(err);
        });
    },

    library: function () {
      loadData("book").then(function (book) {
        var root = document.getElementById("library-root");
        var total = 0;
        book.units.forEach(function (u) { total += u.lessons.length; });
        var built = 0;
        book.units.forEach(function (u) { u.lessons.forEach(function (l) { if (l.built) built++; }); });
        var html = "";
        book.units.forEach(function (u) {
          html += '<section class="unit-block"><div class="unit-head">' +
            '<span class="unit-no">' + ar(u.no) + "</span>" +
            "<h2>" + u.title + "</h2>" +
            '<span class="chip">' + ar(u.lessons.length) + " دروس</span>" +
            "</div><div class=\"lesson-grid\">";
          u.lessons.forEach(function (l) {
            var q = l.questions || 0;
            if (l.built) {
              var p = store.lesson(l.id);
              var best = p.quiz && p.quiz.best ? p.quiz.best : 0;
              html += '<a class="lesson-card is-built" href="' + l.file + '">' +
                '<span class="lc-id">' + l.id + "</span>" +
                "<h3>" + l.title + "</h3>" +
                (l.titleEn ? '<span class="lc-en">' + l.titleEn + "</span>" : "") +
                '<span class="lc-foot"><span class="chip chip-primary">' + ar(q) + " سؤال</span>" +
                '<span class="chip chip-ok">مبني</span>' +
                (best ? '<span class="chip">أفضل نتيجة ' + ar(best) + "</span>" : "") +
                "</span></a>";
            } else {
              html += '<div class="lesson-card is-soon" aria-disabled="true">' +
                '<span class="lc-id">' + l.id + "</span>" +
                "<h3>" + l.title + "</h3>" +
                (l.titleEn ? '<span class="lc-en">' + l.titleEn + "</span>" : "") +
                '<span class="lc-foot"><span class="chip chip-soon">قريبًا</span>' +
                '<span class="chip">صفحة ' + ar(l.page) + "</span></span></div>";
            }
          });
          html += "</div></section>";
        });
        root.innerHTML =
          '<div class="lib-summary card card-tab">' +
          '<h1>' + book.subject + " — " + book.grade + "</h1>" +
          '<p class="lead mb-0">' + book.term + " · " + ar(total) + " درس في " + ar(book.units.length) + " وحدات · المبني الآن: " + ar(built) + " درس</p>" +
          "</div>" + html;
      }).catch(function (err) {
        document.getElementById("library-root").innerHTML = '<p class="muted">تعذّر تحميل الفهرس: ' + (err.message || "") + "</p>";
      });
    },

    index: function () {
      loadData("book").then(function (book) {
        var root = document.getElementById("home-root");
        var total = 0;
        var first = null;
        book.units.forEach(function (u) {
          total += u.lessons.length;
          u.lessons.forEach(function (l) { if (l.built && !first) first = l; });
        });
        var q = first ? first.questions : 0;
        root.innerHTML =
          '<section class="home-hero">' +
          '<div class="hh-copy">' +
          '<span class="chip chip-accent">رياضيات · الصف الأول الثانوي · ترم أول</span>' +
          "<h1>الرياضيات بقت أسهل لما تسمعها وتشوفها</h1>" +
          '<p class="lead">كل درس فيه صوت بيقرأ الفقرة وتتظلل معاك، حل خطوة بخطوة، بنك أسئلة بمؤقت، بطاقات قوانين بتتكرار معاك، وحاسبات بتوريك الطريق مش النتيجة بس.</p>' +
          '<div class="row">' +
          (first ? '<a class="btn btn-lg" href="' + first.file + '">ابدأ الدرس ' + first.id + "</a>" : "") +
          '<a class="btn btn-lg btn-ghost" href="library.html">شوف الـ' + ar(total) + " درس</a>" +
          "</div>" +
          '<div class="stat-grid" style="margin-top:22px">' +
          '<div class="stat"><div class="st-num">' + ar(total) + '</div><div class="st-label">درس في المنهج</div></div>' +
          '<div class="stat"><div class="st-num">' + ar(book.units.length) + '</div><div class="st-label">وحدات</div></div>' +
          '<div class="stat"><div class="st-num">' + ar(q) + '</div><div class="st-label">سؤال في بنك الدرس ١-١</div></div>' +
          "</div>" +
          "</div>" +
          '<div class="hh-art" aria-hidden="true">' +
          '<svg viewBox="0 0 320 260" class="hero-svg">' +
          '<defs><linearGradient id="hg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--primary)"/><stop offset="1" stop-color="var(--accent)"/></linearGradient></defs>' +
          '<rect x="8" y="8" width="304" height="244" rx="22" fill="none" stroke="url(#hg)" stroke-width="2" stroke-dasharray="7 6"/>' +
          '<line x1="30" y1="200" x2="290" y2="200" class="svg-axis"/>' +
          '<line x1="160" y1="30" x2="160" y2="230" class="svg-axis"/>' +
          '<path d="M40 60 Q160 260 280 60" fill="none" stroke="url(#hg)" stroke-width="4" stroke-linecap="round"/>' +
          '<circle cx="160" cy="160" r="7" fill="var(--accent)"/>' +
          '<text x="170" y="150" class="svg-label">ت</text>' +
          '<text x="272" y="192" class="svg-label">س</text>' +
          '<text x="168" y="44" class="svg-label">ص</text>' +
          "</svg>" +
          "</div>" +
          "</section>" +
          '<section class="home-features">' +
          feat("🎧", "صوت وتظليل", "كل فقرة ليها مقطع صوتي، والفقرة اللي بتتقرا بتتظلل لوحدها.") +
          feat("🪜", "حل خطوة بخطوة", "زر «الخطوة اللي بعدها» يفتح الحل بالتدريج بدل ما تحرق عليك.") +
          feat("🎯", "بنك أسئلة ومؤقت", "١٠ أسئلة عشوائية بمؤقت، والأسئلة اللي غلطت فيها بترجعلك تاني.") +
          feat("🃏", "بطاقات قوانين", "مراجعة بالتكرار المتباعد، وكارت قوانين للطباعة في صفحة واحدة.") +
          feat("📐", "رسومات متحركة", "دائرة الوحدة، المستوى المركب، ومنحنيات بتترسم قدامك.") +
          feat("🌙", "وضع ليلي وتركيز", "قراية مريحة بالليل، ووضع تركيز بمؤقت ٢٥ دقيقة.") +
          "</section>";
        markNav();
      }).catch(function (err) {
        document.getElementById("home-root").innerHTML = '<p class="muted">تعذّر تحميل البيانات: ' + (err.message || "") + "</p>";
      });
    }
  };

  function feat(icon, title, text) {
    return '<article class="feat card card-cut"><span class="feat-icon" aria-hidden="true">' + icon + "</span>" +
      "<h3>" + title + "</h3><p class=\"small muted mb-0\">" + text + "</p></article>";
  }

  MT.boot = boot;

  /* ====================== بدء عام ====================== */
  function initCommon() {
    initTheme();
    wireFocusButtons();
    search.init();
    markNav();
    if (MT.bidi) MT.bidi.start();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initCommon);
  else initCommon();
})();
