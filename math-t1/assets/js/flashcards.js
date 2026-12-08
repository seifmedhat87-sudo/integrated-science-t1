/* ==========================================================================
   math-t1 — flashcards.js
   بطاقات القوانين مع تكرار متباعد (SM-2 مبسّط) + كارت القوانين للطباعة.
   ========================================================================== */
(function () {
  "use strict";

  var MT = window.MT;
  var ui = MT.ui;
  var store = MT.store;
  var ar = ui.ar;

  function mount(host, opts) {
    var cards = opts.cards || [];
    var lessonId = opts.lessonId;
    if (!cards.length) {
      host.innerHTML = '<p class="muted small">مفيش بطاقات لهذا الدرس.</p>';
      return;
    }
    var ids = cards.map(function (c) { return c.id; });
    var queue = [];
    var pos = 0;
    var flipped = false;

    host.className = "flash-wrap";
    host.innerHTML =
      '<div class="flash-progress"><span data-fc-count></span><span class="spacer"></span><span class="flash-due" data-fc-due></span></div>' +
      '<div class="flash-card" tabindex="0" role="button" aria-label="اقلب البطاقة">' +
      '<div class="fc-front" data-fc-front></div>' +
      '<div class="fc-side" data-fc-back></div>' +
      '<span class="fc-hint">اضغط على البطاقة للقلب</span>' +
      "</div>" +
      '<div class="flash-actions">' +
      '<button type="button" class="btn btn-sm btn-ghost" data-grade="0">تاني</button>' +
      '<button type="button" class="btn btn-sm btn-ghost" data-grade="1">صعب</button>' +
      '<button type="button" class="btn btn-sm" data-grade="2">كويس</button>' +
      '<button type="button" class="btn btn-sm btn-accent" data-grade="3">سهل</button>' +
      "</div>";

    var cardEl = host.querySelector(".flash-card");
    var frontEl = host.querySelector("[data-fc-front]");
    var backEl = host.querySelector("[data-fc-back]");
    var countEl = host.querySelector("[data-fc-count]");
    var dueEl = host.querySelector("[data-fc-due]");

    function refreshQueue() {
      var due = store.dueCards(lessonId, ids);
      queue = due.length ? due : ids.slice();
      pos = 0;
      dueEl.textContent = due.length ? "مستحق الآن: " + ar(due.length) + " بطاقة" : "كل البطاقات متأجلة — مراجعة حرة";
      draw();
    }

    function current() {
      var id = queue[pos];
      return cards.filter(function (c) { return c.id === id; })[0];
    }

    function draw() {
      var c = current();
      if (!c) {
        frontEl.innerHTML = '<p class="muted">خلصت البطاقات ✔</p>';
        return;
      }
      flipped = false;
      cardEl.classList.remove("show-back");
      frontEl.innerHTML = '<div class="fc-title">' + (c.title || "قانون") + '</div><div class="math">' + c.front + "</div>";
      backEl.innerHTML = '<div class="fc-title">الشرح</div><div>' + c.back + "</div>";
      countEl.textContent = "بطاقة " + ar(pos + 1) + " من " + ar(queue.length);
      var st = store.card(lessonId, c.id);
      if (st.reps) {
        countEl.textContent += " · تكررت " + ar(st.reps) + " مرة";
      }
    }

    function flip() {
      flipped = !flipped;
      cardEl.classList.toggle("show-back", flipped);
    }

    cardEl.addEventListener("click", flip);
    cardEl.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); flip(); }
    });

    host.querySelectorAll("[data-grade]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var c = current();
        if (!c) return;
        store.reviewCard(lessonId, c.id, parseInt(btn.getAttribute("data-grade"), 10));
        var st = store.card(lessonId, c.id);
        var when = st.interval >= 1 ? "بعد " + ar(Math.round(st.interval)) + " يوم" : "بعد ١٠ دقايق";
        ui.toast("تمام، هنراجعها " + when, 1500);
        pos += 1;
        if (pos >= queue.length) refreshQueue();
        else draw();
        document.dispatchEvent(new CustomEvent("mt:cardreviewed", { detail: { lesson: lessonId, card: c.id } }));
      });
    });

    refreshQueue();
    return { refresh: refreshQueue };
  }

  /* كارت القوانين: صفحة واحدة قابلة للطباعة */
  function sheet(laws, lesson) {
    if (!laws || !laws.cards || !laws.cards.length) return '<p class="muted small">مفيش قوانين.</p>';
    return '<div class="law-sheet">' +
      "<h3>كارت قوانين: " + (lesson ? lesson.title : "") + "</h3>" +
      '<div class="ls-sub">' + (lesson ? "الوحدة " + ar(lesson.unit) + " · الدرس " + lesson.id + " · " : "") + "رياضيات — الصف الأول الثانوي</div>" +
      "<ol>" + laws.cards.map(function (c) {
        return "<li><strong>" + (c.title || "") + "</strong><span class=\"math\">" + c.front + "</span>" +
          (c.short ? '<span class="small muted"> — ' + c.short + "</span>" : "") + "</li>";
      }).join("") + "</ol>" +
      '<div class="ls-foot">math-t1 · ورقة مراجعة سريعة</div>' +
      "</div>";
  }

  MT.flashcards = { mount: mount, sheet: sheet };
})();
