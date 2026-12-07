#!/usr/bin/env python3
"""Generate per-segment TTS mp3s for a lesson narration.

Usage: python3 build_tts.py --lesson lesson-1-1 [--voice ar-EG-ShakirNeural]
       [--rate -5%] [--budget 100]

Skips segments already generated (so it can be re-run until done).
"""
import argparse, asyncio, glob, os, sys, time, subprocess

def dur(path):
    out = subprocess.run(["ffprobe","-v","error","-show_entries","format=duration",
                          "-of","csv=p=0",path],capture_output=True,text=True).stdout.strip()
    try: return float(out)
    except ValueError: return 0.0

async def synth(text, voice, rate, out):
    import edge_tts
    c = edge_tts.Communicate(text, voice, rate=rate)
    await c.save(out)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lesson", required=True)
    ap.add_argument("--voice", default="ar-EG-ShakirNeural")
    ap.add_argument("--rate", default="-5%")
    ap.add_argument("--budget", type=float, default=100.0)
    a = ap.parse_args()

    base = os.path.dirname(os.path.abspath(__file__))
    srcdir = os.path.join(base, a.lesson)
    outdir = os.path.join(base, "..", "audio", "segments", a.lesson)
    os.makedirs(outdir, exist_ok=True)
    segs = sorted(glob.glob(os.path.join(srcdir, "seg-*.txt")))
    t0 = time.time()
    done = 0
    for p in segs:
        name = os.path.splitext(os.path.basename(p))[0]
        out = os.path.join(outdir, name + ".mp3")
        if os.path.exists(out) and os.path.getsize(out) > 2000 and dur(out) > 1:
            continue
        if time.time() - t0 > a.budget:
            print("BUDGET_STOP")
            break
        text = open(p, encoding="utf-8").read().strip()
        ok = False
        for attempt in range(6):
            try:
                asyncio.run(synth(text, a.voice, a.rate, out))
                if os.path.getsize(out) > 2000:
                    ok = True
                    print(f"OK {name} {dur(out):.1f}s chars={len(text)}", flush=True)
                    done += 1
                    break
            except Exception as e:
                print(f"retry {name} #{attempt} {type(e).__name__}", flush=True)
                time.sleep(4 + 3*attempt)
            if time.time() - t0 > a.budget:
                break
        if not ok:
            print(f"PENDING {name}", flush=True)
            if time.time() - t0 > a.budget:
                print("BUDGET_STOP"); break
    total = sum(dur(os.path.join(outdir, os.path.splitext(os.path.basename(p))[0] + ".mp3"))
                for p in segs if os.path.exists(os.path.join(outdir, os.path.splitext(os.path.basename(p))[0] + ".mp3")))
    have = len([p for p in segs if os.path.exists(os.path.join(outdir, os.path.splitext(os.path.basename(p))[0] + ".mp3")) and dur(os.path.join(outdir, os.path.splitext(os.path.basename(p))[0] + ".mp3"))>1])
    print(f"PROGRESS {have}/{len(segs)} audio_total={total/60:.2f}min new={done}")

if __name__ == "__main__":
    main()
