import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * Crops the photo, shrinks it to size x size and returns one cell per square:
 * { bg: true } for plain background, otherwise { t } = brightness 0..1 (contrast-stretched).
 */
export async function photoGrid(cfg, size = 40) {
  const { left, top, size: s } = cfg.crop;
  const { data } = await sharp(path.join(root, cfg.file)).extract({ left, top, width: s, height: s })
    .resize(size, size, { kernel: 'mitchell' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const cells = [];
  for (let i = 0; i < size * size; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    const teal = g - r > 18 && b - r > 18;          // the photo's backdrop is teal, the subject is neutral grey
    cells.push({ bg: teal, lum: 0.299 * r + 0.587 * g + 0.114 * b });
  }
  const lums = cells.filter((c) => !c.bg).map((c) => c.lum).sort((a, b) => a - b);
  const lo = lums[Math.floor(lums.length * 0.03)] ?? 0, hi = lums[Math.floor(lums.length * 0.97)] ?? 255;
  for (const c of cells) c.t = Math.min(1, Math.max(0, (c.lum - lo) / (hi - lo || 1)));
  return cells;
}
