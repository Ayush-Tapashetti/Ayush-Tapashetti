import { config } from "../config";
import { flag } from "../flags";
import { FACES, computeRatings, type CardType, type Face } from "../ratings";
import type { Profile } from "../types";
import { CARD_FONT } from "../theme";
import { clamp, esc, truncate } from "../util";

interface Tier {
  stops: [string, string, string];
  ink: string;
  accent: string;
  label: string;
  sparkle: boolean;
}

const TIERS: Record<CardType, Tier> = {
  bronze: { stops: ["#ebb98a", "#b07440", "#6b3f1a"], ink: "#2e1a08", accent: "#ffd9b3", label: "", sparkle: false },
  silver: { stops: ["#f3f6fa", "#b7c0cc", "#7b8594"], ink: "#1f2733", accent: "#ffffff", label: "", sparkle: false },
  gold: { stops: ["#f8e9a1", "#d7ae35", "#8f6a15"], ink: "#3a2a05", accent: "#fff6c4", label: "", sparkle: false },
  "rare-gold": { stops: ["#fff6bd", "#ecc02f", "#a07408"], ink: "#33240a", accent: "#fffbe0", label: "RARE", sparkle: true },
  toty: { stops: ["#2f56e8", "#12236e", "#060a2b"], ink: "#f4e3a0", accent: "#f0d36b", label: "TEAM OF THE YEAR", sparkle: true },
  icon: { stops: ["#fffdf0", "#eddca5", "#b99a52"], ink: "#3d2d0a", accent: "#ffffff", label: "ICON", sparkle: true },
  inform: { stops: ["#434343", "#1d1d1d", "#080808"], ink: "#e8c96a", accent: "#e8c96a", label: "IN FORM", sparkle: true },
  otw: { stops: ["#2a3f8f", "#2a1160", "#0b0720"], ink: "#8ff7ff", accent: "#ff9de2", label: "ONE TO WATCH", sparkle: true },
};

const CARD =
  "M22 46Q22 24 44 19L108 12Q150 30 192 12L256 19Q278 24 278 46L278 340Q278 368 258 386L150 430L42 386Q22 368 22 340Z";

function crest(x: number, y: number, ink: string, club: string): string {
  const arch = /arch/i.test(club);
  const inner = arch
    ? `<path d="M0 -8L7.5 8H4.2L0 0L-4.2 8H-7.5Z" fill="${ink}"/>`
    : `<text y="4" text-anchor="middle" font-size="11" font-weight="800" fill="${ink}">${esc(club.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase())}</text>`;
  return `<g transform="translate(${x} ${y})"><path d="M-11 -13H11V4Q11 12 0 16Q-11 12 -11 4Z" fill="none" stroke="${ink}" stroke-width="1.8"/>${inner}</g>`;
}

export function fifaSvg(p: Profile): string {
  const r = computeRatings(p);
  const t = TIERS[r.cardType];
  const nameRaw = (config.displayName || p.name || p.login).toUpperCase();
  const nameSize = clamp(27 - Math.max(0, nameRaw.length - 9) * 1.2, 14, 26);

  const stat = (x: number, y: number, f: Face): string =>
    `<text x="${x}" y="${y}" text-anchor="end" font-size="24" font-weight="800" fill="${t.ink}">${r.faces[f]}</text><text x="${x + 7}" y="${y}" font-size="19" font-weight="500" fill="${t.ink}" opacity=".8">${f}</text>`;

  const avatar = p.avatarDataUri
    ? `<g mask="url(#fade)"><image href="${p.avatarDataUri}" x="104" y="30" width="162" height="166" preserveAspectRatio="xMidYMid slice"/></g>`
    : `<g mask="url(#fade)" fill="${t.ink}" opacity=".8"><circle cx="186" cy="92" r="32"/><path d="M118 196Q122 138 186 132Q250 138 254 196Z"/></g>`;

  const sparkles = t.sparkle
    ? [[60, 214], [246, 62], [262, 330], [36, 300]]
        .map(([x, y], i) => `<path class="sp" style="animation-delay:${i * 0.7}s" transform="translate(${x} ${y})" d="M0 -7Q1 -1 7 0Q1 1 0 7Q-1 1 -7 0Q-1 -1 0 -7Z" fill="${t.accent}"/>`)
        .join("")
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="440" viewBox="0 0 300 440" role="img" aria-label="${esc(nameRaw)} developer card, overall ${r.OVR}, ${r.position}">
<defs>
  <linearGradient id="body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.stops[0]}"/><stop offset=".55" stop-color="${t.stops[1]}"/><stop offset="1" stop-color="${t.stops[2]}"/></linearGradient>
  <radialGradient id="glow" cx="68%" cy="26%" r="55%"><stop offset="0" stop-color="${t.accent}" stop-opacity=".55"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>
  <linearGradient id="fadeG" x1="0" y1="0" x2="0" y2="1"><stop offset=".6" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
  <mask id="fade"><rect x="96" y="24" width="180" height="176" fill="url(#fadeG)"/></mask>
  <linearGradient id="shineG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <clipPath id="cardclip"><path d="${CARD}"/></clipPath>
</defs>
<style>
  text{font-family:${CARD_FONT}}
  .shine{animation:shine 6.5s ease-in-out infinite}
  @keyframes shine{0%,50%{transform:translateX(0) skewX(-18deg)}100%{transform:translateX(560px) skewX(-18deg)}}
  .sp{animation:tw 2.8s ease-in-out infinite both}
  @keyframes tw{0%,100%{opacity:.15}50%{opacity:1}}
  @media (prefers-reduced-motion:reduce){.shine{animation:none;opacity:0}.sp{animation:none;opacity:.6}}
</style>
<path d="${CARD}" fill="url(#body)"/>
<g clip-path="url(#cardclip)">
  <rect width="300" height="440" fill="url(#glow)"/>
  <polygon points="0,440 300,120 300,190 0,440" fill="#fff" opacity=".07"/>
  <polygon points="0,330 300,10 300,60 0,390" fill="#fff" opacity=".06"/>
  <polygon points="0,200 160,0 230,0 0,290" fill="#fff" opacity=".05"/>
  <polygon points="60,440 300,230 300,260 110,440" fill="#000" opacity=".08"/>
  <path d="M22 396Q150 352 278 396V440H22Z" fill="#000" opacity=".12"/>
</g>
<path d="${CARD}" fill="none" stroke="${t.accent}" stroke-opacity=".85" stroke-width="2.2"/>
<path d="${CARD}" transform="translate(150 218) scale(.945) translate(-150 -218)" fill="none" stroke="${t.ink}" stroke-opacity=".3" stroke-width="1.2"/>

<text x="62" y="90" text-anchor="middle" font-size="52" font-weight="800" fill="${t.ink}">${r.OVR}</text>
<text x="62" y="114" text-anchor="middle" font-size="19" font-weight="600" fill="${t.ink}">${esc(r.position)}</text>
<line x1="42" y1="124" x2="82" y2="124" stroke="${t.ink}" stroke-opacity=".45"/>
${flag(config.nation, 47, 134)}
${crest(62, 182, t.ink, config.club)}
${avatar}

<text x="150" y="228" text-anchor="middle" font-size="${nameSize.toFixed(1)}" font-weight="800" letter-spacing="1.6" fill="${t.ink}">${esc(nameRaw)}</text>
<line x1="50" y1="240" x2="250" y2="240" stroke="${t.ink}" stroke-opacity=".45"/>
<line x1="150" y1="254" x2="150" y2="334" stroke="${t.ink}" stroke-opacity=".3"/>
${stat(100, 277, FACES[0]!)}${stat(100, 306, FACES[1]!)}${stat(100, 335, FACES[2]!)}
${stat(208, 277, FACES[3]!)}${stat(208, 306, FACES[4]!)}${stat(208, 335, FACES[5]!)}

<text x="150" y="362" text-anchor="middle" font-size="12" font-weight="600" letter-spacing="1.4" fill="${t.ink}" opacity=".85">GITHUB/${esc(truncate(p.login, 18).toUpperCase())}</text>
${t.label ? `<text x="150" y="382" text-anchor="middle" font-size="10.5" font-weight="700" letter-spacing="2" fill="${t.accent}">${t.label}</text>` : ""}
${sparkles}
<g clip-path="url(#cardclip)"><rect class="shine" x="-140" y="0" width="70" height="440" fill="url(#shineG)"/></g>
</svg>`;
}
