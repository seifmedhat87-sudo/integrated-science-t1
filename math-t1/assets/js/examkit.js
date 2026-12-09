/* ==========================================================================
   math-t1 — examkit.js
   محرّك الاختبارات: تحميل البيانات، بناء الجلسة (بزمن / تدريب)، خلط الأسئلة
   والاختيارات مع تثبيت الإجابة الصحيحة بالمعرّف، التشخيص، الحفظ، والتقارير.
   ========================================================================== */
(function () {
  "use strict";

  var MT = (window.MT = window.MT || {});
  var ui = MT.ui;
  var ar = ui.ar;
  var KEY = "mt.exam.v1";

  /* ====================== التخزين ====================== */
  function now() { return Date.now(); }
  function uid() {
    return "at-" + now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36);
  }
  function blank() {
    return { schema: 1, student: { id: "local-" + Math.random().toString(36).slice(2, 10), created: now() },
             attempts: [], queue: {}, skills: {}, plan: null };
  }
  var mem = null;
  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      var s = JSON.parse(raw);
      if (!s || s.schema !== 1) return blank();
      s.attempts = s.attempts || []; s.queue = s.queue || {};
      s.skills = s.skills || {}; s.student = s.student || blank().student;
      return s;
    } catch (e) { return mem || blank(); }
  }
  var state = read();
  function write() {
    mem = state;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* وضع خاص */ }
  }

  var DAY = 86400000;
  var STEPS = [1, 3, 7, 16];

  var store = {
    state: function () { return state; },
    attempts: function () { return state.attempts.slice(); },
    attempt: function (id) {
      for (var i = 0; i < state.attempts.length; i++) if (state.attempts[i].id === id) return state.attempts[i];
      return null;
    },
    last: function (n) { return state.attempts.slice(-(n || 1)).reverse(); },
    save: function (attempt) {
      state.attempts.push(attempt);
      if (state.attempts.length > 40) state.attempts = state.attempts.slice(-40);
      write();
      return attempt;
    },
    /* ---- إتقان المهارة + التكرار المتباعد ---- */
    skill: function (id) {
      if (!state.skills[id]) state.skills[id] = { seen: 0, correct: 0, wrong: 0, streak: 0, interval: 0, due: 0, lastAt: 0 };
      return state.skills[id];
    },
    recordSkill: function (id, ok) {
      var s = store.skill(id);
      s.seen++; s.lastAt = now();
      if (ok) { s.correct++; s.streak++; } else { s.wrong++; s.streak = 0; }
      var acc = s.correct / s.seen;
      if (ok && acc >= 0.8) {
        var idx = Math.min(STEPS.length - 1, Math.max(0, STEPS.indexOf(s.interval) + 1));
        if (s.interval === 0) idx = 0;
        s.interval = STEPS[idx];
      } else if (!ok) {
        s.interval = 1;
      }
      s.due = now() + s.interval * DAY;
      write();
    },
    /* ---- طابور إعادة الاختبار ---- */
    queueAdd: function (qid) {
      var q = state.queue[qid] || { w: 0, last: 0, due: 0 };
      q.w++; q.last = now();
      q.due = now() + (q.w >= 2 ? 0 : DAY);
      state.queue[qid] = q; write();
    },
    queueClear: function (qid) {
      if (state.queue[qid]) { delete state.queue[qid]; write(); }
    },
    queueList: function () {
      var out = [];
      Object.keys(state.queue).forEach(function (qid) { out.push({ qid: qid, w: state.queue[qid].w, due: state.queue[qid].due }); });
      out.sort(function (a, b) { return b.w - a.w || a.due - b.due; });
      return out;
    },
    nextReview: function () {
      var due = Infinity, seen = false;
      Object.keys(state.skills).forEach(function (id) {
        var s = state.skills[id];
        if (s.seen > 0) { seen = true; if (s.due && s.due < due) due = s.due; }
      });
      return seen && isFinite(due) ? due : 0;
    },
    setPlan: function (plan) { state.plan = plan; write(); },
    plan: function () { return state.plan; },
    reset: function () { state = blank(); write(); }
  };

  /* ====================== البيانات ====================== */
  var DATA = { book: null, skills: null, diagnosis: null, assessments: null, papers: null, diagnostic: null };
  var IDX = {};        /* qid -> {qid, lesson, skill, skillTitle, q} */
  var SKILL = {};      /* skillId -> {id,title,lesson,lessonTitle,section} */
  var LESSON = {};     /* lessonId -> lesson meta */

  function loadAll() {
    var names = ["book", "skills", "diagnosis", "assessments", "papers", "diagnostic"];
    return Promise.all(names.map(function (n) {
      return MT.data.load(n).then(function (d) { DATA[n] = d; return d; });
    })).then(function () {
      return indexAll().then(function () { return DATA; });
    });
  }

  function indexAll() {
    var sk = DATA.skills;
    /* بنملا نفس الكائن بدل ما نستبدله، عشان MT.exam.lessons يفضل شايف البيانات */
    Object.keys(sk.lessons).forEach(function (k) { LESSON[k] = sk.lessons[k]; });
    Object.keys(sk.lessons).forEach(function (lid) {
      var L = sk.lessons[lid];
      L.skills.forEach(function (s) {
        SKILL[s.id] = { id: s.id, title: s.title, lesson: lid, lessonTitle: L.title, section: s.sectionTitle, unit: L.unit };
      });
    });
    var emb = window.MT_EMBED || {};
    var lessons = Object.keys(sk.lessons);
    return Promise.all(lessons.map(function (lid) {
      var bank = emb["bank-" + lid];
      if (bank) return Promise.resolve(bank);
      return MT.data.load("bank-" + lid);
    })).then(function (banks) {
      banks.forEach(function (bank, i) {
        var lid = lessons[i];
        var L = sk.lessons[lid];
        var map = {};
        L.skills.forEach(function (s) { s.qids.forEach(function (qid) { map[qid] = s.id; }); });
        (bank.questions || []).forEach(function (q) {
          var key = lid + ":" + q.id;
          var sid = map[key];
          IDX[key] = { qid: key, lesson: lid, skill: sid || "", skillTitle: sid ? SKILL[sid].title : "",
                       q: q };
        });
      });
      return true;
    });
  }

  function qOf(qid) { return IDX[qid]; }

  function diagOf(qid, choiceIdx) {
    var lid = IDX[qid] && IDX[qid].lesson;
    var D = DATA.diagnosis;
    if (!D || !D.lessons[lid]) return null;
    var rec = D.lessons[lid].byQuestion[qid];
    if (!rec) return null;
    return rec[String(choiceIdx)] || null;
  }

  /* سؤال مشابه: نفس المهارة، وبعده نفس الدرس */
  function similarTo(qid) {
    var it = IDX[qid];
    if (!it) return null;
    var pool = [];
    if (it.skill && SKILL[it.skill]) {
      (LESSON[it.lesson].skills || []).forEach(function (s) {
        if (s.id === it.skill) pool = pool.concat(s.qids);
      });
    }
    pool = pool.filter(function (x) { return x !== qid && IDX[x]; });
    if (!pool.length) {
      Object.keys(IDX).forEach(function (x) { if (IDX[x].lesson === it.lesson && x !== qid) pool.push(x); });
    }
    if (!pool.length) return null;
    /* نفضّل سؤال لسه ما اتجاوبش غلط في الطابور */
    var fresh = pool.filter(function (x) { return !state.queue[x]; });
    var list = fresh.length ? fresh : pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  /* ====================== اختيار الأسئلة ====================== */
  function shuffle(a) {
    var x = a.slice();
    for (var i = x.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = x[i]; x[i] = x[j]; x[j] = t; }
    return x;
  }

  function poolForLesson(lid) {
    var L = LESSON[lid];
    var out = [];
    (L.skills || []).forEach(function (s) { s.qids.forEach(function (qid) { if (IDX[qid]) out.push(qid); }); });
    return out;
  }

  /* اختيار متوازن: سؤال من كل مهارة الأول، وبعدها كمّل عشوائي */
  function pickBalanced(lessonIds, count) {
    var bySkill = {};
    lessonIds.forEach(function (lid) {
      (LESSON[lid].skills || []).forEach(function (s) {
        if (!bySkill[s.id]) bySkill[s.id] = [];
        s.qids.forEach(function (qid) { if (IDX[qid]) bySkill[s.id].push(qid); });
      });
    });
    var skillIds = shuffle(Object.keys(bySkill));
    var picked = [], used = {};
    skillIds.forEach(function (sid) {
      if (picked.length >= count) return;
      var cand = shuffle(bySkill[sid]);
      for (var i = 0; i < cand.length; i++) {
        if (!used[cand[i]]) { picked.push(cand[i]); used[cand[i]] = 1; break; }
      }
    });
    var rest = [];
    skillIds.forEach(function (sid) { bySkill[sid].forEach(function (q) { if (!used[q]) rest.push(q); }); });
    rest = shuffle(rest);
    while (picked.length < count && rest.length) {
      var q = rest.pop();
      picked.push(q); used[q] = 1;
    }
    return picked.slice(0, count);
  }

  function itemsForAssessment(def) {
    var qids;
    if (def.kind === "quiz") qids = pickBalanced([def.lesson], def.count);
    else if (def.kind === "unit") qids = pickBalanced(def.lessons, def.count);
    else if (def.kind === "monthly") {
      var ls = [];
      DATA.skills.units.forEach(function (u) { if (def.units.indexOf(u.no) > -1) ls = ls.concat(u.lessons); });
      qids = pickBalanced(ls, def.count);
    } else qids = pickBalanced(Object.keys(LESSON), def.count);
    return qids.map(function (qid) { return { type: "mcq", qid: qid, marks: 1 }; });
  }

  function itemsForRetest() {
    var qs = store.queueList().map(function (x) { return x.qid; }).filter(function (q) { return IDX[q]; });
    return qs.slice(0, 25).map(function (qid) { return { type: "mcq", qid: qid, marks: 1 }; });
  }

  function itemsForSkill(sid) {
    var sk = SKILL[sid];
    if (!sk) return [];
    var qids = [];
    (LESSON[sk.lesson].skills || []).forEach(function (s) { if (s.id === sid) qids = qids.concat(s.qids); });
    return shuffle(qids).slice(0, 10).map(function (qid) { return { type: "mcq", qid: qid, marks: 1 }; });
  }


  /* ====================== تنضيف اتجاه التعبيرات ======================
     بعض نصوص البنك بتحطّ جملة عربية كاملة جوه <span class="math"> (زي «٠ وجذر واحد مكرّر»)،
     وده بيخليها تتقري LTR وتتقلب. هنا بنفكّ الـspan عن الجُمَل دي بس،
     والتعبيرات الرياضية الحقيقية بتفضل زي ما هي. */
  var PROSE_WORDS = /(جذر|جذور|مثلث|تشابه|متطابق|متشابه|حقيقية|مكرّر|مختلف|مركب|واحد|يوجد)/;
  var HAS_OP = /[=+\-−–×÷\/<>≤≥≠≈|]/;

  function plain(html) { return String(html == null ? "" : html).replace(/<[^>]+>/g, " "); }

  function isProseMath(html) {
    var t = plain(html);
    return !HAS_OP.test(t) && PROSE_WORDS.test(t);
  }

  function cleanMath(html) {
    var src = String(html == null ? "" : html);
    if (src.indexOf("<") === -1) return src;
    var box = document.createElement("div");
    box.innerHTML = src;
    Array.prototype.slice.call(box.querySelectorAll("span.math")).forEach(function (el) {
      if (!isProseMath(el.innerHTML)) return;
      var frag = document.createDocumentFragment();
      while (el.firstChild) frag.appendChild(el.firstChild);
      el.parentNode.replaceChild(frag, el);
    });
    /* «= ؟» في آخر السؤال: لو سايبينها نص عادي، bidi.js بيلمّها مع التعبير في bdi واحد
       فعلامة = تروح يمين التعبير. بنعزلها في span[dir=rtl] عشان bidi.js يسيبها،
       فتبقى: التعبير يمين، بعده =، وأقصى الشمال ؟. */
    var last = box.lastChild;
    if (last && last.nodeType === 3 && /^\s*=\s*؟\s*$/.test(last.nodeValue)) {
      var sep = document.createElement("span");
      sep.setAttribute("dir", "rtl");
      sep.textContent = "= ؟";
      box.replaceChild(sep, last);
    }
    return box.innerHTML;
  }

  function choiceHTML(q, origIdx, pos) {
    var raw = q.choices[origIdx] == null ? "" : String(q.choices[origIdx]);
    var cls = isProseMath(raw) ? "choice-text" : "math";
    return '<span class="ch-key">' + LETTERS[pos] + '</span><span class="' + cls + '">' + cleanMath(raw) + "</span>";
  }

  /* ====================== الجلسة ====================== */
  var LETTERS = ["أ", "ب", "جـ", "د", "هـ", "و"];

  function fmt(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return ar(m < 10 ? "0" + m : m) + ":" + ar(s < 10 ? "0" + s : s);
  }

  function esc(s) { return String(s == null ? "" : s); }

  function session(host, cfg) {
    /* cfg: {title, kind, id, mode, minutes, items, marks} */
    var st = {
      items: cfg.items, i: 0, mode: cfg.mode === "practice" ? "practice" : "timed",
      startedAt: now(), left: (cfg.minutes || 0) * 60, timer: null, done: false,
      answers: [],        /* [{qid, choice, correct, ms, hint, marks, self}] */
      spent: {},          /* qid -> ms */
      enteredAt: now(),
      hintUsed: {}
    };
    var total = st.items.length;
    host.innerHTML = "";

    var head = ui.el("div", { class: "runner-head" });
    var bar = ui.el("div", { class: "qbar" });
    var body = ui.el("div", { class: "q-body" });
    host.appendChild(head); host.appendChild(bar); host.appendChild(body);

    function totalMarks() {
      var t = 0;
      st.items.forEach(function (it) { t += it.marks || 1; });
      return t;
    }

    function paintHead() {
      var answered = st.answers.filter(Boolean).length;
      head.innerHTML = "";
      head.appendChild(ui.el("span", { class: "rh-title", text: cfg.title }));
      head.appendChild(ui.el("span", { class: "chip chip-primary", text: ar(st.i + 1) + " / " + ar(total) }));
      head.appendChild(ui.el("span", { class: "chip", text: st.mode === "timed" ? "وضع بزمن" : "وضع تدريب" }));
      head.appendChild(ui.el("span", { class: "chip chip-info", text: "أجبت " + ar(answered) }));
      head.appendChild(ui.el("span", { class: "spacer" }));
      if (st.mode === "timed") {
        var t = ui.el("span", { class: "timer", text: fmt(st.left) });
        if (st.left <= 60) t.classList.add("is-low");
        head.appendChild(t);
      }
      var quit = ui.el("button", { class: "btn btn-sm btn-ghost", type: "button" }, "إنهاء وتسليم");
      quit.addEventListener("click", function () { confirmSubmit(); });
      head.appendChild(quit);
      /* شريط التقدم */
      bar.innerHTML = "";
      for (var k = 0; k < total; k++) {
        var d = ui.el("i");
        if (k === st.i) d.className = "is-now";
        else if (st.answers[k]) d.className = st.answers[k].correct ? "is-ok" : "is-bad";
        bar.appendChild(d);
      }
    }

    function tick() {
      if (st.done) return;
      if (st.mode !== "timed") return;
      st.left -= 1;
      if (st.left <= 0) { st.left = 0; paintHead(); submit(true); return; }
      var t = head.querySelector(".timer");
      if (t) { t.textContent = fmt(st.left); t.classList.toggle("is-low", st.left <= 60); }
    }

    function enter() { st.enteredAt = now(); }
    function leave(qid) {
      var d = now() - st.enteredAt;
      st.spent[qid] = (st.spent[qid] || 0) + d;
      st.enteredAt = now();
    }

    function render() {
      var it = st.items[st.i];
      if (!it) { submit(false); return; }
      paintHead();
      body.innerHTML = "";
      if (it.type === "essay") return renderEssay(it);
      var rec = IDX[it.qid];
      if (!rec) { st.i++; render(); return; }
      var q = rec.q;
      var ans = st.answers[st.i];
      /* ترتيب الاختيارات: بنخلط الأماكن وبنسجّل الاختيار بمعرّفه الأصلي */
      if (!it._order) {
        it._order = shuffle(q.choices.map(function (_, k) { return k; }));
      }
      var card = ui.el("div", { class: "q-card" });
      card.setAttribute("data-qid", it.qid);
      var meta = ui.el("div", { class: "q-meta" });
      meta.appendChild(ui.el("span", { class: "chip chip-accent", text: "سؤال " + ar(st.i + 1) }));
      if (rec.skillTitle) meta.appendChild(ui.el("span", { class: "chip", text: rec.skillTitle }));
      if (q.level) meta.appendChild(ui.el("span", { class: "chip chip-info", text: q.level }));
      if (q.bookRef) meta.appendChild(ui.el("span", { class: "chip chip-soon", text: q.bookRef }));
      card.appendChild(meta);
      card.appendChild(ui.el("p", { class: "q-text" }, cleanMath(q.text)));

      var ul = ui.el("ul", { class: "q-choices" });
      /* dir=rtl عشان bidi.js ما يلفّش صف الاختيار كله في bdi ويقلب ترتيب المفتاح والنص */
      ul.setAttribute("dir", "rtl");
      it._order.forEach(function (origIdx, pos) {
        var b = ui.el("button", { type: "button", class: "choice" });
        b.setAttribute("data-orig", String(origIdx));
        b.innerHTML = choiceHTML(q, origIdx, pos);
        if (ans) {
          b.disabled = true;
          if (st.mode === "practice") {
            if (origIdx === q.answer) b.classList.add("is-correct");
            if (origIdx === ans.choice && !ans.correct) b.classList.add("is-wrong");
          } else if (origIdx === ans.choice) {
            b.classList.add("is-picked");
          }
        }
        b.addEventListener("click", function () { choose(origIdx, b); });
        var li = ui.el("li");
        li.appendChild(b);
        ul.appendChild(li);
      });
      card.appendChild(ul);

      var acts = ui.el("div", { class: "q-actions" });
      if (st.mode === "practice" && !ans && q.hint) {
        var hb = ui.el("button", { class: "btn btn-sm btn-ghost", type: "button" }, "محتاج تلميح؟");
        hb.addEventListener("click", function () {
          st.hintUsed[it.qid] = 1;
          hb.outerHTML = '<span class="chip chip-info">تلميح: ' + cleanMath(q.hint) + "</span>";
        });
        acts.appendChild(hb);
      }
      if (!ans) {
        var skip = ui.el("button", { class: "btn btn-sm btn-ghost", type: "button" }, "سيبها دلوقتي");
        skip.addEventListener("click", function () { leave(it.qid); st.i = Math.min(st.i + 1, total - 1); render(); });
        acts.appendChild(skip);
      }
      acts.appendChild(ui.el("span", { class: "spacer" }));
      var prev = ui.el("button", { class: "btn btn-sm btn-ghost", type: "button" }, "السابق");
      prev.disabled = st.i === 0;
      prev.addEventListener("click", function () { leave(it.qid); st.i = Math.max(0, st.i - 1); render(); });
      acts.appendChild(prev);
      var next = ui.el("button", { class: "btn btn-sm", type: "button" }, st.i === total - 1 ? "سلّم وشوف النتيجة" : "التالي");
      next.addEventListener("click", function () {
        leave(it.qid);
        if (st.i === total - 1) confirmSubmit();
        else { st.i++; render(); }
      });
      acts.appendChild(next);
      card.appendChild(acts);

      if (ans && st.mode === "practice") card.appendChild(diagBox(it.qid, ans.choice, q));
      body.appendChild(card);
      enter();
    }

    function choose(origIdx, btn) {
      var it = st.items[st.i];
      var q = IDX[it.qid].q;
      if (st.answers[st.i]) return;
      var correct = origIdx === q.answer;
      st.answers[st.i] = {
        qid: it.qid, lesson: IDX[it.qid].lesson, skill: IDX[it.qid].skill,
        choice: origIdx, correct: correct, ms: (st.spent[it.qid] || 0) + (now() - st.enteredAt),
        hint: !!st.hintUsed[it.qid], marks: correct ? (it.marks || 1) : 0, maxMarks: it.marks || 1
      };
      st.enteredAt = now();
      if (st.mode === "practice") { render(); }
      else {
        btn.parentNode.parentNode.querySelectorAll(".choice").forEach(function (b) { b.disabled = true; });
        btn.classList.add("is-picked");
        setTimeout(function () {
          if (st.i < total - 1) { st.i++; render(); } else { paintHead(); }
        }, 240);
      }
    }

    function diagBox(qid, choice, q) {
      var d = diagOf(qid, choice);
      var box = ui.el("div", { class: "diag" });
      if (!d) {
        box.innerHTML = '<div class="diag-head"><span class="badge">تصحيح</span>راجع الحل النموذجي</div>';
        return box;
      }
      var name = d.name && d.m !== "general" ? d.name : ("الخطأ: " + d.why);
      box.innerHTML =
        '<div class="diag-head"><span class="badge">تشخيص الخطأ</span>' + esc(name) + "</div>" +
        '<ul class="diag-list">' +
        '<li><b>الخطوة</b><span>' + esc(d.step) + "</span></li>" +
        (d.why ? '<li><b>سبب الخطأ</b><span>' + esc(d.why) + "</span></li>" : "") +
        (d.hint || q.hint ? '<li><b>تلميح</b><span>' + esc(d.hint || q.hint) + "</span></li>" : "") +
        "</ul>";
      var acts = ui.el("div", { class: "diag-acts" });
      var sim = ui.el("button", { class: "btn btn-sm", type: "button" }, "جرّب سؤال مشابه");
      sim.addEventListener("click", function () { openSimilar(qid); });
      acts.appendChild(sim);
      var sol = ui.el("button", { class: "btn btn-sm btn-ghost", type: "button" }, "شوف الحل النموذجي");
      sol.addEventListener("click", function () {
        var ol = box.querySelector(".sol-inline");
        if (ol) { ol.remove(); return; }
        var wrap = ui.el("div", { class: "sol-box sol-inline" });
        wrap.innerHTML = solutionHTML(q);
        box.appendChild(wrap);
      });
      acts.appendChild(sol);
      box.appendChild(acts);
      return box;
    }

    function solutionHTML(q) {
      var steps = (q.solution || []).map(function (s) {
        var math = typeof s === "string" ? s : (s.math || "");
        var note = typeof s === "string" ? "" : (s.note || "");
        return "<li><span class='math'>" + esc(math) + "</span>" + (note ? " — " + esc(note) : "") + "</li>";
      }).join("");
      return "<strong>الحل خطوة بخطوة:</strong><ol>" + steps + "</ol>";
    }

    function openSimilar(qid) {
      var sid = similarTo(qid);
      if (!sid) return;
      var rec = IDX[sid], q = rec.q;
      var modal = ui.el("div", { class: "sim-modal" });
      var box = ui.el("div", { class: "sim-box" });
      box.innerHTML = '<h3>سؤال مشابه — تأكد إن المشكلة اتعالجت</h3>' +
        '<div class="q-meta"><span class="chip">' + esc(rec.skillTitle) + "</span>" +
        '<span class="chip chip-info">' + esc(q.level || "") + "</span></div>" +
        '<p class="q-text">' + cleanMath(q.text) + "</p>";
      var ul = ui.el("ul", { class: "q-choices" });
      /* dir=rtl عشان bidi.js ما يلفّش صف الاختيار كله في bdi ويقلب ترتيب المفتاح والنص */
      ul.setAttribute("dir", "rtl");
      var order = shuffle(q.choices.map(function (_, k) { return k; }));
      order.forEach(function (origIdx, pos) {
        var b = ui.el("button", { type: "button", class: "choice" });
        b.innerHTML = choiceHTML(q, origIdx, pos);
        b.addEventListener("click", function () {
          var ok = origIdx === q.answer;
          ul.querySelectorAll(".choice").forEach(function (x) { x.disabled = true; });
          if (ok) b.classList.add("is-correct");
          else {
            b.classList.add("is-wrong");
            ul.querySelectorAll(".choice").forEach(function (x) {
              if (+x.getAttribute("data-orig") === q.answer) x.classList.add("is-correct");
            });
            var d = diagOf(sid, origIdx);
            if (d) box.appendChild(diagBox(sid, origIdx, q));
          }
          var done = ui.el("p", { class: "small muted", text: ok ? "✔ صح — المشكلة اتعالجت." : "لسه محتاج مراجعة للفكرة دي." });
          box.appendChild(done);
          if (ok) store.queueClear(sid);
        });
        b.setAttribute("data-orig", String(origIdx));
        var li = ui.el("li"); li.appendChild(b); ul.appendChild(li);
      });
      box.appendChild(ul);
      var close = ui.el("button", { class: "btn btn-sm btn-ghost", type: "button" }, "إغلاق");
      close.addEventListener("click", function () { modal.remove(); });
      box.appendChild(close);
      modal.appendChild(box);
      modal.addEventListener("click", function (e) { if (e.target === modal) modal.remove(); });
      document.body.appendChild(modal);
    }

    /* ---------- المقالي ---------- */
    function renderEssay(it) {
      var e = it.essay;
      var ans = st.answers[st.i];
      var card = ui.el("div", { class: "essay" });
      var head = ui.el("div", { class: "head" });
      head.innerHTML = '<span class="chip chip-accent">سؤال مقالي ' + ar(st.i + 1) + "</span>" +
        '<span class="chip">' + ar(e.marks) + " درجات</span>" +
        '<span class="chip chip-info">' + esc(SKILL[e.skill] ? SKILL[e.skill].title : "") + "</span>";
      card.appendChild(head);
      var txt = ui.el("div", { class: "body" }, cleanMath(e.text));
      card.appendChild(txt);
      var ta = ui.el("textarea", { placeholder: "اكتب خطوات حلك هنا (اختياري — التصحيح ذاتي)", "aria-label": "إجابة السؤال المقالي" });
      ta.value = ans && ans.text ? ans.text : "";
      card.appendChild(ta);

      var sm = ui.el("div", { class: "selfmark" });
      var opts = [
        { k: 0, label: "٠ — مش عارف" },
        { k: Math.ceil(e.marks / 2), label: ar(Math.ceil(e.marks / 2)) + " — جزئي" },
        { k: e.marks, label: ar(e.marks) + " — كامل" }
      ];
      opts.forEach(function (o) {
        var b = ui.el("button", { type: "button" }, o.label);
        if (ans && ans.marks === o.k) b.classList.add("is-on");
        b.addEventListener("click", function () {
          sm.querySelectorAll("button").forEach(function (x) { x.classList.remove("is-on"); });
          b.classList.add("is-on");
          st.answers[st.i] = {
            qid: e.id, lesson: e.lesson, skill: e.skill, essay: true,
            choice: -1, correct: o.k === e.marks, text: ta.value,
            marks: o.k, maxMarks: e.marks, ms: (st.spent[e.id] || 0) + (now() - st.enteredAt), hint: false
          };
          st.spent[e.id] = st.answers[st.i].ms;
          paintHead();
        });
      });
      card.appendChild(sm);
      var solBtn = ui.el("button", { class: "btn btn-sm btn-ghost", type: "button" }, "شوف الحل النموذجي ومعايير التصحيح");
      solBtn.addEventListener("click", function () {
        if (card.querySelector(".sol-box")) { card.querySelector(".sol-box").remove(); return; }
        var box = ui.el("div", { class: "sol-box" });
        var steps = (e.solution || []).map(function (s) {
          return "<li><span class='math'>" + esc(s.math) + "</span>" + (s.note ? " — " + esc(s.note) : "") + "</li>";
        }).join("");
        box.innerHTML = "<strong>الحل النموذجي:</strong><ol>" + steps + "</ol>" +
          '<ul class="rubric">' + (e.rubric || []).map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ul>";
        card.appendChild(box);
      });
      card.appendChild(solBtn);

      var acts = ui.el("div", { class: "q-actions" });
      acts.appendChild(ui.el("span", { class: "spacer" }));
      var prev = ui.el("button", { class: "btn btn-sm btn-ghost", type: "button" }, "السابق");
      prev.disabled = st.i === 0;
      prev.addEventListener("click", function () { leave(e.id); st.i = Math.max(0, st.i - 1); render(); });
      acts.appendChild(prev);
      var next = ui.el("button", { class: "btn btn-sm", type: "button" }, st.i === total - 1 ? "سلّم وشوف النتيجة" : "التالي");
      next.addEventListener("click", function () {
        if (!st.answers[st.i]) {
          st.answers[st.i] = { qid: e.id, lesson: e.lesson, skill: e.skill, essay: true, choice: -1,
                               correct: false, text: ta.value, marks: 0, maxMarks: e.marks, ms: 0, hint: false };
        } else { st.answers[st.i].text = ta.value; }
        leave(e.id);
        if (st.i === total - 1) confirmSubmit();
        else { st.i++; render(); }
      });
      acts.appendChild(next);
      card.appendChild(acts);
      body.appendChild(card);
      enter();
    }

    /* ---------- التسليم ---------- */
    function confirmSubmit() {
      if (st.done) return;
      var answered = st.answers.filter(Boolean).length;
      var unanswered = total - answered;
      if (unanswered > 0) {
        if (!window.confirm("فاضل " + ar(unanswered) + " سؤال من غير إجابة. تسلّم برضه؟")) return;
      }
      submit(false);
    }

    function submit(timedOut) {
      if (st.done) return;
      st.done = true;
      clearInterval(st.timer);
      var marks = 0, maxMarks = totalMarks();
      var items = [];
      st.items.forEach(function (it, k) {
        var a = st.answers[k];
        if (it.type === "essay") {
          var e = it.essay;
          items.push({ qid: e.id, lesson: e.lesson, skill: e.skill, type: "essay", essayId: e.id,
                       choice: a ? a.choice : -1, correct: a ? !!a.correct : false,
                       marks: a ? a.marks : 0, maxMarks: e.marks, ms: a ? a.ms : 0,
                       hint: false, text: a ? a.text : "" });
          marks += a ? a.marks : 0;
        } else {
          var rec = IDX[it.qid];
          var corr = !!(a && a.correct);
          items.push({ qid: it.qid, lesson: rec.lesson, skill: rec.skill, type: "mcq",
                       choice: a ? a.choice : -1, correct: corr,
                       marks: a ? (corr ? (it.marks || 1) : 0) : 0, maxMarks: it.marks || 1,
                       ms: a ? a.ms : 0, hint: !!(a && a.hint) });
          marks += a ? (corr ? (it.marks || 1) : 0) : 0;
        }
      });
      /* مهارات */
      var perSkill = {};
      items.forEach(function (it) {
        if (!it.skill) return;
        var s = perSkill[it.skill] || (perSkill[it.skill] = { c: 0, t: 0, marks: 0, max: 0 });
        s.t++; s.max += it.maxMarks; s.marks += it.marks;
        if (it.correct) s.c++;
        if (it.type === "mcq") store.recordSkill(it.skill, it.correct);
        if (it.type === "mcq" && !it.correct) store.queueAdd(it.qid);
        if (it.type === "mcq" && it.correct) store.queueClear(it.qid);
      });
      var attempt = {
        id: uid(), assessmentId: cfg.id, kind: cfg.kind, title: cfg.title, mode: st.mode,
        startedAt: st.startedAt, endedAt: now(), durationSec: Math.round((now() - st.startedAt) / 1000),
        timedOut: !!timedOut, marks: marks, maxMarks: maxMarks,
        pct: maxMarks ? Math.round(100 * marks / maxMarks) : 0,
        items: items, perSkill: perSkill
      };
      store.save(attempt);
      location.href = "result.html?attempt=" + encodeURIComponent(attempt.id);
    }

    if (st.mode === "timed" && cfg.minutes) st.timer = setInterval(tick, 1000);
    render();
    return st;
  }

  /* ====================== تحديد الاسم من الرابط ====================== */
  function param(name) {
    var m = new RegExp("[?&]" + name + "=([^&]*)").exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : null;
  }

  function resolve() {
    var A = DATA.assessments, P = DATA.papers, D = DATA.diagnostic;
    var mode = param("m") === "practice" ? "practice" : "timed";
    var id = param("a"), pid = param("p"), retest = param("retest"), sid = param("skill"), diag = param("d");
    if (retest) {
      var items = itemsForRetest();
      return { title: "إعادة اختبار الأسئلة اللي غلطت فيها", kind: "retest", id: "retest",
               mode: mode, minutes: Math.max(5, Math.ceil(items.length * 1.2)), items: items };
    }
    if (sid) {
      var si = itemsForSkill(sid);
      var t = SKILL[sid] ? SKILL[sid].title : "تدريب مهارة";
      return { title: "تدريب مهارة: " + t, kind: "skill", id: "skill-" + sid, mode: mode,
               minutes: Math.max(5, si.length), items: si };
    }
    if (diag) {
      var ditems = D.items.map(function (it) { return { type: "mcq", qid: it.qid, marks: 1, _skill: it.skill }; });
      return { title: D.title, kind: "diagnostic", id: "diagnostic", mode: "practice",
               minutes: D.minutes, items: ditems };
    }
    if (pid) {
      var paper = null;
      (P.papers || []).forEach(function (p) { if (p.id === pid) paper = p; });
      if (!paper) return null;
      var items = paper.mcq.map(function (it) { return { type: "mcq", qid: it.qid, marks: it.marks || 1 }; });
      paper.essay.forEach(function (e) { items.push({ type: "essay", essay: e, marks: e.marks }); });
      return { title: paper.title, kind: "paper", id: paper.id, mode: mode,
               minutes: paper.minutes, items: items, paper: paper };
    }
    if (id) {
      var def = null;
      ["quizzes", "unitTests", "monthly"].forEach(function (k) {
        (A[k] || []).forEach(function (d) { if (d.id === id) def = d; });
      });
      if (!def) return null;
      return { title: def.title, kind: def.kind, id: def.id, mode: mode,
               minutes: def.minutes, items: itemsForAssessment(def), def: def };
    }
    return null;
  }

  /* ====================== تشخيص جاهز للتقارير ====================== */
  function diagnoseItem(it) {
    if (it.type === "essay") return null;
    if (it.correct) return null;
    var d = diagOf(it.qid, it.choice);
    var rec = IDX[it.qid];
    var sim = similarTo(it.qid);
    return {
      qid: it.qid, text: rec ? rec.q.text : "", skill: rec ? rec.skillTitle : "",
      chosen: rec && it.choice >= 0 ? rec.q.choices[it.choice] : "",
      right: rec ? rec.q.choices[rec.q.answer] : "",
      name: d ? (d.m === "general" ? "" : d.name) : "", why: d ? d.why : "",
      step: d ? d.step : "", hint: d ? d.hint : "", sim: sim
    };
  }

  MT.exam = {
    load: loadAll, data: DATA, index: IDX, skills: SKILL, lessons: LESSON,
    store: store, session: session, resolve: resolve, param: param,
    diagnoseItem: diagnoseItem, diagOf: diagOf, similarTo: similarTo, qOf: qOf,
    solutionHTML: function (q) {
      return "<ol>" + (q.solution || []).map(function (s) {
        var math = typeof s === "string" ? s : (s.math || "");
        var note = typeof s === "string" ? "" : (s.note || "");
        return "<li><span class='math'>" + math + "</span>" + (note ? " — " + note : "") + "</li>";
      }).join("") + "</ol>";
    },
    cleanMath: cleanMath, choiceHTML: choiceHTML, isProseMath: isProseMath,
    fmt: fmt, ar: ar
  };
})();
