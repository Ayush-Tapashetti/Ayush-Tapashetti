import { existsSync, readFileSync } from "node:fs";
import type { Profile } from "../types";
import { C, MONO, SERIF } from "../theme";
import { streaks } from "../util";

const W = 830;
const H = 350;
const IMG_DIR = process.env.GITSKIN_IMG_DIR ?? "images";
const MIME: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg" };

/** Embeds images/<name>.(webp|png|jpg) as a data URI. SVGs shown on GitHub cannot link to other files. */
function img(name: string): string | null {
  for (const ext of Object.keys(MIME)) {
    const f = `${IMG_DIR}/${name}.${ext}`;
    if (existsSync(f)) return `data:${MIME[ext]};base64,${readFileSync(f).toString("base64")}`;
  }
  return null;
}
const FIB = [1, 1, 2, 3, 5, 8, 13, 21, 34, 55];
type BreakMode = "slot" | "flash" | "panel";
/**
 * Where the break image appears:
 *  "slot"  : sits in the next locked ACT tile until your streak reaches it (default)
 *  "flash" : the next locked tile shows its greyed art and the break image flashes over it every few seconds
 *  "panel" : the 4 tiles are replaced by a big "STREAK BROKEN" panel, only when your streak is 0
 */
const BREAK_MODE: BreakMode = (process.env.GITSKIN_BREAK_MODE as BreakMode | undefined) ?? "slot";
const FULL = 30; // a streak of this many days completes the rotation
const ACTS: [name: string, days: number][] = [["ACT 1", 3], ["ACT 2", 7], ["ACT 3", 14], ["ACT 4", FULL]];
const PHI = (1 + Math.sqrt(5)) / 2;

type Pt = [number, number];
interface Arc {
  P: Pt;
  R: Pt;
  r: number;
  sweep: number;
}

/** Fibonacci squares placed right, top, left, bottom around the growing rectangle, plus the quarter-circle arcs of the golden spiral. */
function buildSpiral(): { squares: { x: number; y: number; s: number }[]; arcs: Arc[]; minX: number; minY: number } {
  const squares = [{ x: 0, y: 0, s: 1 }];
  let minX = 0, minY = 0, maxX = 1, maxY = 1;
  for (let i = 1; i < FIB.length; i++) {
    const s = FIB[i]!;
    const d = (i - 1) % 4;
    const x = d === 0 ? maxX : d === 2 ? minX - s : minX;
    const y = d === 1 ? minY - s : d === 3 ? maxY : minY;
    squares.push({ x, y, s });
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + s); maxY = Math.max(maxY, y + s);
  }

  // Pick, per square, the quarter circle that starts where the last one ended with the same tangent: a smooth spiral.
  const eq = (a: Pt, b: Pt): boolean => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
  const arcs: Arc[] = [];
  let prevEnd: Pt = [0, 0];
  let prevTan: Pt | null = null;
  for (let i = 0; i < squares.length; i++) {
    const q = squares[i]!;
    const corners: Pt[] = [[q.x, q.y], [q.x + q.s, q.y], [q.x + q.s, q.y + q.s], [q.x, q.y + q.s]];
    let found = false;
    for (let c = 0; c < 4 && !found; c++) {
      const Q = corners[c]!;
      const nb: Pt[] = [corners[(c + 1) % 4]!, corners[(c + 3) % 4]!];
      for (const [P, R] of [[nb[0]!, nb[1]!], [nb[1]!, nb[0]!]] as [Pt, Pt][]) {
        if (i === 0 ? !(eq(P, [0, 0]) && eq(Q, [1, 0])) : !eq(P, prevEnd)) continue;
        const v1: Pt = [P[0] - Q[0], P[1] - Q[1]];
        const v2: Pt = [R[0] - Q[0], R[1] - Q[1]];
        const sweep = v1[0] * v2[1] - v1[1] * v2[0] > 0 ? 1 : 0;
        const tP: Pt = sweep ? [-v1[1], v1[0]] : [v1[1], -v1[0]];
        const tR: Pt = sweep ? [-v2[1], v2[0]] : [v2[1], -v2[0]];
        if (prevTan && (tP[0] * prevTan[0] + tP[1] * prevTan[1]) / (Math.hypot(...tP) * Math.hypot(...prevTan)) < 0.99) continue;
        arcs.push({ P, R, r: q.s, sweep });
        prevEnd = R;
        prevTan = tR;
        found = true;
        break;
      }
    }
  }
  return { squares, arcs, minX, minY };
}

/** Golden Spin: the current streak winds a golden spiral. 30 days completes the rotation. */
export function spinSvg(p: Profile): string {
  const s = streaks(p.days);
  const { squares, arcs, minX, minY } = buildSpiral();

  const frac = Math.min(1, s.current / FULL);
  const total = arcs.reduce((a, x) => a + x.r, 0);
  let acc = 0;
  const startAt = arcs.map((a) => {
    const v = acc / total;
    acc += a.r;
    return v;
  });

  const S = 1.75;
  const ox = 30 - minX * S;
  const oy = 84 - minY * S;
  const X = (v: number): number => ox + v * S;
  const Y = (v: number): number => oy + v * S;

  const tiles = squares
    .map((q, i) => {
      const on = (startAt[i] ?? 1) < frac;
      return `<rect x="${X(q.x).toFixed(1)}" y="${Y(q.y).toFixed(1)}" width="${(q.s * S).toFixed(1)}" height="${(q.s * S).toFixed(1)}" fill="${on ? C.red : C.surface0}" fill-opacity="${on ? 0.16 : 0.5}" stroke="${on ? C.red : C.surface1}" stroke-opacity="${on ? 0.7 : 1}"/>${q.s * S > 16 ? `<text x="${(X(q.x) + 5).toFixed(1)}" y="${(Y(q.y) + 14).toFixed(1)}" font-size="10" fill="${on ? C.text : C.overlay}">${FIB[i]}</text>` : ""}`;
    })
    .join("");

  const d = arcs
    .map((a, i) => `${i === 0 ? `M${X(a.P[0]).toFixed(1)} ${Y(a.P[1]).toFixed(1)}` : ""}A${(a.r * S).toFixed(1)} ${(a.r * S).toFixed(1)} 0 0 ${a.sweep} ${X(a.R[0]).toFixed(1)} ${Y(a.R[1]).toFixed(1)}`)
    .join("");

  // Real pixel length of the spiral, so dashes work in every renderer (no pathLength needed).
  const L = arcs.reduce((a, x) => a + (x.r * S * Math.PI) / 2, 0);
  const glintSecs = Math.max(2.2, 12 - s.current * 0.33);

  // --- Tusk acts: art unlocks as the streak grows ---------------------------
  const broken = s.current === 0;
  const unlocked = ACTS.filter(([, n]) => s.current >= n).length;
  const TX = 316, TY = 74, TW = 114, TH = 180, GAP = 10;

  const lock = (cx: number, cy: number): string =>
    `<g transform="translate(${cx} ${cy})" fill="none" stroke="${C.text}" stroke-width="2" opacity=".9"><rect x="-8" y="-2" width="16" height="12" rx="2" fill="${C.crust}"/><path d="M-5 -2V-6a5 5 0 0 1 10 0V-2"/></g>`;

  const breakData = img("break");

  const acts = ACTS.map(([name, n], i) => {
    const x = TX + i * (TW + GAP);
    const on = s.current >= n;
    const now = on && unlocked === i + 1;
    const next = !on && unlocked === i;
    const data = img(`tusk-act${i + 1}`);
    let art = data
      ? `<image href="${data}" x="${x + 6}" y="${TY + 6}" width="${TW - 12}" height="${TH - 12}" preserveAspectRatio="xMidYMid meet"${on ? "" : ' filter="url(#gray)" opacity=".28"'}/>`
      : `<text x="${x + TW / 2}" y="${TY + TH / 2}" text-anchor="middle" font-size="12" fill="${C.overlay}">${name}</text>`;
    if (next && breakData && BREAK_MODE !== "panel") {
      const brk = `<image href="${breakData}" x="${x + 6}" y="${TY + 6}" width="${TW - 12}" height="${TH - 12}" preserveAspectRatio="xMidYMid slice"`;
      art = BREAK_MODE === "slot" ? `${brk}/>` : `${art}${brk} class="brk"/>`;
    }
    return `<g>
  <rect x="${x}" y="${TY}" width="${TW}" height="${TH}" rx="10" fill="${C.surface0}" stroke="${on || next ? C.red : C.surface1}" stroke-width="${now || next ? 2.4 : 1}"${next ? ' stroke-dasharray="6 4"' : ""}/>
  <g clip-path="url(#tc${i})">${art}</g>
  ${on || (next && BREAK_MODE === "slot" && breakData) ? "" : lock(x + TW / 2, TY + TH / 2 - 4)}
  ${now ? `<rect x="${x + TW - 38}" y="${TY + 8}" width="30" height="16" rx="8" fill="${C.red}"/><text x="${x + TW - 23}" y="${TY + 20}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${C.text}">NOW</text>` : ""}
  ${next && breakData && BREAK_MODE !== "panel" ? `<rect x="${x + TW - 42}" y="${TY + 8}" width="34" height="16" rx="8" fill="${C.red}"/><text x="${x + TW - 25}" y="${TY + 20}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${C.text}">NEXT</text>` : ""}
  <text x="${x + TW / 2}" y="${TY + TH + 22}" text-anchor="middle" font-size="14" font-weight="700" fill="${on ? C.text : C.overlay}">${name}</text>
  <text x="${x + TW / 2}" y="${TY + TH + 40}" text-anchor="middle" font-size="11" fill="${on ? C.subtext : C.overlay}">${n}-day streak</text>
  ${next ? `<text x="${x + TW / 2}" y="${TY + TH + 58}" text-anchor="middle" font-size="11" font-weight="700" fill="${C.red}">${n - s.current} day${n - s.current === 1 ? "" : "s"} to go</text>` : ""}
</g>`;
  }).join("");
  const clips = ACTS.map((_, i) => `<clipPath id="tc${i}"><rect x="${TX + i * (TW + GAP)}" y="${TY}" width="${TW}" height="${TH}" rx="10"/></clipPath>`).join("");

  // --- Broken streak panel: replaces the acts when yesterday and today are both empty ---
  let trailing = 0;
  for (let i = p.days.length - 1; i >= 0 && p.days[i]!.count === 0; i--) trailing++;
  let lastRun = 0;
  for (let i = p.days.length - 1 - trailing; i >= 0 && p.days[i]!.count > 0; i--) lastRun++;
  const brokenPanel = `<g>
  <clipPath id="bc"><rect x="${TX}" y="${TY}" width="252" height="${TH}" rx="10"/></clipPath>
  <rect x="${TX}" y="${TY}" width="252" height="${TH}" rx="10" fill="${C.surface0}" stroke="${C.red}" stroke-width="2"/>
  ${breakData ? `<g clip-path="url(#bc)"><image href="${breakData}" x="${TX}" y="${TY}" width="252" height="${TH}" preserveAspectRatio="xMidYMid slice"/></g>` : ""}
  <text x="${TX + 276}" y="${TY + 34}" font-size="22" font-weight="700" fill="${C.red}" style="font-family:${SERIF}">STREAK BROKEN</text>
  <text x="${TX + 276}" y="${TY + 64}" font-size="12.5" fill="${C.text}">${trailing} day${trailing === 1 ? "" : "s"} without a contribution</text>
  <text x="${TX + 276}" y="${TY + 86}" font-size="12.5" fill="${C.subtext}">last run: ${lastRun} day${lastRun === 1 ? "" : "s"}</text>
  <text x="${TX + 276}" y="${TY + 108}" font-size="12.5" fill="${C.subtext}">best ever: ${s.longest} days</text>
  <text x="${TX + 276}" y="${TY + 144}" font-size="12.5" fill="${C.text}">one commit restarts the spin.</text>
</g>`;

  const active = p.days.filter((x) => x.count > 0).length;
  const rest = p.days.length - active;
  const ratio = rest > 0 ? (active / rest).toFixed(2) : "n/a";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Golden Spin: ${s.current} day streak, best ${s.longest}">
<defs><filter id="gray"><feColorMatrix type="saturate" values="0"/></filter>${clips}</defs>
<style>
  text{font-family:${MONO}}
  .glint{animation:spin ${glintSecs.toFixed(1)}s linear infinite}
  @keyframes spin{from{stroke-dashoffset:0}to{stroke-dashoffset:-${L.toFixed(1)}}}
  .brk{opacity:0;animation:brk 7s ease-in-out infinite}
  @keyframes brk{0%,82%{opacity:0}86%,92%{opacity:1}96%,100%{opacity:0}}
  @media (prefers-reduced-motion:reduce){.glint,.brk{animation:none;opacity:0}}
</style>
<rect width="${W}" height="${H}" rx="18" fill="${C.base}"/>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="18" fill="none" stroke="${C.surface1}"/>
<text x="30" y="36" font-size="20" font-weight="700" fill="${C.text}" style="font-family:${SERIF}">Golden Spin</text>
<text x="30" y="54" font-size="11.5" fill="${C.subtext}">the golden spiral fills with your streak. ${FULL} days completes the rotation.</text>
${tiles}
<path d="${d}" fill="none" stroke="${C.overlay}" stroke-width="1.2"/>
${frac > 0 ? `<path d="${d}" fill="none" stroke="${C.text}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(frac * L).toFixed(1)} ${L.toFixed(1)}"/>` : ""}
${frac > 0 ? `<path class="glint" d="${d}" fill="none" stroke="${C.red}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${(L * 0.03).toFixed(1)} ${(L * 0.97).toFixed(1)}"/>` : ""}
<text x="30" y="282" font-size="34" font-weight="700" fill="${broken ? C.red : C.text}">${s.current}<tspan font-size="13" font-weight="400" fill="${C.subtext}">  day streak</tspan></text>
<text x="30" y="304" font-size="12" fill="${broken ? C.red : C.subtext}">${broken ? `streak broken · ${trailing}d idle · best ${s.longest}d` : `best ${s.longest}d · spin speed scales with streak`}</text>
<text x="30" y="324" font-size="12" fill="${C.subtext}">active : rest = <tspan fill="${C.text}">${ratio}</tspan> · golden ratio φ = <tspan fill="${C.red}">${PHI.toFixed(3)}</tspan></text>
${BREAK_MODE === "panel" && broken ? brokenPanel : acts}
</svg>`;
}
