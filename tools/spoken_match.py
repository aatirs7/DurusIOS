# Which written translation a spoken one reads: a sample of ayahs is heard by
# Whisper and compared with each text. Only scores are printed. Recordings are
# streamed to this machine for the run and never kept.
import numpy as np, json, os, random, re, difflib, subprocess, unicodedata, urllib.request
from faster_whisper import WhisperModel
lang = os.environ["LANG_"]; part = int(os.environ["PART"]); parts = int(os.environ["PARTS"]); n = int(os.environ["N"])
BASE = {"en": "https://everyayah.com/data/English/Sahih_Intnl_Ibrahim_Walk_192kbps/", "ur": "https://everyayah.com/data/translations/urdu_shamshad_ali_khan_46kbps/"}[lang]
IDS = {"en": [20, 85, 19, 22, 203, 84], "ur": [234, 54, 151, 158, 97, 819]}[lang]
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
chap = json.loads(get("https://api.quran.com/api/v4/chapters"))["chapters"]
keys = [(c["id"], a) for c in chap for a in range(1, c["verses_count"] + 1)]
texts = {i: [t["text"] for t in json.loads(get(f"https://api.quran.com/api/v4/quran/translations/{i}"))["translations"]] for i in IDS}
for i in IDS: assert len(texts[i]) == 6236, (i, len(texts[i]))
def words(t):
    t = re.sub(r"<sup.*?</sup>", "", t); t = re.sub(r"<[^>]+>", "", t)
    t = "".join(c for c in unicodedata.normalize("NFKD", t.lower()) if not unicodedata.combining(c))
    t = t.replace("ي", "ی").replace("ك", "ک").replace("ہ", "ه").replace("ۃ", "ه").replace("ة", "ه")
    return re.findall(r"[^\W\d_]+", t.replace("'", "").replace("’", "").replace("ʿ", "").replace("ʾ", ""))
pick = random.Random(7).sample(range(6236), n)[part::parts]
m = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")
tot = {i: [] for i in IDS}; low = []; best = {i: 0 for i in IDS}
for g in pick:
    s, a = keys[g]
    raw = subprocess.run(["ffmpeg", "-v", "quiet", "-i", "pipe:0", "-ac", "1", "-ar", "16000", "-f", "f32le", "pipe:1"], input=get(f"{BASE}{s:03d}{a:03d}.mp3"), stdout=subprocess.PIPE, check=True).stdout
    f = np.frombuffer(raw, np.float32)
    heard = words(" ".join(x.text for x in m.transcribe(f, language=lang, beam_size=1)[0]))
    r = {i: difflib.SequenceMatcher(None, heard, words(texts[i][g]), autojunk=False).ratio() for i in IDS}
    for i in IDS: tot[i].append(r[i])
    best[max(r, key=r.get)] += 1
    if max(r.values()) == 0 or r[IDS[0]] < 0.6: low.append((f"{s}:{a}", len(heard), len(words(texts[IDS[0]][g])), {i: round(x, 2) for i, x in r.items()}))
print("RESULT", lang, part, json.dumps({"n": len(pick), "mean": {i: round(sum(v) / len(v), 3) for i, v in tot.items()}, "best": best}))
for x in low: print("LOW", x)
