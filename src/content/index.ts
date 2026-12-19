import heurTxt from './heuristics.txt?raw';
import bankTxt from './problems.txt?raw';
import figTxt from './figures.txt?raw';
import { parseFigures, type Fig } from './figures.ts';
import { parseHeuristics, parseProblems } from './parse.ts';
import type { Heuristic, Problem } from '../lib/types.ts';

export const HS: Heuristic[] = parseHeuristics(heurTxt).sort((a, b) => a.minTier - b.minTier);
export const H: Record<string, Heuristic> = Object.fromEntries(HS.map(h => [h.id, h]));
export const P: Problem[] = parseProblems(bankTxt);
export const PB: Record<string, Problem> = Object.fromEntries(P.map(p => [p.id!, p]));
export const FIGS: Record<string, Fig> = parseFigures(figTxt).figs;
