/* ============================================================
   مشغّل الدرس الموحّد — شريط واحد فوق أول قسم في كل صفحة درس.
   يشغّل مقاطع الدرس ورا بعض بالترتيب، ويمشي بالتظليل والتمرير مع الصوت،
   وبيوقف لوحده أول ما المستخدم يلمس مشغّل مقطع بنفسه.
   لا يلمس أي مشغّل موجود: التظليل اليدوي والسحب على الشريط زي ما هما.
   ============================================================ */
(function () {
  'use strict';

  function ar(n) {
    return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
  }
  function fmt(s) {
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s / 60), x = Math.floor(s % 60);
    return (m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x;
  }
  function digits(t) {
    return parseInt(String(t).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/[^\d]/g, ''), 10);
  }

  function init() {
    var doc = document;
    var blocks = [], bar = null, heroBtn = null, dur = [];
    var mode = null;          /* 'all' | 'bar' | null */
    var idx = -1, paused = false, synth = false, lastOn = null, timer = null;
    var el = {};

    /* ---------- بناء الشريط ---------- */
    var dock = doc.createElement('div');
    dock.className = 'lesson-dock';
    dock.setAttribute('role', 'group');
    dock.setAttribute('aria-label', 'مشغّل الدرس');
    dock.innerHTML = '<div class="ld-in">' +
      '<button class="ld-btn ld-main" type="button" data-ld="toggle" aria-pressed="false">' +
        '<span class="ld-ico" aria-hidden="true"></span><span class="ld-lbl">شغّل الدرس كله</span></button>' +
      '<button class="ld-btn" type="button" data-ld="stop">إيقاف</button>' +
      '<span class="ld-count" aria-live="polite">المقطع <bdi>١</bdi> من <bdi>١</bdi></span>' +
      '<span class="ld-title"></span>' +
      '<div class="ld-track" role="slider" tabindex="0" aria-label="موضع التشغيل" ' +
        'aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i class="ld-fill"></i></div>' +
      '<span class="ld-time">00:00 / 00:00</span>' +
      '</div>';

    /* ---------- المشغّلات الموجودة في الصفحة ---------- */
    blocks = [].slice.call(doc.querySelectorAll('.audioblk')).filter(function (b) {
      return b.querySelector('audio') && b.querySelector('[data-play]');
    });
    bar = doc.getElementById('audiobar');
    if (bar) heroBtn = doc.querySelector('.play-all [data-play]') || doc.querySelector('[data-play]');

    if (!blocks.length && !(bar && heroBtn)) return;   /* صفحة من غير صوت */

    var first = doc.querySelector('section.part') || doc.querySelector('section');
    if (first && first.parentNode) first.parentNode.insertBefore(dock, first);
    else (doc.querySelector('main') || doc.body).appendChild(dock);

    el.toggle = dock.querySelector('[data-ld="toggle"]');
    el.stop = dock.querySelector('[data-ld="stop"]');
    el.count = dock.querySelector('.ld-count');
    el.title = dock.querySelector('.ld-title');
    el.track = dock.querySelector('.ld-track');
    el.fill = dock.querySelector('.ld-fill');
    el.time = dock.querySelector('.ld-time');
    el.lbl = dock.querySelector('.ld-lbl');

    /* تحت الهيدر الثابت */
    var mast = doc.querySelector('.masthead');
    function place() {
      if (!mast) return;
      var h = mast.getBoundingClientRect().height || 0;
      dock.style.insetBlockStart = h + 'px';
    }
    place();
    window.addEventListener('resize', place, { passive: true });

    /* ---------- أدوات ---------- */
    function total() { return blocks.length || dur.length; }

    function titleOf(b) {
      var sec = b.closest ? b.closest('section') : null;
      var h = sec ? sec.querySelector('h2') : null;
      if (!h) h = (sec && sec.querySelector('h1')) || doc.querySelector('main h1') || doc.querySelector('h1');
      return h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
    }

    function paintCount(i) {
      var t = total();
      var n = Math.max(1, Math.min(i + 1, t || 1));
      el.count.innerHTML = 'المقطع <bdi>' + ar(n) + '</bdi> من <bdi>' + ar(t || 1) + '</bdi>';
    }

    function paintProgress(fraction, cur, d) {
      fraction = Math.max(0, Math.min(1, fraction || 0));
      el.fill.style.width = (fraction * 100).toFixed(2) + '%';
      el.track.setAttribute('aria-valuenow', Math.round(fraction * 100));
      if (d > 0) {
        el.time.textContent = fmt(cur) + ' / ' + fmt(d);
        el.track.setAttribute('aria-valuetext', fmt(cur) + ' من ' + fmt(d));
      }
    }

    function setLabel(playing) {
      el.lbl.textContent = playing ? 'إيقاف مؤقت' : 'شغّل الدرس كله';
      el.toggle.setAttribute('aria-pressed', playing ? 'true' : 'false');
    }

    function paint() {
      if (mode === 'all') {
        var b = blocks[idx];
        if (!b) return;
        var au = b.querySelector('audio');
        paintCount(idx);
        el.title.textContent = titleOf(b);
        var d = (au.duration && isFinite(au.duration)) ? au.duration : (parseFloat(b.getAttribute('data-dur')) || 0);
        paintProgress(d ? au.currentTime / d : 0, au.currentTime || 0, d);
        setLabel(!au.paused);
      } else if (mode === 'bar') {
        paintBar();
      }
    }

    function follow() {
      var on = (mode === 'bar')
        ? doc.querySelector('.nb li.on')
        : (blocks[idx] && blocks[idx].querySelector('.abtext .s.on'));
      if (!on || on === lastOn) return;
      lastOn = on;
      var r = on.getBoundingClientRect(), vh = window.innerHeight;
      var topGuard = dock.getBoundingClientRect().bottom + 16;
      if (r.top < topGuard || r.bottom > vh - 72) {
        try { on.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { on.scrollIntoView(); }
      }
    }

    function tick() { paint(); follow(); }

    function startClock() {
      stopClock();
      timer = window.setInterval(tick, 500);
    }
    function stopClock() {
      if (timer) { window.clearInterval(timer); timer = null; }
    }

    /* ---------- وضع المقاطع (11 صفحة) ---------- */
    function playBlock(i) {
      var b = blocks[i];
      if (!b) return;
      var au = b.querySelector('audio'), btn = b.querySelector('[data-play]');
      synth = true;
      try {
        if (au.paused) btn.click();
        else { var p = au.play(); if (p && p.catch) p.catch(function () {}); }
      } catch (e) {}
      synth = false;
      paused = false;
      lastOn = null;
      paint();
      follow();
    }

    function nextBlock() {
      idx += 1;
      if (idx >= blocks.length) { finish(); return; }
      var au = blocks[idx].querySelector('audio');
      try { au.currentTime = 0; } catch (e) {}
      playBlock(idx);
    }

    blocks.forEach(function (b, i) {
      var au = b.querySelector('audio');
      au.addEventListener('ended', function () {
        if (mode === 'all' && i === idx) nextBlock();
      });
      au.addEventListener('timeupdate', function () {
        if (mode === 'all' && i === idx) paint();
      });
      au.addEventListener('play', function () {
        if (mode === 'all' && i !== idx) { idx = i; paint(); }
      });
    });

    /* ---------- وضع الشريط السفلي (3-1 و6-1) ---------- */
    var secs = [].slice.call(doc.querySelectorAll('section.part[data-times]'));
    dur = secs.map(function (s) {
      try {
        var T = JSON.parse(s.getAttribute('data-times') || '[]');
        return T.length ? +T[T.length - 1][1] : 0;
      } catch (e) { return 0; }
    });

    function barIndex() {
      var cnt = bar && bar.querySelector('.ab-count');
      var n = cnt ? digits((cnt.querySelector('bdi') || cnt).textContent) : 1;
      return (n && n > 0) ? n - 1 : 0;
    }

    function paintBar() {
      if (!bar) return;
      var i = barIndex();
      idx = i;
      paintCount(i);
      var t = bar.querySelector('.ab-title');
      el.title.textContent = t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
      var fill = bar.querySelector('.ab-progress i');
      var frac = 0;
      if (fill) {
        var w = parseFloat(fill.style.width) || 0;
        frac = w > 1 ? w / 100 : w;
      }
      var d = dur[i] || 0;
      paintProgress(frac, frac * d, d);
      var tog = bar.querySelector('[data-act="toggle"]');
      var playing = !bar.hasAttribute('hidden') && tog && tog.getAttribute('aria-label') === 'إيقاف مؤقت';
      setLabel(!!playing);
      if (bar.hasAttribute('hidden') && mode === 'bar') cancel();
    }

    if (bar) {
      new MutationObserver(function () {
        if (mode === 'bar') paintBar();
      }).observe(bar, {
        attributes: true, childList: true, subtree: true, characterData: true,
        attributeFilter: ['hidden', 'style', 'class', 'aria-label']
      });
    }

    /* ---------- التشغيل الكامل ---------- */
    function startAll() {
      lastOn = null;
      if (blocks.length) {
        mode = 'all';
        idx = -1;
        nextBlock();
      } else if (bar && heroBtn) {
        mode = 'bar';
        synth = true;
        try { heroBtn.click(); } catch (e) {}
        synth = false;
        window.setTimeout(paintBar, 120);
        window.setTimeout(paintBar, 600);
      }
      startClock();
      setLabel(true);
    }

    function pauseAll() {
      if (mode === 'all' && blocks[idx]) {
        var au = blocks[idx].querySelector('audio');
        try { au.pause(); } catch (e) {}
      } else if (mode === 'bar' && bar) {
        var tog = bar.querySelector('[data-act="toggle"]');
        synth = true;
        if (tog && tog.getAttribute('aria-label') === 'إيقاف مؤقت') { try { tog.click(); } catch (e) {} }
        synth = false;
      }
      paused = true;
      setLabel(false);
      stopClock();
    }

    function resumeAll() {
      if (mode === 'all' && blocks[idx]) {
        playBlock(idx);
      } else if (mode === 'bar' && bar) {
        var tog = bar.querySelector('[data-act="toggle"]');
        synth = true;
        if (tog && tog.getAttribute('aria-label') !== 'إيقاف مؤقت') { try { tog.click(); } catch (e) {} }
        synth = false;
      }
      paused = false;
      setLabel(true);
      startClock();
    }

    function cancel() {           /* المستخدم لمَس مشغّل مقطع: رجوع للتحكم اليدوي */
      mode = null;
      paused = false;
      stopClock();
      setLabel(false);
      el.title.textContent = '';
    }

    function finish() {
      mode = null;
      idx = blocks.length - 1;
      stopClock();
      setLabel(false);
      paint();
    }

    function stopAll() {
      if (mode === 'all' && blocks[idx]) {
        try { blocks[idx].querySelector('audio').pause(); } catch (e) {}
      } else if (mode === 'bar' && bar) {
        var tog = bar.querySelector('[data-act="toggle"]');
        synth = true;
        if (tog && tog.getAttribute('aria-label') === 'إيقاف مؤقت') { try { tog.click(); } catch (e) {} }
        var close = bar.querySelector('[data-act="close"]');
        if (close) { try { close.click(); } catch (e) {} }
        synth = false;
      }
      mode = null;
      paused = false;
      idx = -1;
      lastOn = null;
      stopClock();
      setLabel(false);
      el.title.textContent = '';
      paintCount(-1);
      paintProgress(0, 0, 0);
      el.time.textContent = '00:00 / 00:00';
    }

    el.toggle.addEventListener('click', function () {
      if (!mode) { startAll(); return; }
      if (paused) resumeAll(); else pauseAll();
    });
    el.stop.addEventListener('click', stopAll);

    /* السحب على شريط الشريط الموحّد = تقديم داخل المقطع الحالي */
    function seekTo(clientX) {
      if (mode !== 'all' || !blocks[idx]) return;
      var r = el.track.getBoundingClientRect();
      if (!r.width) return;
      var f = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
      var au = blocks[idx].querySelector('audio');
      var d = (au.duration && isFinite(au.duration)) ? au.duration : (parseFloat(blocks[idx].getAttribute('data-dur')) || 0);
      if (d) { try { au.currentTime = f * d; } catch (e) {} paint(); }
    }
    el.track.addEventListener('pointerdown', function (e) {
      if (mode !== 'all') return;
      try { el.track.setPointerCapture(e.pointerId); } catch (err) {}
      seekTo(e.clientX);
      function move(ev) { seekTo(ev.clientX); }
      function up() {
        el.track.removeEventListener('pointermove', move);
        el.track.removeEventListener('pointerup', up);
      }
      el.track.addEventListener('pointermove', move);
      el.track.addEventListener('pointerup', up);
    });
    el.track.addEventListener('keydown', function (e) {
      if (mode !== 'all' || !blocks[idx]) return;
      var au = blocks[idx].querySelector('audio');
      if (e.key === 'ArrowLeft') { try { au.currentTime = Math.max(0, au.currentTime - 5); } catch (er) {} e.preventDefault(); }
      if (e.key === 'ArrowRight') { try { au.currentTime = au.currentTime + 5; } catch (er) {} e.preventDefault(); }
      paint();
    });

    /* أي لمسة يدوية على مشغّل مقطع أو الشريط السفلي = إلغاء التشغيل الكامل */
    doc.addEventListener('click', function (e) {
      if (!mode || synth) return;
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('.audioblk') || t.closest('#audiobar') || t.closest('.play-all')) cancel();
    }, true);
    doc.addEventListener('pointerdown', function (e) {
      if (!mode || synth) return;
      var t = e.target;
      if (t && t.closest && t.closest('.abtrack')) cancel();
    }, true);

    paintCount(-1);
    setLabel(false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { try { init(); } catch (e) {} });
  } else {
    try { init(); } catch (e) {}
  }
})();
