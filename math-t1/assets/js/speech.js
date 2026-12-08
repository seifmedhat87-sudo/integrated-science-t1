/* ==========================================================================
   math-t1 — speech.js
   نطق المصطلحات (عربي/إنجليزي) بمحرك النطق المحلي في المتصفح.
   بدون أي طلب خارجي: Web Speech API فقط.
   ========================================================================== */
(function () {
  "use strict";

  var MT = window.MT;
  var ui = MT.ui;

  var supported = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  var currentBtn = null;

  function clearBtn() {
    if (currentBtn) currentBtn.classList.remove("is-speaking");
    currentBtn = null;
  }

  function speak(text, lang, btn) {
    if (!supported) {
      ui.toast("متصفحك مش بيدعم النطق الصوتي");
      return;
    }
    if (!text) return;
    window.speechSynthesis.cancel();
    clearBtn();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = lang || "en-US";
    u.rate = 0.92;
    var voices = window.speechSynthesis.getVoices() || [];
    var match = voices.filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf(u.lang.toLowerCase().slice(0, 2)) === 0; })[0];
    if (match) u.voice = match;
    if (btn) {
      currentBtn = btn;
      btn.classList.add("is-speaking");
    }
    u.onend = clearBtn;
    u.onerror = clearBtn;
    window.speechSynthesis.speak(u);
  }

  function stop() {
    if (supported) window.speechSynthesis.cancel();
    clearBtn();
  }

  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest("[data-speak]");
    if (!btn) return;
    ev.preventDefault();
    var text = btn.getAttribute("data-speak");
    var lang = btn.getAttribute("data-lang") || "en-US";
    speak(text, lang, btn);
  });

  MT.speech = { speak: speak, stop: stop, supported: supported };
})();
