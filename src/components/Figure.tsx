import { memo } from 'react';
import { FIGS } from '../content/index.ts';
import { parseFigures, type Fig, type Pt } from '../content/figures.ts';

const SIZE = 240, PAD = 30;
const DIR: Record<string, Pt> = { n: [0, -1], ne: [0.7, -0.7], e: [1, 0], se: [0.7, 0.7], s: [0, 1], sw: [-0.7, 0.7], w: [-1, 0], nw: [-0.7, -0.7] };
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
const unit = (v: Pt): Pt => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const f = (n: number) => +n.toFixed(1);
const lbl = (s: string) => s.replace(/_/g, ' ');

// Generated drills carry their figure as a script; parse each one once.
const inline = new Map<string, Fig | undefined>();
const fromSrc = (src: string) => {
  if (!inline.has(src)) { const { figs, errors } = parseFigures(`## inline\n${src}`); inline.set(src, errors.length ? undefined : figs.inline); }
  return inline.get(src);
};

/** Draws a diagram from figures.txt (by id) or from an inline script. Unknown or broken figures render nothing. */
export const Figure = memo(function Figure({ id, src }: { id?: string; src?: string }) {
  const fig = id ? FIGS[id] : src ? fromSrc(src) : undefined;
  if (!fig) return null;

  // Bounds: every point, plus circles and grids.
  const xs: number[] = [], ys: number[] = [];
  const grow = ([x, y]: Pt, r = 0) => { xs.push(x - r, x + r); ys.push(y - r, y + r); };
  for (const p of Object.values(fig.pts)) grow(p);
  const radius = (a: string[]) => (Number.isFinite(+a[1]) ? +a[1] : Math.hypot(...sub(fig.pts[a[1]], fig.pts[a[0]])));
  for (const { c, a } of fig.cmds) {
    if (c === 'circ') grow(fig.pts[a[0]], radius(a));
    if (c === 'grid') { grow([0, 0]); grow([+a[0], +a[1]]); }
    if (c === 'text') grow([+a[0], +a[1]]);
  }
  const x0 = Math.min(...xs), y1 = Math.max(...ys);
  const k = SIZE / Math.max(Math.max(...xs) - x0, y1 - Math.min(...ys), 1e-9);
  const W = (Math.max(...xs) - x0) * k + 2 * PAD, Ht = (y1 - Math.min(...ys)) * k + 2 * PAD;
  const S = ([x, y]: Pt): Pt => [(x - x0) * k + PAD, (y1 - y) * k + PAD];   // to screen, y down
  const P = (n: string) => S(fig.pts[n]);
  const pts = Object.values(fig.pts).map(S);
  const mid: Pt = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  const xy = (p: Pt) => `${f(p[0])},${f(p[1])}`;

  const out: React.ReactNode[] = [];
  fig.cmds.forEach(({ c, a, f: fl }, i) => {
    const cls = [fl.has('hl') && 'hl', fl.has('dash') && 'dash', fl.has('fill') && 'fill'].filter(Boolean).join(' ') || undefined;
    switch (c) {
      case 'poly': case 'path': {
        const d = a.map(P).map(xy).join(' ');
        out.push(c === 'poly' ? <polygon key={i} className={cls} points={d} /> : <polyline key={i} className={cls} points={d} />);
        break;
      }
      case 'seg': { const [p, q] = [P(a[0]), P(a[1])]; out.push(<line key={i} className={cls} x1={f(p[0])} y1={f(p[1])} x2={f(q[0])} y2={f(q[1])} />); break; }
      case 'arrow': {
        const p0 = P(a[0]), q0 = P(a[1]), t = unit(sub(q0, p0)), n: Pt = [-t[1], t[0]];
        const p = add(p0, t, 14), q = add(q0, t, -14), b = add(q, t, -9);
        out.push(<line key={i} className={cls} x1={f(p[0])} y1={f(p[1])} x2={f(b[0])} y2={f(b[1])} />);
        out.push(<polygon key={`${i}h`} className={`head${fl.has('hl') ? ' hl' : ''}`} points={[q, add(b, n, 4.5), add(b, n, -4.5)].map(xy).join(' ')} />);
        break;
      }
      case 'circ': { const o = P(a[0]); out.push(<circle key={i} className={cls} cx={f(o[0])} cy={f(o[1])} r={f(radius(a) * k)} />); break; }
      case 'arc': {
        const [o, p, q] = a.map(n => fig.pts[n]);
        const r = Math.hypot(...sub(p, o)) * k;
        const t1 = Math.atan2(p[1] - o[1], p[0] - o[0]), t2 = Math.atan2(q[1] - o[1], q[0] - o[0]);
        const sweep = ((t2 - t1) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
        const end = S(add(o, [Math.cos(t2), Math.sin(t2)], r / k));
        out.push(<path key={i} className={cls} d={`M${xy(P(a[1]))}A${f(r)},${f(r)} 0 ${sweep > Math.PI ? 1 : 0} 0 ${xy(end)}`} />);
        break;
      }
      case 'right': {
        const b = P(a[1]), u = unit(sub(P(a[0]), b)), v = unit(sub(P(a[2]), b));
        out.push(<polyline key={i} className="thin" points={[add(b, u, 11), add(add(b, u, 11), v, 11), add(b, v, 11)].map(xy).join(' ')} />);
        break;
      }
      case 'ang': {
        const b = P(a[1]), u = unit(sub(P(a[0]), b)), v = unit(sub(P(a[2]), b));
        const t1 = Math.atan2(u[1], u[0]);
        let d = Math.atan2(v[1], v[0]) - t1;
        d = Math.atan2(Math.sin(d), Math.cos(d));   // shortest way round
        const r = 20, tm = t1 + d / 2, lab = a.slice(3).join(' ');
        out.push(<path key={i} className={`thin${fl.has('hl') ? ' hl' : ''}`} d={`M${xy(add(b, u, r))}A${r},${r} 0 0 ${d > 0 ? 1 : 0} ${xy(add(b, v, r))}`} />);
        if (lab) out.push(<text key={`${i}t`} className={fl.has('hl') ? 'hl' : undefined} x={f(b[0] + Math.cos(tm) * (r + 15))} y={f(b[1] + Math.sin(tm) * (r + 15))}>{lbl(lab)}</text>);
        break;
      }
      case 'len': case 'tick': {
        const p = P(a[0]), q = P(a[1]), m: Pt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const t = unit(sub(q, p));
        let n: Pt = [-t[1], t[0]];
        if (c === 'tick') { out.push(<line key={i} className="thin" x1={f(m[0] - n[0] * 6)} y1={f(m[1] - n[1] * 6)} x2={f(m[0] + n[0] * 6)} y2={f(m[1] + n[1] * 6)} />); break; }
        const away = (n[0] * (m[0] - mid[0]) + n[1] * (m[1] - mid[1])) >= 0;
        if (away === fl.has('flip')) n = [-n[0], -n[1]];
        out.push(<text key={i} className={fl.has('hl') ? 'hl' : undefined} x={f(m[0] + n[0] * 13)} y={f(m[1] + n[1] * 13)}>{lbl(a.slice(2).join(' '))}</text>);
        break;
      }
      case 'dot': { const p = P(a[0]); out.push(<circle key={i} className="dot" cx={f(p[0])} cy={f(p[1])} r={3.5} />); break; }
      case 'text': { const p = S([+a[0], +a[1]]); out.push(<text key={i} className={cls} x={f(p[0])} y={f(p[1])}>{lbl(a.slice(2).join(' '))}</text>); break; }
      case 'grid': {
        for (let x = 0; x <= +a[0]; x++) { const p = S([x, 0]), q = S([x, +a[1]]); out.push(<line key={`${i}x${x}`} className="grid" x1={f(p[0])} y1={f(p[1])} x2={f(q[0])} y2={f(q[1])} />); }
        for (let y = 0; y <= +a[1]; y++) { const p = S([0, y]), q = S([+a[0], y]); out.push(<line key={`${i}y${y}`} className="grid" x1={f(p[0])} y1={f(p[1])} x2={f(q[0])} y2={f(q[1])} />); }
        break;
      }
    }
  });

  // Point labels last, so they sit on top.
  for (const [name, p] of Object.entries(fig.pts)) {
    const dir = fig.dir[name];
    if (dir === '-') continue;
    const s = S(p);
    const v = dir ? DIR[dir] : unit(Math.hypot(...sub(s, mid)) < 1 ? [0, -1] : sub(s, mid));
    out.push(<text key={`p${name}`} className="pl" x={f(s[0] + v[0] * 14)} y={f(s[1] + v[1] * 14)}>{name}</text>);
  }

  return (
    <svg className="fig" viewBox={`0 0 ${f(W)} ${f(Ht)}`} role="img" aria-label="Diagram">
      {out}
    </svg>
  );
});
