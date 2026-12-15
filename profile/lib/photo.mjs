import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * Crops the photo, shrinks it to size x size and returns one cell per square:
 * { bg: true } for plain background, otherwise { t } = brightness 0..1 (contrast-stretched).
 * Background = the region that touches the crop's edge and is close to the top-corner colour
 * (flood fill), so white shirts or teeth inside the subject are not mistaken for it.
 */
export async function photoGrid(cfg, size = 40) {
  const { left, top, size: s } = cfg.crop, hi = size * 5;            // work at 5x, then average down
  const img = sharp(path.join(root, cfg.file)).flatten({ background: '#ffffff' }).extract({ left, top, width: s, height: s });
  const { data } = await img.clone().resize(hi, hi, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  const ref = [px(0), px(hi - 1)].reduce((a, c) => a.map((v, k) => v + c[k] / 2), [0, 0, 0]);
  const near = (i) => { const c = px(i); return Math.hypot(c[0] - ref[0], c[1] - ref[1], c[2] - ref[2]) < 38; };
  const bg = new Uint8Array(hi * hi), stack = [];
  const push = (i) => { if (!bg[i] && near(i)) { bg[i] = 1; stack.push(i); } };
  for (let k = 0; k < hi; k++) { push(k); push(hi * (hi - 1) + k); push(k * hi); push(k * hi + hi - 1); }
  while (stack.length) {
    const i = stack.pop(), x = i % hi, y = (i / hi) | 0;
    if (x > 0) push(i - 1); if (x < hi - 1) push(i + 1); if (y > 0) push(i - hi); if (y < hi - 1) push(i + hi);
  }
  const cells = [];
  for (let cy = 0; cy < size; cy++) for (let cx = 0; cx < size; cx++) {
    let n = 0, l = 0, lb = 0;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
      const i = (cy * 5 + y) * hi + cx * 5 + x, c = px(i), v = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
      if (bg[i]) n++; else { l += v; lb++; }
    }
    cells.push({ bg: n > 12, lum: lb ? l / lb : 255 });                 // more than half background -> empty square
  }
  const lums = cells.filter((c) => !c.bg).map((c) => c.lum).sort((a, b) => a - b);
  const lo = lums[Math.floor(lums.length * 0.03)] ?? 0, up = lums[Math.floor(lums.length * 0.97)] ?? 255;
  for (const c of cells) c.t = Math.min(1, Math.max(0, (c.lum - lo) / (up - lo || 1)));
  return cells;
}
