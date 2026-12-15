import { Card } from './card.mjs';
import { textCells } from './pixelfont.mjs';
import { iconSvg, iconFor } from './icons.mjs';
import { level, streaks, languageShares } from './data.mjs';
import { rng, shortHash, mix, wrap, fmtNum, fmtDate, clamp } from './util.mjs';

const WIDE = 1280, HALF = 630;

/** Small card title: red square, bold name, muted command (the "■ about  git log --graph" style). */
function head(c, name, cmd, x = 40) {
  const a = c.q('fade', 0, [0, 8], 3);
  c.rect(x, 30, 14, 14, 'l3', { rx: 2.5, anim: c.q('pop', 0, [0, 6]) });
  c.text(x + 26, 44, name, { size: 21, bold: true, anim: a });
  c.text(x + 26 + name.length * 12.6 + 16, 44, cmd, { size: 17, cls: 'mu', anim: a });
}
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// ───────────────────────────── 1. header ─────────────────────────────
function header({ cfg, data, P, mode, photo }) {
  const c = new Card('header', WIDE, 420, P, 10, `${cfg.name}, ${cfg.role}, ${cfg.location}`);

  // photo: 40x40 squares, 7 shades of the accent; brightness is flipped between light and dark so it always reads as a face
  const stops = P.squares.slice(1, 5), shades = [];
  for (let k = 0; k < 7; k++) {
    const pos = (k / 6) * 3, i = Math.min(2, Math.floor(pos));
    shades.push(mix(stops[i], stops[i + 1], pos - i));
  }
  c.css += shades.map((s, k) => `.h${k}{fill:${s}}`).join('');
  const pitch = 9, size = 7.4, px = 36, py = 30, jit = rng('ph');
  photo.forEach((cell, i) => {
    const cx = i % 40, cy = Math.floor(i / 40);
    const t = mode === 'light' ? 1 - cell.t : cell.t;
    const cls = cell.bg ? 'l0' : 'h' + Math.min(6, Math.floor(t * 7));
    const frac = clamp(((cx + cy) / 78) * 0.92 + jit() * 0.08);
    c.rect(px + cx * pitch, py + cy * pitch, size, size, cls, { rx: 1.6, anim: c.q('pop', frac, [0, 26]) });
  });

  // name grid: random contribution graph, then the name's squares light up left to right
  const { cells, cols: tc } = textCells(cfg.name.slice(0, 8).toUpperCase());
  const cols = Math.max(30, tc + 8), gp = Math.max(11, Math.min(26, Math.floor(816 / cols))), gs = gp - 3;
  const rows = Math.max(9, Math.floor(264 / gp)), gw = cols * gp - 3, gh = rows * gp - 3;
  const gx = 1248 - gw, gy = 30, r = rng('grid-' + cfg.name);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const v = r(), lv = v < 0.94 ? 0 : 1;          // near-empty background so the name stands out
    c.rect(gx + x * gp, gy + y * gp, gs, gs, 'l' + lv, { rx: Math.max(2, gs / 6), anim: c.q('pop', clamp(x / cols * 0.8 + r() * 0.2), [4, 30]) });
  }
  const sc = Math.floor((cols - tc) / 2), sr = Math.floor((rows - 7) / 2), clip = [];
  for (const [x, y] of cells) {
    const X = gx + (sc + x) * gp, Y = gy + (sr + y) * gp;
    c.rect(X, Y, gs, gs, 'nm', { rx: Math.max(2, gs / 6), anim: c.q('pop', x / Math.max(1, tc - 1), [34, 56]) });
    clip.push(`<rect x="${X}" y="${Y}" width="${gs}" height="${gs}" rx="${Math.max(2, gs / 6)}"/>`);
  }
  c.defs.push(`<clipPath id="nm">${clip.join('')}</clipPath>`,
    `<linearGradient id="sw"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`);
  c.raw(`<g clip-path="url(#nm)"><rect class="sweep" x="${gx - 220}" y="${gy}" width="200" height="${gh}" fill="url(#sw)" opacity="0"/></g>`);
  c.css += `@keyframes sw{0%,57%{transform:translateX(0);opacity:0}58%{opacity:1}74%{transform:translateX(${gw + 220}px);opacity:1}75%,100%{transform:translateX(${gw + 220}px);opacity:0}}.sweep{animation:sw ${c.a.D}s linear 1 both}`;

  const below = gy + gh;
  c.text(gx, below + 46, cfg.role, { size: 27, bold: true, anim: c.q('fade', 0, [40, 56], 4) });
  c.rect(gx, below + 66, 12, 12, 'l3', { rx: 2, anim: c.q('pop', 1, [40, 56]) });
  c.text(gx + 24, below + 78, cfg.location, { size: 19, cls: 'mu', anim: c.q('fade', 1, [40, 56], 4) });
  return c;
}

// ───────────────────────────── 2. about (git log --graph) ─────────────────────────────
function about({ cfg, P }) {
  const items = cfg.about.slice(0, 4), pitch = 54, cy0 = 112, n = items.length;
  const c = new Card('about', WIDE, cy0 + (n - 1) * pitch + 46, P, 8, 'About, as a git log graph: ' + items.map((i) => `${i.message} (${i.date})`).join('; '));
  c.css += `.nd{fill:${P.card};stroke:${P.squares[3]};stroke-width:2.5}`;
  head(c, 'about', 'git log --graph');
  const win = [6, 40];
  items.forEach((it, i) => {
    const cy = cy0 + i * pitch, f = n > 1 ? i / (n - 1) : 0, a = c.q('fade', f, win, 3);
    if (i < n - 1) c.rect(59, cy + 8, 2, pitch - 16, 'l3', { anim: c.q('growY', clamp(f + 0.5 / Math.max(1, n - 1)), win, 5) });
    if (i === 0) c.rect(53, cy - 7, 14, 14, 'nd', { rx: 2.5, anim: c.q('pop', f, win) });
    else c.rect(52, cy - 8, 16, 16, 'l3', { rx: 2.5, anim: c.q('pop', f, win) });
    c.text(92, cy + 7, shortHash(it.message), { size: 21, cls: 'mu', anim: a });
    let x = 92 + 7 * 12.6 + 14;
    if (i === 0) { c.text(x, cy + 7, '(HEAD -> main)', { size: 21, bold: true, cls: 'l3', anim: a }); x += 14 * 12.6 + 14; }
    c.text(x, cy + 7, it.message, { size: 21, anim: a });
    c.text(WIDE - 40, cy + 7, it.date, { size: 18, cls: 'mu', anchor: 'end', anim: a });
  });
  return c;
}

// ───────────────────────────── 3. stack ─────────────────────────────
function stack({ cfg, P }) {
  const items = cfg.stack.slice(0, 16), per = 8, tw = 136, gap = 16, x0 = 40, y0 = 80;
  const rows = Math.ceil(items.length / per);
  const c = new Card('stack', WIDE, y0 + rows * tw + (rows - 1) * gap + 40, P, 9, 'Stack: ' + items.map((i) => i.name).join(', '));
  head(c, 'stack', `ls ~/stack | wc -l   ${items.length}`);
  items.forEach((it, i) => {
    const x = x0 + (i % per) * (tw + gap), y = y0 + Math.floor(i / per) * (tw + gap);
    const fs = Math.min(17, Math.floor(112 / (it.name.length * 0.6)));
    c.raw(`<g class="${c.q('flip', i / Math.max(1, items.length - 1), [4, 40], 4)}">`);
    c.rect(x, y, tw, tw, 'l0 bds', { rx: 12, extra: ' stroke-width="1.5"' });
    const ic = iconFor(it.icon), dark = P.card.toLowerCase() < '#808080', ok = ic.hex && (dark ? lum(ic.hex) > 0.12 : lum(ic.hex) < 0.8);
    c.raw(iconSvg(it.icon, x + tw / 2 - 26, y + 22, 52, ic.kind === 'fill' ? 'tx' : 'l3', ic.kind === 'fill' ? (ok ? ic.hex : P.text) : undefined));
    c.text(x + tw / 2, y + 104, it.name, { size: fs, bold: true, anchor: 'middle' });
    c.raw('</g>');
  });
  return c;
}

// ───────────────────────────── 4. stats ─────────────────────────────
function stats({ data, P }) {
  const t = data.totals, c = new Card('stats', HALF, 400, P, 8,
    `Activity: ${fmtNum(t.commits)} commits, ${fmtNum(t.prs)} pull requests, ${fmtNum(t.issues)} issues, ${fmtNum(t.stars)} stars, ${fmtNum(t.repos)} repositories${data.sample ? ' (sample data)' : ''}`);
  head(c, 'stats', 'git shortlog -sn', 32);
  if (data.sample) c.sampleTag();
  const cols = [['commits', t.commits], ['PRs', t.prs], ['issues', t.issues], ['stars', t.stars], ['repos', t.repos]];
  const maxRows = 9, base = 332, pitch = 28, colW = (HALF - 64) / 5, maxV = Math.max(...cols.map((x) => x[1]), 1);
  c.rect(32, base + 2, HALF - 64, 1.5, 'bd');
  cols.forEach(([label, v], ti) => {
    const cx = 32 + colW * ti + colW / 2, rows = v <= 0 ? 0 : Math.max(1, Math.round((maxRows * Math.log1p(v)) / Math.log1p(maxV)));
    const shown = Math.max(rows, 1);
    for (let r = 0; r < shown; r++) {
      const lv = rows === 0 ? 0 : r === rows - 1 ? 4 : 1 + Math.floor((2 * r) / Math.max(1, rows - 1));
      const f = clamp((ti / 5) * 0.6 + (r / maxRows) * 0.4);
      for (let k = 0; k < 2; k++) c.rect(cx - 26 + k * 28, base - (r + 1) * pitch + 4, 24, 24, 'l' + lv, { rx: 3, anim: c.q('drop', f, [6, 34], 3) });
    }
    const top = base - shown * pitch + 4;
    c.text(cx, top - 12, fmtNum(v), { size: 24, bold: true, anchor: 'middle', anim: c.q('fade', ti / 4, [20, 40], 3) });
    c.text(cx, base + 28, label, { size: 16, cls: 'mu', anchor: 'middle', anim: c.q('fade', ti / 4, [4, 20], 3) });
  });
  return c;
}

// ───────────────────────────── 5. languages ─────────────────────────────
function languages({ data, P }) {
  const shares = languageShares(data.languages);
  const c = new Card('languages', HALF, 400, P, 8, 'Languages: ' + shares.map((s) => `${s.name} ${s.squares}%`).join(', ') + (data.sample ? ' (sample data)' : ''));
  head(c, 'languages', 'linguist --breakdown', 32);
  if (data.sample) c.sampleTag();
  const cls = (k, other) => (other ? 'ot' : 'l' + (4 - k));
  c.css += `.ot{fill:${P.muted};opacity:.55}`;
  let i = 0;
  shares.forEach((s, k) => {
    for (let j = 0; j < s.squares; j++, i++) {
      c.rect(32 + (i % 10) * 30, 76 + Math.floor(i / 10) * 30, 26, 26, cls(k, s.name === 'Other'), { rx: 3, anim: c.q('pop', i / 99, [4, 46]) });
    }
  });
  shares.forEach((s, k) => {
    const y = 104 + k * 44, a = c.q('fade', k / Math.max(1, shares.length - 1), [14, 44], 3);
    c.rect(358, y - 14, 18, 18, cls(k, s.name === 'Other'), { rx: 3, anim: a });
    c.text(386, y + 1, s.name, { size: 17, anim: a });
    c.text(HALF - 32, y + 1, `${s.squares}%`, { size: 17, bold: true, anchor: 'end', anim: a });
  });
  c.text(358, 372, '1 square = 1%', { size: 15, cls: 'mu', anim: c.q('fade', 1, [30, 46], 3) });
  return c;
}

// ───────────────────────────── 6. streak ─────────────────────────────
function streak({ data, P }) {
  const days = data.days, s = streaks(days), max = Math.max(...days.map((d) => d.count), 1);
  const c = new Card('streak', WIDE, 300, P, 10,
    `Contributions: ${fmtNum(s.total)} in the last year, current streak ${s.cur.len} days, longest streak ${s.best.len} days${data.sample ? ' (sample data)' : ''}`);
  head(c, 'contributions', 'git log --since=1.year');
  if (data.sample) c.sampleTag();
  const gx = 40, gy = 96, pitch = 17, sz = 14, off = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  const weeks = Math.ceil((off + days.length) / 7), pos = (i) => ({ col: Math.floor((i + off) / 7), row: (i + off) % 7 });
  let lastMonth = -1;
  days.forEach((d, i) => {
    const { col, row } = pos(i), dt = new Date(d.date + 'T00:00:00Z'), m = dt.getUTCMonth();
    if (row === 0 && m !== lastMonth && dt.getUTCDate() <= 7 && col < weeks - 2) {
      c.text(gx + col * pitch, gy - 12, dt.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }), { size: 14, cls: 'mu', anim: c.q('fade', col / weeks, [0, 26], 3) });
    }
    if (row === 0) lastMonth = m;
    c.rect(gx + col * pitch, gy + row * pitch, sz, sz, 'l' + level(d.count, max), { rx: 2.5, anim: c.q('pop', col / weeks, [2, 28]) });
  });
  // the longest streak lights up one day at a time
  const len = s.best.len;
  for (let k = 0; k < len; k++) {
    const { col, row } = pos(s.best.i0 + k), x = gx + col * pitch, y = gy + row * pitch;
    const a = c.q('pop', len > 1 ? k / (len - 1) : 0, [32, 70], 2.4);
    c.rect(x, y, sz, sz, 'l4', { rx: 2.5, anim: a });
    c.rect(x - 1.5, y - 1.5, sz + 3, sz + 3, 'hl', { rx: 3.5, anim: a });
  }
  c.css += `.hl{fill:none;stroke:${P.text};stroke-width:1.2}`;
  // legend
  c.text(gx, 262, 'Less', { size: 14, cls: 'mu', anim: c.q('fade', 0, [20, 34], 3) });
  for (let i = 0; i < 5; i++) c.rect(gx + 46 + i * 20, 250, 14, 14, 'l' + i, { rx: 2.5, anim: c.q('pop', i / 4, [20, 34]) });
  c.text(gx + 46 + 5 * 20 + 6, 262, 'More', { size: 14, cls: 'mu', anim: c.q('fade', 1, [20, 34], 3) });
  c.text(gx + 300, 262, 'outlined squares: longest streak', { size: 14, cls: 'mu', anim: c.q('fade', 1, [30, 44], 3) });
  // numbers
  c.rect(982, 70, 1.5, 200, 'bd');
  const range = (a, b) => (a > b ? 'no active streak' : `${fmtDate(days[a].date)} - ${fmtDate(days[b].date)}`);
  const rows = [
    [fmtNum(s.total), 'contributions, last year', `${fmtDate(days[0].date)} - ${fmtDate(days[days.length - 1].date)}`],
    [`${s.cur.len} ${s.cur.len === 1 ? 'day' : 'days'}`, 'current streak', range(s.cur.i0, s.cur.i1)],
    [`${s.best.len} ${s.best.len === 1 ? 'day' : 'days'}`, 'longest streak', range(s.best.i0, s.best.i1)]
  ];
  rows.forEach(([big, label, dates], k) => {
    const y = 96 + k * 76, a = c.q('fade', k / 2, [10, 40], 3);
    c.text(1008, y, big, { size: 34, bold: true, cls: k === 2 ? 'l3' : 'tx', anim: a });
    c.text(1008, y + 22, label, { size: 16, anim: a });
    c.text(1008, y + 42, dates, { size: 14, cls: 'mu', anim: a });
  });
  return c;
}

// ───────────────────────────── 7. projects ─────────────────────────────
function projectsHead({ cfg, P }) {
  const c = new Card('projects-head', WIDE, 110, P, 7, `Projects: ${cfg.projects.map((p) => p.name).join(', ')}`);
  c.text(40, 62, 'Projects', { size: 34, bold: true, anim: c.q('fade', 0, [0, 10], 3) });
  c.text(40, 90, `${cfg.projects.length} repositories. Click a card to open it.`, { size: 18, cls: 'mu', anim: c.q('fade', 1, [0, 10], 3) });
  const r = rng('proj-head');
  for (let y = 0; y < 4; y++) for (let x = 0; x < 22; x++) {
    const v = r(), lv = v < 0.35 ? 0 : v < 0.6 ? 1 : v < 0.82 ? 2 : v < 0.95 ? 3 : 4;
    c.rect(WIDE - 40 - 22 * 17 + 3 + x * 17, 21 + y * 17, 14, 14, 'l' + lv, { rx: 2.5, anim: c.q('pop', clamp(x / 22 * 0.85 + r() * 0.15), [2, 30]) });
  }
  return c;
}

function project({ cfg, data, P }, idx) {
  const p = cfg.projects[idx], info = data.repos?.[p.name], lang = info?.language ?? p.language;
  const c = new Card(`project-${idx}`, HALF, 250, P, 7, `${p.name}: ${p.description} Language: ${lang}. Tags: ${p.tags.join(', ')}`);
  c.text(32, 58, p.name, { size: 28, bold: true, anim: c.q('fade', 0, [2, 14], 3) });
  const r = rng(p.name);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) {
    const v = r(), lv = v < 0.3 ? 0 : v < 0.55 ? 1 : v < 0.8 ? 2 : v < 0.94 ? 3 : 4;
    c.rect(HALF - 32 - 5 * 15 + 3 + x * 15, 28 + y * 15, 12, 12, 'l' + lv, { rx: 2, anim: c.q('pop', (x + y) / 6, [2, 28]) });
  }
  wrap(p.description, 50).slice(0, 3).forEach((ln, i) => c.text(32, 98 + i * 27, ln, { size: 18, anim: c.q('fade', 0.2 + i * 0.2, [8, 24], 3) }));
  c.rect(32, 196, 14, 14, 'l3', { rx: 2.5, anim: c.q('pop', 0, [20, 34]) });
  c.text(54, 209, lang, { size: 17, anim: c.q('fade', 0, [20, 34], 3) });
  let x = 54 + lang.length * 10.2 + 26;
  p.tags.slice(0, 3).forEach((tag, i) => {
    const w = tag.length * 8.4 + 22;
    if (x + w > HALF - 28) return;
    const a = c.q('pop', 0.2 + i * 0.3, [22, 38]);
    c.raw(`<g class="${a}">`);
    c.rect(x, 190, w, 28, 'l0 bds', { rx: 5, extra: ' stroke-width="1.5"' });
    c.text(x + w / 2, 209, tag, { size: 14, cls: 'mu', anchor: 'middle' });
    c.raw('</g>');
    x += w + 8;
  });
  return c;
}

// ───────────────────────────── 8. links ─────────────────────────────
function link({ cfg, P }, idx) {
  const l = cfg.links[idx], c = new Card(`link-${idx}`, 230, 80, P, 6, `${l.label}: ${l.handle}`);
  c.rect(16, 18, 44, 44, 'l0 bds', { rx: 8, extra: ' stroke-width="1.5"', anim: c.q('pop', 0, [2, 20]) });
  c.raw(`<g class="${c.q('pop', 0.5, [2, 20])}">${iconSvg(l.icon, 26, 28, 24, 'l3')}</g>`);
  c.text(72, 39, l.label, { size: 18, bold: true, anim: c.q('fade', 0.4, [4, 24], 3) });
  c.text(72, 60, l.handle, { size: 12, cls: 'mu', anim: c.q('fade', 0.8, [4, 24], 3) });
  return c;
}

// ───────────────────────────── 9. footer ─────────────────────────────
function footer({ cfg, P }) {
  const c = new Card('footer', WIDE, 210, P, 9, 'git push origin main: Everything up-to-date');
  c.text(40, 66, '$', { size: 26, bold: true, cls: 'l3', anim: c.q('fade', 0, [2, 12], 3) });
  c.text(72, 66, 'git push origin main', { size: 26, bold: true, anim: c.q('fade', 0.3, [2, 12], 3) });
  const n = 38;
  for (let i = 0; i < n; i++) c.rect(40 + i * 28, 96, 22, 22, 'l0', { rx: 3 });
  for (let i = 0; i < n; i++) c.rect(40 + i * 28, 96, 22, 22, 'l' + (1 + Math.floor((3 * i) / n)), { rx: 3, anim: c.q('pop', i / (n - 1), [16, 46]) });
  c.text(40 + n * 28 + 12, 115, '100%', { size: 24, bold: true, anim: c.q('fade', 0, [46, 56], 3) });
  c.text(40, 172, 'Everything up-to-date', { size: 26, cls: 'l3', bold: true, anim: c.q('fade', 0, [52, 64], 3) });
  return c;
}

export const CARDS = [
  ['header', header], ['about', about], ['stack', stack], ['stats', stats], ['languages', languages], ['streak', streak],
  ['projects-head', projectsHead],
  ...[0, 1, 2, 3].map((i) => [`project-${i}`, (x) => project(x, i)]),
  ...[0, 1, 2, 3].map((i) => [`link-${i}`, (x) => link(x, i)]),
  ['footer', footer]
];
