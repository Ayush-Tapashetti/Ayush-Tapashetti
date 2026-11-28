import type { Profile } from "../types";
import { C, MONO } from "../theme";
import { clamp, esc, fmt, hashStr, mix, mulberry32, streaks } from "../util";

const W = 860;
const H = 470;

const LEAF = ["", "#4a4a4d", "#77777b", "#b9b6ae", C.pink] as const;

/**
 * The last 365 days become a fractal tree.
 * - 2^9 = 512 twig tips are mapped left-to-right onto the 365 days (time runs across the canopy)
 * - quiet days stay bare twigs, active days grow leaves sized by sqrt(count)
 * - peak days (top quartile) blossom as sakura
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
      const w = Math.max(0.7, 7.5 * Math.pow(0.7, d));
      const col = mix("#5a5a5e", "#bdbab2", d / maxDepth);
      return `<path d="${s.join("")}" stroke="${col}" stroke-width="${w.toFixed(2)}" stroke-linecap="round" fill="none"/>`;
    })
    .join("");

  const leaves = tips
    .map((t, i) => {
      const day = p.days[Math.floor((i * p.days.length) / tips.length)];
      if (!day || day.count === 0) return "";
      const r = clamp(2.4 + Math.sqrt(day.count) * 0.95, 2.4, 9);
      const x = t.x + (rng() - 0.5) * 5;
      const y = t.y + (rng() - 0.5) * 5;
      if (day.level === 4) {
        return `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + 1.5).toFixed(1)}" fill="${C.pink}" opacity=".92"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 0.35).toFixed(1)}" fill="${C.yellow}"/></g>`;
      }
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${LEAF[day.level]}" opacity="${(0.55 + day.level * 0.12).toFixed(2)}"/>`;
    })
    .join("");

  const stars = Array.from({ length: 46 }, () => {
    const sx = rng() * W;
    const sy = rng() * (H * 0.62);
    return `<circle cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" r="${(0.5 + rng() * 1).toFixed(1)}" fill="${C.text}" opacity="${(0.15 + rng() * 0.45).toFixed(2)}"/>`;
  }).join("");

  const petals = Array.from({ length: 14 }, (_, i) => {
    const x = 260 + rng() * 520;
    const dur = 9 + rng() * 8;
    const delay = -rng() * dur;
    return `<ellipse class="petal" cx="${x.toFixed(0)}" cy="30" rx="3.2" ry="2" fill="${C.subtext}" style="animation-duration:${dur.toFixed(1)}s;animation-delay:${delay.toFixed(1)}s"/>`;
  }).join("");

  const s = streaks(p.days);
  const y0 = p.days[0]?.date ?? "";
  const y1 = p.days[p.days.length - 1]?.date ?? "";

  const legend = [1, 2, 3, 4]
    .map((lv, i) => {
      const x = 32 + i * 18;
      return lv === 4
        ? `<circle cx="${x}" cy="${H - 58}" r="5" fill="${C.pink}"/><circle cx="${x}" cy="${H - 58}" r="1.8" fill="${C.yellow}"/>`
        : `<circle cx="${x}" cy="${H - 58}" r="4.5" fill="${LEAF[lv as 1 | 2 | 3]}"/>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Contribution tree: ${p.totalContributions} contributions in the last year">
<defs>
  <radialGradient id="sky" cx="75%" cy="18%" r="95%"><stop offset="0" stop-color="#232326"/><stop offset=".55" stop-color="${C.base}"/><stop offset="1" stop-color="${C.crust}"/></radialGradient>
  <radialGradient id="moon" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${C.yellow}" stop-opacity=".95"/><stop offset=".72" stop-color="${C.yellow}" stop-opacity=".85"/><stop offset="1" stop-color="${C.yellow}" stop-opacity="0"/></radialGradient>
  <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1c1f"/><stop offset="1" stop-color="${C.crust}"/></linearGradient>
  <clipPath id="frame"><rect width="${W}" height="${H}" rx="18"/></clipPath>
</defs>
<style>
  .sway{transform-origin:${cx}px ${baseY}px;animation:sway 8s ease-in-out infinite alternate}
  @keyframes sway{from{transform:rotate(-.6deg)}to{transform:rotate(.6deg)}}
  .petal{animation:fall linear infinite;opacity:.85}
  @keyframes fall{0%{transform:translate(0,0) rotate(0)}85%{opacity:.85}100%{transform:translate(90px,${H}px) rotate(540deg);opacity:0}}
  .m{font-family:${MONO}}
  @media (prefers-reduced-motion:reduce){.sway,.petal{animation:none}}
</style>
<g clip-path="url(#frame)">
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${stars}
  <circle cx="742" cy="92" r="84" fill="${C.red}" opacity=".10"/>
  <circle cx="742" cy="92" r="38" fill="${C.red}" opacity=".92"/>
  <ellipse cx="${cx}" cy="${baseY + 34}" rx="470" ry="46" fill="url(#ground)"/>
  <ellipse cx="${cx}" cy="${baseY + 4}" rx="150" ry="9" fill="${C.crust}" opacity=".55"/>
  <g class="sway">${branches}${leaves}</g>
  ${petals}
  <text class="m" x="32" y="46" font-size="15" fill="${C.green}">~/contributions <tspan fill="${C.subtext}">$</tspan> <tspan fill="${C.text}">grow --days 365</tspan></text>
  <text class="m" x="32" y="76" font-size="30" font-weight="700" fill="${C.text}">${fmt(p.totalContributions)}<tspan font-size="14" font-weight="400" fill="${C.subtext}">  contributions</tspan></text>
  <text class="m" x="32" y="100" font-size="12.5" fill="${C.subtext}">${esc(y0)} → ${esc(y1)}</text>
  <text class="m" x="32" y="136" font-size="12.5" fill="${C.subtext}">current streak  <tspan fill="${C.text}">${s.current}d</tspan></text>
  <text class="m" x="32" y="156" font-size="12.5" fill="${C.subtext}">longest streak  <tspan fill="${C.text}">${s.longest}d</tspan></text>
  <text class="m" x="32" y="176" font-size="12.5" fill="${C.subtext}">active days     <tspan fill="${C.text}">${s.active}/${p.days.length}</tspan></text>
  <text class="m" x="32" y="${H - 86}" font-size="11.5" fill="${C.subtext}">one leaf per active day, size ~ √commits</text>
  ${legend}
  <text class="m" x="${32 + 4 * 18 + 4}" y="${H - 54}" font-size="11.5" fill="${C.pink}">red bloom = peak day</text>
  <text class="m" x="32" y="${H - 22}" font-size="11.5" fill="${C.overlay}">canopy reads left → right as the year. bare twigs are rest days.</text>
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="18" fill="none" stroke="${C.surface1}"/>
</svg>`;
}
