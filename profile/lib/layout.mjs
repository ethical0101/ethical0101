import { esc } from './util.mjs';

/** The README, as rows of cards. Shared by render.mjs (README.md) and preview.mjs (local preview). */
export function rows(cfg) {
  const proj = (i) => ({ id: `project-${i}`, href: cfg.projects[i].url });
  const link = (i) => ({ id: `link-${i}`, href: cfg.links[i].url });
  return [
    { width: 100, cards: [{ id: 'header' }] },
    { width: 100, cards: [{ id: 'about' }] },
    { width: 100, cards: [{ id: 'stack' }] },
    { width: 49, cards: [{ id: 'stats' }, { id: 'languages' }] },
    { width: 100, cards: [{ id: 'streak' }] },
    { width: 100, cards: [{ id: 'projects-head' }] },
    { width: 49, cards: [proj(0), proj(1)] },
    { width: 49, cards: [proj(2), proj(3)] },
    { width: 23, cards: [0, 1, 2, 3].map(link) },
    { width: 100, cards: [{ id: 'footer' }] }
  ];
}

/** mode 'readme' = <picture> with prefers-color-scheme; 'light' / 'dark' = fixed theme (preview). */
export function cardHtml(c, width, alts, mode, base = 'profile/cards/') {
  const alt = esc(alts[c.id] ?? c.id), src = (t) => `${base}${c.id}-${t}.svg`;
  const img = (t) => `<img src="${src(t)}" alt="${alt}" width="${width}%">`;
  const inner = mode === 'readme'
    ? `<picture><source media="(prefers-color-scheme: dark)" srcset="${src('dark')}"><source media="(prefers-color-scheme: light)" srcset="${src('light')}">${img('light')}</picture>`
    : img(mode);
  return c.href ? `<a href="${esc(c.href)}">${inner}</a>` : inner;
}

export function bodyHtml(cfg, alts, mode, base) {
  return rows(cfg).map((r) => r.cards.map((c) => cardHtml(c, r.width, alts, mode, base)).join('\n')).join('\n\n');
}
