import fs from "node:fs";
import path from "node:path";

const USERNAME = "harshtrivedi064-tech";
const ROOT = path.resolve(process.cwd());
const ASSETS_DIR = path.join(ROOT, "assets");
const TOKEN = process.env.GITHUB_TOKEN || "";

const headers = {
  "User-Agent": "harshtrivedi064-tech-profile-stats",
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

const LANG_COLORS = {
  TypeScript: "#38bdf8",
  JavaScript: "#facc15",
  Python: "#34d399",
  CSS: "#a855f7",
  HTML: "#fb7185",
  Java: "#f97316",
  "C++": "#818cf8",
  C: "#60a5fa",
};

async function getJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchStats() {
  const [user, repos] = await Promise.all([
    getJson(`https://api.github.com/users/${USERNAME}`),
    getJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100`),
  ]);

  let totalStars = 0;
  let totalForks = 0;
  const langTotals = {};

  for (const r of repos) {
    if (r.fork) continue;
    totalStars += r.stargazers_count || 0;
    totalForks += r.forks_count || 0;
    const langs = await getJson(r.languages_url);
    for (const [k, v] of Object.entries(langs)) {
      langTotals[k] = (langTotals[k] || 0) + v;
    }
  }

  let contributions = 26;
  if (TOKEN) {
    try {
      const gql = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `query($login:String!){ user(login:$login){ contributionsCollection { contributionCalendar { totalContributions } } } }`,
          variables: { login: USERNAME },
        }),
      });
      const gData = await gql.json();
      const val = gData?.data?.user?.contributionsCollection?.contributionCalendar?.totalContributions;
      if (typeof val === "number" && val >= 0) contributions = val;
    } catch {}
  }

  const sum = Object.values(langTotals).reduce((a, b) => a + b, 0) || 1;
  const topLangs = Object.entries(langTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([lang, bytes]) => ({
      lang,
      pct: Number(((bytes / sum) * 100).toFixed(1)),
      color: LANG_COLORS[lang] || "#94a3b8",
    }));

  return {
    publicRepos: user.public_repos ?? repos.length,
    followers: user.followers ?? 0,
    totalStars,
    totalForks,
    contributions,
    topLangs,
  };
}

function renderStatsSvg(s) {
  return `<svg width="495" height="195" viewBox="0 0 495 195" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="stBg" x1="0" y1="0" x2="495" y2="195" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#070915"/>
      <stop offset="100%" stop-color="#0d1229"/>
    </linearGradient>
    <linearGradient id="stAcc" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#a855f7"/>
      <stop offset="100%" stop-color="#22d3ee"/>
    </linearGradient>
  </defs>
  <rect x="1.5" y="1.5" width="492" height="192" rx="16" fill="url(#stBg)" stroke="#8b5cf6" stroke-opacity="0.38" stroke-width="1.5"/>
  <text x="26" y="38" fill="#22d3ee" font-family="system-ui, sans-serif" font-size="16" font-weight="800">Harsh Trivedi's GitHub Stats</text>
  <line x1="26" y1="52" x2="469" y2="52" stroke="url(#stAcc)" stroke-opacity="0.35" stroke-width="1"/>

  <g font-family="system-ui, sans-serif" font-size="13.5" font-weight="600">
    <circle cx="34" cy="80" r="4" fill="#c084fc"/>
    <text x="48" y="84" fill="#cbd5e1">Public Repositories</text>
    <text x="310" y="84" text-anchor="end" fill="#f8fafc" font-family="ui-monospace, monospace" font-weight="700">${s.publicRepos}</text>

    <circle cx="34" cy="108" r="4" fill="#22d3ee"/>
    <text x="48" y="112" fill="#cbd5e1">Total Contributions</text>
    <text x="310" y="112" text-anchor="end" fill="#f8fafc" font-family="ui-monospace, monospace" font-weight="700">${s.contributions}</text>

    <circle cx="34" cy="136" r="4" fill="#818cf8"/>
    <text x="48" y="140" fill="#cbd5e1">Stars Earned</text>
    <text x="310" y="140" text-anchor="end" fill="#f8fafc" font-family="ui-monospace, monospace" font-weight="700">${s.totalStars}</text>

    <circle cx="34" cy="164" r="4" fill="#34d399"/>
    <text x="48" y="168" fill="#cbd5e1">Followers / Forks</text>
    <text x="310" y="168" text-anchor="end" fill="#f8fafc" font-family="ui-monospace, monospace" font-weight="700">${s.followers} / ${s.totalForks}</text>
  </g>

  <!-- Right Emblem Ring -->
  <g transform="translate(402, 118)">
    <circle cx="0" cy="0" r="44" stroke="#1e293b" stroke-width="6"/>
    <circle cx="0" cy="0" r="44" stroke="url(#stAcc)" stroke-width="6" stroke-dasharray="220 280" stroke-linecap="round" transform="rotate(-90)"/>
    <text x="0" y="5" text-anchor="middle" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="22" font-weight="800">A+</text>
    <text x="0" y="23" text-anchor="middle" fill="#67e8f9" font-family="ui-monospace, monospace" font-size="9" font-weight="700">ACTIVE</text>
  </g>
</svg>`;
}

function renderLangsSvg(langs) {
  let offset = 0;
  const barWidth = 443;
  const segments = langs
    .map((l) => {
      const w = Math.max(4, (l.pct / 100) * barWidth);
      const seg = `<rect x="${offset.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="9" fill="${l.color}"/>`;
      offset += w;
      return seg;
    })
    .join("\n      ");

  const items = langs
    .map((l, idx) => {
      const col = idx % 2 === 0 ? 26 : 262;
      const row = 98 + Math.floor(idx / 2) * 30;
      return `  <circle cx="${col + 5}" cy="${row - 4}" r="4.5" fill="${l.color}"/>
  <text x="${col + 18}" y="${row}" fill="#e2e8f0" font-family="system-ui, sans-serif" font-size="13" font-weight="600">${l.lang}</text>
  <text x="${col + 206}" y="${row}" text-anchor="end" fill="#94a3b8" font-family="ui-monospace, monospace" font-size="12">${l.pct}%</text>`;
    })
    .join("\n");

  return `<svg width="495" height="195" viewBox="0 0 495 195" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="tlBg" x1="0" y1="0" x2="495" y2="195" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#070915"/>
      <stop offset="100%" stop-color="#0d1229"/>
    </linearGradient>
    <clipPath id="barClip">
      <rect x="0" y="0" width="443" height="9" rx="4.5"/>
    </clipPath>
  </defs>
  <rect x="1.5" y="1.5" width="492" height="192" rx="16" fill="url(#tlBg)" stroke="#22d3ee" stroke-opacity="0.35" stroke-width="1.5"/>
  <text x="26" y="38" fill="#c084fc" font-family="system-ui, sans-serif" font-size="16" font-weight="800">Most Used Languages</text>

  <g transform="translate(26, 56)" clip-path="url(#barClip)">
    <rect x="0" y="0" width="443" height="9" fill="#1e293b"/>
    ${segments}
  </g>

${items}
</svg>`;
}

const data = await fetchStats();
fs.mkdirSync(ASSETS_DIR, { recursive: true });
fs.writeFileSync(path.join(ASSETS_DIR, "github-stats.svg"), renderStatsSvg(data));
fs.writeFileSync(path.join(ASSETS_DIR, "top-langs.svg"), renderLangsSvg(data.topLangs));
console.log("Generated SVGs with live GitHub data:", data);
