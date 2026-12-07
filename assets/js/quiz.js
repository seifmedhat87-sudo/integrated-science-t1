/* محرك الاختبار: 10–15 سؤال اختيار من متعدد، تصحيح فوري، شرح من الكتاب، نتيجة نهائية.
   البيانات تأتي من <script type="application/json" id="quiz-data"> داخل صفحة الدرس. */
(function () {
  "use strict";

  var root = document.querySelector("[data-quiz]");
  if (!root) return;

  var dataEl = document.getElementById("quiz-data");
  var QS = dataEl ? JSON.parse(dataEl.textContent) : [];
  if (!QS.length) return;

  var storeKey = "sci:" + (root.getAttribute("data-quiz") || "x") + ":best";
  var LET = ["أ", "ب", "ج", "د"];
  var i = 0, answered = 0, right = 0, log = [];
  var locked = false;

  var elNo = root.querySelector("[data-qno]");
  var elText = root.querySelector("[data-qtext]");
  var elOpts = root.querySelector("[data-opts]");
  var elFb = root.querySelector("[data-fb]");
  var elNext = root.querySelector("[data-next]");
  var elBar = root.querySelector("[data-qbar]");
  var elPct = root.querySelector("[data-qpct]");
  var elCount = root.querySelector("[data-qcount]");
  var elScore = root.querySelector("[data-qscore]");
  var elQ = root.querySelector("[data-qwrap]");
  var elResult = root.querySelector("[data-result]");

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function paintProgress() {
    var pct = Math.round((answered / QS.length) * 100);
    if (elBar) elBar.style.width = pct + "%";
    if (elPct) elPct.textContent = pct + "%";
    if (elCount) elCount.textContent = "السؤال " + (i + 1) + " من " + QS.length;
    if (elScore) elScore.innerHTML = "الإجابات الصحيحة <b>" + right + "</b> من " + QS.length;
  }

  function render() {
    var q = QS[i];
    locked = false;
    elNo.textContent = String(i + 1);
    elText.innerHTML = q.q;
    elOpts.innerHTML = "";
    elFb.className = "fb";
    elFb.innerHTML = "";
    elNext.disabled = true;
    elNext.textContent = i === QS.length - 1 ? "اعرض النتيجة" : "السؤال التالي";

    q.opts.forEach(function (o, k) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "opt";
      b.innerHTML = '<span class="ol">' + LET[k] + "</span><span>" + o + "</span>";
      b.addEventListener("click", function () { choose(k); });
      elOpts.appendChild(b);
    });
    paintProgress();
  }

  function choose(k) {
    if (locked) return;
    locked = true;
    var q = QS[i];
    var btns = elOpts.querySelectorAll(".opt");
    var ok = k === q.a;
    answered++;
    if (ok) right++;
    log.push({ n: i + 1, ok: ok });

    btns.forEach(function (b, idx) {
      b.disabled = true;
      if (idx === q.a) b.classList.add("correct");
      else if (idx === k) b.classList.add("wrong");
      else b.classList.add("dim");
    });

    elFb.className = "fb show " + (ok ? "ok" : "no");
    elFb.innerHTML =
      '<span class="verdict">' + (ok ? "إجابة صحيحة" : "إجابة غير صحيحة — الصحيح: " + LET[q.a]) + "</span>" +
      '<div class="why">' + q.why + (q.ref ? '<span class="pin">المرجع: الكتاب المدرسي، ' + q.ref + "</span>" : "") + "</div>";

    elNext.disabled = false;
    paintProgress();
  }

  elNext.addEventListener("click", function () {
    if (i < QS.length - 1) {
      i++;
      render();
      root.querySelector(".qcard").scrollIntoView({ block: "nearest", behavior: "smooth" });
    } else {
      finish();
    }
  });

  function finish() {
    var pct = Math.round((right / QS.length) * 100);
    elQ.style.display = "none";
    elResult.classList.add("show");
    var best = 0;
    try { best = parseInt(localStorage.getItem(storeKey) || "0", 10) || 0; } catch (e) { best = 0; }
    var isBest = pct > best;
    if (isBest) { try { localStorage.setItem(storeKey, String(pct)); } catch (e) {} }

    var msg;
    if (pct >= 90) msg = "ممتاز. أتقنت الدرس، ويمكنك الانتقال إلى الدرس التالي بثقة.";
    else if (pct >= 75) msg = "جيد جدًا. راجع النقاط التي أخطأت فيها، ثم أعد الاختبار.";
    else if (pct >= 50) msg = "مقبول. اقرأ الدرس مرة أخرى مع التركيز على شرح كل سؤال، ثم أعد المحاولة.";
    else msg = "تحتاج إلى مراجعة. اقرأ الدرس من البداية ثم عد إلى الاختبار، فكل إجابة لها شرح من الكتاب.";

    var wrongList = log.filter(function (x) { return !x.ok; });

    elResult.innerHTML =
      '<div class="scorebox"><div class="big">' + right + "<small> / " + QS.length + "</small></div>" +
      "<div><h3>نتيجتك " + pct + "%</h3><p class=\"msg\">" + msg + "</p>" +
      '<p class="pin">' + (isBest && best > 0 ? "أفضل نتيجة جديدة لك في الدرس." : (best ? "أفضل نتيجة سابقة: " + best + "%." : "")) + "</p></div></div>" +
      '<div class="actions"><button class="btn btn-primary" type="button" data-again>أعد الاختبار</button>' +
      (root.getAttribute("data-next") ? '<a class="btn btn-ghost" href="' + root.getAttribute("data-next") + '">الدرس التالي</a>' : "") +
      '<a class="btn btn-ghost" href="index.html">كل الدروس</a></div>' +
      (wrongList.length
        ? '<div class="review"><h4>راجع هذه الأسئلة مرة أخرى</h4><ul>' +
          log.map(function (x) {
            return '<li class="' + (x.ok ? "ok" : "no") + '"><span class="rn">' + x.n + '</span><span>سؤال ' + x.n +
              '</span><span class="rk">' + (x.ok ? "صحيح" : "خطأ") + "</span></li>";
          }).join("") + "</ul></div>"
        : '<div class="review"><h4>كل الإجابات صحيحة.</h4></div>');

    elResult.querySelector("[data-again]").addEventListener("click", function () {
      i = 0; answered = 0; right = 0; log = [];
      elResult.classList.remove("show");
      elQ.style.display = "";
      render();
      root.scrollIntoView({ block: "start", behavior: "smooth" });
    });

    // علّم الدرس كمكتمل في الشريط الجانبي/الرئيسية
    try { localStorage.setItem("sci:" + root.getAttribute("data-quiz") + ":done", String(pct)); } catch (e) {}
    document.dispatchEvent(new CustomEvent("quiz:finished", { detail: { pct: pct, id: root.getAttribute("data-quiz") } }));
  }

  render();
})();
