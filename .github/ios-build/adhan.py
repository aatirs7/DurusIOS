# The prayer alert's sound: the opening of Aaqib Azeez's adhan (Wikimedia Commons, CC0),
# cut at the quietest moment near 27 s, with a short fade. iOS plays an alert sound only
# under 30 s, and only as wav, aiff or caf.
import array, math, sys, wave
src, out = sys.argv[1:3]
w = wave.open(src); rate = w.getframerate(); assert w.getnchannels() == 1 and w.getsampwidth() == 2
a = array.array("h", w.readframes(w.getnframes())); step = rate // 10
loud = [math.sqrt(sum(x * x for x in a[i:i + step]) / step) for i in range(0, len(a) - step, step)]
for s in range(0, 32): print(s, [int(x) for x in loud[s * 10:s * 10 + 10]])
cut = min(range(255, 290), key=lambda i: sum(loud[i - 1:i + 2])) * step + step // 2
a = a[:cut]; fade = int(rate * 0.4)
for k in range(fade): a[-1 - k] = int(a[-1 - k] * k / fade)
o = wave.open(out, "wb"); o.setnchannels(1); o.setsampwidth(2); o.setframerate(rate); o.writeframes(a.tobytes()); o.close()
print("seconds", len(a) / rate)
