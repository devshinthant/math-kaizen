// Validates the problem bank and ideas before every build: `npm run check`.
import { readFileSync } from 'node:fs';
import { parseHeuristics, parseProblems, validate } from '../src/content/parse.ts';
import { parseFigures } from '../src/content/figures.ts';

const read = (f: string) => readFileSync(new URL(`../src/content/${f}`, import.meta.url), 'utf8');
const hs = parseHeuristics(read('heuristics.txt'));
const ps = parseProblems(read('problems.txt'));
const { figs, errors: figErrs } = parseFigures(read('figures.txt'));
const errs = [...figErrs, ...validate(hs, ps, figs)];
if (errs.length) {
  console.error(`Content check failed (${errs.length}):\n- ` + errs.join('\n- '));
  process.exit(1);
}
const per: Record<string, number> = {};
for (const p of ps) per[`${p.domain} T${p.tier}`] = (per[`${p.domain} T${p.tier}`] ?? 0) + 1;
console.log(`Content OK: ${ps.length} problems, ${hs.length} ideas, ${Object.keys(figs).length} figures.`, per);
