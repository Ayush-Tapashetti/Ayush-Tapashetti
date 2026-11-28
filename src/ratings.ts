import { config } from "./config";
import type { Day, Profile } from "./types";
import { clamp, streaks } from "./util";

export type Face = "PAC" | "SHO" | "PAS" | "DRI" | "DEF" | "PHY";
export const FACES: Face[] = ["PAC", "SHO", "PAS", "DRI", "DEF", "PHY"];
export type CardType = "bronze" | "silver" | "gold" | "rare-gold" | "toty" | "icon" | "inform" | "otw";

export interface Sub {
  label: string;
  value: number;
}
export interface PlayStyle {
  name: string;
  plus: boolean;
  letter: string;
}
export interface Ratings {
  faces: Record<Face, number>;
  subs: Record<Face, Sub[]>;
  OVR: number;
  base: number;
  position: string;
  polish: number;
  polishMax: number;
  bonus: number;
  weakFoot: number;
  skillMoves: number;
  workRate: [string, string];
  playstyles: PlayStyle[];
  cardType: CardType;
  ageYears: number;
}

/** 40 for nothing, approaching 99 with diminishing returns: the same shape FIFA uses for attributes. */
const sat = (x: number, k: number): number => Math.round(40 + 59 * (1 - Math.exp(-Math.max(0, x) / k)));
const lin = (r: number): number => Math.round(40 + 59 * clamp(r, 0, 1));
const sum = (days: Day[]): number => days.reduce((a, d) => a + d.count, 0);

const POSITIONS: Record<string, string> = {
  TypeScript: "CAM", JavaScript: "LW", Python: "CM", Rust: "CB", Go: "RB", C: "CDM", "C++": "ST",
  Java: "CB", Kotlin: "LB", Haskell: "CAM", Lua: "RW", Shell: "CDM", "Jupyter Notebook": "CM",
};

/** Overall is position-weighted, like in the game: a striker is judged on SHO, a centre-back on DEF. */
const WEIGHTS: Record<string, Record<Face, number>> = {
  ST: { PAC: 0.2, SHO: 0.35, PAS: 0.05, DRI: 0.2, DEF: 0, PHY: 0.2 },
  CAM: { PAC: 0.1, SHO: 0.2, PAS: 0.3, DRI: 0.3, DEF: 0, PHY: 0.1 },
  CM: { PAC: 0.05, SHO: 0.1, PAS: 0.35, DRI: 0.25, DEF: 0.15, PHY: 0.1 },
  CDM: { PAC: 0, SHO: 0.05, PAS: 0.3, DRI: 0.15, DEF: 0.3, PHY: 0.2 },
  GK: { PAC: 0.05, SHO: 0, PAS: 0.2, DRI: 0.05, DEF: 0.4, PHY: 0.3 },
  CB: { PAC: 0.05, SHO: 0, PAS: 0.1, DRI: 0.1, DEF: 0.45, PHY: 0.3 },
  RB: { PAC: 0.15, SHO: 0, PAS: 0.2, DRI: 0.15, DEF: 0.3, PHY: 0.2 },
  LB: { PAC: 0.15, SHO: 0, PAS: 0.2, DRI: 0.15, DEF: 0.3, PHY: 0.2 },
  RW: { PAC: 0.25, SHO: 0.2, PAS: 0.15, DRI: 0.3, DEF: 0, PHY: 0.1 },
  LW: { PAC: 0.25, SHO: 0.2, PAS: 0.15, DRI: 0.3, DEF: 0, PHY: 0.1 },
};

/** How the profile page itself looks. Worth up to +3 overall, like a chemistry bonus. */
export function profilePolish(p: Profile): { score: number; max: number } {
  const items: [boolean, number][] = [
    [!!p.bio, 1],
    [!!p.location, 1],
    [!!p.websiteUrl, 1],
    [!!p.company || p.orgs > 0, 1],
    [!!p.twitter, 1],
    [p.pinned >= 3, 1],
    [p.hasProfileReadme, 2],
  ];
  return { score: items.reduce((a, [ok, w]) => a + (ok ? w : 0), 0), max: items.reduce((a, [, w]) => a + w, 0) };
}

const STYLE_MAP: [name: string, sub: string, letter: string][] = [
  ["Quick Step", "Acceleration", "Q"],
  ["Rapid", "Sprint Speed", "R"],
  ["Clinical Finisher", "Finishing", "C"],
  ["Finesse Shot", "Shot Power", "F"],
  ["Tiki Taka", "Short Passing", "T"],
  ["Incisive Pass", "Vision", "I"],
  ["Technical", "Dribbling", "D"],
  ["Intercept", "Interceptions", "N"],
  ["Block", "Standing Tackle", "B"],
  ["Relentless", "Stamina", "L"],
  ["Bruiser", "Strength", "S"],
  ["Aerial", "Jumping", "A"],
];

export function computeRatings(p: Profile): Ratings {
  const s = streaks(p.days);
  const last14 = sum(p.days.slice(-14));
  const last90 = sum(p.days.slice(-90));
  const ageYears = (Date.now() - new Date(p.createdAt).getTime()) / (365.25 * 86400000);
  const peak = Math.max(0, ...p.days.map((d) => d.count));

  const total = p.languages.reduce((a, l) => a + l.size, 0) || 1;
  const share = p.languages.map((l) => l.size / total);
  const entropy = -share.reduce((a, x) => (x > 0 ? a + x * Math.log(x) : a), 0);
  const effective = share.length ? Math.exp(entropy) : 0;
  const nLang = share.filter((x) => x >= 0.01).length;
  const topShare = share[0] ?? 1;
  const mergeRate = p.allPRs >= 5 ? p.mergedPRs / p.allPRs : 0.5;

  const subs: Record<Face, Sub[]> = {
    PAC: [
      { label: "Acceleration", value: sat(last14, 60) },
      { label: "Sprint Speed", value: sat(last90, 400) },
    ],
    SHO: [
      { label: "Finishing", value: sat(p.mergedPRs, 150) },
      { label: "Shot Power", value: sat(p.stars, 300) },
      { label: "Penalties", value: lin(mergeRate) },
    ],
    PAS: [
      { label: "Vision", value: sat(p.contributedTo, 25) },
      { label: "Short Passing", value: sat(p.reviews, 120) },
      { label: "Crossing", value: sat(p.issues + p.closedIssues, 80) },
      { label: "Long Passing", value: sat(p.followers, 250) },
    ],
    DRI: [
      { label: "Dribbling", value: sat(effective, 4) },
      { label: "Ball Control", value: sat(nLang, 7) },
      { label: "Agility", value: lin((1 - topShare) / 0.6) },
    ],
    DEF: [
      { label: "Interceptions", value: sat(p.closedIssues, 100) },
      { label: "Standing Tackle", value: sat(s.longest, 60) },
      { label: "Sliding Tackle", value: sat(s.current, 30) },
      { label: "Marking", value: lin(s.active / p.days.length / 0.8) },
    ],
    PHY: [
      { label: "Stamina", value: sat(p.totalContributions, 2500) },
      { label: "Strength", value: sat(p.ownRepos, 60) },
      { label: "Jumping", value: sat(ageYears, 6) },
      { label: "Aggression", value: sat(peak, 40) },
    ],
  };

  const faces = Object.fromEntries(
    FACES.map((f) => [f, Math.round(subs[f].reduce((a, x) => a + x.value, 0) / subs[f].length)]),
  ) as Record<Face, number>;

  const position = config.positionOverride ?? POSITIONS[p.languages[0]?.name ?? ""] ?? "CM";
  const w = WEIGHTS[position] ?? WEIGHTS.CM!;
  const base = FACES.reduce((a, f) => a + faces[f] * w[f], 0);
  const pol = profilePolish(p);
  const bonus = Math.round((pol.score / pol.max) * 3);
  const OVR = clamp(Math.round(base) + bonus, 40, 99);

  const flat = Object.fromEntries(FACES.flatMap((f) => subs[f]).map((x) => [x.label, x.value]));
  const playstyles = STYLE_MAP.map(([name, sub, letter]) => ({ name, letter, v: flat[sub] ?? 0 }))
    .filter((x) => x.v >= 70)
    .sort((a, b) => b.v - a.v)
    .slice(0, 5)
    .map((x) => ({ name: x.name, letter: x.letter, plus: x.v >= 85 }));

  const rate = (v: number): string => (v >= 75 ? "High" : v >= 58 ? "Medium" : "Low");
  const workRate: [string, string] = [rate((faces.PAC + faces.SHO) / 2), rate((faces.DEF + faces.PHY) / 2)];

  const weakFoot = clamp(1 + Math.round((share[1] ?? 0) / 0.08), 1, 5);
  const skillMoves = clamp(share.filter((x) => x >= 0.05).length, 1, 5);

  let cardType: CardType;
  if (OVR >= 91) cardType = "icon";
  else if (OVR >= 86) cardType = "toty";
  else if (s.current >= 14 && OVR >= 65) cardType = "inform";
  else if (ageYears < 1) cardType = "otw";
  else if (OVR >= 82) cardType = "rare-gold";
  else if (OVR >= 75) cardType = "gold";
  else if (OVR >= 65) cardType = "silver";
  else cardType = "bronze";

  return { faces, subs, OVR, base: Math.round(base), position, polish: pol.score, polishMax: pol.max, bonus, weakFoot, skillMoves, workRate, playstyles, cardType, ageYears };
}
