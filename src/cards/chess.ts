import { Chess } from "chess.js";
import { config } from "../config";
import type { ChessData, PuzzleData, RatingRow } from "../types";
import { C, MONO, SANS } from "../theme";
import { clamp, esc } from "../util";

const W = 600;
const H = 364;
const SQ = 38;
const BX = 24;
const BY = 30;

/** Vector pieces on a 45x45 grid: no font dependency, so the board looks identical everywhere. */
export const PIECE: Record<string, (ink: string) => string> = {
  p: () => `<circle cx="22.5" cy="13" r="5.5"/><path d="M16 34C16 26 19 22 22.5 19.5C26 22 29 26 29 34z"/><path d="M12 38h21v-4H12z"/>`,
  r: () => `<path d="M12 9h5v4h3.5V9h4v4H28V9h5v9l-4 3v10l4 3v4H12v-4l4-3V21l-4-3z"/>`,
  n: (ink) => `<path d="M13 38C13 30 16 27 19 24C17 24 14 26 11 26C11 22 15 20 17 16C18 14 19 11 20 8C22 9 23 10 24 11C30 12 35 18 35 28L34 38z"/><circle cx="20.5" cy="15.5" r="1.2" fill="${ink}" stroke="none"/>`,
  b: (ink) => `<circle cx="22.5" cy="8" r="2.4"/><ellipse cx="22.5" cy="17" rx="5.6" ry="7.6"/><path d="M17 36C17 30 19 26 22.5 23C26 26 28 30 28 36z"/><path d="M12 38h21v-3H12z"/><path d="M20 14.5l5 5" stroke="${ink}" stroke-width="1.4" fill="none"/>`,
  q: () => `<path d="M11 14l4 14h15l4-14-6 8-5-10-5 10z"/><circle cx="11" cy="13" r="2.2"/><circle cx="17" cy="9" r="2.2"/><circle cx="22.5" cy="8" r="2.2"/><circle cx="28" cy="9" r="2.2"/><circle cx="34" cy="13" r="2.2"/><path d="M15 28C15 33 13 34 12 37h21c-1-3-3-4-3-9z"/><path d="M11 40h23v-3H11z"/>`,
  k: () => `<path d="M22.5 3v9M18.5 7.5h8" stroke-width="2.4" fill="none"/><path d="M22.5 14C30 14 32 20 30 25L34 35H11L15 25C13 20 15 14 22.5 14z"/><path d="M10 40h25v-4H10z"/>`,
};

export function pieceSvg(type: string, white: boolean, x: number, y: number): string {
  const fill = white ? "#ffffff" : "#2b2b36";
  const ink = white ? "#1b1b24" : "#f2f2f2";
  return `<g transform="translate(${x} ${y}) scale(${(SQ / 45).toFixed(4)})" fill="${fill}" stroke="${white ? "#1b1b24" : "#000"}" stroke-width="1.6" stroke-linejoin="round">${PIECE[type]!(ink)}</g>`;
}

// ---------------------------------------------------------------- data ----

/** Morphy's Opera Game, 1858: mate in two. Used if Lichess can't be reached. */
const FALLBACK: PuzzleData = {
  id: "opera-game",
  fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16",
  lastMove: null,
  rating: null,
  themes: ["mate in 2", "sacrifice", "classic"],
  solverMoves: 2,
  source: "Morphy vs Duke & Count, Paris 1858",
};

const humanize = (t: string): string =>
  t.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([a-zA-Z])(\d)/g, "$1 $2").toLowerCase();

interface LichessDaily {
  game: { pgn: string };
  puzzle: { id: string; rating: number; solution: string[]; themes: string[]; initialPly: number };
}

function legalUci(chess: Chess, uci: string): boolean {
  return chess.moves({ verbose: true }).some((m) => m.from === uci.slice(0, 2) && m.to === uci.slice(2, 4));
}

export async function fetchDailyPuzzle(): Promise<PuzzleData> {
  try {
    const res = await fetch("https://lichess.org/api/puzzle/daily", { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(String(res.status));
    const d = (await res.json()) as LichessDaily;

    const sans = d.game.pgn
      .replace(/\{[^}]*\}/g, "")
      .split(/\s+/)
      .filter((t) => t && !/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));

    // The PGN normally ends where the puzzle starts, but verify against the solution's first move.
    for (const n of [sans.length, d.puzzle.initialPly + 1, d.puzzle.initialPly]) {
      const chess = new Chess();
      let last: [string, string] | null = null;
      let ok = true;
      for (const san of sans.slice(0, n)) {
        try {
          const m = chess.move(san);
          last = [m.from, m.to];
        } catch {
          ok = false;
          break;
        }
      }
      if (ok && legalUci(chess, d.puzzle.solution[0] ?? "")) {
        return {
          id: d.puzzle.id,
          fen: chess.fen(),
          lastMove: last,
          rating: d.puzzle.rating,
          themes: d.puzzle.themes.slice(0, 4).map(humanize),
          solverMoves: Math.ceil(d.puzzle.solution.length / 2),
          source: `lichess.org/training/${d.puzzle.id}`,
        };
      }
    }
    throw new Error("could not align puzzle position");
  } catch (e) {
    console.warn(`  ! daily puzzle unavailable (${(e as Error).message}), using the Opera Game`);
    return FALLBACK;
  }
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "gitskin (github profile generator)", Accept: "application/json" } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function fetchRatings(): Promise<RatingRow[]> {
  const rows: RatingRow[] = [];
  if (config.lichess) {
    type L = { perfs?: Record<string, { rating: number; games?: number }> };
    const u = await getJson<L>(`https://lichess.org/api/user/${config.lichess}`);
    const pick: [string, string][] = [["blitz", "Lichess blitz"], ["rapid", "Lichess rapid"], ["puzzle", "Lichess puzzles"]];
    for (const [k, label] of pick) {
      const perf = u?.perfs?.[k];
      if (perf && (perf.games ?? 1) > 0) rows.push({ label, value: perf.rating });
    }
  }
  if (config.chesscom) {
    type S = { chess_rapid?: { last: { rating: number } }; chess_blitz?: { last: { rating: number } }; tactics?: { highest?: { rating: number } } };
    const u = await getJson<S>(`https://api.chess.com/pub/player/${config.chesscom.toLowerCase()}/stats`);
    if (u?.chess_rapid) rows.push({ label: "Chess.com rapid", value: u.chess_rapid.last.rating });
    if (u?.chess_blitz) rows.push({ label: "Chess.com blitz", value: u.chess_blitz.last.rating });
    if (u?.tactics?.highest) rows.push({ label: "Chess.com tactics", value: u.tactics.highest.rating });
  }
  return rows.slice(0, 4);
}

// -------------------------------------------------------------- render ----

export function chessSvg(d: ChessData): string {
  const { puzzle: z, ratings } = d;
  const chess = new Chess(z.fen);
  const whiteToMove = chess.turn() === "w";
  const board = chess.board(); // rank 8 first
  const files = "abcdefgh";

  // Orient the board so the side to move plays from the bottom.
  const px = (file: number): number => BX + (whiteToMove ? file : 7 - file) * SQ;
  const py = (rank: number): number => BY + (whiteToMove ? 7 - rank : rank) * SQ;
  const sqName = (file: number, rank: number): string => `${files[file]}${rank + 1}`;

  let squares = "";
  let pieces = "";
  let coords = "";
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const light = (file + rank) % 2 === 1;
      const x = px(file);
      const y = py(rank);
      const name = sqName(file, rank);
      const hit = z.lastMove?.includes(name);
      squares += `<rect x="${x}" y="${y}" width="${SQ}" height="${SQ}" fill="${light ? "#d9d5c9" : "#68686c"}"/>`;
      if (hit) squares += `<rect x="${x}" y="${y}" width="${SQ}" height="${SQ}" fill="#c4282d" opacity=".5"/>`;

      const piece = board[7 - rank]![file];
      if (piece) {
        pieces += pieceSvg(piece.type, piece.color === "w", x, y);
      }
      const ink = light ? "#68686c" : "#d9d5c9";
      const bottomRow = whiteToMove ? rank === 0 : rank === 7;
      const leftCol = whiteToMove ? file === 0 : file === 7;
      if (leftCol) coords += `<text x="${x + 2}" y="${y + 10}" font-size="9" font-weight="700" fill="${ink}">${rank + 1}</text>`;
      if (bottomRow) coords += `<text x="${x + SQ - 2}" y="${y + SQ - 3}" text-anchor="end" font-size="9" font-weight="700" fill="${ink}">${files[file]}</text>`;
    }
  }

  // right-hand panel
  const PX = 372;
  let cx = PX;
  let cy = 150;
  const chips = z.themes
    .map((t) => {
      const w = t.length * 6.4 + 16;
      if (cx + w > W - 20) {
        cx = PX;
        cy += 26;
      }
      const out = `<rect x="${cx}" y="${cy - 14}" width="${w.toFixed(0)}" height="20" rx="10" fill="${C.surface0}"/><text x="${cx + 8}" y="${cy}" font-size="11" fill="${C.subtext}" class="m">${esc(t)}</text>`;
      cx += w + 6;
      return out;
    })
    .join("");

  const ratingTop = cy + 52;
  const rows = ratings
    .map((r, i) => {
      const y = ratingTop + 20 + i * 34;
      const bar = clamp(r.value / 2800, 0.05, 1) * (W - PX - 24);
      return `<text x="${PX}" y="${y}" font-size="12" fill="${C.subtext}" class="m">${esc(r.label)}</text><text x="${W - 24}" y="${y}" text-anchor="end" font-size="13" font-weight="700" fill="${C.text}" class="m">${r.value}</text><rect x="${PX}" y="${y + 6}" width="${W - PX - 24}" height="4" rx="2" fill="${C.surface0}"/><rect x="${PX}" y="${y + 6}" width="${bar.toFixed(0)}" height="4" rx="2" fill="${C.mauve}"/>`;
    })
    .join("");

  const ratingBlock = ratings.length
    ? `<text x="${PX}" y="${ratingTop}" font-size="12" fill="${C.overlay}" class="m">my ratings</text>${rows}`
    : `<text x="${PX}" y="${ratingTop}" font-size="12" fill="${C.subtext}" class="m">a fresh tactic every day.</text><text x="${PX}" y="${ratingTop + 20}" font-size="12" fill="${C.subtext}" class="m">click the board to solve it.</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Chess puzzle of the day, ${whiteToMove ? "white" : "black"} to move">
<style>
  text{font-family:${SANS}}
  .m{font-family:${MONO}}
  .pulse{animation:pulse 2.4s ease-in-out infinite}
  @keyframes pulse{50%{opacity:.35}}
  @media (prefers-reduced-motion:reduce){.pulse{animation:none}}
</style>
<rect width="${W}" height="${H}" rx="16" fill="${C.base}"/>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="16" fill="none" stroke="${C.surface1}"/>
<rect x="${BX - 4}" y="${BY - 4}" width="${SQ * 8 + 8}" height="${SQ * 8 + 8}" rx="6" fill="${C.crust}"/>
<g>${squares}</g>
<g>${coords}</g>
<g>${pieces}</g>
<text x="${PX}" y="${BY + 14}" font-size="22" font-weight="700" fill="${C.text}" style="font-family:${SANS}">Puzzle of the day</text>
<circle class="pulse" cx="${PX + 7}" cy="${BY + 46}" r="7" fill="${whiteToMove ? "#ffffff" : "#000000"}" stroke="${C.mauve}" stroke-width="2"/>
<text x="${PX + 22}" y="${BY + 51}" font-size="15" font-weight="700" fill="${C.mauve}" style="font-family:${SANS}">${whiteToMove ? "White" : "Black"} to move</text>
<text x="${PX}" y="${BY + 78}" font-size="12" fill="${C.subtext}" class="m">${z.rating ? `rated ${z.rating}, ` : ""}${z.solverMoves}-move solution</text>
${chips}
${ratingBlock}
<text x="${PX}" y="${H - 20}" font-size="10.5" fill="${C.overlay}" class="m">${esc(z.source)}</text>
</svg>`;
}
