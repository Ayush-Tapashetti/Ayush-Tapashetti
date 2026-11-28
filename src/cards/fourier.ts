import type { Profile } from "../types";
import { C, MONO } from "../theme";

const W = 830;
const H = 300;
const K = 4; // harmonics kept

/** Weekly activity as a signal: a discrete Fourier transform finds your rhythm. */
export function fourierSvg(p: Profile): string {
  const n = Math.floor(p.days.length / 7);
  const y = Array.from({ length: n }, (_, i) =>
    p.days.slice(p.days.length - (n - i) * 7, p.days.length - (n - i - 1) * 7).reduce((a, d) => a + d.count, 0),
  );
  const mean = y.reduce((a, b) => a + b, 0) / n;

  const a: number[] = [];
  const b: number[] = [];
  for (let k = 0; k <= n / 2; k++) {
    let re = 0;
    let im = 0;
    for (let t = 0; t < n; t++) {
      re += y[t]! * Math.cos((2 * Math.PI * k * t) / n);
      im += y[t]! * Math.sin((2 * Math.PI * k * t) / n);
    }
    a.push((2 / n) * re);
    b.push((2 / n) * im);
  }
  const amp = a.map((x, k) => (k === 0 ? 0 : Math.hypot(x, b[k]!)));
  const f = (t: number, kmax: number): number => {
    let v = mean;
    for (let k = 1; k <= kmax; k++) v += a[k]! * Math.cos((2 * Math.PI * k * t) / n) + b[k]! * Math.sin((2 * Math.PI * k * t) / n);
    return v;
  };

  let ssRes = 0;
  let ssTot = 0;
  for (let t = 0; t < n; t++) {
    ssRes += (y[t]! - f(t, K)) ** 2;
    ssTot += (y[t]! - mean) ** 2;
  }
  const r2 = ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 0;

  let best = 1;
  for (let k = 1; k < amp.length; k++) if (amp[k]! > amp[best]!) best = k;
  const periodWeeks = n / best;

  // plot box
  const px = 40;
  const py = 74;
  const pw = 540;
  const ph = 150;
  const ymax = Math.max(1, ...y, ...Array.from({ length: n * 4 }, (_, i) => f(i / 4, K)));
  const X = (t: number): number => px + (t / (n - 1)) * pw;
  const Y = (v: number): number => py + ph - (Math.max(0, v) / ymax) * ph;

  const bw = pw / n - 2;
  const bars = y.map((v, t) => `<rect x="${(X(t) - bw / 2).toFixed(1)}" y="${Y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(py + ph - Y(v)).toFixed(1)}" rx="1.5" fill="${C.surface1}" opacity=".7"/>`).join("");
  let d = "";
  for (let i = 0; i <= (n - 1) * 6; i++) {
    const t = i / 6;
    d += `${i === 0 ? "M" : "L"}${X(t).toFixed(1)} ${Y(f(t, K)).toFixed(1)}`;
  }

  // spectrum
  const sx = 640;
  const sw = 150;
  const smax = Math.max(1e-9, ...amp);
  const specN = 10;
  const spec = Array.from({ length: specN }, (_, i) => {
    const k = i + 1;
    const h = ((amp[k] ?? 0) / smax) * 100;
    const bwid = sw / specN - 4;
    const on = k === best;
    return `<rect x="${(sx + i * (sw / specN)).toFixed(1)}" y="${(py + ph - h).toFixed(1)}" width="${bwid.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${on ? C.pink : C.mauve}" opacity="${on ? 1 : 0.55}"/><text x="${(sx + i * (sw / specN) + bwid / 2).toFixed(1)}" y="${py + ph + 14}" text-anchor="middle" font-size="9.5" fill="${C.overlay}">${k}</text>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Fourier analysis of weekly contributions">
<style>
  text{font-family:${MONO}}
  .curve{stroke-dasharray:1;stroke-dashoffset:0;animation:draw 3.2s ease-out both}
  @keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
  @media (prefers-reduced-motion:reduce){.curve{animation:none}}
</style>
<rect width="${W}" height="${H}" rx="18" fill="${C.base}"/>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="18" fill="none" stroke="${C.surface1}"/>
<text x="28" y="34" font-size="15" fill="${C.mauve}">f(t) = a₀ + Σₖ₌₁⁴ [ aₖ cos(2πkt/${n}) + bₖ sin(2πkt/${n}) ]</text>
<text x="28" y="54" font-size="12" fill="${C.subtext}">${n} weeks of commits, rebuilt from just ${K} harmonics. it explains ${(r2 * 100).toFixed(0)}% of the variance.</text>
<g>${bars}</g>
<line x1="${px}" y1="${py + ph}" x2="${px + pw}" y2="${py + ph}" stroke="${C.surface1}"/>
<path class="curve" pathLength="1" d="${d}" fill="none" stroke="${C.pink}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
<text x="${px}" y="${py + ph + 22}" font-size="10.5" fill="${C.overlay}">oldest week</text>
<text x="${px + pw}" y="${py + ph + 22}" text-anchor="end" font-size="10.5" fill="${C.overlay}">this week</text>
<text x="${sx}" y="${py - 8}" font-size="11.5" fill="${C.subtext}">spectrum (harmonic k)</text>
<g>${spec}</g>
<text x="${sx}" y="${py + ph + 40}" font-size="11.5" fill="${C.text}">dominant rhythm</text>
<text x="${sx}" y="${py + ph + 58}" font-size="13" font-weight="700" fill="${C.pink}">every ${periodWeeks.toFixed(1)} weeks</text>
<text x="28" y="${H - 14}" font-size="11" fill="${C.overlay}">grey bars: raw weekly total · pink curve: the 4-harmonic reconstruction</text>
</svg>`;
}
