import { Suspense, useEffect, useRef, useState } from 'react';
import { H, PB } from './content/index.ts';
import { today } from './lib/dates.ts';
import {
  applyTag, buildSession, finishSession, getH, gradeFirst, makeRun, newPlacement, pickFree, placementNext, setLevel, weakest,
} from './lib/engine.ts';
import { getState, update, useAppState } from './lib/store.ts';
import type { Domain, ErrorTag, ItemKind, Run, Tier } from './lib/types.ts';
import { Steps } from './components/ui.tsx';
import { Onboard, PlaceDone } from './screens/Onboarding.tsx';
import { Progress } from './screens/Progress.tsx';
import { Concept, Done, RunScreen, type RunActions } from './screens/Session.tsx';
import { Settings } from './screens/Settings.tsx';
import { Today } from './screens/Today.tsx';

type View = 'onboard' | 'today' | 'progress' | 'settings' | 'run' | 'concept' | 'done' | 'placeDone';
const TABS: [View, string, React.ReactNode][] = [
  ['today', 'Today', <><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></>],
  ['progress', 'Progress', <path d="M5 20V12M12 20V5M19 20v-5" />],
  ['settings', 'Settings', <><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>],
];
const home = (): View => (getState().placed ? 'today' : 'onboard');

export default function App() {
  const S = useAppState();
  const [view, setView] = useState<View>(home());
  const [run, setRun] = useState<Run | null>(null);
  const [toastText, setToastText] = useState('');
  const main = useRef<HTMLElement>(null);
  const toastTimer = useRef<number>(undefined);

  useEffect(() => { main.current?.scrollTo(0, 0); }, [view, run?.t0]);

  const toast = (t: string) => {
    setToastText(t);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastText(''), 2600);
  };
  const go = (v: View) => { setRun(null); setView(v); };
  const play = (r: Run) => { setRun(r); setView('run'); };

  /* ---------- session flow ---------- */
  const openItem = (): void => {
    const s = getState().session!;
    if (s.i >= s.items.length) { update(finishSession); return go('done'); }
    const it = s.items[s.i];
    if (it.k === 'concept') {
      if (!H[it.h]) { update(d => { d.session!.i++; }); return openItem(); }
      return go('concept');
    }
    const p = it.k === 'drill' ? it.p : PB[it.id];
    if (!p) { update(d => { d.session!.i++; }); return openItem(); }
    play(makeRun(p, 'session', it.k));
  };
  const startFree = (d: Domain, h: string | null = null, ex: string[] = []) => play(makeRun(pickFree(getState(), d, h, ex), 'free', 'free', h));
  const startToday = () => {
    const s = getState().session, t = today();
    if (s?.date === t && s.done) return startFree(weakest(getState()));
    if (s?.date !== t) update(buildSession);
    openItem();
  };
  const nextPlace = () => {
    const p = update(placementNext);
    if (p) play(makeRun(p, 'place', 'place')); else go('placeDone');
  };
  const startPlace = () => { update(d => { d.place = newPlacement(); }); nextPlace(); };
  const focusIdea = (id: string) => {
    const h = H[id];
    if (h) startFree(h.domains.find(d => Object.values(PB).some(p => p.domain === d && p.heuristic === id)) ?? h.domains[0], id);
  };

  /* ---------- problem actions ---------- */
  const answer = (r: Run, ok: boolean, given: number): Run => {
    const next = { ...r };
    if (next.first === null) {
      next.first = ok;
      next.sec = Math.round((Date.now() - r.t0) / 1000);
      const g = update(d => gradeFirst(d, next, ok, given));
      next.delta = g.delta;
      next.tag = g.tag;
    }
    next.err = ok ? null : r.p.errors.find(e => e.answer === given) ?? null;
    next.state = ok ? 'right' : r.mode === 'place' || r.kind === 'drill' ? 'shown' : 'wrong';
    return next;
  };
  const actions: RunActions = {
    guess: id => setRun(r => r && { ...r, guess: id }),
    hint: () => setRun(r => r && { ...r, hints: r.hints + 1 }),
    check: value => {
      if (!run) return null;
      const v = value.trim().replace(/[,\s]/g, '');
      if (!/^\d+$/.test(v)) return 'Enter a whole number.';
      setRun(answer(run, +v === run.p.answer, +v));
      return null;
    },
    idk: () => { if (run) setRun({ ...answer(run, false, -1), state: 'shown' }); },
    retry: () => setRun(r => r && { ...r, state: 'ask', err: null }),
    show: () => setRun(r => r && { ...r, state: 'shown' }),
    tag: (t: ErrorTag) => { if (!run) return; update(d => applyTag(d, run, t)); setRun({ ...run, tag: t }); },
    next: () => {
      if (!run) return;
      if (run.mode === 'session') {
        update(d => { const s = d.session!; s.res[s.i] = { k: run.kind as ItemKind, ok: run.first, h: run.hints, dl: run.delta, d: run.p.domain }; s.i++; });
        openItem();
      } else if (run.mode === 'place') { update(d => { d.place!.i++; }); nextPlace(); }
      else startFree(run.p.domain, run.focusH, run.p.id ? [run.p.id] : []);
    },
    quit: () => go(run?.mode === 'place' ? (getState().placed ? 'settings' : 'onboard') : 'today'),
  };
  const gotConcept = () => {
    update(d => { const s = d.session!, it = s.items[s.i]; if (it.k === 'concept') getH(d, it.h, s.cd).seen = true; s.res[s.i] = { k: 'concept' }; s.i++; });
    openItem();
  };

  /* ---------- render ---------- */
  let screen: React.ReactNode;
  switch (view) {
    case 'onboard': screen = <Onboard onLevel={(t: Tier) => { update(d => setLevel(d, t)); go('today'); }} onPlace={startPlace} />; break;
    case 'progress': screen = <Progress S={S} />; break;
    case 'settings': screen = <Settings S={S} onPlace={startPlace} onReset={() => go('onboard')} toast={toast} />; break;
    case 'run': screen = run ? <RunScreen key={run.t0} S={S} run={run} a={actions} /> : null; break;
    case 'concept': screen = S.session?.items[S.session.i]?.k === 'concept' ? <Concept S={S} onGot={gotConcept} onQuit={() => go('today')} /> : null; break;
    case 'done': screen = <Done S={S} onHome={() => go('today')} onMore={() => startFree(weakest(S))} />; break;
    case 'placeDone': screen = <PlaceDone S={S} onStart={() => go('today')} />; break;
    default: screen = null;
  }
  if (screen === null) screen = <Today S={S} onStart={startToday} onFree={d => startFree(d)} onFocus={focusIdea} />;
  const tabbed = view === 'today' || view === 'progress' || view === 'settings';

  return (
    <div id="shell">
      <header className="top">
        <span className="logo"><i aria-hidden="true"><Steps /></i>Kaizen Math</span>
      </header>
      <main ref={main}><Suspense fallback={<p className="mute center">Loading…</p>}>{screen}</Suspense></main>
      {tabbed && (
        <nav className="tabs">
          {TABS.map(([v, label, icon]) => (
            <button key={v} aria-current={view === v ? 'page' : undefined} onClick={() => go(v)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>{label}
            </button>
          ))}
        </nav>
      )}
      <div className={`toast${toastText ? ' on' : ''}`} role="status" aria-live="polite">{toastText}</div>
    </div>
  );
}
