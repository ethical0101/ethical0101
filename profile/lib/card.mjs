import { Anim } from './anim.mjs';
import { esc, n1 } from './util.mjs';
import { fontFaces } from './font.mjs';

const FONT = "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

/** Collects one SVG card: shapes, text (tracked so the font can be cut down), and its looping animation. */
export class Card {
  constructor(id, w, h, P, seconds, title) {
    Object.assign(this, { id, w, h, P, title });
    this.a = new Anim(seconds);
    this.body = []; this.defs = []; this.css = '';
    this.chars = { 400: new Set(), 700: new Set() };
  }
  q(kind, frac, win, rise) { return this.a.cls(kind, frac, win, rise); }
  raw(s) { this.body.push(s); }
  rect(x, y, w, h, cls, { rx = 0, anim = '', extra = '' } = {}) {
    this.body.push(`<rect class="${cls}${anim ? ' ' + anim : ''}" x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}"${rx ? ` rx="${rx}"` : ''}${extra}/>`);
  }
  text(x, y, str, { size = 16, bold = false, cls = 'tx', anchor = 'start', anim = '' } = {}) {
    for (const ch of String(str)) this.chars[bold ? 700 : 400].add(ch);
    this.body.push(`<text class="t ${cls}${bold ? ' b' : ''}${anim ? ' ' + anim : ''}" x="${n1(x)}" y="${n1(y)}" font-size="${size}"${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}>${esc(str)}</text>`);
  }
  /** Small "Sample data" tag, top right. */
  sampleTag() {
    const t = 'Sample data', w = t.length * 7.8 + 20;
    this.rect(this.w - 24 - w, 20, w, 26, 'bx', { rx: 4 });
    this.text(this.w - 24 - w / 2, 38, t, { size: 13, cls: 'mu', anchor: 'middle' });
  }
  async svg() {
    const { P, w, h } = this;
    const sq = P.squares.map((c, i) => `.l${i}{fill:${c}}.l${i}s{stroke:${c}}`).join('');
    const base = `.t{font-family:${FONT}}.b{font-weight:700}.tx{fill:${P.text}}.mu{fill:${P.muted}}.txs{stroke:${P.text}}.mus{stroke:${P.muted}}` +
      `.nm{fill:${P.name ?? P.squares[3]}}.fr{fill:${P.card};stroke:${P.border}}.bx{fill:none;stroke:${P.border};stroke-width:1.5}.bd{fill:${P.border}}.bds{stroke:${P.border}}${sq}`;
    const fonts = await fontFaces(this.chars);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="ti">` +
      `<title id="ti">${esc(this.title)}</title>` +
      `<style>${fonts}${base}${this.css}${this.a.css()}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>` +
      (this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '') +
      `<rect class="fr" x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="10"/>` +
      this.body.join('') + `</svg>\n`;
  }
}
