import re, json, glob, os, sys

order = ["1-1","1-2","2-1","2-2","3-1","3-2","4-1","4-2","5-1","6-1","7-1","8-1","9-1","10-1"]
report = {}
for lid in order:
    f = "lesson-%s.html" % lid
    h = open(f, encoding="utf-8").read()
    title = re.search(r"<h1>(.*?)</h1>", h, re.S).group(1).strip()
    unit = "u1" if re.search(r"الوحدة الأولى", h) else "u2"
    secs = [re.sub(r"<[^>]+>", "", s).strip() for s in
            re.findall(r'<section id="s\d+" class="reveal">\s*<h2[^>]*>(.*?)</h2>', h, re.S)]
    pages = re.search(r"ص\s*([0-9–\-]+)\s*من الكتاب", h)
    m = re.search(r'<script id="quiz-data" type="application/json">(.*?)</script>', h, re.S)
    base = json.loads(m.group(1)) if m else []
    sec_txt = []
    for sm in re.finditer(r'<section id="s(\d+)" class="reveal">(.*?)</section>', h, re.S):
        sec_txt.append((int(sm.group(1)), re.sub(r"<[^>]+>", " ", sm.group(2))))
    out = []
    for q in base:
        qt = re.sub(r"<[^>]+>", " ", q["q"])
        best, bs = 1, -1
        for n, t in sec_txt:
            sc = sum(1 for w in set(re.findall(r"[\u0600-\u06FF]{4,}", qt)) if w in t)
            if sc > bs: best, bs = n, sc
        out.append({"type": "mcq", "q": q["q"], "opts": q["opts"], "a": q["a"],
                    "why": q["why"], "ref": q.get("ref", ""), "difficulty": 2,
                    "skill": "فهم", "concept": "s%d" % best})
    extra_path = "assets/data/src/lesson-%s.json" % lid
    if os.path.exists(extra_path):
        out += json.load(open(extra_path, encoding="utf-8"))
    qs = []
    for i, q in enumerate(out, 1):
        q["id"] = "%s-q%03d" % (lid, i)
        q["lesson"] = lid
        q["unit"] = unit
        q.setdefault("difficulty", 2); q.setdefault("skill", "فهم"); q.setdefault("concept", "s1")
        qs.append(q)
    js = 'window.SCI_BANK=window.SCI_BANK||{};window.SCI_BANK["%s"]=%s;\n' % (lid, json.dumps(
        {"lesson": lid, "title": title, "unit": unit, "questions": qs}, ensure_ascii=False, separators=(",", ":")))
    open("assets/data/bank/lesson-%s.js" % lid, "w", encoding="utf-8").write(js)
    report[lid] = len(qs)

lm = []
for lid in order:
    f = "lesson-%s.html" % lid
    h = open(f, encoding="utf-8").read()
    lm.append({"id": lid, "file": f, "title": re.search(r"<h1>(.*?)</h1>", h, re.S).group(1).strip(),
               "unit": "u1" if re.search(r"الوحدة الأولى", h) else "u2",
               "pages": (re.search(r"ص\s*([0-9–\-]+)\s*من الكتاب", h) or [None, ""])[1],
               "sections": [re.sub(r"^\d+\s*", "", re.sub(r"<[^>]+>", "", s).strip()) for s in
                            re.findall(r'<section id="s\d+" class="reveal">\s*<h2[^>]*>(.*?)</h2>', h, re.S)],
               "q": report[lid]})
open("assets/data/lessons.js", "w", encoding="utf-8").write(
    "window.SCI_LESSONS=%s;\n" % json.dumps({"units": {"u1": "النظام البيئي المائي", "u2": "الغلاف الجوي"}, "total": sum(report.values()), "lessons": lm},
                                            ensure_ascii=False, separators=(",", ":")))
print(json.dumps(report, ensure_ascii=False), "TOTAL", sum(report.values()))
