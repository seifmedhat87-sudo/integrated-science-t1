#!/usr/bin/env python3
"""Build the listening player data for a lesson.

- Joins audio/segments/<lesson>/seg-XX.mp3 in order (with a small gap) into audio/<lesson>.mp3
- Computes cue start times from the real durations of the segments
- Writes the config JSON into the lesson page (and injects the player block on first run)

If segment mp3s are missing, it estimates timings from word counts (130 wpm) so the
page still works for layout checks; run it again once the audio files are in place.
"""
import argparse, glob, json, os, re, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
GAP = 0.0

def probe(p):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", p], capture_output=True, text=True).stdout.strip()
    try: return float(out)
    except ValueError: return 0.0

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print("FAILED:", " ".join(cmd)); print(r.stderr[-1500:]); sys.exit(1)
    return r

PLAYER = """  <!-- LISTEN:START -->
  <section class="listen" id="listen" aria-label="وضع الاستماع">
    <div class="listen-in">
      <div class="listen-top">
        <span class="kind">وضع الاستماع</span>
        <h2>اسمع الدرس</h2>
        <span class="hint" id="lp-hint">شغّل الصوت، والقسم اللي بيتشرح بيتحدد لوحده</span>
      </div>
      <div class="listen-grid">
        <div class="lp-stage">
          <div class="lp-media" id="lp-media"></div>
          <div class="lp-meta"><span class="lp-badge" id="lp-badge"></span><h3 class="lp-title" id="lp-title"></h3></div>
          <ol class="lp-points" id="lp-points"></ol>
        </div>
        <div>
          <div class="lp-controls">
            <button class="lp-play" id="lp-play" type="button" data-state="paused" aria-label="تشغيل"><i></i></button>
            <div class="lp-main">
              <div class="lp-bar"><input class="lp-seek" id="lp-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="موضع الصوت"></div>
              <div class="lp-times"><b id="lp-cur">0:00</b><span>/</span><span id="lp-dur">—</span></div>
            </div>
            <div class="lp-extra">
              <button class="lp-mini" id="lp-back" type="button" aria-label="ارجع عشر ثوان">&minus;10</button>
              <button class="lp-mini" id="lp-fwd" type="button" aria-label="قدم عشر ثوان">+10</button>
              <button class="lp-mini" id="lp-rate" type="button" aria-label="سرعة القراءة">1&times;</button>
            </div>
          </div>
          <ol class="lp-chips" id="lp-chips"></ol>
        </div>
      </div>
      <audio id="listen-audio" preload="metadata" src="audio/{lesson}.mp3"></audio>
    </div>
  </section>
  <script id="listen-config" type="application/json">{config}</script>
  <!-- LISTEN:END -->
"""

def sections_meta(lesson):
    return json.load(open(os.path.join(HERE, lesson, "sections.json"), encoding="utf-8"))

def build(lesson, force=False):
    page = os.path.join(SITE, lesson + ".html")
    html = open(page, encoding="utf-8").read()
    manifest = json.load(open(os.path.join(HERE, lesson, "manifest.json"), encoding="utf-8"))
    segdir = os.path.join(SITE, "audio", "segments", lesson)
    out_mp3 = os.path.join(SITE, "audio", lesson + ".mp3")

    segs, have_audio = [], 0
    for i, s in enumerate(manifest["segments"], 1):
        mp3 = os.path.join(segdir, s["id"] + ".mp3")
        txt = open(os.path.join(HERE, lesson, s["text_file"]), encoding="utf-8").read()
        words = len(txt.split())
        if os.path.exists(mp3) and probe(mp3) > 2:
            d = probe(mp3); have_audio += 1
        else:
            d = words / 130.0 * 60.0
        segs.append({"id": s["id"], "section": s["section"], "dur": round(d, 3), "words": words})

    real = have_audio == len(segs)
    if real:
        os.makedirs(os.path.dirname(out_mp3), exist_ok=True)
        listf = "/tmp/_concat.txt"
        gapmp3 = None
        if GAP > 0:
            gapmp3 = "/tmp/_gap.mp3"
            if not os.path.exists(gapmp3) or force or probe(gapmp3) < GAP - 0.05:
                run(["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono",
                     "-t", str(GAP), "-c:a", "libmp3lame", "-b:a", "64k", gapmp3])
        with open(listf, "w") as f:
            for i, s in enumerate(segs):
                f.write("file '%s'\n" % os.path.join(segdir, s["id"] + ".mp3"))
                if gapmp3 and i < len(segs) - 1:
                    f.write("file '%s'\n" % gapmp3)
        run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", listf,
             "-ac", "1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "48k",
             "-metadata", "title=شرح درس " + lesson, out_mp3])
        print("audio:", out_mp3, round(probe(out_mp3), 1), "sec",
              round(os.path.getsize(out_mp3) / 1048576, 2), "MB")

    t = 0.0
    cues = []
    for i, s in enumerate(segs):
        cues.append({"t": round(t, 2), "section": s["section"], "id": s["id"]})
        t += s["dur"] + GAP
    total = round(t - GAP, 1)

    cfg = {"key": lesson, "audio": "audio/%s.mp3" % lesson,
           "total": total, "real_audio": real,
           "sections": sections_meta(lesson), "segments": cues}
    cfg_json = json.dumps(cfg, ensure_ascii=False, separators=(",", ":"))

    # head assets
    if 'assets/css/listening.css' not in html:
        html = html.replace('<link rel="stylesheet" href="assets/css/style.css">',
                            '<link rel="stylesheet" href="assets/css/style.css">\n'
                            '<link rel="stylesheet" href="assets/css/listening.css">', 1)
    if 'assets/js/listening.js' not in html:
        html = html.replace('</head>', '<script src="assets/js/listening.js" defer></script>\n</head>', 1)

    block = PLAYER.format(lesson=lesson, config=cfg_json)
    if "<!-- LISTEN:START -->" in html:
        html = re.sub(r"  <!-- LISTEN:START -->.*?<!-- LISTEN:END -->", block.rstrip("\n"), html, count=1, flags=re.S)
    else:
        anchor = '  <div class="wrap">\n    <div class="idea'
        assert anchor in html, "anchor not found"
        html = html.replace(anchor, '  <div class="wrap">\n' + block + '    <div class="idea', 1)
    open(page, "w", encoding="utf-8").write(html)
    print("page:", page, "cues:", len(cues), "total:", total, "s", "real_audio:", real)
    return cfg

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--lesson", default="lesson-1-1")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    build(a.lesson, a.force)
