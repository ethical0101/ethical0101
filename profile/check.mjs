// Validates every generated SVG: well-formed, right size, GitHub-safe, animation sane, fonts embedded.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'cards');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.svg')).sort();
const expect = (f) => (f.startsWith('link-') ? [230, 80] : /^(stats|languages|project-\d)/.test(f) ? [630, null] : [1280, null]);
const banned = [[/<script/i, 'script'], [/\son[a-z]+\s*=/i, 'event handler'], [/:hover/i, ':hover'], [/@import/i, '@import'], [/<image/i, '<image'],
  [/<foreignObject/i, 'foreignObject'], [/(?:href|src)\s*=\s*["']?(?!#)/i, 'href/src'], [/url\(\s*["']?(?!#|data:)/i, 'external url()']];
let bad = 0;
const fail = (f, m) => { bad++; console.log(`FAIL ${f}: ${m}`); };

for (const f of files) {
  const s = fs.readFileSync(path.join(dir, f), 'utf8');
  try {
    const meta = await sharp(Buffer.from(s)).metadata();              // libxml2 rejects anything that is not well-formed
    const [w, h] = expect(f);
    if (meta.width !== w || (h && meta.height !== h)) fail(f, `size ${meta.width}x${meta.height}`);
  } catch (e) { fail(f, 'not valid SVG: ' + e.message); continue; }
  for (const [re, name] of banned) if (re.test(s)) fail(f, 'contains ' + name);
  if (!/<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(s)) fail(f, 'missing xmlns');
  if (!/<title id="ti">[^<]+<\/title>/.test(s)) fail(f, 'missing <title>');
  if (!s.includes('@font-face{font-family:\'JetBrains Mono\'')) fail(f, 'font not embedded');
  if (!s.includes('prefers-reduced-motion')) fail(f, 'no reduced-motion rule');
  const text = [...s.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]).join('');
  if ([...text].some((c) => c.charCodeAt(0) > 126)) fail(f, 'non-ASCII text (may be missing from the font)');
  const secs = [...new Set([...s.matchAll(/\s(\d+(?:\.\d+)?)s (?:cubic-bezier\([^)]*\)|linear) (\w+) both/g)].map((m) => m[1] + ':' + m[2]))];
  if (secs.length !== 1 || !secs[0].endsWith(':1') || +secs[0].split(':')[0] > 12) fail(f, 'must play once in 12s or less: ' + secs);
  if (/infinite/.test(s)) fail(f, 'contains an infinite animation');
  const defined = new Set([...s.matchAll(/@keyframes ([a-z]\d+_\d+)/g)].map((m) => m[1]));
  const used = new Set([...s.matchAll(/class="[^"]*?\b([pfdlyx]\d+_\d+)\b/g)].map((m) => m[1]));
  for (const u of used) if (!defined.has(u)) fail(f, 'class without keyframes: ' + u);
  const ids = [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  for (const m of s.matchAll(/url\(#([^)]+)\)/g)) if (!ids.includes(m[1])) fail(f, 'dangling url(#' + m[1] + ')');
  console.log(`ok   ${f.padEnd(26)} ${(s.length / 1024).toFixed(1).padStart(6)} KB  plays once, ${secs[0].split(':')[0]}s  ${used.size} animation slots`);
}
const want = 32;
if (files.length !== want) fail('cards', `expected ${want} files, found ${files.length}`);
console.log(bad ? `\n${bad} problem(s)` : `\nAll ${files.length} SVGs valid.`);
process.exit(bad ? 1 : 0);
