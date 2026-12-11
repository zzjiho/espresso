// Small, dependency-free statistics for the benchmark report.

// Wilson score interval for a binomial proportion. Better behaved than the
// normal approximation at the small n and extreme rates this benchmark has.
function wilson(k, n, z = 1.96) {
  if (!n) return { p: null, lo: null, hi: null };
  const p = k / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return {
    p,
    lo: k === 0 ? 0 : Math.max(0, center - half),
    hi: k === n ? 1 : Math.min(1, center + half),
  };
}

function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function mean(xs) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

// Deterministic PRNG so a report is reproducible from its raw rows.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Paired bootstrap over cases: each pair is [armA, armB] for one case (a
// per-case rate or value, already averaged over reps). Resampling cases, not
// rows, keeps reps of the same case from passing as independent evidence.
function pairedBootstrap(pairs, { iters = 2000, seed = 1 } = {}) {
  const diffs = pairs.map(([a, b]) => b - a);
  const n = diffs.length;
  if (!n) return { diff: null, lo: null, hi: null, n: 0 };
  const diff = mean(diffs);
  const rand = mulberry32(seed);
  const means = new Array(iters);
  for (let i = 0; i < iters; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) sum += diffs[Math.floor(rand() * n)];
    means[i] = sum / n;
  }
  means.sort((a, b) => a - b);
  return { diff, lo: means[Math.floor(0.025 * iters)], hi: means[Math.ceil(0.975 * iters) - 1], n };
}

// Interval for a rate measured over several cases with reps: resample the
// per-case means, so five reps of one case count as one observation.
function caseBootstrap(values, { iters = 2000, seed = 1 } = {}) {
  const n = values.length;
  if (!n) return { mean: null, lo: null, hi: null };
  const rand = mulberry32(seed);
  const means = new Array(iters);
  for (let i = 0; i < iters; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) sum += values[Math.floor(rand() * n)];
    means[i] = sum / n;
  }
  means.sort((a, b) => a - b);
  return { mean: mean(values), lo: means[Math.floor(0.025 * iters)], hi: means[Math.ceil(0.975 * iters) - 1] };
}

module.exports = { wilson, median, mean, mulberry32, pairedBootstrap, caseBootstrap };
