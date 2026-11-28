// Heat view math: where the selected shots were taken, as "nearby attempts".
// Pure functions, no DOM, so they run in Node tests too.
//
// For each point p of a grid over the half court (court feet: X from the rim,
// Y toward half court):  N(p) = sum over shots of exp(-d^2 / (2 sigma^2)).
// A shot exactly at p adds 1, so N reads in the same units as a raw count.

import { CONFIG, toCourt } from "./efficiency.js";

// Grid points land on whole and half feet, matching ESPN's whole-foot coordinates;
// the court clip trims the half-foot strip behind the baseline.
export const HEAT_BOUNDS = { x0: -25, x1: 25, y0: -5.5, y1: 41.5 };

export function heatGrid(shots, cfg = CONFIG, bounds = HEAT_BOUNDS) {
  const step = cfg.heatStep;
  const sigma = cfg.heatSigma;
  const cols = Math.round((bounds.x1 - bounds.x0) / step) + 1;
  const rows = Math.round((bounds.y1 - bounds.y0) / step) + 1;
  const values = new Float64Array(cols * rows);
  const reach = Math.ceil((3 * sigma) / step);
  const denom = 2 * sigma * sigma;
  for (const s of shots) {
    if (s.x == null || s.y == null) continue;
    const { X, Y } = toCourt(s.x, s.y);
    const ci = Math.round((X - bounds.x0) / step);
    const cj = Math.round((Y - bounds.y0) / step);
    for (let j = Math.max(0, cj - reach); j <= Math.min(rows - 1, cj + reach); j++) {
      const gy = bounds.y0 + j * step;
      for (let i = Math.max(0, ci - reach); i <= Math.min(cols - 1, ci + reach); i++) {
        const gx = bounds.x0 + i * step;
        const d2 = (gx - X) ** 2 + (gy - Y) ** 2;
        values[j * cols + i] += Math.exp(-d2 / denom);
      }
    }
  }
  let max = 0;
  for (const v of values) if (v > max) max = v;
  return { cols, rows, step, x0: bounds.x0, y0: bounds.y0, values, max };
}

// Value of the grid at the grid point nearest (X, Y).
export function gridAt(grid, X, Y) {
  const i = Math.round((X - grid.x0) / grid.step);
  const j = Math.round((Y - grid.y0) / grid.step);
  if (i < 0 || j < 0 || i >= grid.cols || j >= grid.rows) return 0;
  return grid.values[j * grid.cols + i];
}

// Exact count of selected shots within radius r ft of (X, Y), and makes among them.
export function attemptsNear(shots, X, Y, r = 3) {
  let attempts = 0;
  let made = 0;
  for (const s of shots) {
    if (s.x == null || s.y == null) continue;
    const p = toCourt(s.x, s.y);
    if (Math.hypot(p.X - X, p.Y - Y) <= r) {
      attempts += 1;
      made += s.made ? 1 : 0;
    }
  }
  return { attempts, made };
}

const NICE = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8];

function niceAtLeast(v) {
  if (v <= 0.5) return 0.5;
  const exp = Math.floor(Math.log10(v));
  for (let k = exp; k <= exp + 1; k++) {
    for (const n of NICE) {
      const c = Number((n * 10 ** k).toPrecision(6));
      if (c >= v - 1e-9) return c;
    }
  }
  return 10 ** (exp + 1);
}

// Band thresholds: nice numbers from 0.5 up to (but below) max, roughly
// geometric so both busy and quiet spots get distinct shades. Empty when
// nothing reaches 0.5 attempts.
export function heatThresholds(max, bands = CONFIG.heatBands) {
  if (!(max > 0.5)) return [];
  const out = [0.5];
  const ratio = Math.pow(max / 0.5, 1 / bands);
  let v = 0.5;
  for (let k = 1; k < bands; k++) {
    v *= ratio;
    const nice = niceAtLeast(v);
    if (nice > out[out.length - 1] && nice < max) out.push(nice);
  }
  return out;
}
