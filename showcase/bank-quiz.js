/* ============================================================
   بنك أسئلة تفاعلي — المنطق المشترك لكل صفحات البنوك
   يشتغل على أي صفحة فيها <article class="item">:
     · data-type="mc"   → الاختيارات أزرار، والتصحيح فوري
     · data-type="open" → زر «أظهر الحل»
   الحل نفسه في .solwrap داخل كل سؤال.
   ============================================================ */
(function () {
  'use strict';

  var DIG = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function ar(n) {
    return String(n).split('').map(function (c) { return DIG[+c] || c; }).join('');
  }

  var SPRITE =
    '<svg class="sprite" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' +
      '<symbol id="ic-ok" viewBox="0 0 24 24"><path d="M3.8 12.9l5.6 5.6L20.2 6.3" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></symbol>' +
      '<symbol id="ic-no" viewBox="0 0 24 24"><path d="M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></symbol>' +
    '</svg>';

  var BAR =
    '<div class="qbar" role="region" aria-label="شريط النتيجة">' +
      '<div class="wrap qbar-in">' +
        '<span class="qbar-count">جاوبت <b id="q-count">٠</b> من <b id="q-total">٠</b></span>' +
        '<span class="qbar-score">' +
          '<span class="chip ok"><span class="dot-ic" aria-hidden="true"><svg><use href="#ic-ok"/></svg></span>صح <b id="q-ok">٠</b></span>' +
          '<span class="chip no"><span class="dot-ic" aria-hidden="true"><svg><use href="#ic-no"/></svg></span>غلط <b id="q-no">٠</b></span>' +
        '</span>' +
        '<button type="button" class="btn" id="q-reset">ابدأ من جديد</button>' +
      '</div>' +
      '<div class="qbar-track" aria-hidden="true"><i id="q-fill"></i></div>' +
    '</div>' +
    '<p class="sr-only" role="status" id="q-live"></p>';

  var SUM =
    '<section class="qsum" id="q-sum" hidden aria-labelledby="q-sum-h">' +
      '<h2 id="q-sum-h">نتيجتك</h2>' +
      '<p class="line" id="q-sum-mc"></p>' +
      '<p class="line" id="q-sum-open"></p>' +
      '<p class="verdict" id="q-sum-verdict"></p>' +
      '<button type="button" class="btn" id="q-reset2">ابدأ من جديد</button>' +
    '</section>';

  function init() {
    var items = Array.prototype.slice.call(document.querySelectorAll('article.item'));
    if (!items.length) return;

    var mcTotal = 0, openTotal = 0;
    items.forEach(function (a) {
      if (a.getAttribute('data-type') === 'mc') mcTotal++; else openTotal++;
    });

    document.body.insertAdjacentHTML('afterbegin', SPRITE + BAR);
    items[items.length - 1].insertAdjacentHTML('afterend', SUM);

    var $ = function (id) { return document.getElementById(id); };
    var barCount = $('q-count'), barTotal = $('q-total'), barOk = $('q-ok'),
        barNo = $('q-no'), barFill = $('q-fill'), live = $('q-live'),
        sum = $('q-sum'), sumMc = $('q-sum-mc'), sumOpen = $('q-sum-open'),
        sumVer = $('q-sum-verdict');

    var seen = {};              // index -> 'ok' | 'no' | 'seen'
    var total = items.length;

    function label(art) {
      var el = art.querySelector('.meta .id');
      return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    }

    function counts() {
      var ok = 0, no = 0, n = 0, k;
      for (k in seen) {
        if (seen.hasOwnProperty(k)) {
          n++;
          if (seen[k] === 'ok') ok++;
          else if (seen[k] === 'no') no++;
        }
      }
      return { ok: ok, no: no, n: n };
    }

    function update() {
      var c = counts();
      barCount.textContent = ar(c.n);
      barOk.textContent = ar(c.ok);
      barNo.textContent = ar(c.no);
      barFill.style.width = (c.n / total * 100) + '%';

      if (c.n === total) {
        if (mcTotal) {
          sumMc.hidden = false;
          sumMc.innerHTML = 'الموضوعية: <b>' + ar(c.ok) + '</b> صح · <b>' + ar(c.no) +
            '</b> غلط من <b>' + ar(mcTotal) + '</b>';
        } else {
          sumMc.hidden = true;
        }
        if (openTotal) {
          sumOpen.hidden = false;
          sumOpen.innerHTML = 'المقالية: <b>' + ar(c.n - c.ok - c.no) + '</b> من <b>' +
            ar(openTotal) + '</b> ظهرت حلولها';
        } else {
          sumOpen.hidden = true;
        }
        sumVer.textContent = (c.no === 0)
          ? 'مفيش ولا غلطة في أسئلة الاختيار.'
          : 'راجع الأسئلة اللي غلطت فيها: الحل خطوة بخطوة ظاهر فوق كل سؤال.';
        sum.hidden = false;
      } else {
        sum.hidden = true;
      }
    }

    function reveal(art) {
      var box = art.querySelector('.solwrap');
      if (box) box.hidden = false;
    }

    items.forEach(function (art, idx) {
      var type = art.getAttribute('data-type');

      if (type === 'mc') {
        var btns = Array.prototype.slice.call(art.querySelectorAll('.opt'));
        var right = art.getAttribute('data-answer') || '';
        btns.forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (seen[idx]) return;
            var k = btn.getAttribute('data-k');
            var good = !!right && k === right;

            btns.forEach(function (b) {
              b.disabled = true;
              if (right && b.getAttribute('data-k') === right) b.setAttribute('data-state', 'ok');
            });
            if (!good) btn.setAttribute('data-state', 'no');

            seen[idx] = good ? 'ok' : 'no';
            reveal(art);

            if (live) {
              if (good) {
                live.textContent = 'إجابة صحيحة في السؤال ' + label(art) + '.';
              } else if (right) {
                var t = art.querySelector('.opt[data-k="' + right + '"] .tx');
                live.textContent = 'إجابة خاطئة في السؤال ' + label(art) + '. الصحيح ' +
                  (t ? t.textContent.replace(/\s+/g, ' ').trim() : '') + '.';
              } else {
                live.textContent = 'إجابة خاطئة في السؤال ' + label(art) + '؛ مفيش اختيار صحيح فيه، وشوف الحل.';
              }
            }
            update();
          });
        });
      } else {
        var rb = art.querySelector('.btn-reveal');
        if (rb) {
          rb.addEventListener('click', function () {
            if (seen[idx]) return;
            reveal(art);
            rb.hidden = true;
            seen[idx] = 'seen';
            if (live) live.textContent = 'ظهر حل السؤال ' + label(art) + '.';
            update();
          });
        }
      }
    });

    function reset() {
      seen = {};
      items.forEach(function (art) {
        var box = art.querySelector('.solwrap');
        if (box) box.hidden = true;
        Array.prototype.forEach.call(art.querySelectorAll('.opt'), function (b) {
          b.disabled = false;
          b.removeAttribute('data-state');
        });
        var rb = art.querySelector('.btn-reveal');
        if (rb) { rb.hidden = false; rb.disabled = false; }
      });
      if (live) live.textContent = '';
      update();
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); }
      catch (e) { window.scrollTo(0, 0); }
    }

    $('q-reset').addEventListener('click', reset);
    $('q-reset2').addEventListener('click', reset);

    barTotal.textContent = ar(total);
    update();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
