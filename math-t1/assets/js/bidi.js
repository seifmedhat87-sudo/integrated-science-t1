/* ==========================================================================
   math-t1 — bidi.js
   بيعزل القطع الرياضية اللي جوه نص عربي في <bdi dir="ltr"> عشان تتقري من
   الشمال لليمين (٢س + ١ = ٠) وما تتقلبش (٠ = ١ + ٢س).
   بيجمع القطعة الواحدة اللي مقسومة على <sup> و <sub> و span.frac قبل ما يلفّها.
   بيشتغل تلقائي على أي محتوى جديد (MutationObserver).
   ========================================================================== */
(function () {
  "use strict";

  var MT = window.MT || (window.MT = {});

  var AR = "سصعجحدمطكنهوفلزقشثبترءؤئاىيآأإ";
  var SUP = "²³⁴";
  var OPS = "=+\\-−–×÷·^<>≤≥≠≈∈∉∪∩∅√%٪/|*";

  var reNum = /^[0-9٠-٩]+([.,٫][0-9٠-٩]+)?$/;
  var reLatin = /^[A-Za-z]$/;
  var reArVar = new RegExp("^[" + AR + "][" + SUP + "]?$");
  var reCoef = new RegExp("^[0-9٠-٩]+[" + AR + "][" + SUP + "]?$");
  var reLatinSup = new RegExp("^[A-Za-z][" + SUP + "]$");
  var reOpOnly = new RegExp("^[" + OPS + "]+$");
  var reBracket = /^[()\[\]{}]$/;
  var reMixed = new RegExp("^[" + AR + "0-9٠-٩A-Za-z" + OPS + SUP + "()\\[\\]{}\\/.,٫]+$");
  var reHasOp = new RegExp("[" + OPS + SUP + "]");
  var reClock = /^[0-9٠-٩]{1,2}:[0-9٠-٩]{2}$/;
  var reHasDigit = /[0-9٠-٩]/;
  var reHasLetter = new RegExp("[" + AR + "A-Za-z]");

  var BLOCK = /^(P|DIV|LI|UL|OL|TD|TH|TR|TABLE|H1|H2|H3|H4|H5|H6|BLOCKQUOTE|FIGCAPTION|FIGURE|CAPTION|DD|DT|DL|SECTION|ARTICLE|HEADER|FOOTER|MAIN|ASIDE|NAV|LABEL|BUTTON|SUMMARY|DETAILS|FORM|BODY)$/;
  var SKIP_TAGS = /^(SCRIPT|STYLE|CODE|PRE|TEXTAREA|SVG|INPUT|SELECT|OPTION|AUDIO|VIDEO|IFRAME)$/;
  var MATH_CLASS = /(^|\s)(math|mrun|frac|surd|var|eq|rad|under)(\s|$)/;
  var INLINE_TAGS = /^(SUP|SUB|I|B|EM|STRONG|SPAN|BDI|SMALL|U|MARK)$/;

  function isMathTok(t) {
    if (!t) return false;
    if (reClock.test(t)) return true;
    if (reNum.test(t) || reLatin.test(t) || reArVar.test(t) || reCoef.test(t) || reLatinSup.test(t)) return true;
    if (reOpOnly.test(t)) return t !== "." && t !== "," && t !== ":" && t !== "-";
    if (reBracket.test(t)) return true;
    if (reMixed.test(t) && reHasOp.test(t)) return true;
    return false;
  }

  function allMath(text) {
    var re = /\S+/g, m, found = false;
    while ((m = re.exec(text))) {
      if (!isMathTok(m[0])) return false;
      found = true;
    }
    return found;
  }

  var CHROME_CLASS = /(^|\s)(site-header|site-footer|player-dock|lesson-toc|skip-link)(\s|$)/;

  function skippedEl(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.classList && el.classList.length && CHROME_CLASS.test(el.className)) return true;
    if (SKIP_TAGS.test(el.tagName)) return true;
    if (el.hasAttribute("dir")) return true;
    if (el.classList && el.classList.contains("math-block")) return true;
    return false;
  }

  function isMathEl(el) {
    if (el.nodeType !== 1) return false;
    if (el.classList && el.classList.length && MATH_CLASS.test(el.className)) return true;
    if (INLINE_TAGS.test(el.tagName) && allMath(el.textContent || "")) return true;
    return false;
  }

  /* تقسيم عقدة نص لوحدات رياضية وغير رياضية */
  function splitText(node) {
    var text = node.nodeValue;
    if (!text || text.length < 2) return [{ node: node, math: false }];
    var re = /\S+/g, m, runs = [], cur = null;
    while ((m = re.exec(text))) {
      var tok = m[0], s = m.index, e = s + tok.length;
      if (isMathTok(tok)) {
        if (cur && !/\S/.test(text.slice(cur.end, s))) {
          cur.end = e;
        } else {
          cur = { start: s, end: e };
          runs.push(cur);
        }
      } else {
        cur = null;
      }
    }
    if (!runs.length) return [{ node: node, math: false }];

    var segs = [], pos = 0;
    runs.forEach(function (r) {
      if (r.start > pos) segs.push({ start: pos, end: r.start, math: false });
      segs.push({ start: r.start, end: r.end, math: true });
      pos = r.end;
    });
    if (pos < text.length) segs.push({ start: pos, end: text.length, math: false });

    var pieces = [], nodeCur = node, cursor = 0;
    segs.forEach(function (seg) {
      if (seg.start > cursor) {
        nodeCur = nodeCur.splitText(seg.start - cursor);
        cursor = seg.start;
      }
      var len = seg.end - seg.start;
      if (nodeCur.nodeValue.length > len) nodeCur.splitText(len);
      pieces.push({ node: nodeCur, math: seg.math });
      nodeCur = nodeCur.nextSibling;
      cursor = seg.end;
    });
    return pieces;
  }

  function wrapGroup(items) {
    if (!items.length) return;
    var text = items.map(function (n) {
      return n.nodeType === 3 ? n.nodeValue : n.textContent || "";
    }).join("");
    if (!reHasOp.test(text)) return;
    if (!reHasDigit.test(text) && !reHasLetter.test(text)) return;
    if (text.replace(/\s/g, "").length < 2) return;
    if (items.length === 1) {
      var only = items[0];
      if (only.nodeType === 1 && (only.classList.contains("math") || only.classList.contains("mrun"))) return;
    }
    var bdi = document.createElement("bdi");
    bdi.setAttribute("dir", "ltr");
    bdi.className = "mrun";
    items[0].parentNode.insertBefore(bdi, items[0]);
    items.forEach(function (n) {
      bdi.appendChild(n);
    });
  }

  function inlinePass(el) {
    var kids = Array.prototype.slice.call(el.childNodes);
    var pieces = [];
    kids.forEach(function (k) {
      if (k.nodeType === 3) {
        splitText(k).forEach(function (p) {
          pieces.push(p);
        });
      } else if (k.nodeType === 1) {
        pieces.push({ node: k, math: isMathEl(k) });
      }
    });
    if (!pieces.length) return;

    var groups = [], cur = null;
    pieces.forEach(function (p) {
      if (p.math) {
        if (!cur) {
          cur = [];
          groups.push(cur);
        }
        cur.push(p.node);
        return;
      }
      if (p.node.nodeType !== 3) {
        cur = null;
        return;
      }
      var txt = p.node.nodeValue;
      if (cur && !/\S/.test(txt)) {
        cur.push(p.node);
      } else {
        cur = null;
      }
    });
    groups.forEach(wrapGroup);
  }

  function walk(el) {
    if (!el || el.nodeType !== 1 || skippedEl(el)) return;
    Array.prototype.slice.call(el.childNodes).forEach(function (k) {
      if (k.nodeType !== 1) return;
      if (skippedEl(k) || isMathEl(k)) return;
      walk(k);
    });
    inlinePass(el);
  }

  function fix(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      if (root.parentNode) fix(root.parentNode);
      return;
    }
    if (root.nodeType !== 1) return;
    if (root === document.body) {
      walk(document.body);
      return;
    }
    var host = root;
    while (host && host !== document.body && !BLOCK.test(host.tagName)) host = host.parentNode;
    walk(host || document.body);
  }

  var obs = null;
  var busy = false;

  function observe() {
    if (!obs || !document.body) return;
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function start() {
    if (obs || !document.body) return;
    walk(document.body);
    obs = new MutationObserver(function (muts) {
      if (busy) return;
      var targets = [];
      muts.forEach(function (mu) {
        if (mu.type === "characterData") targets.push(mu.target);
        else
          mu.addedNodes.forEach(function (nd) {
            if (nd.nodeType === 1 || nd.nodeType === 3) targets.push(nd);
          });
      });
      if (!targets.length) return;
      busy = true;
      obs.disconnect();
      targets.forEach(function (t) {
        if (t.isConnected) fix(t);
      });
      observe();
      busy = false;
    });
    observe();
  }

  MT.bidi = { fix: fix, start: start };
})();
