import { computeRatings } from "../ratings";
import type { Profile } from "../types";
import { C, CARD_FONT, MONO } from "../theme";
import { esc, fmt, streaks } from "../util";

const W = 410;
const H = 340;

const star = (cx: number, cy: number, on: boolean): string => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? 7 : 3.1;
    return `${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${on ? C.yellow : "none"}" stroke="${on ? C.yellow : C.surface1}" stroke-width="1.2"/>`;
};
const stars = (x: number, y: number, n: number): string => [0, 1, 2, 3, 4].map((i) => star(x + i * 18, y, i < n)).join("");

/** Last six weeks as a football form guide: W = a strong week, D = an average one, L = a quiet one. */
function form(p: Profile): ("W" | "D" | "L")[] {
  const weeks: number[] = [];
  for (let i = p.days.length; i > 6; i -= 7) weeks.unshift(p.days.slice(i - 7, i).reduce((a, d) => a + d.count, 0));
  const avg = weeks.reduce((a, b) => a + b, 0) / (weeks.length || 1);
  return weeks.slice(-6).map((w) => (w >= avg * 1.15 && w > 0 ? "W" : w <= avg * 0.55 ? "L" : "D"));
}

export function scoutingSvg(p: Profile): string {
  const r = computeRatings(p);
  const s = streaks(p.days);
  const hat = p.days.filter((d) => d.count >= 10).length;
  const seasonStats: [string, string][] = [
    ["Apps", String(s.active)],
    ["Goals", fmt(p.commits)],
    ["Assists", fmt(p.pullRequests + p.reviews)],
    ["Hat-tricks", String(hat)],
  ];
  const fc = { W: C.green, D: C.overlay, L: C.red };

  const styles = r.playstyles.length
    ? r.playstyles
        .map((ps, i) => {
          const x = 24 + (i % 2) * 190;
          const y = 202 + Math.floor(i / 2) * 30;
          return `<circle cx="${x + 11}" cy="${y - 4}" r="11" fill="${C.mantle}" stroke="${ps.plus ? C.yellow : C.subtext}" stroke-width="${ps.plus ? 2.2 : 1.2}"/><text x="${x + 11}" y="${y}" text-anchor="middle" font-size="12" font-weight="800" fill="${ps.plus ? C.yellow : C.text}" font-family="${CARD_FONT}">${ps.letter}</text><text x="${x + 29}" y="${y}" font-size="12" fill="${C.text}" font-family="${MONO}">${esc(ps.name)}${ps.plus ? "+" : ""}</text>`;
        })
        .join("")
    : `<text x="24" y="206" font-size="12" fill="${C.subtext}" font-family="${MONO}">none unlocked yet. keep shipping.</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Scouting report">
<style>text{font-family:${MONO}}</style>
<rect width="${W}" height="${H}" rx="16" fill="${C.base}"/>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="16" fill="none" stroke="${C.surface1}"/>
<text x="24" y="38" font-size="20" font-weight="800" fill="${C.text}" style="font-family:${CARD_FONT}" letter-spacing="1">SCOUTING REPORT</text>
<text x="${W - 24}" y="38" text-anchor="end" font-size="12" fill="${C.overlay}">${esc(r.position)} · OVR ${r.OVR}</text>

<text x="24" y="68" font-size="12" fill="${C.subtext}">Weak foot</text>${stars(222, 64, r.weakFoot)}
<text x="24" y="92" font-size="12" fill="${C.subtext}">Skill moves</text>${stars(222, 88, r.skillMoves)}
<text x="24" y="116" font-size="12" fill="${C.subtext}">Work rate</text><text x="222" y="116" font-size="12" fill="${C.text}">${r.workRate[0]} / ${r.workRate[1]}</text>
<text x="24" y="140" font-size="12" fill="${C.subtext}">Profile polish</text><text x="222" y="140" font-size="12" fill="${C.text}">${r.polish}/${r.polishMax}  <tspan fill="${C.green}">+${r.bonus} OVR</tspan></text>

<line x1="24" y1="156" x2="${W - 24}" y2="156" stroke="${C.surface1}"/>
<text x="24" y="178" font-size="12" fill="${C.overlay}">playstyles</text>
${styles}

<line x1="24" y1="256" x2="${W - 24}" y2="256" stroke="${C.surface1}"/>
${seasonStats
  .map(([k, v], i) => `<text x="${24 + i * 92}" y="284" font-size="22" font-weight="800" fill="${C.text}" style="font-family:${CARD_FONT}">${v}</text><text x="${24 + i * 92}" y="302" font-size="10.5" fill="${C.subtext}">${k}</text>`)
  .join("")}
<text x="24" y="326" font-size="11" fill="${C.overlay}">form</text>
${form(p)
  .map((f, i) => `<circle cx="${72 + i * 24}" cy="322" r="9" fill="${fc[f]}" opacity=".9"/><text x="${72 + i * 24}" y="326" text-anchor="middle" font-size="10.5" font-weight="800" fill="${C.crust}">${f}</text>`)
  .join("")}
</svg>`;
}
