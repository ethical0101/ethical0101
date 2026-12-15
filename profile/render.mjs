// Draws every card twice (light and dark) into profile/cards/ and writes README.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS } from './lib/cards.mjs';
import { loadData } from './lib/data.mjs';
import { photoGrid } from './lib/photo.mjs';
import { bodyHtml } from './lib/layout.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'profile/config.json'), 'utf8'));
const data = loadData(cfg.github);
const photo = await photoGrid(cfg.photo);
const out = path.join(root, 'profile/cards');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (f.endsWith('.svg')) fs.rmSync(path.join(out, f));

const alts = {};
for (const mode of ['light', 'dark']) {
  for (const [id, build] of CARDS) {
    const card = build({ cfg, data, P: cfg.colors[mode], mode, photo });
    const svg = await card.svg();
    fs.writeFileSync(path.join(out, `${id}-${mode}.svg`), svg);
    alts[id] = card.title;
    console.log(`${(id + '-' + mode + '.svg').padEnd(28)} ${card.w}x${card.h}  ${(svg.length / 1024).toFixed(1)} KB`);
  }
}

const readme = `<div align="center">\n\n${bodyHtml(cfg, alts, 'readme')}\n\n</div>\n`;
fs.writeFileSync(path.join(root, 'README.md'), readme);
fs.writeFileSync(path.join(out, 'alts.json'), JSON.stringify(alts, null, 2) + '\n');
console.log(`\nrender: ${CARDS.length * 2} cards + README.md written (${data.sample ? 'SAMPLE data' : 'fetched data'}).`);
