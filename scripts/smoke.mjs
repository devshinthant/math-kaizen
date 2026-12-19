// Engine smoke test: `npm run smoke`. Loads the real modules through Vite (so ?raw content imports work)
// and simulates placement, 30 days of sessions with mixed answers, and every drill generator.
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const fail = msg => { console.error('FAIL:', msg); process.exitCode = 1; };
try {
  const E = await vite.ssrLoadModule('/src/lib/engine.ts');
  const { makeDrill } = await vite.ssrLoadModule('/src/lib/drills.ts');
  const { P, PB } = await vite.ssrLoadModule('/src/content/index.ts');
  const { DOMAINS } = await vite.ssrLoadModule('/src/lib/types.ts');
  const { parseFigures } = await vite.ssrLoadModule('/src/content/figures.ts');

  // Drills: 500 samples per domain/tier must give non-negative integer answers and valid diagrams.
  let drillFigs = 0;
  for (const d of DOMAINS) for (const t of [1, 2, 3, 4]) for (let i = 0; i < 500; i++) {
    const p = makeDrill(d, t);
    if (!Number.isInteger(p.answer) || p.answer < 0) fail(`drill ${d} T${t}: ${p.statement} -> ${p.answer}`);
    if (p.figSrc) {
      drillFigs++;
      const { errors } = parseFigures(`## drill\n${p.figSrc}`);
      if (errors.length) fail(`drill ${d} T${t} figure: ${errors.join('; ')}`);
    }
  }
  if (!drillFigs) fail('no drill produced a figure');

  // A session saved before drills had diagrams regenerates only its unstarted warm-ups.
  {
    const st = E.freshState(); E.setLevel(st, 2); E.buildSession(st);
    const s = st.session; delete s.dv; s.i = 1;
    s.items[0].p.statement = 'OLD'; s.items[1].p.statement = 'OLD';
    E.refreshDrills(st);
    if (s.items[0].p.statement !== 'OLD' || s.items[1].p.statement === 'OLD' || s.dv !== E.DRILL_VERSION) fail('refreshDrills');
  }

  // Placement: answer correctly up to tier 3, wrong above.
  let S = E.freshState();
  S.place = E.newPlacement();
  let p, n = 0;
  while ((p = E.placementNext(S))) {
    const run = E.makeRun(p, 'place', 'place');
    E.gradeFirst(S, run, p.tier <= 3, p.tier <= 3 ? p.answer : -1);
    S.place.i++; n++;
  }
  if (n !== 12 || !S.placed) fail(`placement ran ${n} items`);
  for (const d of DOMAINS) if (E.effTier(S, d) !== 3) fail(`placement put ${d} at T${E.effTier(S, d)}, expected T3`);

  // 30 days of sessions (dates faked by moving the clock).
  const realNow = Date.now;
  const day = 864e5;
  for (let k = 0; k < 30; k++) {
    const t = realNow() + k * day;
    Date.now = () => t;
    const RealDate = globalThis.Date;
    globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [t])); } static now() { return t; } };
    E.buildSession(S);
    const s = S.session;
    if (s.items.length < 5) fail(`day ${k}: only ${s.items.length} items`);
    for (const it of s.items) {
      if (it.k === 'concept') { E.getH(S, it.h, s.cd).seen = true; s.i++; continue; }
      const prob = it.k === 'drill' ? it.p : PB[it.id];
      if (!prob) { fail(`day ${k}: missing problem ${it.id}`); continue; }
      const run = E.makeRun(prob, 'session', it.k);
      if (run.needGuess && !run.opts.includes(prob.heuristic)) fail(`tool options missing key idea for ${prob.id}`);
      run.guess = run.needGuess ? (Math.random() < 0.7 ? prob.heuristic : run.opts.find(o => o !== prob.heuristic)) : null;
      run.hints = Math.floor(Math.random() * 3);
      const ok = Math.random() < 0.65;
      E.gradeFirst(S, run, ok, ok ? prob.answer : prob.answer + 1);
      s.i++;
    }
    E.finishSession(S);
    globalThis.Date = RealDate;
  }
  Date.now = realNow;
  if (S.streak.cur !== 30) fail(`streak ${S.streak.cur}, expected 30`);
  const seen = Object.keys(S.seen).length, met = Object.keys(S.h).length;
  console.log(`Smoke OK: ${P.length} problems, 8000 drills checked (${drillFigs} with diagrams), 30 days simulated.`);
  console.log(`  ratings: ${DOMAINS.map(d => `${d} ${Math.round(S.dom[d].r)}`).join(', ')}`);
  console.log(`  problems seen ${seen}, ideas met ${met}, reviews pending ${Object.keys(S.rev).length}, streak ${S.streak.cur}`);
  JSON.stringify(S); structuredClone(S);   // state must stay plain JSON
} catch (e) { fail(e.stack || e); }
await vite.close();
