// Ridgewind — small deterministic value noise. No library, no tables
// shipped in: a hash of integer lattice points gives the same hills on
// every machine, so the terrain never changes between runs.

function hash2(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

/** Value noise in [-1, 1] at world position (x, z), cell size `cell`. */
export function valueNoise(x, z, cell, seed) {
  const fx = x / cell;
  const fz = z / cell;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const tx = smooth(fx - ix);
  const tz = smooth(fz - iz);
  const a = hash2(ix, iz, seed) * 2 - 1;
  const b = hash2(ix + 1, iz, seed) * 2 - 1;
  const c = hash2(ix, iz + 1, seed) * 2 - 1;
  const d = hash2(ix + 1, iz + 1, seed) * 2 - 1;
  const ab = a + (b - a) * tx;
  const cd = c + (d - c) * tx;
  return ab + (cd - ab) * tz;
}

/** Fractal noise: several octaves of value noise, still in [-1, 1]. */
export function fbm(x, z, seed) {
  let sum = 0;
  let amp = 0.55;
  let cell = 260;
  for (let o = 0; o < 4; o++) {
    sum += valueNoise(x, z, cell, seed + o * 17) * amp;
    amp *= 0.5;
    cell *= 0.45;
  }
  return sum;
}

/** Deterministic pick from a small range, for scattering trees and clouds. */
export function seededPick(i, seed, min, max) {
  return min + hash2(i, 7919, seed) * (max - min);
}
