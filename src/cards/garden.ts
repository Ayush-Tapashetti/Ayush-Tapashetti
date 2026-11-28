import type { Profile } from "../types";
import { C, MONO } from "../theme";
import { clamp, esc, fmt, hashStr, mix, mulberry32, streaks } from "../util";

const W = 860;
const H = 470;

// Blossom colour by activity level: pale bud -> deep pink.
const BLOOM = ["", "#f7dbe6", "#f3b7cd", "#ea8bb2", "#dc5f8c"] as const;

/**
 * Sakura tree. The last 365 days become a fractal tree:
 * - 512 twig tips map left-to-right onto the days (time runs across the canopy)
 * - quiet days stay bare, active days flower, bigger days make bigger blossoms
 * - peak days bloom deep pink with golden stamens
 */
export function gardenSvg(p: Profile): string {
  const rng = mulberry32(hashStr(p.login));
  const maxDepth = 9;
  const cx = 500;
  const baseY = H - 46;

  const vigor = clamp(Math.log10(p.totalContributions + 1) / 3.5, 0.45, 1);
  const trunk = 58 + 22 * vigor;

  const segs: string[][] = Array.from({ length: maxDepth + 1 }, () => []);
  const tips: { x: number; y: number }[] = [];

  const grow = (x: number, y: number, a: number, len: number, d: number): void => {
    const x2 = x + Math.sin(a) * len;
    const y2 = y - Math.cos(a) * len;
    segs[d]!.push(`M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`);
    if (d === maxDepth) {
      tips.push({ x: x2, y: y2 });
      return;
    }
    const spread = 0.34 + rng() * 0.16;
    const shrink = 0.78 + rng() * 0.05;
    grow(x2, y2, a - spread * (0.75 + rng() * 0.5), len * shrink, d + 1);
    grow(x2, y2, a + spread * (0.75 + rng() * 0.5), len * shrink, d + 1);
  };
  grow(cx, baseY, 0, trunk, 0);

  const branches = segs
    .map((s, d) => {
      const w = Math.max(0.7, 8 * Math.pow(0.7, d));
      const col = mix("#2b1d20", "#7a5560", d / maxDepth);
      return `<path d="${s.join("")}" stroke="${col}" stroke-width="${w.toFixed(2)}" stroke-linecap="round" fill="none"/>`;
    })
    .join("");

  const blooms = tips
    .map((t, i) => {
      const day = p.days[Math.floor((i * p.days.length) / tips.length)];
      if (!day || day.count === 0) return "";
      const x = t.x + (rng() - 0.5) * 5;
      const y = t.y + (rng() - 0.5) * 5;
      const size = clamp(0.5 + Math.sqrt(day.count) * 0.17, 0.5, 1.5);
      if (day.level === 1) {
        // small day: just a bud
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2 + size * 1.4).toFixed(1)}" fill="${BLOOM[1]}" opacity=".6"/>`;
      }
      const rot = Math.round(rng() * 72);
      return `<use href="#flower" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot}) scale(${size.toFixed(2)})" fill="${BLOOM[day.level]}" opacity="${(0.72 + day.level * 0.07).toFixed(2)}"/>`;
    })
    .join("");

  const stars = Array.from({ length: 34 }, () => {
    const sx = rng() * W;
    const sy = rng() * (H * 0.55);
    return `<circle cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" r="${(0.5 + rng() * 0.9).toFixed(1)}" fill="#f6e9ef" opacity="${(0.12 + rng() * 0.4).toFixed(2)}"/>`;
  }).join("");

  const falling = Array.from({ length: 16 }, () => {
    const x = 240 + rng() * 560;
    const dur = 9 + rng() * 9;
    const delay = -rng() * dur;
    const col = BLOOM[1 + Math.floor(rng() * 3)];
    return `<ellipse class="petal" cx="${x.toFixed(0)}" cy="30" rx="3.4" ry="2.1" fill="${col}" style="animation-duration:${dur.toFixed(1)}s;animation-delay:${delay.toFixed(1)}s"/>`;
  }).join("");

  const s = streaks(p.days);
  const drift = Math.min(70, Math.round(s.active / 2.5));
  const ground = Array.from({ length: drift }, () => {
    const gx = cx + (rng() - 0.5) * 520;
    const gy = baseY + 4 + rng() * 16;
    return `<ellipse cx="${gx.toFixed(0)}" cy="${gy.toFixed(0)}" rx="3" ry="1.4" fill="${BLOOM[1 + Math.floor(rng() * 4)]}" opacity=".55" transform="rotate(${Math.round(rng() * 180)} ${gx.toFixed(0)} ${gy.toFixed(0)})"/>`;
  }).join("");

  const y0 = p.days[0]?.date ?? "";
  const y1 = p.days[p.days.length - 1]?.date ?? "";

  const legend = [1, 2, 3, 4]
    .map((lv, i) => {
      const x = 34 + i * 20;
      return lv === 1
        ? `<circle cx="${x}" cy="${H - 58}" r="3.6" fill="${BLOOM[1]}" opacity=".7"/>`
        : `<use href="#flower" transform="translate(${x} ${H - 58}) scale(.62)" fill="${BLOOM[lv]}"/>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sakura contribution tree: ${p.totalContributions} contributions in the last year">
<defs>
  <symbol id="flower" overflow="visible">
    ${[0, 1, 2, 3, 4].map((i) => `<ellipse cx="0" cy="-4.6" rx="3.3" ry="4.6" transform="rotate(${i * 72})"/>`).join("")}
    <circle r="1.7" fill="#f9e2af"/>
  </symbol>
  <radialGradient id="sky" cx="80%" cy="16%" r="100%"><stop offset="0" stop-color="#2a1722"/><stop offset=".5" stop-color="#140c11"/><stop offset="1" stop-color="#050304"/></radialGradient>
  <radialGradient id="halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#f6c9da" stop-opacity=".35"/><stop offset="1" stop-color="#f6c9da" stop-opacity="0"/></radialGradient>
  <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a20"/><stop offset="1" stop-color="#050304"/></linearGradient>
  <clipPath id="frame"><rect width="${W}" height="${H}" rx="18"/></clipPath>
</defs>
<style>
  .sway{transform-origin:${cx}px ${baseY}px;animation:sway 8s ease-in-out infinite alternate}
  @keyframes sway{from{transform:rotate(-.6deg)}to{transform:rotate(.6deg)}}
  .petal{animation:fall linear infinite;opacity:.9}
  @keyframes fall{0%{transform:translate(0,0) rotate(0)}85%{opacity:.9}100%{transform:translate(110px,${H}px) rotate(540deg);opacity:0}}
  .m{font-family:${MONO}}
  @media (prefers-reduced-motion:reduce){.sway,.petal{animation:none}}
</style>
<g clip-path="url(#frame)">
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${stars}
  <circle cx="742" cy="92" r="110" fill="url(#halo)"/>
  <circle cx="742" cy="92" r="34" fill="#f6ecf0"/>
  <circle cx="754" cy="84" r="30" fill="#1b0f15" opacity=".25"/>
  <ellipse cx="${cx}" cy="${baseY + 34}" rx="470" ry="46" fill="url(#ground)"/>
  ${ground}
  <g class="sway">${branches}${blooms}</g>
  ${falling}
  <text class="m" x="32" y="46" font-size="15" fill="${BLOOM[3]}">~/contributions <tspan fill="#8a7a80">$</tspan> <tspan fill="${C.text}">bloom --days 365</tspan></text>
  <text class="m" x="32" y="76" font-size="30" font-weight="700" fill="${C.text}">${fmt(p.totalContributions)}<tspan font-size="14" font-weight="400" fill="${C.subtext}">  contributions</tspan></text>
  <text class="m" x="32" y="100" font-size="12.5" fill="${C.subtext}">${esc(y0)} → ${esc(y1)}</text>
  <text class="m" x="32" y="136" font-size="12.5" fill="${C.subtext}">current streak  <tspan fill="${C.text}">${s.current}d</tspan></text>
  <text class="m" x="32" y="156" font-size="12.5" fill="${C.subtext}">longest streak  <tspan fill="${C.text}">${s.longest}d</tspan></text>
  <text class="m" x="32" y="176" font-size="12.5" fill="${C.subtext}">active days     <tspan fill="${C.text}">${s.active}/${p.days.length}</tspan></text>
  <text class="m" x="32" y="${H - 86}" font-size="11.5" fill="${C.subtext}">one blossom per active day, bigger = more commits</text>
  ${legend}
  <text class="m" x="${34 + 4 * 20 + 2}" y="${H - 54}" font-size="11.5" fill="${BLOOM[4]}">deep pink = peak day</text>
  <text class="m" x="32" y="${H - 12}" font-size="11.5" fill="#7d6a72">canopy reads left → right as the year. bare twigs are rest days. fallen petals = active days.</text>
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="18" fill="none" stroke="#3a2a31"/>
</svg>`;
}
