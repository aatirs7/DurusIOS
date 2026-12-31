/*
  Sound to the 80 bands the listening model hears, 100 rows a second.

  The same numbers as Tilawa's own (MIT, tilawa.dev, @tilawa/core 2.5
  runtime/fbank.ts and audio.ts), which the package keeps to itself: 25 ms
  Povey window, 10 ms step, pre-emphasis 0.97, 20 Hz to 7.6 kHz.
*/
const RATE = 16000;
const WIN = 400;
const HOP = 160;
const N = 512;
export const MELS = 80;
const EPS = 1.1920928955078125e-7;

const mel = (hz: number) => 1127 * Math.log(1 + hz / 700);

type Tables = { window: Float64Array; cos: Float64Array; sin: Float64Array; rev: Uint16Array; bank: { start: number; weights: Float64Array }[] };
let tables: Tables | null = null;
/* Made the first time it is needed, not when the app starts. */
function made(): Tables {
  if (tables) return tables;
  const lo = mel(20);
  const step = (mel(RATE / 2 - 400) - lo) / (MELS + 1);
  const bank = Array.from({ length: MELS }, (_, m) => {
    const [l, c, r] = [lo + m * step, lo + (m + 1) * step, lo + (m + 2) * step];
    let start = -1;
    const w: number[] = [];
    for (let k = 0; k < N / 2; k++) {
      const f = mel((k * RATE) / N);
      const v = Math.min((f - l) / (c - l), (r - f) / (r - c));
      if (v > 0) {
        if (start < 0) start = k;
        w.push(v);
      }
    }
    return { start: Math.max(0, start), weights: Float64Array.from(w) };
  });
  tables = {
    window: Float64Array.from({ length: WIN }, (_, i) => Math.pow(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WIN - 1)), 0.85)),
    cos: Float64Array.from({ length: N / 2 }, (_, k) => Math.cos((-2 * Math.PI * k) / N)),
    sin: Float64Array.from({ length: N / 2 }, (_, k) => Math.sin((-2 * Math.PI * k) / N)),
    rev: Uint16Array.from({ length: N }, (_, i) => {
      let r = 0;
      for (let b = 1, x = i; b < N; b <<= 1, x >>= 1) r = (r << 1) | (x & 1);
      return r;
    }),
    bank,
  };
  return tables;
}

function fft(re: Float64Array, im: Float64Array, { cos, sin, rev }: Tables) {
  for (let i = 0; i < N; i++) {
    const j = rev[i];
    if (i < j) {
      const r = re[i];
      re[i] = re[j];
      re[j] = r;
    }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const half = len >> 1;
    const stride = N / len;
    for (let k = 0; k < half; k++) {
      const wr = cos[k * stride];
      const wi = sin[k * stride];
      for (let a = k; a < N; a += len) {
        const b = a + half;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
    }
  }
}

export class Fbank {
  private left = new Float32Array(0);
  private re = new Float64Array(N);
  private im = new Float64Array(N);

  /* 16 kHz samples in; every row they complete out. */
  push(samples: Float32Array): Float32Array[] {
    const t = made();
    const { re, im } = this;
    const buf = new Float32Array(this.left.length + samples.length);
    buf.set(this.left);
    buf.set(samples, this.left.length);
    const out: Float32Array[] = [];
    let at = 0;
    for (; at + WIN <= buf.length; at += HOP) {
      re.fill(0);
      im.fill(0);
      let mean = 0;
      for (let i = 0; i < WIN; i++) mean += buf[at + i];
      mean /= WIN;
      let prev = buf[at] - mean;
      for (let i = 0; i < WIN; i++) {
        const x = buf[at + i] - mean;
        re[i] = (x - 0.97 * prev) * t.window[i];
        prev = x;
      }
      fft(re, im, t);
      const row = new Float32Array(MELS);
      for (let m = 0; m < MELS; m++) {
        const { start, weights } = t.bank[m];
        let e = 0;
        for (let k = 0; k < weights.length; k++) e += weights[k] * (re[start + k] * re[start + k] + im[start + k] * im[start + k]);
        row[m] = Math.log(Math.max(e, EPS));
      }
      out.push(row);
    }
    this.left = buf.slice(at);
    return out;
  }
}

/*
  The hardware's own rate to 16 kHz, a piece at a time (a windowed sinc). The
  same few positions between two samples come round again and again (one at
  48 kHz, 160 at 44.1), so each one's weights are worked out once: doing it for
  every sample was millions of sines a second, too much for a phone.
*/
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
export class Resampler {
  private held = new Float32Array(0);
  /* Where the next sample out is, in samples in: a whole number and `part` of `parts`. */
  private at = 0;
  private part = 0;
  private readonly parts: number;
  private readonly step: number;
  private readonly taps: number;
  private readonly weights: Float32Array[] = [];
  readonly from: number;
  readonly to: number;
  constructor(from: number, to = RATE) {
    this.from = Math.round(from);
    this.to = to;
    const g = gcd(this.from, to);
    this.parts = to / g;
    this.step = this.from / g;
    this.taps = Math.ceil(16 / this.cutoff());
  }
  private cutoff() {
    return Math.min(1, this.to / this.from) * 0.95;
  }
  private weightsAt(part: number): Float32Array {
    const { taps, parts } = this;
    const had = this.weights[part];
    if (had) return had;
    const cutoff = this.cutoff();
    const w = new Float32Array(taps * 2);
    let norm = 0;
    for (let i = 0; i < w.length; i++) {
      const off = i - taps + 1 - part / parts;
      const x = off * cutoff;
      w[i] = (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * (0.5 + 0.5 * Math.cos((Math.PI * off) / (taps + 1)));
      norm += w[i];
    }
    for (let i = 0; i < w.length; i++) w[i] /= norm;
    this.weights[part] = w;
    return w;
  }
  push(input: Float32Array): Float32Array {
    if (this.from === this.to) return input;
    const { taps, parts, step } = this;
    const buf = new Float32Array(this.held.length + input.length);
    buf.set(this.held);
    buf.set(input, this.held.length);
    const out = new Float32Array(Math.ceil((buf.length * parts) / step) + 1);
    let n = 0;
    while (this.at + this.part / parts + taps < buf.length) {
      const w = this.weightsAt(this.part);
      const first = this.at - taps + 1;
      let s = 0;
      for (let i = first < 0 ? -first : 0; i < w.length; i++) s += buf[first + i] * w[i];
      out[n++] = s;
      this.part += step;
      this.at += Math.floor(this.part / parts);
      this.part %= parts;
    }
    const keep = Math.max(0, this.at - taps);
    this.held = buf.slice(keep);
    this.at -= keep;
    return out.slice(0, n);
  }
}
