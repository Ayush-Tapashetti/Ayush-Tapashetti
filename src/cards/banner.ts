import { config } from "../config";
import { pieceSvg } from "./chess";
import type { Profile } from "../types";
import { C, MONO, SERIF } from "../theme";
import { esc } from "../util";

const W = 830;
const H = 190;

export function bannerSvg(p: Profile): string {
  const name = config.displayName || p.name || p.login;
  const tags = config.taglines;
  const n = Math.max(1, tags.length);
  const slot = 100 / n;
  const total = n * 4.5; // seconds per full loop

  // Seamless sine wave: one extra period so the translate loop has no seam.
  const period = 160;
  const wave = (amp: number, phase: number): string => {
    let d = "";
    for (let x = 0; x <= W + period; x += 8) {
      const y = amp * Math.sin(((x + phase) / period) * Math.PI * 2);
      d += `${x === 0 ? "M" : "L"}${x} ${y.toFixed(1)}`;
    }
    return d;
  };

  const lines = tags
    .map((t, i) => `<text class="tag${i === 0 ? " t0" : ""}" style="animation-delay:${(i * 4.5).toFixed(1)}s" x="40" y="124" font-size="17" fill="${C.green}" font-family="${MONO}"><tspan fill="${C.subtext}">$ </tspan>${esc(t)}</text>`)
    .join("");

  const ball = (x: number, y: number): string =>
    `<circle cx="${x}" cy="${y}" r="16" fill="#fff" stroke="${C.crust}" stroke-width="2"/><polygon points="${x},${y - 7} ${x + 6.7},${y - 2.2} ${x + 4.1},${y + 5.7} ${x - 4.1},${y + 5.7} ${x - 6.7},${y - 2.2}" fill="${C.crust}"/><path d="M${x} ${y - 7}V${y - 15}M${x + 6.7} ${y - 2.2}L${x + 14} ${y - 5}M${x + 4.1} ${y + 5.7}L${x + 9} ${y + 12}M${x - 4.1} ${y + 5.7}L${x - 9} ${y + 12}M${x - 6.7} ${y - 2.2}L${x - 14} ${y - 5}" stroke="${C.crust}" stroke-width="1.6"/>`;

  const icons: [string, string, string][] = [
    ["football", C.green, ball(0, 0)],
    ["chess", C.mauve, pieceSvg("n", true, -17, -18).replace("scale(", "scale(").replace(/translate\(-17 -18\)/, "translate(-17 -19)")],
    ["maths", C.yellow, `<text y="9" text-anchor="middle" font-size="28" font-weight="700" fill="${C.yellow}" font-family="Georgia,'Times New Roman',serif" font-style="italic">π</text>`],
  ];
  const badges = icons
    .map(([label, color, art], i) => {
      const x = 590 + i * 84;
      return `<g class="bob" style="animation-delay:${(i * 0.4).toFixed(1)}s"><g transform="translate(${x} 82)"><circle r="32" fill="${C.mantle}" stroke="${color}" stroke-width="2" stroke-opacity=".8"/>${art}</g><text x="${x}" y="140" text-anchor="middle" font-size="11.5" fill="${C.subtext}" font-family="${MONO}">${label}</text></g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)}: ${esc(tags.join(". "))}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.base}"/><stop offset="1" stop-color="#121214"/></linearGradient>
  <linearGradient id="fadeR" x1="0" y1="0" x2="1" y2="0"><stop offset=".35" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>
  <mask id="chkMask"><rect width="${W}" height="${H}" fill="url(#fadeR)"/></mask>
  <pattern id="chk" width="56" height="56" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="#fff"/><rect x="28" y="28" width="28" height="28" fill="#fff"/></pattern>
  <clipPath id="frame"><rect width="${W}" height="${H}" rx="18"/></clipPath>
</defs>
<style>
  .w1{animation:slide 9s linear infinite}.w2{animation:slide 14s linear infinite reverse}
  @keyframes slide{from{transform:translateX(0)}to{transform:translateX(-${period}px)}}
  .tag{opacity:0;animation:tag ${total}s infinite}
  .t0{opacity:1}
  @keyframes tag{0%{opacity:0}2%{opacity:1}${(slot - 3).toFixed(1)}%{opacity:1}${slot.toFixed(1)}%{opacity:0}100%{opacity:0}}
  .bob{animation:bob 4s ease-in-out infinite}
  @keyframes bob{50%{transform:translateY(-5px)}}
  @media (prefers-reduced-motion:reduce){.w1,.w2,.bob,.tag{animation:none}.tag{opacity:0}.t0{opacity:1}}
</style>
<g clip-path="url(#frame)">
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="700" cy="95" r="118" fill="${C.red}" opacity=".08"/>
  <g mask="url(#chkMask)"><rect width="${W}" height="${H}" fill="url(#chk)" opacity=".05"/></g>
  <g transform="translate(0 ${H - 16})"><path class="w1" d="${wave(10, 0)}" fill="none" stroke="${C.blue}" stroke-opacity=".35" stroke-width="2"/></g>
  <g transform="translate(0 ${H - 8})"><path class="w2" d="${wave(7, 40)}" fill="none" stroke="${C.mauve}" stroke-opacity=".3" stroke-width="2"/></g>
  <text x="40" y="76" font-size="38" font-weight="800" fill="${C.text}" font-family="${SERIF}">Hi, I'm ${esc(name)}</text>
  ${lines}
  <text x="40" y="152" font-size="12" fill="${C.overlay}" font-family="${MONO}">arch · football · chess · maths</text>
  ${badges}
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="18" fill="none" stroke="${C.surface1}"/>
</svg>`;
}
