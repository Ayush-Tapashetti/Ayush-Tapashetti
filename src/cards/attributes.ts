import { FACES, computeRatings } from "../ratings";
import type { Profile } from "../types";
import { C, CARD_FONT, MONO } from "../theme";
import { esc } from "../util";

/** FIFA's colour ramp for attribute values. */
export const rampColor = (v: number): string =>
  v >= 90 ? "#18d26e" : v >= 75 ? "#7ed957" : v >= 60 ? "#f4d03f" : v >= 45 ? "#f39c3d" : "#ef5350";

const W = 830;
const H = 236;

export function attributesSvg(p: Profile): string {
  const r = computeRatings(p);
  const colW = (W - 40) / 6;

  const cols = FACES.map((f, i) => {
    const x = 20 + i * colW;
    const rows = r.subs[f]
      .map((s, j) => {
        const y = 92 + j * 32;
        const w = colW - 28;
        return `<g class="row" style="animation-delay:${(i * 0.08 + j * 0.05).toFixed(2)}s">
  <text x="${x + 14}" y="${y}" font-size="19" font-weight="700" fill="${rampColor(s.value)}" font-family="${CARD_FONT}">${s.value}</text>
  <text x="${x + 44}" y="${y}" font-size="11" fill="${C.text}" font-family="${MONO}">${esc(s.label)}</text>
  <rect x="${x + 14}" y="${y + 7}" width="${w}" height="4" rx="2" fill="${C.surface0}"/>
  <rect x="${x + 14}" y="${y + 7}" width="${((w * (s.value - 30)) / 69).toFixed(1)}" height="4" rx="2" fill="${rampColor(s.value)}"/>
</g>`;
      })
      .join("");
    return `<g>
  <rect x="${x + 6}" y="30" width="${colW - 12}" height="${H - 46}" rx="10" fill="${C.mantle}"/>
  <text x="${x + 14}" y="62" font-size="30" font-weight="800" fill="${rampColor(r.faces[f])}" font-family="${CARD_FONT}">${r.faces[f]}</text>
  <text x="${x + colW - 20}" y="60" text-anchor="end" font-size="16" font-weight="600" fill="${C.subtext}" font-family="${CARD_FONT}">${f}</text>
  <line x1="${x + 14}" y1="72" x2="${x + colW - 20}" y2="72" stroke="${C.surface1}"/>
  ${rows}
</g>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Detailed attributes">
<style>.row{animation:in .5s ease-out both}@keyframes in{from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.row{animation:none}}</style>
<rect width="${W}" height="${H}" rx="16" fill="${C.base}"/>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="16" fill="none" stroke="${C.surface1}"/>
<text x="26" y="20" font-size="12" fill="${C.overlay}" font-family="${MONO}">detailed attributes · every number is read off the GitHub profile · position ${esc(r.position)} · base ${r.base} + profile polish ${r.bonus}</text>
${cols}
</svg>`;
}
