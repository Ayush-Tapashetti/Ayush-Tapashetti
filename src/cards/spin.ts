import { existsSync, readFileSync } from "node:fs";
import type { Profile } from "../types";
import { C, MONO, SERIF } from "../theme";
import { streaks } from "../util";

// ---------------------------------------------------------------- settings --
type BreakMode = "slot" | "flash" | "panel";
/**
 * Where the break image appears:
 *  "slot"  : sits in the next locked ACT tile until your streak reaches it (default)
 *  "flash" : the next locked tile shows its greyed art and the break image flashes over it every few seconds
 *  "panel" : the 4 tiles are replaced by a big "STREAK BROKEN" panel, only when your streak is 0
 */
const BREAK_MODE: BreakMode = (process.env.GITSKIN_BREAK_MODE as BreakMode | undefined) ?? "slot";

/** The intro: a "press to enter" button, then 3 images in sequence, then the dashboard is revealed. */
const INTRO = true;
/**
 * "manga": the CHUMIMI~N button, then your frames (images/intro-1 ... intro-8) play one after another like a video, each one
 *          panning across the card, then the dashboard is revealed. Falls back to "tear" if there are no frames.
 * "tear" : a vector golden light wall torn apart by two hands.
 */
const INTRO_STYLE: "manga" | "tear" = "manga";
/** Seconds each frame stays on screen in the "manga" intro. */
const INTRO_SHOT_SECS = 1.3;
const INTRO_BUTTON_TEXT = "BREAK LOVE TRAIN";
/** 0 = play once when the page loads. Any number of seconds = replay the intro every N seconds. */
const INTRO_REPLAY_SECS = 0;

const FULL = 30; // a streak of this many days completes the rotation
const ACTS: [name: string, days: number][] = [["ACT 1", 3], ["ACT 2", 7], ["ACT 3", 14], ["ACT 4", FULL]];
const FIB = [1, 1, 2, 3, 5, 8, 13, 21, 34, 55];
const PHI = (1 + Math.sqrt(5)) / 2;

const W = 830;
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

/** Reads width and height from a PNG, JPEG or WebP file so frames can be panned correctly. */
function dims(b: Buffer): [number, number] | null {
  if (b.length > 24 && b.toString("ascii", 1, 4) === "PNG") return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1]!;
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + b.readUInt16BE(i + 2);
    }
    return null;
  }
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    const t = b.toString("ascii", 12, 16);
    if (t === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (t === "VP8L") { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
    if (t === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  }
  return null;
}

interface Shot {
  uri: string;
  w: number;
  h: number;
}

/** Loads images/intro-1 ... intro-8 (webp, png or jpg) in number order. Missing numbers are skipped, so deleting a file just drops that frame. */
function loadShots(): Shot[] {
  const out: Shot[] = [];
  for (let i = 1; i <= 8; i++) {
    const ext = Object.keys(MIME).find((e) => existsSync(`${IMG_DIR}/intro-${i}.${e}`));
    if (!ext) continue;
    const buf = readFileSync(`${IMG_DIR}/intro-${i}.${ext}`);
    const d = dims(buf);
    if (!d) continue;
    out.push({ uri: `data:${MIME[ext]};base64,${buf.toString("base64")}`, w: d[0], h: d[1] });
  }
  return out;
}

// ------------------------------------------------------------------ spiral --
type Pt = [number, number];
interface Arc {
  P: Pt;
  R: Pt;
  r: number;
  sweep: number;
}

/** Fibonacci squares placed right, top, left, bottom around the growing rectangle, plus the quarter-circle arcs of the golden spiral. */
function buildSpiral() {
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
  return { squares, arcs, minX, minY, maxX, maxY };
}

// ------------------------------------------------------------------- intro --
type Frames = [seconds: number, css: string][];

/** Builds keyframes and animation shorthands for one intro cycle. */
function makeAnim(CYC: number) {
  const iter = INTRO_REPLAY_SECS > 0 ? "infinite" : "1";
  const pct = (t: number): string => ((t / CYC) * 100).toFixed(3);
  /** Keyframes from [seconds, css] pairs. The first and last values are held for the rest of the cycle. */
  const kf = (name: string, pts: Frames): string => {
    const all: Frames = [...pts];
    if (all[0]![0] > 0) all.unshift([0, all[0]![1]]);
    if (all[all.length - 1]![0] < CYC) all.push([CYC, all[all.length - 1]![1]]);
    return `@keyframes ${name}{${all.map(([t, css]) => `${pct(t)}%{${css}}`).join("")}}`;
  };
  const run = (name: string): string => `animation:${name} ${CYC}s linear ${iter} both`;
  return { kf, run };
}

/** The "press to enter" button, with a cursor that glides in and presses it. Everything animates; nothing needs a click. */
function buttonScene(
  cx: number, cy: number, A: ReturnType<typeof makeAnim>,
  o: { label: string; caption: string; title: string; fill: string; stroke: string; text: string; ink: string; halo?: boolean },
): { markup: string; css: string } {
  const bx = cx;
  const by = cy + 6;
  const cur: [number, number, number, number][] = [
    [0, bx + 190, by + 120, 0], [0.5, bx + 190, by + 120, 1], [1.7, bx + 26, by + 14, 1], [2.1, bx + 26, by + 14, 1], [2.5, bx + 26, by + 14, 0],
  ];
  const css = `
  .cur{opacity:0;${A.run("cur")}}
  .btn{transform-origin:${bx}px ${by}px;${A.run("press")}}
  .rip{opacity:0;transform-origin:${bx}px ${by}px;${A.run("ripple")}}
  ${A.kf("cur", cur.map(([t, x, y, op]) => [t, `transform:translate(${x}px,${y}px);opacity:${op}`]))}
  ${A.kf("press", [[0, "transform:scale(1)"], [1.9, "transform:scale(1)"], [2.05, "transform:scale(.93)"], [2.3, "transform:scale(1)"]])}
  ${A.kf("ripple", [[0, "transform:scale(.3);opacity:0"], [2.05, "transform:scale(.3);opacity:.8"], [2.6, "transform:scale(2.6);opacity:0"]])}`;
  const markup = `
    <text x="${cx}" y="${by - 74}" text-anchor="middle" font-size="30" font-weight="700" font-style="italic" fill="${o.ink}"${o.halo ? ' stroke="#000" stroke-opacity=".75" stroke-width="6" paint-order="stroke" stroke-linejoin="round"' : ""} style="font-family:${SERIF}">${o.title}</text>
    <text x="${cx}" y="${by - 50}" text-anchor="middle" font-size="12" fill="${o.ink}"${o.halo ? ' stroke="#000" stroke-opacity=".75" stroke-width="4" paint-order="stroke" stroke-linejoin="round"' : ' opacity=".8"'}>${o.caption}</text>
    <circle class="rip" cx="${bx}" cy="${by}" r="60" fill="none" stroke="${o.stroke}" stroke-width="3"/>
    <g class="btn"><rect x="${bx - 140}" y="${by - 36}" width="280" height="72" rx="36" fill="${o.fill}" stroke="${o.stroke}" stroke-width="2.5"/><polygon points="${bx - 100},${by - 12} ${bx - 100},${by + 12} ${bx - 80},${by}" fill="${o.text}"/><text x="${bx - 62}" y="${by + 6}" font-size="15" font-weight="700" letter-spacing="1.5" fill="${o.text}">${o.label}</text></g>
    <g class="cur"><path d="M0 0L0 17L4.5 13L7.5 20L10 19L7 12L13 12Z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></g>`;
  return { markup, css };
}

/** Style "manga": button, then your frames play in sequence, each panning across the card, then the dashboard appears. */
function mangaIntro(cx: number, cy: number, H: number, shots: Shot[]): { markup: string; css: string } {
  const D = INTRO_SHOT_SECS;
  const f = 0.3;
  const t0 = 2.3;
  const tEnd = t0 + shots.length * D + 0.2;
  const tOff = tEnd + 0.8;
  const A = makeAnim(Math.max(tOff, INTRO_REPLAY_SECS));
  const btn = buttonScene(cx, cy, A, { label: INTRO_BUTTON_TEXT, caption: "contribution streak tracker", title: "CHUMIMI~N", fill: "rgba(9,9,11,.94)", stroke: "#f472b6", text: "#fde047", ink: "#fde047", halo: true });

  let css = `${btn.css}
  .ov,.sc0,.prog{opacity:0}
  .ov{${A.run("ov")}}.sc0{${A.run("sc0")}}
  .prog{transform-origin:0px ${H}px;${A.run("prog")}}
  ${A.kf("ov", [[0, "opacity:1"], [tEnd, "opacity:1"], [tOff, "opacity:0"]])}
  ${A.kf("sc0", [[0, "opacity:1"], [t0, "opacity:1"], [t0 + 0.3, "opacity:0"]])}
  ${A.kf("prog", [[0, "opacity:1;transform:scaleX(0)"], [t0, "opacity:1;transform:scaleX(0)"], [tEnd - 0.2, "opacity:1;transform:scaleX(1)"]])}`;
  const reduce: string[] = [".ov", ".sc0", ".prog", ".cur", ".rip"];

  const layers = shots
    .map((sh, i) => {
      // Cover the card, then pan across whatever overflows: down for tall frames, sideways for wide ones.
      const k = Math.max(W / sh.w, H / sh.h);
      const sw = sh.w * k;
      const shh = sh.h * k;
      const ox = sw - W;
      const oy = shh - H;
      const rev = i % 2 === 1 && oy <= ox; // wide frames alternate direction
      const from = oy > ox ? "0px,0px" : rev ? `${-ox}px,0px` : "0px,0px";
      const to = oy > ox ? `0px,${-oy}px` : rev ? "0px,0px" : `${-ox}px,0px`;
      const ts = t0 + i * D;
      const last = i === shots.length - 1;
      // Frame 1 is the gate: it is on screen from the very start, behind the button, and keeps panning.
      const pts: Frames =
        i === 0
          ? [[0, `opacity:1;transform:translate(${from})`], [last ? tEnd : ts + D, `opacity:1;transform:translate(${to})`]]
          : [
              [0, `opacity:0;transform:translate(${from})`],
              [ts, `opacity:0;transform:translate(${from})`],
              [ts + f, `opacity:1;transform:translate(${from})`],
              [last ? tEnd : ts + D, `opacity:1;transform:translate(${to})`],
            ];
      if (!last) pts.push([ts + D + f, `opacity:0;transform:translate(${to})`]);
      css += `\n  .sh${i}{opacity:0;${A.run(`sh${i}`)}}\n  ${A.kf(`sh${i}`, pts)}`;
      reduce.push(`.sh${i}`);
      return `<g class="sh${i}"><image href="${sh.uri}" x="0" y="0" width="${sw.toFixed(1)}" height="${shh.toFixed(1)}" preserveAspectRatio="none"/></g>`;
    })
    .join("");

  css += `\n  @media (prefers-reduced-motion:reduce){${reduce.join(",")}{animation:none;opacity:0}.btn{animation:none}}`;
  const markup = `<g clip-path="url(#frame)"><g class="ov"><rect width="${W}" height="${H}" fill="${C.crust}"/>${layers}<g class="sc0"><rect width="${W}" height="${H}" fill="#000" opacity=".5"/><circle cx="${cx}" cy="${cy + 6}" r="190" fill="#ec4899" opacity=".18"/>${btn.markup}</g><rect class="prog" x="0" y="${H - 4}" width="${W}" height="4" fill="${C.red}"/></g></g>`;
  return { markup, css };
}

/**
 * Style "tear": a golden light wall hides the card. The button auto-presses, the card shakes, a jagged
 * crack runs down the seam, two armoured hands grip it and pull the wall apart to reveal the dashboard.
 */
function tearIntro(cx: number, cy: number, H: number): { markup: string; css: string } {
  const tShake = 2.2, tCrack = 2.2, tHand = 2.55, tTear = 3.0, tOpen = 3.95, tEnd = 4.2;
  const A = makeAnim(Math.max(tEnd + 0.1, INTRO_REPLAY_SECS));
  const btn = buttonScene(cx, cy, A, { label: INTRO_BUTTON_TEXT, caption: "contribution streak tracker", title: "CHUMIMI~N", fill: "rgba(9,9,11,.94)", stroke: "#f472b6", text: "#fde047", ink: "#2b1403" });

  // jagged crack down the middle, drawn with stroke-dashoffset
  const jag = [0, 7, -6, 8, -7, 6, -8, 5, -6, 8, -5, 7, -7, 6, -4, 7, -6, 5, -7, 6, -5, 7, -6, 4, 0];
  const step = H / (jag.length - 1);
  const pts: Pt[] = jag.map((dx, i) => [cx + dx, i * step]);
  const crack = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const len = Math.ceil(pts.slice(1).reduce((a, [x, y], i) => a + Math.hypot(x - pts[i]![0], y - pts[i]![1]), 0));

  const half = W / 2;
  const away = half + 80;
  const css = `${btn.css}
  .ov{opacity:0;${A.run("ov")}}
  .cl{${A.run("cl")}}.cr{${A.run("cr")}}
  .hl{${A.run("hl")}}.hr{${A.run("hr")}}
  .ck{stroke-dasharray:${len};stroke-dashoffset:${len};${A.run("ck")}}
  .gp{opacity:0;${A.run("gp")}}
  .sc0{${A.run("sc0")}}
  .shk{${A.run("shk")}}
  ${A.kf("ov", [[0, "opacity:1"], [tEnd, "opacity:1"], [tEnd + 0.05, "opacity:0"]])}
  ${A.kf("sc0", [[0, "opacity:1"], [2.1, "opacity:1"], [2.35, "opacity:0"]])}
  ${A.kf("cl", [[0, "transform:translateX(0)"], [tTear, "transform:translateX(0);animation-timing-function:cubic-bezier(.22,1,.36,1)"], [tOpen, `transform:translateX(${-away}px)`]])}
  ${A.kf("cr", [[0, "transform:translateX(0)"], [tTear, "transform:translateX(0);animation-timing-function:cubic-bezier(.22,1,.36,1)"], [tOpen, `transform:translateX(${away}px)`]])}
  ${A.kf("hl", [[0, "transform:translateX(-80px);opacity:0"], [tHand, "transform:translateX(-80px);opacity:0"], [tHand + 0.4, "transform:translateX(0);opacity:1"]])}
  ${A.kf("hr", [[0, "transform:translateX(80px);opacity:0"], [tHand, "transform:translateX(80px);opacity:0"], [tHand + 0.4, "transform:translateX(0);opacity:1"]])}
  ${A.kf("ck", [[0, `stroke-dashoffset:${len};opacity:1`], [tCrack, `stroke-dashoffset:${len};opacity:1`], [tCrack + 0.25, "stroke-dashoffset:0;opacity:1"], [3.4, "stroke-dashoffset:0;opacity:1"], [3.8, "stroke-dashoffset:0;opacity:0"]])}
  ${A.kf("gp", [[0, "opacity:0"], [2.9, "opacity:0"], [3.3, "opacity:1"], [tEnd, "opacity:0"]])}
  ${A.kf("shk", [[0, "transform:translate(0,0)"], [tShake, "transform:translate(0,0)"], [tShake + 0.06, "transform:translate(-4px,2px)"], [tShake + 0.11, "transform:translate(4px,-2px)"], [tShake + 0.16, "transform:translate(-3px,-1px)"], [tShake + 0.21, "transform:translate(3px,2px)"], [tShake + 0.28, "transform:translate(0,0)"]])}
  @media (prefers-reduced-motion:reduce){.ov,.cl,.cr,.hl,.hr,.ck,.gp,.sc0,.shk,.cur,.rip,.btn{animation:none}.ov,.gp,.cur,.rip{opacity:0}}`;

  // armoured golden fingers (vector), or your own transparent PNGs in images/hand-left.* and images/hand-right.*
  const finger = (y: number, w: number, fill: string): string =>
    `<rect x="${(90 - w) / 2 + 4}" y="${y}" width="${w}" height="20" rx="10" fill="${fill}" stroke="#451a03" stroke-width="4"/>`;
  const hand = (side: "l" | "r", y: number): string => {
    const custom = img(side === "l" ? "hand-left" : "hand-right");
    const HW = 120;
    const x = side === "l" ? half - HW + 48 : half - 48;
    if (custom) return `<image href="${custom}" x="${x}" y="${y}" width="${HW}" height="${HW * 1.2}" preserveAspectRatio="xMidYMid meet"/>`;
    const k = HW / 100;
    const t = side === "l" ? `translate(${x} ${y}) scale(${k})` : `translate(${x + HW} ${y}) scale(${-k} ${k})`;
    return `<g transform="${t}"><g>${finger(10, 65, "#fde047")}${finger(34, 72, "#facc15")}${finger(58, 70, "#fde047")}${finger(82, 60, "#eab308")}${[20, 44, 68, 91].map((cy, i) => `<circle cx="${28 - i * 1}" cy="${cy}" r="3" fill="#451a03"/>`).join("")}</g></g>`;
  };

  const wall = (x: number, flip: boolean): string =>
    `<rect x="${x}" y="-10" width="${half + 10}" height="${H + 20}" fill="url(#gold)"/><rect x="${x}" y="-10" width="${half + 10}" height="${H + 20}" fill="url(#${flip ? "edgeR" : "edgeL"})"/>`;

  const markup = `<g clip-path="url(#frame)"><g class="ov">
  <defs>
    <pattern id="gold" width="28" height="10" patternUnits="userSpaceOnUse"><rect width="6" height="10" fill="#d97706"/><rect x="6" width="8" height="10" fill="#fef08a"/><rect x="14" width="8" height="10" fill="#eab308"/><rect x="22" width="6" height="10" fill="#fde047"/></pattern>
    <linearGradient id="edgeL" x1="0" x2="1" y1="0" y2="0"><stop offset=".78" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".95"/></linearGradient>
    <linearGradient id="edgeR" x1="1" x2="0" y1="0" y2="0"><stop offset=".78" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".95"/></linearGradient>
    <linearGradient id="gapG" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#ec4899" stop-opacity="0"/><stop offset=".35" stop-color="#ec4899" stop-opacity=".55"/><stop offset=".65" stop-color="#8b5cf6" stop-opacity=".5"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/></linearGradient>
    <filter id="glowW" x="-300%" y="-5%" width="700%" height="110%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect class="gp" x="${cx - 110}" y="0" width="220" height="${H}" fill="url(#gapG)"/>
  <g class="cl">${wall(-10, false)}</g>
  <g class="cr">${wall(half, true)}</g>
  <g class="cl"><g class="hl">${hand("l", H * 0.2)}</g></g>
  <g class="cr"><g class="hr">${hand("r", H * 0.82 - 144)}</g></g>
  <path class="ck" d="${crack}" fill="none" stroke="#ec4899" stroke-width="9" stroke-opacity=".55" stroke-linejoin="miter" filter="url(#glowW)"/>
  <path class="ck" d="${crack}" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="miter" filter="url(#glowW)"/>
  <g class="sc0">${btn.markup}</g>
</g></g>`;
  return { markup, css };
}

// -------------------------------------------------------------------- card --
/** Golden Spin: the current streak winds a golden spiral. 30 days completes the rotation. */
export function spinSvg(p: Profile): string {
  const s = streaks(p.days);
  const { squares, arcs, minX, minY, maxX, maxY } = buildSpiral();

  // Counters: calendar year to date, and the rolling 12 months GitHub reports.
  const year = p.days[p.days.length - 1]?.date.slice(0, 4) ?? String(new Date().getFullYear());
  const ytd = p.days.filter((d) => d.date.startsWith(year)).reduce((a, d) => a + d.count, 0);
  const fmt = (n: number): string => n.toLocaleString("en-US");

  // --- spiral geometry: centred and large -----------------------------------
  const SW = 430;
  const S = SW / (maxX - minX);
  const SH = (maxY - minY) * S;
  const SY = 84;
  const ox = (W - SW) / 2 - minX * S;
  const oy = SY - minY * S;
  const X = (v: number): number => ox + v * S;
  const Y = (v: number): number => oy + v * S;

  const frac = Math.min(1, s.current / FULL);
  const total = arcs.reduce((a, x) => a + x.r, 0);
  let acc = 0;
  const startAt = arcs.map((a) => {
    const v = acc / total;
    acc += a.r;
    return v;
  });

  const tiles = squares
    .map((q, i) => {
      const on = (startAt[i] ?? 1) < frac;
      return `<rect x="${X(q.x).toFixed(1)}" y="${Y(q.y).toFixed(1)}" width="${(q.s * S).toFixed(1)}" height="${(q.s * S).toFixed(1)}" fill="${on ? C.red : C.surface0}" fill-opacity="${on ? 0.16 : 0.5}" stroke="${on ? C.red : C.surface1}" stroke-opacity="${on ? 0.7 : 1}"/>${q.s * S > 20 ? `<text x="${(X(q.x) + 6).toFixed(1)}" y="${(Y(q.y) + 16).toFixed(1)}" font-size="11" fill="${on ? C.text : C.overlay}">${FIB[i]}</text>` : ""}`;
    })
    .join("");

  const d = arcs
    .map((a, i) => `${i === 0 ? `M${X(a.P[0]).toFixed(1)} ${Y(a.P[1]).toFixed(1)}` : ""}A${(a.r * S).toFixed(1)} ${(a.r * S).toFixed(1)} 0 0 ${a.sweep} ${X(a.R[0]).toFixed(1)} ${Y(a.R[1]).toFixed(1)}`)
    .join("");

  // Real pixel length of the spiral, so dashes work in every renderer (no pathLength needed).
  const L = arcs.reduce((a, x) => a + (x.r * S * Math.PI) / 2, 0);
  const glintSecs = Math.max(2.2, 12 - s.current * 0.33);

  // --- Tusk acts: art unlocks as the streak grows, laid out below the spiral ---
  const broken = s.current === 0;
  const unlocked = ACTS.filter(([, n]) => s.current >= n).length;
  const GAP = 14;
  const TW = 176;
  const TH = 190;
  const TX = (W - (4 * TW + 3 * GAP)) / 2;
  const TY = SY + SH + 26;
  const H = TY + TH + 92;
  const breakData = img("break");

  const lock = (cx: number, cy: number): string =>
    `<g transform="translate(${cx} ${cy})" fill="none" stroke="${C.text}" stroke-width="2" opacity=".9"><rect x="-9" y="-2" width="18" height="13" rx="2" fill="${C.crust}"/><path d="M-5.5 -2V-6.5a5.5 5.5 0 0 1 11 0V-2"/></g>`;

  const acts = ACTS.map(([name, n], i) => {
    const x = TX + i * (TW + GAP);
    const on = s.current >= n;
    const now = on && unlocked === i + 1;
    const next = !on && unlocked === i;
    const data = img(`tusk-act${i + 1}`);
    let art = data
      ? `<image href="${data}" x="${x + 8}" y="${TY + 8}" width="${TW - 16}" height="${TH - 16}" preserveAspectRatio="xMidYMid meet"${on ? "" : ' filter="url(#gray)" opacity=".28"'}/>`
      : `<text x="${x + TW / 2}" y="${TY + TH / 2}" text-anchor="middle" font-size="12" fill="${C.overlay}">${name}</text>`;
    if (next && breakData && BREAK_MODE !== "panel") {
      const brk = `<image href="${breakData}" x="${x + 8}" y="${TY + 8}" width="${TW - 16}" height="${TH - 16}" preserveAspectRatio="xMidYMid slice"`;
      art = BREAK_MODE === "slot" ? `${brk}/>` : `${art}${brk} class="brk"/>`;
    }
    return `<g>
  <rect x="${x}" y="${TY}" width="${TW}" height="${TH}" rx="12" fill="${C.surface0}" stroke="${on || next ? C.red : C.surface1}" stroke-width="${now || next ? 2.4 : 1}"${next ? ' stroke-dasharray="6 4"' : ""}/>
  <g clip-path="url(#tc${i})">${art}</g>
  ${on || (next && BREAK_MODE === "slot" && breakData) ? "" : lock(x + TW / 2, TY + TH / 2 - 4)}
  ${now ? `<rect x="${x + TW - 42}" y="${TY + 10}" width="32" height="17" rx="8.5" fill="${C.red}"/><text x="${x + TW - 26}" y="${TY + 22}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${C.text}">NOW</text>` : ""}
  ${next && breakData && BREAK_MODE !== "panel" ? `<rect x="${x + TW - 46}" y="${TY + 10}" width="36" height="17" rx="8.5" fill="${C.red}"/><text x="${x + TW - 28}" y="${TY + 22}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${C.text}">NEXT</text>` : ""}
  <text x="${x + TW / 2}" y="${TY + TH + 24}" text-anchor="middle" font-size="14" font-weight="700" fill="${on ? C.text : C.overlay}">${name}</text>
  <text x="${x + TW / 2}" y="${TY + TH + 42}" text-anchor="middle" font-size="11" fill="${on ? C.subtext : C.overlay}">${n}-day streak</text>
  ${next ? `<text x="${x + TW / 2}" y="${TY + TH + 60}" text-anchor="middle" font-size="11" font-weight="700" fill="${C.red}">${n - s.current} day${n - s.current === 1 ? "" : "s"} to go</text>` : ""}
</g>`;
  }).join("");
  const clips = ACTS.map((_, i) => `<clipPath id="tc${i}"><rect x="${TX + i * (TW + GAP)}" y="${TY}" width="${TW}" height="${TH}" rx="12"/></clipPath>`).join("");

  // --- "panel" mode: a big banner instead of the tiles when the streak is 0 ----
  let trailing = 0;
  for (let i = p.days.length - 1; i >= 0 && p.days[i]!.count === 0; i--) trailing++;
  let lastRun = 0;
  for (let i = p.days.length - 1 - trailing; i >= 0 && p.days[i]!.count > 0; i--) lastRun++;
  const PW = 4 * TW + 3 * GAP;
  const brokenPanel = `<g>
  <clipPath id="bc"><rect x="${TX}" y="${TY}" width="270" height="${TH}" rx="12"/></clipPath>
  <rect x="${TX}" y="${TY}" width="270" height="${TH}" rx="12" fill="${C.surface0}" stroke="${C.red}" stroke-width="2"/>
  ${breakData ? `<g clip-path="url(#bc)"><image href="${breakData}" x="${TX}" y="${TY}" width="270" height="${TH}" preserveAspectRatio="xMidYMid slice"/></g>` : ""}
  <text x="${TX + 300}" y="${TY + 40}" font-size="26" font-weight="700" fill="${C.red}" style="font-family:${SERIF}">STREAK BROKEN</text>
  <text x="${TX + 300}" y="${TY + 76}" font-size="13" fill="${C.text}">${trailing} day${trailing === 1 ? "" : "s"} without a contribution</text>
  <text x="${TX + 300}" y="${TY + 100}" font-size="13" fill="${C.subtext}">last run: ${lastRun} day${lastRun === 1 ? "" : "s"}</text>
  <text x="${TX + 300}" y="${TY + 124}" font-size="13" fill="${C.subtext}">best ever: ${s.longest} days</text>
  <text x="${TX + 300}" y="${TY + 160}" font-size="13" fill="${C.text}" opacity="${PW > 0 ? 1 : 0}">one commit restarts the spin.</text>
</g>`;

  const active = p.days.filter((x) => x.count > 0).length;
  const rest = p.days.length - active;
  const ratio = rest > 0 ? (active / rest).toFixed(2) : "n/a";

  // --- intro ---------------------------------------------------------------------------------
  const none = { markup: "", css: "" };
  const shots = INTRO && INTRO_STYLE === "manga" ? loadShots() : [];
  const intro = !INTRO ? none : shots.length ? mangaIntro(W / 2, H / 2, H, shots) : tearIntro(W / 2, H / 2, H);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H.toFixed(0)}" viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="Golden Spin: ${s.current} day streak, best ${s.longest}, ${ytd} contributions in ${year}">
<defs><filter id="gray"><feColorMatrix type="saturate" values="0"/></filter>${clips}<clipPath id="frame"><rect width="${W}" height="${H.toFixed(0)}" rx="18"/></clipPath></defs>
<style>
  text{font-family:${MONO}}
  .glint{animation:spin ${glintSecs.toFixed(1)}s linear infinite}
  @keyframes spin{from{stroke-dashoffset:0}to{stroke-dashoffset:-${L.toFixed(1)}}}
  .brk{opacity:0;animation:brk 7s ease-in-out infinite}
  @keyframes brk{0%,82%{opacity:0}86%,92%{opacity:1}96%,100%{opacity:0}}
  @media (prefers-reduced-motion:reduce){.glint,.brk{animation:none;opacity:0}}${intro.css}
</style>
<g clip-path="url(#frame)"><g class="shk">
<rect x="-10" y="-10" width="${W + 20}" height="${(H + 20).toFixed(0)}" fill="${C.base}"/>
<text x="30" y="36" font-size="20" font-weight="700" fill="${C.text}" style="font-family:${SERIF}">Golden Spin</text>
<text x="30" y="54" font-size="11.5" fill="${C.subtext}">the golden spiral fills with your streak. ${FULL} days completes the rotation.</text>

<text x="30" y="124" font-size="10.5" letter-spacing="1.5" fill="${C.overlay}">CURRENT STREAK</text>
<text x="30" y="166" font-size="38" font-weight="700" fill="${broken ? C.red : C.text}">${s.current}<tspan font-size="13" font-weight="400" fill="${C.subtext}">  days</tspan></text>
<text x="30" y="190" font-size="11.5" fill="${broken ? C.red : C.subtext}">${broken ? `broken · ${trailing}d idle` : `best ${s.longest} days`}</text>

<text x="${W - 30}" y="124" text-anchor="end" font-size="10.5" letter-spacing="1.5" fill="${C.overlay}">THIS YEAR · ${year}</text>
<text x="${W - 30}" y="166" text-anchor="end" font-size="38" font-weight="700" fill="${C.text}">${fmt(ytd)}</text>
<text x="${W - 30}" y="190" text-anchor="end" font-size="11.5" fill="${C.subtext}">last 12 months: ${fmt(p.totalContributions)}</text>
<text x="${W - 30}" y="210" text-anchor="end" font-size="11" fill="${C.overlay}">contributions</text>
<text x="${W / 2}" y="${(H - 12).toFixed(0)}" text-anchor="middle" font-size="11" fill="${C.overlay}">active : rest = ${ratio} · golden ratio φ = <tspan fill="${C.red}">${PHI.toFixed(3)}</tspan> · spin speed scales with streak</text>

${tiles}
<path d="${d}" fill="none" stroke="${C.overlay}" stroke-width="1.4"/>
${frac > 0 ? `<path d="${d}" fill="none" stroke="${C.text}" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="${(frac * L).toFixed(1)} ${L.toFixed(1)}"/>` : ""}
${frac > 0 ? `<path class="glint" d="${d}" fill="none" stroke="${C.red}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(L * 0.03).toFixed(1)} ${(L * 0.97).toFixed(1)}"/>` : ""}
${BREAK_MODE === "panel" && broken ? brokenPanel : acts}
${intro.markup}
</g></g>
<rect x=".5" y=".5" width="${W - 1}" height="${(H - 1).toFixed(0)}" rx="18" fill="none" stroke="${C.surface1}"/>
</svg>`;
}
