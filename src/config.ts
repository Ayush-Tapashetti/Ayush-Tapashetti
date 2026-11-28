/**
 * Everything personal lives here. Edit this file, push, done.
 * The interface only describes the shape. Put your values in the `config` object below.
 */
export interface Config {
  login: string;
  displayName: string;
  nation: string; // 2-letter code for the flag on the card, e.g. "IN"
  club: string; // shown on the card crest
  positionOverride: string | null; // e.g. "CAM", "GK". null = derived from your top language
  taglines: string[]; // rotating lines in the banner
  lichess: string; // lichess username, "" to skip
  chesscom: string; // chess.com username, "" to skip
  fetch: {
    user: string;
    host: string;
    wm: string;
    terminal: string;
    shell: string;
    editor: string;
    extras: [label: string, value: string][];
  };
}

export const config: Config = {
  login: process.env.GITSKIN_LOGIN ?? process.env.GITHUB_REPOSITORY_OWNER ?? "Ayush-Tapashetti",
  displayName: "Ayush Tapashetti",
  nation: "IN",
  club: "ARCH FC",
  positionOverride: null,
  taglines: [
    "I use Arch, btw.",
    "Invincible under the sun.",
    "Every position is a puzzle. Every bug is a mate in two.",
    "Proofs first, then implementation; the order certainly doesn't concern me.",
  ],
  lichess: "",
  chesscom: "",
  fetch: {
    user: "zoro",
    host: "Ayush",
    wm: "Hyprland", // change to your WM/DE
    terminal: "kitty", // change to your terminal
    shell: "zsh (oh-my-zsh)",
    editor: "nano",
    extras: [
      ["Club", "ARCH"],
      ["Opening", "Sicilian Defence"],
      ["Theorem", "e^(i*pi) + 1 = 0"],
    ],
  },
};
