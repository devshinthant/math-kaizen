// Diagrams are written as short scripts in figures.txt and drawn as SVG by components/Figure.tsx.
// Coordinates are maths-style (y up). One command per line:
//   pt A x y [dir|-]    point; label direction n ne e se s sw w nw, auto if omitted, "-" hides it
//   poly A B C… [hl|fill]   closed polygon        path A B C… [hl|dash]   open polyline
//   seg A B [hl|dash]       segment                circ O r|P [hl|dash]    circle by radius or through P
//   arrow A B [hl]          arrow, trimmed at both ends so it can join text labels
//   arc O A B [hl]          arc of the circle at O through A, counter-clockwise to B
//   right A B C             right-angle mark at B   ang A B C [label] [hl]  angle mark at B
//   len A B label [flip]    label beside AB         tick A B                equal-length tick on AB
//   dot A                   filled dot              text x y label          free label
//   grid w h                unit grid from (0,0) to (w,h)
export type Pt = [number, number];
export interface FigCmd { c: string; a: string[]; f: Set<string> }
export interface Fig { pts: Record<string, Pt>; dir: Record<string, string>; cmds: FigCmd[] }

const FLAGS = new Set(['hl', 'dash', 'fill', 'flip']);
const DIRS = new Set(['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw', '-']);
const ARITY: Record<string, [number, number]> = {   // [min, max] point arguments
  poly: [3, 12], path: [2, 12], seg: [2, 2], arrow: [2, 2], circ: [1, 2], arc: [3, 3], right: [3, 3], ang: [3, 3],
  len: [2, 2], tick: [2, 2], dot: [1, 1],
};

export function parseFigures(txt: string): { figs: Record<string, Fig>; errors: string[] } {
  const figs: Record<string, Fig> = {}, errors: string[] = [];
  for (const block of txt.split(/^## /m).slice(1)) {
    const lines = block.split('\n');
    const id = lines.shift()!.trim();
    const fig: Fig = { pts: {}, dir: {}, cmds: [] };
    const err = (m: string) => errors.push(`figure ${id}: ${m}`);
    if (figs[id]) err('duplicate id');
    for (const raw of lines) {
      const line = raw.replace(/#.*/, '').trim();
      if (!line) continue;
      const [c, ...rest] = line.split(/\s+/);
      if (c === 'pt') {
        const [name, x, y, dir] = rest;
        if (!name || !Number.isFinite(+x) || !Number.isFinite(+y)) { err(`bad point "${line}"`); continue; }
        if (dir && !DIRS.has(dir)) err(`bad label direction "${dir}"`);
        fig.pts[name] = [+x, +y];
        if (dir) fig.dir[name] = dir;
        continue;
      }
      const f = new Set(rest.filter(t => FLAGS.has(t)));
      const a = rest.filter(t => !FLAGS.has(t));
      if (c === 'text' || c === 'grid') {
        if (!a.slice(0, 2).every(t => Number.isFinite(+t))) err(`bad ${c} "${line}"`);
      } else if (ARITY[c]) {
        const [lo, hi] = ARITY[c];
        // ang and len carry a trailing text label; circ's second argument may be a radius.
        const ptArgs = c === 'ang' ? a.slice(0, 3) : c === 'len' ? a.slice(0, 2) : c === 'circ' && Number.isFinite(+a[1]) ? a.slice(0, 1) : a;
        if (ptArgs.length < lo || ptArgs.length > hi) err(`wrong number of points in "${line}"`);
        for (const p of ptArgs) if (!fig.pts[p]) err(`unknown point ${p} in "${line}"`);
        if (c === 'len' && a.length < 3) err(`len needs a label: "${line}"`);
      } else { err(`unknown command "${c}"`); continue; }
      fig.cmds.push({ c, a, f });
    }
    if (!fig.cmds.length) err('draws nothing');
    figs[id] = fig;
  }
  return { figs, errors };
}
