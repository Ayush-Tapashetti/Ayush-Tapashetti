import type { Day } from "./types";

export const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

export const truncate = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + "…" : s);

export const fmt = (n: number): string => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k" : String(n));

/** Deterministic PRNG so the tree looks the same every run for the same user. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (const ch of s) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mix(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const ch = (i: number) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, "0");
  return `#${ch(0)}${ch(1)}${ch(2)}`;
}

export function streaks(days: Day[]): { longest: number; current: number; active: number } {
  let longest = 0;
  let run = 0;
  let active = 0;
  for (const d of days) {
    if (d.count > 0) {
      run++;
      active++;
      longest = Math.max(longest, run);
    } else run = 0;
  }
  // current streak: today may still be empty, so skip it once
  let current = 0;
  let i = days.length - 1;
  if (i >= 0 && days[i]!.count === 0) i--;
  for (; i >= 0 && days[i]!.count > 0; i--) current++;
  return { longest, current, active };
}

export function ageString(createdAt: string, now = new Date()): string {
  const start = new Date(createdAt);
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (months < 0) months = 0;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return y > 0 ? `${y} years, ${m} months` : `${m} months`;
}
