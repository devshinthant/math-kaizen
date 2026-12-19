// Endless generated warm-up drills (timed fluency practice). Each returns a Problem with id null.
import type { Domain, Problem, Tier } from './types.ts';

export const rand = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
export const pickOne = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
export const shuffle = <T,>(a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const powMod = (a: number, b: number, m: number) => { let r = 1; for (let i = 0; i < b; i++) r = (r * a) % m; return r; };
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const choose = (n: number, k: number) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return Math.round(r); };

type Gen = () => { heuristic: string; statement: string; answer: number; hint: string; steps: string[]; fig?: string };

// Diagram scripts (figures.txt format) for generated problems.
const onCircle = (n: number, r: number, start = 90) => Array.from({ length: n }, (_, i) => {
  const t = ((start + (360 * i) / n) * Math.PI) / 180;
  return `pt p${i} ${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)} -`;
});
const ngon = (n: number) => [...onCircle(n, 3), `poly ${Array.from({ length: n }, (_, i) => `p${i}`).join(' ')}`];
const GENS: Record<Domain, [Tier, Gen][]> = {
  NT: [
    [1, () => { const n = rand(1000, 9999), s = [...String(n)].reduce((a, b) => a + +b, 0);
      return { heuristic: 'mod', statement: `What is the remainder when $${n}$ is divided by $9$?`, answer: n % 9,
        hint: 'A number and its digit sum leave the same remainder mod 9.', steps: [`Digit sum $${s}$, and $${s} \\bmod 9 = ${n % 9}$.`] }; }],
    [1, () => { const a = rand(2, 9), b = rand(11, 99), c: number[] = []; let x = a;
      while (!c.includes(x)) { c.push(x); x = (x * a) % 10; }
      const ans = c[(b - 1) % c.length];
      return { heuristic: 'small', statement: `What is the units digit of $${a}^{${b}}$?`, answer: ans,
        hint: `List the units digits of $${a}^1, ${a}^2, ${a}^3, \\dots$ and find the cycle.`,
        steps: [`Units digits cycle: $${c.join(', ')}$ (length ${c.length}).`, `$${b}$ is position ${((b - 1) % c.length) + 1} in the cycle, so the digit is $${ans}$.`] }; }],
    [2, () => { const m = pickOne([5, 7, 11, 13]); let a = rand(2, 9); if (a % m === 0) a++;
      const b = rand(10, 60); let x = a % m, L = 1; while (x !== 1) { x = (x * a) % m; L++; }
      const ans = powMod(a, b, m), r = b % L;
      return { heuristic: 'mod', statement: `What is the remainder when $${a}^{${b}}$ is divided by $${m}$?`, answer: ans,
        hint: `Find the smallest $k$ with $${a}^k \\equiv 1 \\pmod{${m}}$, then reduce the exponent.`,
        steps: [`$${a}^{${L}} \\equiv 1 \\pmod{${m}}$.`, `$${b} = ${L} \\cdot ${Math.floor(b / L)} + ${r}$, so the answer is $${a}^{${r}} \\bmod ${m} = ${ans}$.`] }; }],
    [2, () => { const g = rand(6, 40); let x: number, y: number;
      do { x = rand(5, 30); y = rand(5, 30); } while (x === y || gcd(x, y) !== 1);
      return { heuristic: 'gcd', statement: `What is $\\gcd(${g * x}, ${g * y})$?`, answer: g,
        hint: 'Euclid: $\\gcd(a, b) = \\gcd(b, a - b)$. Subtract until the numbers are small.',
        steps: [`$${g * x} = ${g} \\cdot ${x}$ and $${g * y} = ${g} \\cdot ${y}$, and $\\gcd(${x}, ${y}) = 1$.`, `So the gcd is $${g}$.`] }; }],
  ],
  COMB: [
    [1, () => { const n = rand(8, 30);
      return { heuristic: 'divide', statement: `$${n}$ people each shake hands once with everyone else. How many handshakes are there?`, answer: (n * (n - 1)) / 2,
        hint: 'Count from each person, then fix the double count.', steps: [`$${n} \\cdot ${n - 1}$ counts each handshake twice.`, `$${n * (n - 1)} / 2 = ${(n * (n - 1)) / 2}$.`] }; }],
    [1, () => { const n = rand(5, 20);
      return { heuristic: 'divide', statement: `How many diagonals does a convex polygon with $${n}$ sides have?`, answer: (n * (n - 3)) / 2,
        hint: 'Each vertex joins every vertex except itself and its two neighbours.',
        steps: [`Each vertex starts $${n - 3}$ diagonals: $${n} \\cdot ${n - 3} = ${n * (n - 3)}$.`, `Each diagonal is counted from both ends: $${n * (n - 3)} / 2 = ${(n * (n - 3)) / 2}$.`],
        fig: [...ngon(n), `seg p0 p${Math.floor(n / 2)} dash hl`].join('\n') }; }],
    [1, () => { const [p, q] = shuffle([2, 3, 5, 7]).slice(0, 2).sort((a, b) => a - b), N = rand(50, 300);
      const A = Math.floor(N / p), B = Math.floor(N / q), C = Math.floor(N / (p * q));
      return { heuristic: 'incexc', statement: `How many integers from $1$ to $${N}$ are divisible by $${p}$ or $${q}$?`, answer: A + B - C,
        hint: 'Add the two counts, then subtract the numbers counted twice.',
        steps: [`Multiples of ${p}: ${A}. Multiples of ${q}: ${B}. Multiples of ${p * q}: ${C}.`, `$${A} + ${B} - ${C} = ${A + B - C}$.`] }; }],
    [2, () => { const n = rand(6, 12), k = rand(2, 4);
      return { heuristic: 'divide', statement: `In how many ways can you choose $${k}$ people from a group of $${n}$?`, answer: choose(n, k),
        hint: 'Count ordered choices, then divide by the number of orders of each group.', steps: [`$\\binom{${n}}{${k}} = ${choose(n, k)}$.`] }; }],
  ],
  ALG: [
    [1, () => { const n = rand(10, 80);
      return { heuristic: 'sym', statement: `Compute $1 + 2 + \\cdots + ${n}$.`, answer: (n * (n + 1)) / 2,
        hint: 'Pair the first and last terms.', steps: [`$\\frac{${n} \\cdot ${n + 1}}{2} = ${(n * (n + 1)) / 2}$.`] }; }],
    [1, () => { const a = rand(30, 99), d = rand(2, 14), b = a - d;
      return { heuristic: 'factor', statement: `Compute $${a}^2 - ${b}^2$.`, answer: d * (a + b),
        hint: '$a^2 - b^2 = (a - b)(a + b)$.', steps: [`$(${a} - ${b})(${a} + ${b}) = ${d} \\cdot ${a + b} = ${d * (a + b)}$.`] }; }],
    [2, () => { const k = rand(3, 12);
      return { heuristic: 'factor', statement: `If $x + \\frac{1}{x} = ${k}$, find $x^2 + \\frac{1}{x^2}$.`, answer: k * k - 2,
        hint: 'Square the given equation.', steps: [`$\\left(x + \\frac1x\\right)^2 = x^2 + 2 + \\frac{1}{x^2} = ${k * k}$.`, `So the answer is $${k * k - 2}$.`] }; }],
    [3, () => { const s = rand(4, 12), p = rand(1, s);   // s ≥ 4 and p ≤ s keep the roots real
      return { heuristic: 'vieta', statement: `The roots of $x^2 - ${s}x + ${p} = 0$ are $u$ and $v$. Find $u^2 + v^2$.`, answer: s * s - 2 * p,
        hint: `Vieta: $u + v = ${s}$ and $uv = ${p}$. Use $(u + v)^2 - 2uv$.`, steps: [`$${s}^2 - 2 \\cdot ${p} = ${s * s - 2 * p}$.`] }; }],
  ],
  GEOM: [
    [1, () => { const n = rand(5, 14);
      return { heuristic: 'angle', statement: `What is the sum of the interior angles of a convex polygon with $${n}$ sides, in degrees?`, answer: (n - 2) * 180,
        hint: 'Split it into triangles from one vertex.', steps: [`$(${n} - 2) \\cdot 180 = ${(n - 2) * 180}$.`],
        fig: ngon(n).join('\n') }; }],
    [1, () => { const [x, y, z] = pickOne([[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]]), m = rand(1, 6);
      return { heuristic: 'pyth', statement: `A right triangle has legs $${x * m}$ and $${y * m}$. How long is the hypotenuse?`, answer: z * m,
        hint: 'Look for a scaled Pythagorean triple.', steps: [`It's ${x}-${y}-${z} scaled by ${m}: the hypotenuse is $${z * m}$.`],
        fig: [`pt A 0 0`, `pt B ${y} 0`, `pt C 0 ${x}`, 'poly A B C', 'right B A C', `len A B ${y * m}`, `len A C ${x * m}`, 'len B C ? hl'].join('\n') }; }],
    [2, () => { const n = pickOne([5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36]);
      return { heuristic: 'angle', statement: `Each interior angle of a regular polygon is $${180 - 360 / n}^\\circ$. How many sides does it have?`, answer: n,
        hint: 'Use exterior angles: they add up to $360^\\circ$.', steps: [`Each exterior angle is $${360 / n}^\\circ$, so there are $360 / ${360 / n} = ${n}$ sides.`] }; }],
    [3, () => { const x = 2 * rand(20, 85);
      return { heuristic: 'angle', statement: `An arc of a circle measures $${x}^\\circ$. How many degrees is an inscribed angle that cuts off this arc?`, answer: x / 2,
        hint: 'An inscribed angle is half its arc.', steps: [`$${x} / 2 = ${x / 2}$.`],
        fig: (() => {
          const at = (deg: number, name: string, dir: string) => { const t = (deg * Math.PI) / 180; return `pt ${name} ${(3 * Math.cos(t)).toFixed(2)} ${(3 * Math.sin(t)).toFixed(2)} ${dir}`; };
          return ['pt O 0 0 -', at(270 - x / 2, 'A', 'sw'), at(270 + x / 2, 'B', 'se'), at(90, 'C', 'n'), 'circ O 3', 'arc O A B hl',
            'seg C A', 'seg C B', 'ang A C B ? hl', `text 0 -3.75 ${x}° hl`].join('\n');
        })() }; }],
  ],
};

export function makeDrill(domain: Domain, tier: Tier): Problem {
  const g = pickOne(GENS[domain].filter(([t]) => t <= tier))[1]();
  return { id: null, domain, tier, rating: 0, heuristic: g.heuristic, secondary: [], statement: g.statement,
    answer: g.answer, hints: [g.hint], steps: g.steps, insight: '', errors: [], figSrc: g.fig };
}
