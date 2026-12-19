import { Suspense, useEffect, useRef, useState } from 'react';
import { H, PB } from './content/index.ts';
import { today } from './lib/dates.ts';
import {
  applyTag, buildSession, finishSession, refreshDrills, DRILL_VERSION, getH, gradeFirst, makeRun, newPlacement, pickFree, placementNext, setLevel, weakest,
} from './lib/engine.ts';
import { getState, update, useAppState } from './lib/store.ts';
import type { Domain, ErrorTag, ItemKind, Run, Tier } from './lib/types.ts';
import { Steps } from './components/ui.tsx';
import { Onboard, PlaceDone } from './screens/Onboarding.tsx';
import { Progress } from './screens/Progress.tsx';
import { Learn, Lesson, Solution } from './screens/Learn.tsx';
import { Done, RunScreen, type RunActions } from './screens/Session.tsx';
import { Settings } from './screens/Settings.tsx';
import { Today } from './screens/Today.tsx';

type View = 'onboard' | 'today' | 'learn' | 'progress' | 'settings' | 'run' | 'concept' | 'done' | 'placeDone';
/** Lessons and solutions open on top of any screen; leaving one returns to what was there. */
type Page = { k: 'lesson' | 'sol'; id: string };
const TABS: [View, string, React.ReactNode][] = [
  ['today', 'Today', <><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></>],
  ['learn', 'Learn', <><path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z" /><path d="M12 6v13.5" /></>],
  ['progress', 'Progress', <path d="M5 20V12M12 20V5M19 20v-5" />],
  ['settings', 'Settings', <><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>],
];
const home = (): View => (getState().placed ? 'today' : 'onboard');

export default function App() {
  const S = useAppState();
  const [view, setView] = useState<View>(home());
  const [run, setRun] = useState<Run | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [toastText, setToastText] = useState('');
  const main = useRef<HTMLElement>(null);
  const toastTimer = useRef<number>(undefined);

  useEffect(() => { main.current?.scrollTo(0, 0); }, [view, run?.t0, pages]);

  const toast = (t: string) => {
    setToastText(t);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastText(''), 2600);
  };
  const go = (v: View) => { setRun(null); setPages([]); setView(v); };
  const play = (r: Run) => { setPages([]); setRun(r); setView('run'); };
  const push = (pg: Page) => setPages(ps => [...ps, pg]);
  const back = () => setPages(ps => ps.slice(0, -1));
  const openLesson = (id: string) => {
    update(d => { const h = H[id]; if (h) getH(d, id, h.domains[0]).seen = true; });
    push({ k: 'lesson', id });
  };

  /* ---------- session flow ---------- */
  const openItem = (): void => {
    if (getState().session?.dv !== DRILL_VERSION) update(refreshDrills);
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
    learn: openLesson,
  };
  const tryProblem = (id: string) => { const p = PB[id]; if (p) play(makeRun(p, 'free', 'free', p.heuristic)); };
  const gotConcept = () => {
    update(d => { const s = d.session!, it = s.items[s.i]; if (it.k === 'concept') getH(d, it.h, s.cd).seen = true; s.res[s.i] = { k: 'concept' }; s.i++; });
    openItem();
  };

  /* ---------- render ---------- */
  let screen: React.ReactNode;
  switch (view) {
    case 'onboard': screen = <Onboard onLevel={(t: Tier) => { update(d => setLevel(d, t)); go('today'); }} onPlace={startPlace} />; break;
    case 'learn': screen = <Learn S={S} onLesson={openLesson} />; break;
    case 'progress': screen = <Progress S={S} onOpen={id => push({ k: 'sol', id })} onLesson={openLesson} />; break;
    case 'settings': screen = <Settings S={S} onPlace={startPlace} onReset={() => go('onboard')} toast={toast} />; break;
    case 'run': screen = run ? <RunScreen key={run.t0} S={S} run={run} a={actions} /> : null; break;
    case 'concept': {
      const it = S.session?.items[S.session.i];
      screen = it?.k === 'concept'
        ? <Lesson key={it.h} S={S} id={it.h} session={{ onGot: gotConcept }} onBack={() => go('today')} onPractice={focusIdea} onOpen={() => {}} onTry={() => {}} />
        : null;
      break;
    }
    case 'done': screen = <Done S={S} onHome={() => go('today')} onMore={() => startFree(weakest(S))} />; break;
    case 'placeDone': screen = <PlaceDone S={S} onStart={() => go('today')} />; break;
    default: screen = null;
  }
  if (screen === null) screen = <Today S={S} onStart={startToday} onFree={d => startFree(d)} onFocus={openLesson} onLesson={openLesson} />;
  const page = pages.at(-1);
  if (page?.k === 'lesson') {
    screen = <Lesson key={page.id} S={S} id={page.id} fromRun={view === 'run' && !!run} onBack={back} onPractice={focusIdea}
      onOpen={id => push({ k: 'sol', id })} onTry={tryProblem} />;
  } else if (page?.k === 'sol') {
    screen = <Solution key={page.id} id={page.id} onBack={back} onLesson={openLesson} onPractice={focusIdea} />;
  }
  const tabbed = !page && (view === 'today' || view === 'learn' || view === 'progress' || view === 'settings');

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
