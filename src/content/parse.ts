import type { CommonError, Domain, ErrorTag, Heuristic, Problem, Tier } from '../lib/types.ts';
import { DOMAINS, ERROR_NAME } from '../lib/types.ts';

interface Block { head: string[]; L: Record<string, string[]> }

function blocks(txt: string): Block[] {
  return txt.split(/^## /m).slice(1).map(b => {
    const lines = b.split('\n');
    const head = lines.shift()!.split('|').map(s => s.trim());
    const L: Record<string, string[]> = {};
    for (const l of lines) {
      const m = l.match(/^([A-Z]): (.*)$/);
      if (m) (L[m[1]] ??= []).push(m[2].trim());
    }
    return { head, L };
  });
}

export function parseHeuristics(txt: string): Heuristic[] {
  return blocks(txt).map(({ head: [id, name, d, t], L }) => ({
    id, name,
    domains: d.split(',').map(s => s.trim()) as Domain[],
    minTier: +t as Tier,
    summary: L.U?.[0] ?? '',
    explanation: L.X ?? [],
    fig: L.F?.[0],
    example: { q: (L.W ?? []).join(' '), fig: L.G?.[0], steps: L.V ?? [] },
    check: (() => {
      const [a, ...why] = (L.Z?.[0] ?? '').split('|');
      return { q: L.Y?.[0] ?? '', answer: a?.trim() ? +a : NaN, why: why.join('|').trim() };
    })(),
    pitfall: L.T?.[0] ?? '',
    cues: L.C ?? [],
  }));
}

export function parseProblems(txt: string): Problem[] {
  return blocks(txt).map(({ head: [id, d, t, r, h, h2], L }) => ({
    id,
    domain: d as Domain,
    tier: +t as Tier,
    rating: +r,
    heuristic: h,
    secondary: (h2 ?? '').split(',').map(s => s.trim()).filter(Boolean),
    statement: (L.Q ?? []).join(' '),
    answer: +(L.A?.[0] ?? NaN),
    hints: L.H ?? [],
    steps: L.S ?? [],
    insight: L.I?.[0] ?? '',
    errors: (L.E ?? []).map((x): CommonError => {
      const [a, tag, ...rest] = x.split('|').map(s => s.trim());
      return { answer: +a, tag: tag as ErrorTag, explanation: rest.join(' ') };
    }),
    fig: L.F?.[0],
    solFig: L.G?.[0],
  }));
}

/** Returns a list of problems with the content; empty means valid. */
export function validate(hs: Heuristic[], ps: Problem[], figs: Record<string, unknown>): string[] {
  const out: string[] = [];
  const fig = (at: string, id?: string) => { if (id && !figs[id]) out.push(`${at}: unknown figure ${id}`); };
  const hid = new Set<string>();
  for (const h of hs) {
    if (hid.has(h.id)) out.push(`idea ${h.id}: duplicate id`);
    hid.add(h.id);
    if (!h.domains.every(d => DOMAINS.includes(d))) out.push(`idea ${h.id}: unknown domain`);
    if (![1, 2, 3, 4].includes(h.minTier)) out.push(`idea ${h.id}: tier must be 1-4`);
    if (!h.summary || !h.explanation.length || h.cues.length === 0) out.push(`idea ${h.id}: needs U, X and at least one C`);
    if (!h.example.q || h.example.steps.length < 2 || !h.pitfall) out.push(`idea ${h.id}: needs W, at least two V and T`);
    if (!h.check.q || !Number.isInteger(h.check.answer) || h.check.answer < 0 || !h.check.why) out.push(`idea ${h.id}: needs Y and Z (non-negative integer answer | solution)`);
    fig(`idea ${h.id}`, h.fig); fig(`idea ${h.id}`, h.example.fig);
    if (/[<>]/.test(h.example.q + h.example.steps.join('') + h.explanation.join('') + h.check.q + h.check.why)) out.push(`idea ${h.id}: use \\lt / \\gt instead of < >`);
  }
  const pid = new Set<string>();
  for (const p of ps) {
    const at = `problem ${p.id}`;
    if (pid.has(p.id!)) out.push(`${at}: duplicate id`);
    pid.add(p.id!);
    if (!DOMAINS.includes(p.domain)) out.push(`${at}: unknown domain ${p.domain}`);
    if (![1, 2, 3, 4].includes(p.tier)) out.push(`${at}: tier must be 1-4`);
    if (!Number.isFinite(p.rating)) out.push(`${at}: rating is not a number`);
    if (!hid.has(p.heuristic)) out.push(`${at}: unknown key idea ${p.heuristic}`);
    for (const s of p.secondary) if (!hid.has(s)) out.push(`${at}: unknown idea ${s}`);
    if (!Number.isInteger(p.answer) || p.answer < 0) out.push(`${at}: answer must be a non-negative integer`);
    if (p.hints.length < 3 || p.hints.length > 4) out.push(`${at}: needs 3 or 4 hints`);
    if (!p.statement || p.steps.length === 0) out.push(`${at}: needs Q and S`);
    for (const e of p.errors) {
      if (e.answer === p.answer) out.push(`${at}: error answer equals the right answer`);
      if (!(e.tag in ERROR_NAME)) out.push(`${at}: unknown error tag ${e.tag}`);
    }
    fig(at, p.fig); fig(at, p.solFig);
    if (/[<>]/.test(p.statement + p.hints.join('') + p.steps.join(''))) out.push(`${at}: use \\lt / \\gt instead of < >`);
  }
  for (const h of hs) if (!ps.some(p => p.heuristic === h.id)) out.push(`idea ${h.id}: no problem uses it as key idea`);
  return out;
}
