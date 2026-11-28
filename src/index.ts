import { mkdir, writeFile } from "node:fs/promises";
import { config } from "./config";
import { fetchProfile, mockProfile } from "./github";
import { computeRatings } from "./ratings";
import { attributesSvg } from "./cards/attributes";
import { bannerSvg } from "./cards/banner";
import { chessSvg, fetchDailyPuzzle, fetchRatings } from "./cards/chess";
import { fetchSvg } from "./cards/fetch";
import { fifaSvg } from "./cards/fifa";
import { fourierSvg } from "./cards/fourier";
import { gardenSvg } from "./cards/garden";
import { scoutingSvg } from "./cards/scouting";
import { trophiesSvg } from "./cards/trophies";
import type { ChessData } from "./types";

const mock = process.argv.includes("--mock");
const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;

async function main(): Promise<void> {
  console.log(mock ? "gitskin: MOCK mode (synthetic data)" : `gitskin: building for @${config.login}`);

  const profile = mock ? mockProfile() : await fetchProfile(config.login, token);
  const chess: ChessData = {
    puzzle: await fetchDailyPuzzle(),
    ratings: mock
      ? [{ label: "Lichess blitz", value: 1612 }, { label: "Lichess rapid", value: 1704 }, { label: "Lichess puzzles", value: 2105 }]
      : await fetchRatings(),
  };

  const r = computeRatings(profile);
  console.log(`  card: ${r.cardType} ${r.OVR} ${r.position} (base ${r.base} + polish ${r.bonus}) ` + Object.entries(r.faces).map(([k, v]) => `${k} ${v}`).join(" "));

  const files: Record<string, string> = {
    banner: bannerSvg(profile),
    garden: gardenSvg(profile),
    card: fifaSvg(profile),
    chess: chessSvg(chess),
    scouting: scoutingSvg(profile),
    attributes: attributesSvg(profile),
    fourier: fourierSvg(profile),
    trophies: trophiesSvg(profile),
    fetch: fetchSvg(profile),
  };
  await mkdir("assets", { recursive: true });
  await Promise.all(Object.entries(files).map(([name, svg]) => writeFile(`assets/${name}.svg`, svg)));
  console.log(`  wrote ${Object.keys(files).length} cards to assets/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
