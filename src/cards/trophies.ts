import { computeRatings } from "../ratings";
import type { Profile } from "../types";
import { C, CARD_FONT, MONO } from "../theme";
import { fmt, streaks } from "../util";

const W = 830;
const H = 170;

interface Trophy {
  name: string;
  hint: string;
  value: number;
  target: number;
  color: string;
}

const CUP = "M-11 -12H11V-4A11 11 0 0 1-11 -4ZM-11 -9H-17Q-17 0 -9 1M11 -9H17Q17 0 9 1M-3 6H3V11H8V15H-8V11H-3Z";

export function trophiesSvg(p: Profile): string {
  const r = computeRatings(p);
  const s = streaks(p.days);
  const peak = Math.max(0, ...p.days.map((d) => d.count));
  const sakura = p.days.filter((d) => d.level === 4).length;

  const list: Trophy[] = [
    { name: "Golden Boot", hint: "500 commits", value: p.commits, target: 500, color: "#f6c945" },
    { name: "Hat-trick", hint: "10 in a day", value: peak, target: 10, color: C.peach },
    { name: "Invincibles", hint: "30-day streak", value: s.longest, target: 30, color: C.green },
    { name: "Playmaker", hint: "20 reviews", value: p.reviews, target: 20, color: C.sky },
    { name: "Ever-present", hint: "200 active days", value: s.active, target: 200, color: C.blue },
    { name: "Polyglot", hint: "5 languages", value: p.languages.length, target: 5, color: C.mauve },
    { name: "Peak Season", hint: "20 peak days", value: sakura, target: 20, color: C.pink },
    { name: "Ballon d'Or", hint: "85 overall", value: r.OVR, target: 85, color: "#ffd86b" },
  ];

  const cw = (W - 40) / list.length;
  const badges = list
    .map((t, i) => {
      const x = 20 + i * cw + cw / 2;
      const got = t.value >= t.target;
      const pct = Math.min(1, t.value / t.target);
      return `<g class="b" style="animation-delay:${(i * 0.08).toFixed(2)}s">
  <circle cx="${x}" cy="62" r="34" fill="${C.mantle}" stroke="${got ? t.color : C.surface1}" stroke-width="${got ? 2.5 : 1.5}"/>
  ${got ? "" : `<circle cx="${x}" cy="62" r="34" fill="none" stroke="${t.color}" stroke-opacity=".55" stroke-width="3" stroke-dasharray="${(pct * 213.6).toFixed(1)} 213.6" transform="rotate(-90 ${x} 62)"/>`}
  <g transform="translate(${x} 62)"><path d="${CUP}" fill="${got ? t.color : "none"}" stroke="${got ? t.color : C.overlay}" stroke-width="1.8" stroke-linejoin="round" opacity="${got ? 1 : 0.7}"/></g>
  <text x="${x}" y="116" text-anchor="middle" font-size="11.5" font-weight="700" fill="${got ? C.text : C.subtext}" font-family="${CARD_FONT}">${t.name.toUpperCase()}</text>
  <text x="${x}" y="134" text-anchor="middle" font-size="10.5" fill="${got ? t.color : C.overlay}" font-family="${MONO}">${got ? "unlocked" : `${fmt(t.value)}/${fmt(t.target)}`}</text>
  <text x="${x}" y="150" text-anchor="middle" font-size="9.5" fill="${C.overlay}" font-family="${MONO}">${t.hint}</text>
</g>`;
    })
    .join("");

  const won = list.filter((t) => t.value >= t.target).length;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trophy cabinet, ${won} of ${list.length} unlocked">
<style>.b{animation:pop .6s cubic-bezier(.2,1.4,.4,1) both}@keyframes pop{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.b{animation:none}}</style>
<rect width="${W}" height="${H}" rx="18" fill="${C.base}"/>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="18" fill="none" stroke="${C.surface1}"/>
<text x="26" y="26" font-size="12" fill="${C.overlay}" font-family="${MONO}">trophy cabinet · ${won}/${list.length} unlocked · rings show progress</text>
${badges}
</svg>`;
}
