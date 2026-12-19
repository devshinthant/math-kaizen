// Learning engine: ratings (Elo-style), spaced review (Leitner boxes), session planning, placement.
// Functions taking `d` mutate a draft copy of UserState inside store.update().
import { H, HS, P, PB } from '../content/index.ts';
import { addDays, today } from './dates.ts';
import { makeDrill, pickOne, shuffle } from './drills.ts';
import type { Domain, ErrorTag, HeuristicState, Placement, Problem, Run, RunKind, RunMode, Tier, UserState } from './types.ts';
import { DOMAINS, TIER_RATING } from './types.ts';

const INTERVALS = [0, 1, 2, 4, 8, 16, 32];   // days per review box
/** Start in the middle of a tier's 200-point band so one miss doesn't drop a level. */
const startRating = (t: Tier) => TIER_RATING[t] + 100;
export const PLACEMENT_ITEMS = 12;            // 3 per domain

export const hintPenalties = (n: number) => (n === 4 ? [0.1, 0.15, 0.2, 0.25] : n === 3 ? [0.1, 0.15, 0.25] : [0.2]);
export const hintLabels = (n: number) => (n === 4 ? ['Nudge', 'Tool', 'Direction', 'Key step'] : n === 3 ? ['Nudge', 'Tool', 'Key step'] : ['Method']);

export const freshState = (): UserState => ({
  v: 1, updatedAt: 0, placed: false,
  dom: { NT: { r: 1000, n: 0, ov: 0 }, COMB: { r: 1000, n: 0, ov: 0 }, ALG: { r: 1000, n: 0, ov: 0 }, GEOM: { r: 1000, n: 0, ov: 0 } },
  h: {}, rev: {}, solved: {}, seen: {}, log: [],
  streak: { cur: 0, best: 0, last: '' }, session: null, lastCoreD: '',
  drills: { n: 0, ok: 0, sec: 0 }, place: null,
});

export const tierOf = (r: number): Tier => (r >= 1400 ? 4 : r >= 1200 ? 3 : r >= 1000 ? 2 : 1);
export const effTier = (S: UserState, d: Domain): Tier => S.dom[d].ov || tierOf(S.dom[d].r);
export const weakest = (S: UserState) => [...DOMAINS].sort((a, b) => S.dom[a].r - S.dom[b].r)[0];
export const shownStreak = (S: UserState) => {
  const t = today();
  return S.streak.last === t || S.streak.last === addDays(t, -1) ? S.streak.cur : 0;
};

/** Elo update. score is in [0, 1]; returns the rating change. */
function rate(o: { r: number; n: number }, problemRating: number, score: number) {
  const k = Math.max(16, 48 - 2 * o.n);
  const expected = 1 / (1 + 10 ** ((problemRating - o.r) / 400));
  const delta = Math.round(k * (score - expected));
  o.r += delta; o.n++;
  return delta;
}

export function getH(d: UserState, id: string, domain: Domain): HeuristicState {
  return (d.h[id] ??= { r: d.dom[domain]?.r ?? 1000, n: 0, box: 0, due: '', seen: false, weak: false, g: 0, gr: 0, err: {} });
}

/** Best unseen problem near the target rating; avoids solved/seen ones and prefers a given key idea. */
export function pick(S: UserState, o: { d?: Domain; h?: string | null; maxT: number; target: number; ex?: string[] }): Problem | null {
  let best: Problem | null = null, bs = Infinity;
  for (const p of P) {
    if ((o.d && p.domain !== o.d) || p.tier > o.maxT || o.ex?.includes(p.id!)) continue;
    let s = Math.abs(p.rating - o.target) + Math.random() * 40;
    if (S.solved[p.id!]) s += 1000; else if (S.seen[p.id!]) s += 300;
    if (o.h && p.heuristic !== o.h) s += 500;
    if (s < bs) { bs = s; best = p; }
  }
  return best;
}

export function pickFree(S: UserState, d: Domain, h: string | null, ex: string[]): Problem {
  return pick(S, { d, h, maxT: effTier(S, d), target: S.dom[d].r + 50, ex }) ?? pick(S, { d, maxT: 4, target: S.dom[d].r, ex })!;
}

/** Today's plan: 3 warm-ups (a due review first), one idea, a core problem on that idea, a stretch problem. */
export function buildSession(d: UserState) {
  const t = today(), items: NonNullable<UserState['session']>['items'] = [], ex: string[] = [];
  const due = Object.entries(d.rev).filter(([id, v]) => PB[id] && v.due <= t).sort((a, b) => (a[1].due < b[1].due ? -1 : 1));
  if (due[0]) { items.push({ k: 'review', id: due[0][0] }); ex.push(due[0][0]); }
  const ds = shuffle([...DOMAINS]);
  while (items.length < 3) { const dom = ds.pop()!; items.push({ k: 'drill', p: makeDrill(dom, effTier(d, dom)) }); }

  // Idea: a weak idea that is due comes back first; otherwise the next new idea in the weakest area.
  let hc = HS.find(h => d.h[h.id]?.weak && d.h[h.id].due <= t) ?? null;
  let cd: Domain = hc ? hc.domains.find(x => P.some(p => p.domain === x && p.heuristic === hc!.id)) ?? hc.domains[0] : DOMAINS[0];
  if (!hc) {
    const order = [...DOMAINS].sort((a, b) => d.dom[a].r - d.dom[b].r);
    if (order[0] === d.lastCoreD) order.push(order.shift()!);
    for (const dom of order) {
      const tier = effTier(d, dom);
      const c = HS.find(h => h.domains.includes(dom) && h.minTier <= tier && !d.h[h.id]?.seen && P.some(p => p.domain === dom && p.heuristic === h.id && p.tier <= tier));
      if (c) { hc = c; cd = dom; break; }
    }
    if (!hc) {
      cd = order[0];
      const tier = effTier(d, cd);
      hc = HS.filter(h => P.some(p => p.domain === cd && p.heuristic === h.id && p.tier <= tier))
        .sort((a, b) => (d.h[a.id]?.r ?? 0) - (d.h[b.id]?.r ?? 0))[0] ?? null;
    }
  }
  if (hc) items.push({ k: 'concept', h: hc.id });
  const core = pick(d, { d: cd, h: hc?.id, maxT: effTier(d, cd), target: d.dom[cd].r, ex }) ?? pick(d, { d: cd, maxT: 4, target: d.dom[cd].r, ex })!;
  ex.push(core.id!);
  items.push({ k: 'core', id: core.id! });
  const sd = DOMAINS[(DOMAINS.indexOf(cd) + 1) % 4];
  const st = pick(d, { d: sd, maxT: Math.min(4, effTier(d, sd) + 1), target: d.dom[sd].r + 200, ex }) ?? pick(d, { maxT: 4, target: d.dom[sd].r + 200, ex })!;
  items.push({ k: 'stretch', id: st.id! });
  d.session = { date: t, items, i: 0, res: [], cd, done: false, dv: DRILL_VERSION };
  d.lastCoreD = cd;
}

/** Bump when generated drills gain new fields, so saved sessions regenerate their unstarted drills. */
export const DRILL_VERSION = 2;

/** Regenerates warm-ups not yet started in a session saved by an older version (same area and tier). */
export function refreshDrills(d: UserState) {
  const s = d.session;
  if (!s || s.dv === DRILL_VERSION) return;
  s.items.forEach((it, j) => { if (j >= s.i && it.k === 'drill') it.p = makeDrill(it.p.domain, it.p.tier); });
  s.dv = DRILL_VERSION;
}

export function finishSession(d: UserState) {
  const t = today(), st = d.streak;
  d.session!.done = true;
  if (st.last !== t) {
    st.cur = st.last === addDays(t, -1) ? st.cur + 1 : 1;
    st.last = t;
    st.best = Math.max(st.best, st.cur);
  }
}

function toolOptions(p: Problem): string[] {
  const bad = new Set([p.heuristic, ...p.secondary]);
  const near = shuffle(HS.filter(h => !bad.has(h.id) && h.domains.includes(p.domain)).map(h => h.id));
  const far = shuffle(HS.filter(h => !bad.has(h.id) && !h.domains.includes(p.domain)).map(h => h.id));
  return shuffle([p.heuristic, ...[...near, ...far].slice(0, 3)]);
}

export function makeRun(p: Problem, mode: RunMode, kind: RunKind, focusH: string | null = null): Run {
  const needGuess = kind !== 'drill' && mode !== 'place';
  return { mode, kind, p, hints: 0, guess: null, needGuess, opts: needGuess ? toolOptions(p) : [], t0: Date.now(),
    first: null, sec: 0, state: 'ask', err: null, tag: null, delta: 0, focusH };
}

const trimLog = (d: UserState) => { if (d.log.length > 300) d.log = d.log.slice(-300); };

/** Scores the first answer to a problem. Retries never change ratings. */
export function gradeFirst(d: UserState, r: Run, ok: boolean, given: number): { delta: number; tag: ErrorTag | null } {
  const p = r.p, now = Date.now();
  if (r.kind === 'drill') {
    d.drills.n++;
    if (ok) { d.drills.ok++; d.drills.sec += r.sec; }
    d.log.push({ d: p.domain, k: 'drill', ok, s: r.sec, t: now }); trimLog(d);
    return { delta: 0, tag: null };
  }
  const id = p.id!;
  d.seen[id] = 1;
  if (ok) d.solved[id] = 1;
  if (r.mode === 'place') {
    const pl = d.place!;
    if (ok) pl.best[p.domain] = Math.max(pl.best[p.domain] ?? 0, p.tier) as Tier;
    pl.tier[p.domain] = (ok ? Math.min(4, p.tier + 1) : Math.max(1, p.tier - 1)) as Tier;
    d.log.push({ id, d: p.domain, k: 'place', ok, s: r.sec, t: now }); trimLog(d);
    return { delta: 0, tag: null };
  }
  const penalty = hintPenalties(p.hints.length).slice(0, r.hints).reduce((a, b) => a + b, 0);
  const score = ok ? Math.max(0.4, 1 - penalty) : 0;
  const delta = rate(d.dom[p.domain], p.rating, score);
  const h = getH(d, p.heuristic, p.domain);
  rate(h, p.rating, score);
  const guessed = !!r.guess && r.guess !== 'unsure';
  if (guessed) { h.g++; if (r.guess === p.heuristic) h.gr++; }
  // An idea is weak if you missed, needed the key-step hint, or reached for the wrong tool.
  const weak = !ok || r.hints >= 3 || (guessed && r.guess !== p.heuristic);
  h.box = weak ? 1 : Math.min(h.box + 1, 6);
  h.due = addDays(today(), INTERVALS[h.box]);
  h.weak = weak || (h.weak && h.box < 3);
  let tag: ErrorTag | null = null;
  if (!ok) {
    d.rev[id] = { box: 1, due: addDays(today(), 1) };
    const e = p.errors.find(e => e.answer === given);
    if (e) { tag = e.tag; h.err[tag] = (h.err[tag] ?? 0) + 1; }
  } else if (d.rev[id]) {
    const c = d.rev[id];
    c.box = r.hints >= 3 ? 1 : c.box + 1;
    if (c.box >= 4) delete d.rev[id]; else c.due = addDays(today(), INTERVALS[c.box]);
  }
  d.log.push({ id, d: p.domain, k: r.kind, ok, hn: r.hints, s: r.sec, g: r.guess ?? '', e: tag ?? '', t: now }); trimLog(d);
  return { delta, tag };
}

export function applyTag(d: UserState, r: Run, tag: ErrorTag) {
  const h = getH(d, r.p.heuristic, r.p.domain);
  h.err[tag] = (h.err[tag] ?? 0) + 1;
  const last = d.log[d.log.length - 1];
  if (last && last.id === r.p.id) last.e = tag;
}

export const newPlacement = (): Placement => ({ i: 0, tier: { NT: 2, COMB: 2, ALG: 2, GEOM: 2 }, best: {}, used: [] });

/** Next placement problem (staircase per domain), or null after the last one, when ratings are set. */
export function placementNext(d: UserState): Problem | null {
  const pl = d.place!;
  if (pl.i >= PLACEMENT_ITEMS) {
    for (const dom of DOMAINS) { const b = pl.best[dom]; d.dom[dom] = { r: b ? startRating(b) : 900, n: 0, ov: 0 }; }
    d.placed = true; pl.done = true;
    return null;
  }
  const dom = DOMAINS[Math.floor(pl.i / 3)], t = pl.tier[dom];
  let c = P.filter(p => p.domain === dom && p.tier === t && !pl.used.includes(p.id!));
  if (!c.length) c = P.filter(p => p.domain === dom && !pl.used.includes(p.id!)).sort((a, b) => Math.abs(a.tier - t) - Math.abs(b.tier - t)).slice(0, 1);
  const p = pickOne(c);
  pl.used.push(p.id!);
  return p;
}

export function setLevel(d: UserState, t: Tier) {
  for (const dom of DOMAINS) d.dom[dom] = { r: startRating(t), n: 0, ov: 0 };
  d.placed = true;
}

export const ideaName = (id: string) => H[id]?.name ?? '';
