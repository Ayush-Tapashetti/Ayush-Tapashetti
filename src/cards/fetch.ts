import { config } from "../config";
import type { Profile } from "../types";
import { C, MONO } from "../theme";
import { ageString, esc, fmt, truncate } from "../util";
import { PIECE } from "./chess";

/** One piece per day, cycling through all six. Changes together with the daily puzzle. */
const PIECES: [type: string, name: string][] = [
  ["k", "king"], ["q", "queen"], ["b", "bishop"], ["n", "knight"], ["r", "rook"], ["p", "pawn"],
];
const dailyPiece = (): [string, string, number] => {
  const i = Math.floor(Date.now() / 86400000) % PIECES.length;
  return [PIECES[i]![0], PIECES[i]![1], i];
};

const W = 860;
const FS = 13.5;
const LH = 20;
const PAD = 26;
const CH = FS * 0.602; // monospace advance width

export function fetchSvg(p: Profile): string {
  const f = config.fetch;
  const since = new Date(p.createdAt).getFullYear();
  const topLang = p.languages[0]?.name ?? "n/a";
  const host = `${f.user}@${f.host}`;

  const info: [string, string][] = [
    ["OS", "Arch Linux x86_64 (btw)"],
    ["Kernel", `${topLang} (${p.languages.length} langs)`],
    ["Uptime", `${ageString(p.createdAt)} (since ${since})`],
    ["Shell", f.shell],
    ["Editor", f.editor],
    ["Memory", `${fmt(p.commits)} commits / ${fmt(p.stars)} stars`],
    ...f.extras.slice(0, 2),
  ];

  // --- layout -------------------------------------------------------------
  const top = 46;
  const logoX = PAD;
  const infoX = PAD + 190;
  const keyW = 10 * CH;

  let delay = 1.7; // wait for the typed command
  const step = 0.11;
  const row = (y: number, inner: string): string => {
    const g = `<g class="l" style="animation-delay:${delay.toFixed(2)}s">${inner}</g>`;
    delay += step;
    return g;
  };

  const cmd1Y = top;
  const cmd1 = `$ fastfetch --config gitskin`;
  
  const [pType, pName, pIdx] = dailyPiece();
  const scale = 3.3;
  const px = PAD + 6;
  const py = cmd1Y + 26;
  const logo = `<g transform="translate(${px} ${py}) scale(${scale})" fill="${C.seal}" fill-opacity=".16" stroke="${C.seal}" stroke-width="1.5" stroke-linejoin="round">${PIECE[pType]!(C.seal)}</g>` +
    `<text x="${px + (45 * scale) / 2}" y="${py + 45 * scale + 22}" text-anchor="middle" fill="${C.overlay}" font-size="12">${pName} · ${pIdx + 1}/6 today</text>`;

  let y = cmd1Y + 32;
  const out: string[] = [];
  out.push(row(y, `<text x="${infoX}" y="${y}" fill="${C.seal}" font-weight="700">${esc(host)}</text>`));
  y += LH * 0.8;
  out.push(row(y, `<rect x="${infoX}" y="${y - 7}" width="${(host.length * CH).toFixed(1)}" height="1.2" fill="${C.overlay}"/>`));
  y += LH;
  for (const [k, v] of info) {
    out.push(
      row(
        y,
        `<text x="${infoX}" y="${y}" fill="${C.blue}" font-weight="700">${esc(k)}</text><text x="${infoX + keyW}" y="${y}" fill="${C.text}">${esc(truncate(v, 50))}</text>`,
      ),
    );
    y += LH;
  }

  // Language bar replaces the usual colour-block palette.
  y += 4;
  const barCells = 44;
  const total = p.languages.reduce((a, l) => a + l.size, 0) || 1;
  const top5 = p.languages.slice(0, 5);
  let used = 0;
  let cells = "";
  top5.forEach((l, i) => {
    const n = i === top5.length - 1 ? barCells - used : Math.max(1, Math.round((l.size / total) * barCells));
    const take = Math.min(n, barCells - used);
    cells += `<rect x="${(infoX + used * CH).toFixed(1)}" y="${y - 11}" width="${(take * CH).toFixed(1)}" height="14" fill="${l.color}"/>`;
    used += take;
  });
  out.push(row(y, cells));
  y += LH;
  const legend = top5
    .map((l) => `<tspan fill="${l.color}">■</tspan> <tspan fill="${C.subtext}">${esc(l.name)} ${Math.round((l.size / total) * 100)}%</tspan>`)
    .join("   ");
  out.push(row(y, `<text x="${infoX}" y="${y}" font-size="12" xml:space="preserve">${legend}</text>`));
  y += LH * 1.6;

  // Second command: repos presented as explicitly-installed packages.
  const repos = p.topRepos.slice(0, 3);
  const cmd2 = `$ pacman -Qe | sort -k2 -nr | head -${repos.length}`;
  out.push(
    row(
      y,
      `<text x="${PAD}" y="${y}"><tspan fill="${C.green}">$</tspan> <tspan fill="${C.text}">${esc(cmd2.slice(2))}</tspan></text>`,
    ),
  );
  y += LH;
  const nameCol = 22;
  for (const r of repos) {
    const desc = r.description ? truncate(r.description, 40) : r.language ?? "";
    out.push(
      row(
        y,
        `<text x="${PAD}" y="${y}"><tspan fill="${C.mauve}" font-weight="700">${esc(truncate(r.name, nameCol - 2).padEnd(nameCol))}</tspan><tspan fill="${C.yellow}">★${String(r.stars).padEnd(5)}</tspan><tspan fill="${C.subtext}">${esc(desc)}</tspan></text>`,
      ),
    );
    y += LH;
  }
  y += LH * 0.5;
  out.push(
    row(
      y,
      `<text x="${PAD}" y="${y}"><tspan fill="${C.green}">$</tspan> </text><rect class="cursor" x="${(PAD + 2 * CH).toFixed(1)}" y="${y - 12}" width="${(CH * 0.9).toFixed(1)}" height="15" fill="${C.text}"/>`,
    ),
  );

  const H = y + 30;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="fastfetch output for ${esc(p.login)}">
<defs><linearGradient id="bd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ece9e2"/><stop offset=".5" stop-color="#c4282d"/><stop offset="1" stop-color="#ece9e2"/><animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="14s" repeatCount="indefinite"/></linearGradient><clipPath id="typed"><rect x="${PAD + 2 * CH}" y="${cmd1Y - 16}" width="0" height="22"><animate attributeName="width" dur="1.4s" begin="0.2s" fill="freeze" calcMode="discrete" values="${Array.from({ length: cmd1.length - 1 }, (_, i) => ((i + 1) * CH).toFixed(1)).join(";")}"/></rect></clipPath></defs>
<style>
  text{font-family:${MONO};font-size:${FS}px;white-space:pre}
  .l{animation:in .01s both}
  @keyframes in{from{opacity:0}to{opacity:1}}
  .cursor{animation:blink 1.1s steps(2,start) infinite}
  @keyframes blink{to{visibility:hidden}}
  @media (prefers-reduced-motion:reduce){.l,.cursor{animation:none}}
</style>
<rect width="${W}" height="${H}" rx="12" fill="url(#bd)"/>
<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="10" fill="${C.crust}"/>
<text x="${PAD}" y="${cmd1Y}"><tspan fill="${C.green}">$</tspan></text>
<text x="${PAD}" y="${cmd1Y}" clip-path="url(#typed)" xml:space="preserve" fill="${C.text}">  ${esc(cmd1.slice(2))}</text>
${logo}
${out.join("\n")}
</svg>`;
}
