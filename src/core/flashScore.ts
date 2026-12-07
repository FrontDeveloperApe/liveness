import { FLASH_RGB } from "./challenge.js";
import type { ColorSample, FlashStep } from "./types.js";

function clamp01(n: number): number {
  if (Number.isNaN(n) || !Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function pearson(a: number[], b: number[]): number {
  if (a.length < 3 || a.length !== b.length) return 0;
  const ma = mean(a);
  const mb = mean(b);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    const xa = a[i]! - ma;
    const xb = b[i]! - mb;
    num += xa * xb;
    da += xa * xa;
    db += xb * xb;
  }
  if (da === 0 || db === 0) return 0;
  return num / Math.sqrt(da * db);
}

/** Build expected RGB timeline (piecewise constant) aligned to sample times. */
export function expectedSeries(
  flashes: FlashStep[],
  sampleTimesMs: number[],
  latencyMs = 80,
): { r: number[]; g: number[]; b: number[] } {
  const ends: number[] = [];
  let acc = 0;
  for (const f of flashes) {
    acc += f.durationMs;
    ends.push(acc);
  }
  const r: number[] = [];
  const g: number[] = [];
  const b: number[] = [];
  for (const t of sampleTimesMs) {
    const adj = Math.max(0, t - latencyMs);
    let idx = flashes.length - 1;
    for (let i = 0; i < ends.length; i++) {
      if (adj < ends[i]!) {
        idx = i;
        break;
      }
    }
    const rgb = FLASH_RGB[flashes[idx]?.color ?? "black"];
    r.push(rgb[0]);
    g.push(rgb[1]);
    b.push(rgb[2]);
  }
  return { r, g, b };
}

/**
 * Score how well camera ROI colors track the optical flash challenge.
 * Real faces near a screen typically show partial but correlated reflectance;
 * pre-rendered AI video usually shows near-zero correlation with a fresh random sequence.
 */
export function scoreFlashCorrelation(
  flashes: FlashStep[],
  samples: ColorSample[],
  options?: { latencyMs?: number },
): { score: number; detail: string } {
  if (samples.length < 8) {
    return { score: 0, detail: "insufficient_samples" };
  }
  const times = samples.map((s) => s.tMs);
  const expected = expectedSeries(flashes, times, options?.latencyMs ?? 80);
  const cr = pearson(
    expected.r,
    samples.map((s) => s.r),
  );
  const cg = pearson(
    expected.g,
    samples.map((s) => s.g),
  );
  const cb = pearson(
    expected.b,
    samples.map((s) => s.b),
  );
  // Map correlation [-1,1] → trust [0,1]; require positive coupling.
  const avg = (Math.max(0, cr) + Math.max(0, cg) + Math.max(0, cb)) / 3;
  const score = clamp01(avg);
  return {
    score,
    detail: `pearson_rgb=${cr.toFixed(3)},${cg.toFixed(3)},${cb.toFixed(3)}`,
  };
}

/** Simulate a responsive face ROI for tests / demos. */
export function synthesizeResponsiveSamples(
  flashes: FlashStep[],
  opts?: { fps?: number; latencyMs?: number; noise?: number; mix?: number },
): ColorSample[] {
  const fps = opts?.fps ?? 30;
  const latencyMs = opts?.latencyMs ?? 80;
  const noise = opts?.noise ?? 8;
  const mix = opts?.mix ?? 0.35;
  const total = flashes.reduce((s, f) => s + f.durationMs, 0);
  const samples: ColorSample[] = [];
  const base = { r: 120, g: 95, b: 85 };
  for (let t = 0; t <= total; t += 1000 / fps) {
    const { r, g, b } = expectedSeries(flashes, [t], latencyMs);
    const n = () => (Math.random() - 0.5) * 2 * noise;
    samples.push({
      tMs: t,
      r: clamp01Channel(base.r * (1 - mix) + r[0]! * mix + n()),
      g: clamp01Channel(base.g * (1 - mix) + g[0]! * mix + n()),
      b: clamp01Channel(base.b * (1 - mix) + b[0]! * mix + n()),
      faceConfidence: 0.9,
    });
  }
  return samples;
}

/** Simulate AI video / replay that ignores screen flash. */
export function synthesizeUnresponsiveSamples(
  flashes: FlashStep[],
  opts?: { fps?: number; noise?: number },
): ColorSample[] {
  const fps = opts?.fps ?? 30;
  const noise = opts?.noise ?? 5;
  const total = flashes.reduce((s, f) => s + f.durationMs, 0);
  const samples: ColorSample[] = [];
  let i = 0;
  for (let t = 0; t <= total; t += 1000 / fps) {
    // Deterministic low-amplitude jitter (no Math.random) so correlation stays near 0.
    const wobble = Math.sin(t / 180) * 4;
    const jitter = ((i++ % 7) - 3) * (noise / 6);
    samples.push({
      tMs: t,
      r: clamp01Channel(118 + wobble + jitter),
      g: clamp01Channel(96 + wobble * 0.5 - jitter * 0.3),
      b: clamp01Channel(88 + jitter * 0.2),
      faceConfidence: 0.9,
    });
  }
  return samples;
}

function clamp01Channel(n: number): number {
  return Math.max(0, Math.min(255, n));
}
