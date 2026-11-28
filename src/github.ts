import { config } from "./config";
import { hashStr, mulberry32 } from "./util";
import type { Day, LangStat, Level, Profile, RepoLite } from "./types";

const QUERY = /* GraphQL */ `
  query ($login: String!) {
    user(login: $login) {
      login
      name
      createdAt
      avatarUrl(size: 300)
      bio
      location
      websiteUrl
      company
      twitterUsername
      pinnedItems(first: 6) { totalCount }
      organizations { totalCount }
      profileRepo: repository(name: $login) { id }
      allPRs: pullRequests { totalCount }
      followers { totalCount }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalPullRequestReviewContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
      mergedPRs: pullRequests(states: MERGED) { totalCount }
      closedIssues: issues(states: CLOSED) { totalCount }
      contributed: repositoriesContributedTo(first: 1, contributionTypes: [COMMIT, PULL_REQUEST, ISSUE]) { totalCount }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
        totalCount
        nodes {
          name
          description
          stargazerCount
          forkCount
          primaryLanguage { name }
          languages(first: 6, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name color } }
          }
        }
      }
    }
  }
`;

const LEVELS: Record<string, Level> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

interface GqlRepo {
  name: string;
  description: string | null;
  stargazerCount: number;
  forkCount: number;
  primaryLanguage: { name: string } | null;
  languages: { edges: { size: number; node: { name: string; color: string | null } }[] };
}

interface GqlUser {
  login: string;
  name: string | null;
  createdAt: string;
  avatarUrl: string;
  bio: string | null;
  location: string | null;
  websiteUrl: string | null;
  company: string | null;
  twitterUsername: string | null;
  pinnedItems: { totalCount: number };
  organizations: { totalCount: number };
  profileRepo: { id: string } | null;
  allPRs: { totalCount: number };
  followers: { totalCount: number };
  contributionsCollection: {
    totalCommitContributions: number;
    totalPullRequestContributions: number;
    totalPullRequestReviewContributions: number;
    totalIssueContributions: number;
    contributionCalendar: {
      totalContributions: number;
      weeks: { contributionDays: { date: string; contributionCount: number; contributionLevel: string }[] }[];
    };
  };
  mergedPRs: { totalCount: number };
  closedIssues: { totalCount: number };
  contributed: { totalCount: number };
  repositories: { totalCount: number; nodes: GqlRepo[] };
}

async function toDataUri(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/png";
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function fetchProfile(login: string, token: string | undefined): Promise<Profile> {
  if (!token) throw new Error("No token. Set GH_TOKEN (a PAT with read:user) or run `npm run preview` for mock data.");

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "gitskin" },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });
  if (!res.ok) throw new Error(`GitHub GraphQL ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { data?: { user: GqlUser | null }; errors?: { message: string }[] };
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join("; "));
  const u = json.data?.user;
  if (!u) throw new Error(`User "${login}" not found`);

  const cc = u.contributionsCollection;
  const days: Day[] = cc.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount, level: LEVELS[d.contributionLevel] ?? 0 }));

  const langMap = new Map<string, LangStat>();
  let stars = 0;
  let forks = 0;
  for (const r of u.repositories.nodes) {
    stars += r.stargazerCount;
    forks += r.forkCount;
    for (const e of r.languages.edges) {
      const cur = langMap.get(e.node.name) ?? { name: e.node.name, color: e.node.color ?? "#8b949e", size: 0 };
      cur.size += e.size;
      langMap.set(e.node.name, cur);
    }
  }

  const topRepos: RepoLite[] = u.repositories.nodes.slice(0, 6).map((r) => ({
    name: r.name,
    description: r.description,
    stars: r.stargazerCount,
    forks: r.forkCount,
    language: r.primaryLanguage?.name ?? null,
  }));

  return {
    login: u.login,
    name: u.name,
    createdAt: u.createdAt,
    avatarDataUri: await toDataUri(u.avatarUrl),
    bio: u.bio,
    location: u.location,
    websiteUrl: u.websiteUrl,
    company: u.company,
    twitter: u.twitterUsername,
    pinned: u.pinnedItems.totalCount,
    orgs: u.organizations.totalCount,
    hasProfileReadme: u.profileRepo !== null,
    allPRs: u.allPRs.totalCount,
    followers: u.followers.totalCount,
    totalContributions: cc.contributionCalendar.totalContributions,
    commits: cc.totalCommitContributions,
    pullRequests: cc.totalPullRequestContributions,
    reviews: cc.totalPullRequestReviewContributions,
    issues: cc.totalIssueContributions,
    mergedPRs: u.mergedPRs.totalCount,
    closedIssues: u.closedIssues.totalCount,
    ownRepos: u.repositories.totalCount,
    contributedTo: u.contributed.totalCount,
    stars,
    forks,
    days,
    languages: [...langMap.values()].sort((a, b) => b.size - a.size),
    topRepos,
  };
}

/** Synthetic profile so you can design offline: `npm run preview`. */
export function mockProfile(): Profile {
  const rng = mulberry32(hashStr("gitskin-mock"));
  const days: Day[] = [];
  const start = new Date();
  start.setDate(start.getDate() - 364);
  for (let i = 0; i < 365; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const season = 0.5 + 0.5 * Math.sin(i / 38); // bursts and lulls
    const weekend = d.getDay() === 0 || d.getDay() === 6 ? 0.55 : 1;
    const roll = rng();
    let count = 0;
    if (roll < 0.28 + 0.5 * season * weekend) count = Math.round(1 + rng() * rng() * 22 * season);
    if (i > 120 && i < 150) count = 0; // exam-season winter
    const level = (count === 0 ? 0 : count < 4 ? 1 : count < 8 ? 2 : count < 14 ? 3 : 4) as Level;
    days.push({ date: d.toISOString().slice(0, 10), count, level });
  }
  const total = days.reduce((s, d) => s + d.count, 0);
  return {
    login: config.login,
    name: config.displayName,
    createdAt: "2021-08-14T00:00:00Z",
    avatarDataUri: null,
    bio: "Arch user. Anime, football, chess, maths.",
    location: "Karnataka, India",
    websiteUrl: null,
    company: null,
    twitter: "someone",
    pinned: 6,
    orgs: 1,
    hasProfileReadme: true,
    allPRs: 44,
    followers: 64,
    totalContributions: total,
    commits: Math.round(total * 0.78),
    pullRequests: 31,
    reviews: 48,
    issues: 21,
    mergedPRs: 71,
    closedIssues: 36,
    ownRepos: 34,
    contributedTo: 14,
    stars: 118,
    forks: 7,
    days,
    languages: [
      { name: "TypeScript", color: "#3178c6", size: 540 },
      { name: "Python", color: "#3572A5", size: 330 },
      { name: "Rust", color: "#dea584", size: 140 },
      { name: "Shell", color: "#89e051", size: 60 },
      { name: "Lua", color: "#000080", size: 30 },
    ],
    topRepos: [
      { name: "kaizen-cli", description: "Habit tracker for the terminal", stars: 18, forks: 2, language: "Rust" },
      { name: "elo-lab", description: "Rating systems explored with maths", stars: 11, forks: 1, language: "Python" },
      { name: "dotfiles", description: "Arch + Hyprland configuration", stars: 7, forks: 3, language: "Lua" },
      { name: "pitch-vision", description: "xG models from open football data", stars: 4, forks: 0, language: "TypeScript" },
      { name: "manga-shelf", description: null, stars: 1, forks: 0, language: "TypeScript" },
    ],
  };
}
