import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rng } from './util.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function sampleData(login) {
  const r = rng('sample-' + login), days = [];
  const end = new Date(); end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end); start.setUTCDate(start.getUTCDate() - 364);
  for (let i = 0; i < 365; i++) {
    const d = new Date(start); d.setUTCDate(start.getUTCDate() + i);
    const wk = d.getUTCDay(), busy = Math.sin(i / 23) > -0.2;
    let c = r() < (busy ? 0.72 : 0.3) ? Math.floor(r() * (wk === 0 || wk === 6 ? 4 : 9)) : 0;
    if (i > 200 && i < 241) c = 1 + Math.floor(r() * 7);               // one clear streak
    days.push({ date: d.toISOString().slice(0, 10), count: c });
  }
  return {
    sample: true, login, totals: { commits: 612, prs: 38, issues: 14, stars: 27, repos: 31, followers: 9 },
    languages: [{ name: 'Python', size: 460 }, { name: 'TypeScript', size: 240 }, { name: 'JavaScript', size: 140 }, { name: 'Jupyter Notebook', size: 90 }, { name: 'HTML', size: 70 }],
    days, repos: {}
  };
}

/** Loads profile/data/github.json when present, otherwise sample data (flagged sample:true). */
export function loadData(login) {
  const file = path.join(root, 'profile/data/github.json');
  if (fs.existsSync(file)) {
    try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); if (d.days?.length) return { ...d, sample: false }; } catch { /* fall through */ }
  }
  return sampleData(login);
}

export function level(count, max) { return count <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((4 * count) / Math.max(max, 1)))); }

export function streaks(days) {
  let best = { len: 0, i0: 0, i1: -1 }, run = 0, start = 0;
  days.forEach((d, i) => {
    if (d.count > 0) { if (run === 0) start = i; run++; if (run > best.len) best = { len: run, i0: start, i1: i }; } else run = 0;
  });
  let j = days.length - 1;
  if (j >= 0 && days[j].count === 0) j--;                        // today may still be empty
  let cur = { len: 0, i0: j + 1, i1: j };
  while (j >= 0 && days[j].count > 0) { cur = { len: cur.len + 1, i0: j, i1: cur.i1 }; j--; }
  return { best, cur, total: days.reduce((a, d) => a + d.count, 0) };
}

/** Split 100 squares between languages (largest remainder). Top 4 + "Other". */
export function languageShares(langs) {
  const total = langs.reduce((a, l) => a + l.size, 0) || 1;
  const top = langs.slice(0, 4), rest = langs.slice(4).reduce((a, l) => a + l.size, 0);
  const items = top.map((l) => ({ name: l.name, share: (l.size / total) * 100 }));
  if (rest > 0) items.push({ name: 'Other', share: (rest / total) * 100 });
  const base = items.map((i) => Math.floor(i.share));
  let left = 100 - base.reduce((a, b) => a + b, 0);
  items.map((i, k) => [k, i.share - base[k]]).sort((a, b) => b[1] - a[1]).forEach(([k]) => { if (left-- > 0) base[k]++; });
  return items.map((i, k) => ({ name: i.name, pct: i.share, squares: base[k] }));
}
