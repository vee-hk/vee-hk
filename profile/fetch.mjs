import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const DATA_PATH = path.join(DATA_DIR, 'github.json');

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4
};

/**
 * Allocate integer percentages summing to EXACTLY 100 using the Hamilton
 * largest-remainder method. Merges tail beyond maxSlices into "Other".
 */
export function allocateHundredSquares(entries, maxSlices = 6) {
  const valid = (entries || [])
    .filter((e) => e && e.name && Number(e.bytes) > 0)
    .sort((a, b) => b.bytes - a.bytes);

  if (valid.length === 0) return [];

  let grouped = valid;
  if (valid.length > maxSlices) {
    const top = valid.slice(0, maxSlices - 1);
    const otherBytes = valid.slice(maxSlices - 1).reduce((s, e) => s + e.bytes, 0);
    grouped = [...top, { name: 'Other', bytes: otherBytes }];
  }

  const totalBytes = grouped.reduce((s, e) => s + e.bytes, 0);
  if (totalBytes <= 0) return [];

  const exact = grouped.map((item) => {
    const raw = (item.bytes / totalBytes) * 100;
    const floor = Math.floor(raw);
    return {
      name: item.name,
      bytes: item.bytes,
      floor,
      remainder: raw - floor
    };
  });

  // Guarantee at least 1 square for every visible slice when possible
  for (const row of exact) {
    if (row.floor === 0) {
      row.floor = 1;
      row.remainder = -1;
    }
  }

  let sum = exact.reduce((s, r) => s + r.floor, 0);

  if (sum < 100) {
    const byRem = [...exact].sort((a, b) => b.remainder - a.remainder);
    let idx = 0;
    while (sum < 100) {
      byRem[idx % byRem.length].floor += 1;
      sum += 1;
      idx += 1;
    }
  } else if (sum > 100) {
    const byLargest = [...exact].sort((a, b) => b.floor - a.floor);
    let idx = 0;
    while (sum > 100) {
      const target = byLargest[idx % byLargest.length];
      if (target.floor > 1) {
        target.floor -= 1;
        sum -= 1;
      }
      idx += 1;
    }
  }

  return exact
    .map((r) => ({ name: r.name, percent: r.floor, bytes: r.bytes }))
    .sort((a, b) => (a.name === 'Other' ? 1 : b.name === 'Other' ? -1 : b.percent - a.percent));
}

function computeStreaks(calendar) {
  const days = [];
  for (const week of calendar) {
    for (const day of week) {
      days.push(day);
    }
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  let totalContributions = 0;
  let bestLen = 0;
  let bestRun = [];
  let curRun = [];

  for (const day of days) {
    totalContributions += day.count;
    if (day.count > 0) {
      curRun.push(day.date);
      if (curRun.length >= bestLen) {
        bestLen = curRun.length;
        bestRun = [...curRun];
      }
    } else {
      curRun = [];
    }
  }

  // Current streak: walk backwards from today (allow today=0 if yesterday>0)
  let currentDates = [];
  if (days.length > 0) {
    let idx = days.length - 1;
    if (days[idx].count === 0 && idx > 0 && days[idx - 1].count > 0) {
      idx -= 1;
    }
    while (idx >= 0 && days[idx].count > 0) {
      currentDates.push(days[idx].date);
      idx -= 1;
    }
    currentDates.reverse();
  }

  return {
    totalContributions,
    currentStreak: currentDates.length,
    currentStart: currentDates[0] || '',
    currentEnd: currentDates[currentDates.length - 1] || '',
    longestStreak: bestRun.length,
    longestStart: bestRun[0] || '',
    longestEnd: bestRun[bestRun.length - 1] || '',
    longestDates: bestRun
  };
}

function deterministicRand(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Clearly marked sample fallback used only when no live GitHub token/fetch has run yet.
 */
export function getSampleData(username = 'vee') {
  const rand = deterministicRand(0x56454521);
  const endDate = new Date('2026-12-17T00:00:00Z');
  const totalDays = 52 * 7;
  const startDate = new Date(endDate.getTime() - (totalDays - 1) * 86400000);

  const flatDays = [];
  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(startDate.getTime() + i * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    const r = rand();

    // Carve an authentic 34-day longest streak window & a 12-day active streak at the end
    const inLongest = i >= 230 && i <= 263;
    const inCurrent = i >= totalDays - 12;
    let count = 0;
    if (inLongest || inCurrent) {
      count = 2 + Math.floor(r * 9);
    } else if (r > 0.44) {
      count = 1 + Math.floor(Math.pow(r, 2) * 8);
    }

    const level =
      count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 7 ? 3 : 4;
    flatDays.push({ date: iso, count, level });
  }

  const calendar = [];
  for (let w = 0; w < 52; w++) {
    calendar.push(flatDays.slice(w * 7, w * 7 + 7));
  }

  const streak = computeStreaks(calendar);
  const languages = allocateHundredSquares([
    { name: 'Lua', bytes: 310000 },
    { name: 'TypeScript', bytes: 240000 },
    { name: 'GDScript', bytes: 180000 },
    { name: 'Python', bytes: 150000 },
    { name: 'Rust', bytes: 120000 }
  ]);

  return {
    fetchedAt: '2026-12-17T00:00:00.000Z',
    username,
    isSample: true,
    stats: {
      commits: streak.totalContributions,
      pullRequests: 36,
      issues: 22,
      stars: 148,
      repos: 16,
      followers: 29
    },
    languages,
    streak,
    calendar
  };
}

const GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node { name }
          }
        }
      }
    }
  }
}
`;

export async function fetchGitHubData() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const username = String(config.username || '').trim();
  const token = String(process.env.GITHUB_TOKEN || '').trim();

  if (!token || !username || username === 'YOUR-GITHUB-USERNAME') {
    console.log(
      'Skipping live GitHub fetch (missing GITHUB_TOKEN or placeholder username). Cards will render with Sample data.'
    );
    return null;
  }

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'github-profile-cards'
    },
    body: JSON.stringify({ query: GRAPHQL_QUERY, variables: { login: username } }),
    signal: AbortSignal.timeout(15000)
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${await res.text()}`);
  }

  const payload = await res.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const weeks = user.contributionsCollection.contributionCalendar.weeks.slice(-52);
  const calendar = weeks.map((week) =>
    week.contributionDays.map((day) => ({
      date: day.date,
      count: Number(day.contributionCount) || 0,
      level: LEVEL_MAP[day.contributionLevel] ?? 0
    }))
  );

  const streak = computeStreaks(calendar);
  const langBytes = new Map();
  let stars = 0;

  for (const repo of user.repositories.nodes || []) {
    if (!repo) continue;
    stars += Number(repo.stargazerCount) || 0;
    for (const edge of repo.languages?.edges || []) {
      const name = edge?.node?.name;
      const size = Number(edge?.size) || 0;
      if (name && size > 0) {
        langBytes.set(name, (langBytes.get(name) || 0) + size);
      }
    }
  }

  const languages = allocateHundredSquares(
    [...langBytes.entries()].map(([name, bytes]) => ({ name, bytes }))
  );

  const commits =
    (Number(user.contributionsCollection.totalCommitContributions) || 0) +
    (Number(user.contributionsCollection.restrictedContributionsCount) || 0);

  const result = {
    fetchedAt: new Date().toISOString(),
    username,
    isSample: false,
    stats: {
      commits,
      pullRequests: Number(user.pullRequests?.totalCount) || 0,
      issues: Number(user.issues?.totalCount) || 0,
      stars,
      repos: Number(user.repositories?.totalCount) || 0,
      followers: Number(user.followers?.totalCount) || 0
    },
    languages,
    streak,
    calendar
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_PATH, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(`Fetched live GitHub data for @${username} (${streak.totalContributions} contributions).`);
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fetchGitHubData().catch((err) => {
    console.error('GitHub fetch failed (keeping previous cards intact):', err);
    process.exit(1);
  });
}
