// Reads public profile data from the GitHub GraphQL API and saves it to profile/data/github.json.
// Needs GITHUB_TOKEN. Without one it says so and exits 0 so the workflow never fails on it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(fs.readFileSync(path.join(root, 'profile/config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('fetch: GITHUB_TOKEN is not set, skipping. Cards will use sample data (labelled "Sample data").');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables })
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors?.length && !json.data) throw new Error(json.errors.map((e) => e.message).join('; '));
  return json;
}

try {
  const login = config.github;

  // 1. account basics, the last-year calendar, all-time PR / issue counts
  const base = (await gql(`query($login:String!){ user(login:$login){
      createdAt followers{totalCount}
      pullRequests{totalCount} issues{totalCount}
      contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } } }
    } }`, { login })).data.user;
  if (!base) throw new Error(`user ${login} not found`);

  // 2. owned, non-fork repos: stars, count and language sizes (paged)
  let after = null, repos = 0, stars = 0; const langs = new Map();
  for (;;) {
    const page = (await gql(`query($login:String!,$after:String){ user(login:$login){
        repositories(ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC,first:100,after:$after){
          totalCount pageInfo{hasNextPage endCursor}
          nodes{ stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){ edges{ size node{ name } } } } } } }`,
      { login, after })).data.user.repositories;
    repos = page.totalCount;
    for (const r of page.nodes) {
      stars += r.stargazerCount;
      for (const e of r.languages.edges) langs.set(e.node.name, (langs.get(e.node.name) ?? 0) + e.size);
    }
    if (!page.pageInfo.hasNextPage) break;
    after = page.pageInfo.endCursor;
  }

  // 3. commits: contributions are capped at one year per query, so add up each year since sign-up
  const first = new Date(base.createdAt).getUTCFullYear(), now = new Date(), last = now.getUTCFullYear();
  const aliases = [];
  for (let y = first; y <= last; y++) {
    const from = `${y}-01-01T00:00:00Z`, to = y === last ? now.toISOString() : `${y}-12-31T23:59:59Z`;
    aliases.push(`y${y}:contributionsCollection(from:"${from}",to:"${to}"){ totalCommitContributions }`);
  }
  const byYear = (await gql(`query($login:String!){ user(login:$login){ ${aliases.join('\n')} } }`, { login })).data.user;
  const commits = Object.values(byYear).reduce((a, y) => a + y.totalCommitContributions, 0);

  // 4. language of the repos shown in the Projects cards
  const repoInfo = {};
  const wanted = config.projects.map((p) => p.repo).filter(Boolean);
  if (wanted.length) {
    const q = wanted.map((r, i) => { const [o, n] = r.split('/'); return `r${i}:repository(owner:"${o}",name:"${n}"){ name stargazerCount primaryLanguage{ name } }`; });
    const json = await gql(`query{ ${q.join('\n')} }`, {});     // a missing repo only nulls its own alias
    wanted.forEach((r, i) => { const x = json.data?.[`r${i}`]; if (x) repoInfo[x.name] = { language: x.primaryLanguage?.name ?? null, stars: x.stargazerCount }; });
  }

  const days = base.contributionsCollection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, count: d.contributionCount }));
  const out = {
    login, fetchedAt: new Date().toISOString(),
    totals: { commits, prs: base.pullRequests.totalCount, issues: base.issues.totalCount, stars, repos, followers: base.followers.totalCount },
    languages: [...langs].map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size),
    days, repos: repoInfo
  };
  fs.mkdirSync(path.join(root, 'profile/data'), { recursive: true });
  fs.writeFileSync(path.join(root, 'profile/data/github.json'), JSON.stringify(out, null, 2));
  console.log(`fetch: saved profile/data/github.json (${out.totals.commits} commits, ${out.totals.repos} repos, ${days.length} calendar days)`);
} catch (err) {
  console.error('fetch failed:', err.message);
  process.exit(1);
}
