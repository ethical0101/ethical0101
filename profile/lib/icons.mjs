import * as si from 'simple-icons';

// Simple line icons (24x24 grid, drawn with strokes) for brands simple-icons does not ship.
const LINE = {
  java: 'M5 11h11v4a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 12h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c0 1.6 1.6 1.6 1.6 3.2M12 3.5c0 1.6 1.6 1.6 1.6 3.2M4 21h13',
  linkedin: 'M4 4h16v16H4zM8 10v7M8 7v.01M12 17v-7M12 13c0-2 1.2-3 2.6-3S17 11 17 13v4',
  instagram: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM17 7v.01',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16'
};

export const siKey = (slug) => 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
/** Returns {kind:'fill'|'line', d, viewBox} for a slug, falling back to a line icon, then a generic one. */
export function iconFor(slug) {
  const hit = si[siKey(slug)];
  if (hit) return { kind: 'fill', d: hit.path, hex: '#' + hit.hex, source: 'simple-icons' };
  if (LINE[slug]) return { kind: 'line', d: LINE[slug], source: 'line' };
  return { kind: 'line', d: LINE.code, source: 'line-generic' };
}
/** SVG markup for an icon, placed at x,y with the given pixel size, coloured with a CSS class. */
export function iconSvg(slug, x, y, size, cls, color) {
  const ic = iconFor(slug), s = size / 24;
  const tf = `translate(${x} ${y}) scale(${s})`;
  return ic.kind === 'fill'
    ? `<path ${color ? `fill="${color}"` : `class="${cls}"`} transform="${tf}" d="${ic.d}"/>`
    : `<path class="${cls}s" fill="none" stroke-width="${(1.8).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" transform="${tf}" d="${ic.d}"/>`;
}
