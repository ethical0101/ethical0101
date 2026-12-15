import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = (w) => path.join(root, 'node_modules/@fontsource/jetbrains-mono/files', `jetbrains-mono-latin-${w}-normal.woff2`);
const cache = new Map();
/** @font-face CSS with JetBrains Mono cut down to only the characters a card uses. */
export async function fontFaces(sets) {
  let css = '';
  for (const w of [400, 700]) {
    const chars = [...(sets[w] ?? [])].join('');
    if (!chars) continue;
    const key = w + chars;
    if (!cache.has(key)) {
      const sub = await subsetFont(fs.readFileSync(src(w)), chars + ' ', { targetFormat: 'woff2' });
      cache.set(key, Buffer.from(sub).toString('base64'));
    }
    css += `@font-face{font-family:'JetBrains Mono';font-weight:${w};src:url(data:font/woff2;base64,${cache.get(key)}) format('woff2')}`;
  }
  return css;
}
