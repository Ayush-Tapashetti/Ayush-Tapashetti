export type Level = 0 | 1 | 2 | 3 | 4;

export interface Day {
  date: string;
  count: number;
  level: Level;
}

export interface LangStat {
  name: string;
  color: string;
  size: number;
}

export interface RepoLite {
  name: string;
  description: string | null;
  stars: number;
  forks: number;
  language: string | null;
}

export interface Profile {
  login: string;
  name: string | null;
  createdAt: string;
  avatarDataUri: string | null;
  bio: string | null;
  location: string | null;
  websiteUrl: string | null;
  company: string | null;
  twitter: string | null;
  pinned: number;
  orgs: number;
  hasProfileReadme: boolean;
  allPRs: number;
  followers: number;
  totalContributions: number;
  commits: number;
  pullRequests: number;
  reviews: number;
  issues: number;
  mergedPRs: number;
  closedIssues: number;
  ownRepos: number;
  contributedTo: number;
  stars: number;
  forks: number;
  days: Day[];
  languages: LangStat[];
  topRepos: RepoLite[];
}

export interface PuzzleData {
  id: string;
  fen: string;
  lastMove: [string, string] | null;
  rating: number | null;
  themes: string[];
  solverMoves: number;
  source: string;
}

export interface RatingRow {
  label: string;
  value: number;
}

export interface ChessData {
  puzzle: PuzzleData;
  ratings: RatingRow[];
}
