import { clamp, n1 } from './util.mjs';

// One looping timeline per card: build -> hold -> clear -> (hidden) -> build again.
// Every animated element gets a class chosen from a small set of shared keyframes. Each class
// is the same animation started at a different point (its "slot"), so a ripple needs 40
// keyframe blocks instead of one per square.
const STATES = {
  pop:   ['opacity:0;transform:scale(.2)', 'opacity:1;transform:scale(1)', 'transform-origin:center'],
  fade:  ['opacity:0', 'opacity:1', ''],
  drop:  ['opacity:0;transform:translateY(-26px)', 'opacity:1;transform:translateY(0)', ''],
  flip:  ['opacity:0;transform:scaleX(0)', 'opacity:1;transform:scaleX(1)', 'transform-origin:center'],
  growY: ['opacity:0;transform:scaleY(0)', 'opacity:1;transform:scaleY(1)', 'transform-origin:top'],
  growX: ['opacity:0;transform:scaleX(0)', 'opacity:1;transform:scaleX(1)', 'transform-origin:left']
};
const CODE = { pop: 'p', fade: 'f', drop: 'd', flip: 'l', growY: 'y', growX: 'x' };
const SLOTS = 40, HOLD_END = 90, CLEAR_END = 94;

export class Anim {
  constructor(seconds) { this.D = seconds; this.fams = new Map(); this.used = new Map(); }
  /** frac 0..1 = position inside the build window [a,b] (percent of the loop). rise = % of loop the pop takes. */
  cls(kind, frac, win = [0, 30], rise = 2.4) {
    const key = `${kind}|${win}|${rise}`;
    if (!this.fams.has(key)) this.fams.set(key, this.fams.size);
    const n = Math.round(clamp(frac) * (SLOTS - 1));
    const name = `${CODE[kind]}${this.fams.get(key)}_${n}`;
    if (!this.used.has(name)) this.used.set(name, { kind, start: win[0] + ((win[1] - win[0]) * n) / (SLOTS - 1), rise });
    return name;
  }
  css() {
    const out = [];
    for (const [name, { kind, start, rise }] of this.used) {
      const [hid, shown, origin] = STATES[kind];
      const s = n1(start), e = n1(Math.min(start + rise, HOLD_END - 1));
      const first = s > 0 ? `0%,${s}%` : '0%';
      out.push(`@keyframes ${name}{${first}{${hid}}${e}%,${HOLD_END}%{${shown}}${CLEAR_END}%,100%{${hid}}}` +
        `.${name}{animation:${name} ${this.D}s cubic-bezier(.2,.8,.3,1) infinite;${origin ? 'transform-box:fill-box;' + origin : ''}}`);
    }
    return out.join('\n');
  }
}
