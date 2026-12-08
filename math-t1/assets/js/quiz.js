/* ==========================================================================
   math-t1 — quiz.js
   اختبار سريع (١٠ أسئلة عشوائية بمؤقت) + اختبار وحدة + مراجعة أخطاء.
   يعمل بالكامل من بنك الأسئلة (JSON).
   ========================================================================== */
(function () {
  "use strict";

  var MT = window.MT;
  var ui = MT.ui;
  var store = MT.store;
  var ar = ui.ar;

  var LETTERS = ["أ", "ب", "جـ", "د", "هـ", "و"];

  function fmt(sec) {
    var m = Math.floor(Math.max(0, sec) / 60);
    var s = Math.max(0, sec) % 60;
    return ar(m < 10 ? "0" + m : m) + ":" + ar(s < 10 ? "0" + s : s);
  }

  function mount(host, opts) {
    var bank = opts.bank || { questions: [] };
    var all = (bank.questions || []).slice();
    var lessonId = opts.lessonId;
    var mode = opts.mode || "quick";
    var count = opts.count || 10;
    var titleMap = {
      quick: "اختبار سريع",
      unit: "اختبار الوحدة",
      review: "مراجعة الأخطاء"
    };
    var minutesMap = { quick: 8, unit: 25, review: 10 };

    var questions = [];
    var state = { i: 0, answers: [], left: minutesMap[mode] * 60, timer: null, done: false, order: [] };

    host.innerHTML = "";
    host.className = "quiz";

    var head = document.createElement("div");
    head.className = "quiz-head";
    var body = document.createElement("div");
    body.className = "quiz-body";
    host.appendChild(head);
    host.appendChild(body);

    function pickQuestions() {
      if (mode === "review") {
        var ids = store.mistakes(lessonId);
        questions = all.filter(function (q) { return ids.indexOf(q.id) > -1; });
        return questions.length > 0;
      }
      var pool = ui.shuffle(all);
      if (!pool.length) {
        questions = [];
        return false;
      }
      questions = mode === "unit" ? pool : pool.slice(0, Math.min(count, pool.length));
      return questions.length > 0;
    }

    function start() {
      if (!pickQuestions()) {
        head.innerHTML = "<h3>" + (opts.title || titleMap[mode]) + "</h3>";
        body.innerHTML =
          '<p class="muted">' +
          (mode === "review"
            ? "مفيش أسئلة للمراجعة دلوقتي — كل الأخطاء اتعالجت ✔"
            : "بنك الأسئلة لسه فاضي للدرس ده.") +
          "</p>";
        return;
      }
      state.i = 0;
      state.answers = [];
      state.left = minutesMap[mode] * 60;
      state.done = false;
      renderQuestion();
      tick();
      clearInterval(state.timer);
      state.timer = setInterval(tick, 1000);
    }

    function tick() {
      if (state.done) return;
      var tEl = head.querySelector(".quiz-timer");
      if (tEl) {
        tEl.textContent = fmt(state.left);
        tEl.classList.toggle("is-low", state.left <= 60);
      }
      if (state.left <= 0) {
        finish(true);
        return;
      }
      state.left -= 1;
    }

    function renderHead() {
      head.innerHTML =
        "<h3>" + (opts.title || titleMap[mode]) + "</h3>" +
        '<span class="chip chip-primary">' + ar(questions.length) + " أسئلة</span>" +
        '<span class="chip">' + (mode === "unit" ? "الوحدة كاملة" : "مؤقت") + "</span>" +
        '<span class="quiz-timer">' + fmt(state.left) + "</span>";
    }

    function renderQuestion() {
      renderHead();
      var q = questions[state.i];
      if (!q) {
        finish(true);
        return;
      }
      var order = ui.shuffle(q.choices.map(function (_, k) { return k; }));
      state.order = order;
      body.innerHTML =
        '<div class="q-meta">' +
        '<span class="chip chip-accent">سؤال ' + ar(state.i + 1) + " من " + ar(questions.length) + "</span>" +
        '<span class="chip chip-info">' + (q.level || "") + "</span>" +
        (q.skill ? '<span class="chip">' + q.skill + "</span>" : "") +
        (q.bookRef ? '<span class="chip chip-soon">' + q.bookRef + "</span>" : "") +
        "</div>" +
        '<p class="q-text">' + q.text + "</p>" +
        '<ul class="q-choices">' + order.map(function (idx, pos) {
          return '<li><button type="button" class="choice" data-idx="' + idx + '">' +
            '<span class="ch-key">' + LETTERS[pos] + "</span>" +
            '<span class="math">' + q.choices[idx] + "</span></button></li>";
        }).join("") + "</ul>" +
        '<div class="q-actions">' +
        (q.hint ? '<button type="button" class="btn btn-sm btn-ghost" data-hint>محتاج تلميح؟</button>' : "") +
        '<button type="button" class="btn btn-sm" data-next hidden>السؤال اللي بعدها</button>' +
        "</div>" +
        '<div class="q-feedback" hidden></div>' +
        '<div class="quiz-dots">' + questions.map(function (_, k) {
          return "<i" + (k === state.i ? ' class="is-now"' : "") + "></i>";
        }).join("") + "</div>";

      body.querySelectorAll(".choice").forEach(function (btn) {
        btn.addEventListener("click", function () {
          answer(parseInt(btn.getAttribute("data-idx"), 10), btn);
        });
      });
      var hintBtn = body.querySelector("[data-hint]");
      if (hintBtn) {
        hintBtn.addEventListener("click", function () {
          hintBtn.outerHTML = '<span class="chip chip-info">تلميح: ' + q.hint + "</span>";
        });
      }
      var nextBtn = body.querySelector("[data-next]");
      nextBtn.addEventListener("click", function () {
        state.i += 1;
        if (state.i >= questions.length) finish(false);
        else renderQuestion();
      });
    }

    function answer(chosen, btn) {
      var q = questions[state.i];
      if (state.answers[state.i]) return;
      var correct = chosen === q.answer;
      state.answers[state.i] = { qid: q.id, chosen: chosen, correct: correct };

      body.querySelectorAll(".choice").forEach(function (b) {
        b.disabled = true;
        var idx = parseInt(b.getAttribute("data-idx"), 10);
        if (idx === q.answer) b.classList.add("is-correct");
        if (idx === chosen && !correct) b.classList.add("is-wrong");
      });

      var fb = body.querySelector(".q-feedback");
      fb.hidden = false;
      fb.className = "q-feedback " + (correct ? "is-ok" : "is-bad");
      var why = "";
      if (q.why && q.why.length) {
        why = "<ul>" + q.why.map(function (w, k) {
          return "<li><b>" + LETTERS[state.order.indexOf(k)] + ")</b> " + w + "</li>";
        }).join("") + "</ul>";
      }
      var steps = "";
      if (q.solution && q.solution.length) {
        steps = "<ol>" + q.solution.map(function (s) {
          return "<li>" + (s.math ? '<span class="math">' + s.math + "</span>" : "") + (s.note ? " — " + s.note : "") + "</li>";
        }).join("") + "</ol>";
      }
      fb.innerHTML =
        '<div class="fb-head">' + (correct ? "✔ إجابة صحيحة" : "✘ الإجابة الصح: " + q.choices[q.answer]) + "</div>" +
        (steps ? "<strong>الحل خطوة بخطوة:</strong>" + steps : "") +
        (why ? "<strong>ليه باقي الاختيارات غلط؟</strong>" + why : "");

      var dots = body.querySelectorAll(".quiz-dots i");
      if (dots[state.i]) dots[state.i].className = correct ? "is-ok" : "is-bad";

      if (mode === "review") {
        if (correct) store.clearMistake(lessonId, q.id);
        else store.addMistake(lessonId, q.id);
      }
      body.querySelector("[data-next]").hidden = false;
      var last = state.i === questions.length - 1;
      body.querySelector("[data-next]").textContent = last ? "شوف النتيجة" : "السؤال اللي بعدها";
      body.querySelector("[data-next]").scrollIntoView({ block: "nearest", behavior: "smooth" });
    }

    function finish(timeout) {
      state.done = true;
      clearInterval(state.timer);
      var correct = state.answers.filter(function (a) { return a && a.correct; }).length;
      var wrongIds = state.answers.filter(function (a) { return a && !a.correct; }).map(function (a) { return a.qid; });
      var unanswered = questions.length - state.answers.filter(Boolean).length;
      if (mode !== "review") {
        store.recordQuiz(lessonId, { score: correct, total: questions.length, wrong: wrongIds, mode: mode });
      } else {
        wrongIds.forEach(function (id) { store.addMistake(lessonId, id); });
      }
      var pct = Math.round((correct / questions.length) * 100);
      var msg = pct >= 90 ? "ممتاز! مستواك ثابت." : pct >= 70 ? "كويس، باقي شوية تدريب." : pct >= 50 ? "محاولة مقبولة — راجع الأخطاء." : "محتاج ترجع للدرس تاني، وده طبيعي.";
      var wrongList = questions.filter(function (q) {
        var a = state.answers[questions.indexOf(q)];
        return a && !a.correct;
      });
      body.innerHTML =
        '<div class="quiz-result">' +
        '<div class="qr-score">' + ar(correct) + " / " + ar(questions.length) + "</div>" +
        '<div class="qr-label">' + (timeout ? "انتهى الوقت. " : "") + msg + "</div>" +
        '<div class="stat-grid" style="max-width:520px;margin:0 auto">' +
        '<div class="stat"><div class="st-num">' + ar(pct) + "٪</div><div class=\"st-label\">النسبة</div></div>" +
        '<div class="stat"><div class="st-num">' + ar(wrongIds.length) + '</div><div class="st-label">أخطاء</div></div>' +
        '<div class="stat"><div class="st-num">' + ar(unanswered) + '</div><div class="st-label">بلا إجابة</div></div>' +
        "</div>" +
        (wrongList.length ? '<ul class="qr-list">' + wrongList.map(function (q) {
          return "<li><b>" + q.text + "</b><br><span class=\"small muted\">الإجابة الصح: " + q.choices[q.answer] + "</span></li>";
        }).join("") + "</ul>" : "") +
        '<div class="row" style="justify-content:center;margin-top:16px">' +
        (wrongIds.length ? '<button type="button" class="btn" data-review>راجع الأسئلة الغلط</button>' : "") +
        '<button type="button" class="btn btn-ghost" data-again>اختبار جديد</button>' +
        "</div></div>";

      var reviewBtn = body.querySelector("[data-review]");
      if (reviewBtn) {
        reviewBtn.addEventListener("click", function () {
          mode = "review";
          state.left = minutesMap.review * 60;
          start();
        });
      }
      body.querySelector("[data-again]").addEventListener("click", function () {
        mode = "quick";
        state.left = minutesMap.quick * 60;
        start();
      });
      document.dispatchEvent(new CustomEvent("mt:quizdone", { detail: { lesson: lessonId, score: correct, total: questions.length } }));
    }

    start();
  }

  MT.quiz = { mount: mount };
})();
