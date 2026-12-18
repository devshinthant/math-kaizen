import { useEffect, useRef, useState } from 'react';
import { H } from '../content/index.ts';
import { hintLabels, PLACEMENT_ITEMS, shownStreak } from '../lib/engine.ts';
import { DOMAIN_NAME, ERROR_NAME, TIER_NAME, type Domain, type ErrorTag, type Run, type UserState } from '../lib/types.ts';
import { Tex } from '../components/Tex.tsx';
import { Mark, Segments, TopBar } from '../components/ui.tsx';
import { ITEM_LABEL } from './Today.tsx';

export interface RunActions {
  guess: (id: string) => void;
  hint: () => void;
  check: (value: string) => string | null;
  idk: () => void;
  retry: () => void;
  show: () => void;
  tag: (t: ErrorTag) => void;
  next: () => void;
  quit: () => void;
}

function Timer({ t0 }: { t0: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  return <span className="tm">{Math.round((now - t0) / 1000)}s</span>;
}

export function RunScreen({ S, run, a }: { S: UserState; run: Run; a: RunActions }) {
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const fb = useRef<HTMLElement>(null);
  const p = run.p, asking = run.state === 'ask';

  useEffect(() => { if (!asking) fb.current?.scrollIntoView({ block: 'nearest' }); }, [asking, run.state]);
  useEffect(() => { if (asking && (!run.needGuess || run.guess)) { setValue(''); setMsg(''); } }, [asking, run.guess, run.needGuess]);

  const label = run.mode === 'session' ? ITEM_LABEL[run.kind as keyof typeof ITEM_LABEL]
    : run.mode === 'place' ? `Placement · ${(S.place?.i ?? 0) + 1} of ${PLACEMENT_ITEMS}` : `Practice · ${DOMAIN_NAME[p.domain]}`;
  const seg = run.mode === 'session' && S.session ? <Segments n={S.session.items.length} i={S.session.i} />
    : run.mode === 'place' && S.place ? <Segments n={PLACEMENT_ITEMS} i={S.place.i} /> : null;
  const labels = hintLabels(p.hints.length);

  return (
    <>
      <TopBar label={label} onQuit={a.quit} right={run.kind === 'drill' && asking ? <Timer t0={run.t0} /> : null} />
      {seg}
      <article className="card">
        <div className="meta">{DOMAIN_NAME[p.domain]} · T{p.tier} {TIER_NAME[p.tier]}{p.rating && run.mode !== 'place' ? ` · ${p.rating}` : ''}</div>
        <div className="q"><Tex>{p.statement}</Tex></div>
      </article>

      {run.hints > 0 && (
        <ol className="hints">
          {p.hints.slice(0, run.hints).map((h, j) => <li key={j}><b>{labels[j]}</b><Tex>{h}</Tex></li>)}
        </ol>
      )}

      {asking && run.needGuess && !run.guess && (
        <div className="ask">
          <h2>Which tool would you try first?</h2>
          <div className="chips">
            {run.opts.map(id => <button key={id} className="chip" onClick={() => a.guess(id)}>{H[id].name}</button>)}
            <button className="chip ghost" onClick={() => a.guess('unsure')}>Not sure</button>
          </div>
        </div>
      )}

      {asking && (!run.needGuess || run.guess) && <>
        <form className="ans" autoComplete="off" onSubmit={e => { e.preventDefault(); setMsg(a.check(value) ?? ''); }}>
          <input ref={input} id="ans" inputMode="numeric" enterKeyHint="done" placeholder="Your answer" aria-label="Your answer"
            value={value} onChange={e => setValue(e.target.value)} autoFocus={!!run.guess} />
          <button className="btn">Check</button>
        </form>
        <p className="msg" role="status">{msg}</p>
        {run.mode === 'place'
          ? <button className="btn sec" onClick={a.idk}>I don’t know yet</button>
          : run.hints < p.hints.length && <button className="btn sec" onClick={a.hint}>{run.kind === 'drill' ? 'Show method' : `Hint ${run.hints + 1} of ${p.hints.length}`}</button>}
      </>}

      {!asking && <Feedback S={S} run={run} a={a} innerRef={fb} />}
    </>
  );
}

function Feedback({ S, run, a, innerRef }: { S: UserState; run: Run; a: RunActions; innerRef: React.Ref<HTMLElement> }) {
  const p = run.p, ok = run.state === 'right', wrong = run.state === 'wrong';
  const guessed = run.guess && run.guess !== 'unsure';
  const last = run.mode === 'session' && !!S.session && S.session.i + 1 >= S.session.items.length;
  return (
    <section ref={innerRef} className={`fb ${ok ? 'ok' : 'bad'}`}>
      {ok ? <h3>Correct{run.first === false ? ' on a retry' : ''}{run.kind === 'drill' && run.first ? ` · ${run.sec}s` : ''}</h3>
        : wrong ? <><h3>Not quite</h3><p>{run.err ? <Tex>{run.err.explanation}</Tex> : 'Check your working, take a hint, or see the solution.'}</p></>
        : <><h3>The answer is {p.answer}</h3>{run.err && <p><Tex>{run.err.explanation}</Tex></p>}</>}

      {!wrong && guessed && (run.guess === p.heuristic
        ? <p className="mute">You picked the right tool: {H[p.heuristic]?.name}.</p>
        : <p className="mute">Key tool: <b>{H[p.heuristic]?.name}</b>. You picked {H[run.guess!]?.name}.</p>)}
      {!wrong && run.delta !== 0 && <p className="mute">{DOMAIN_NAME[p.domain]} rating {run.delta > 0 ? '+' : ''}{run.delta}</p>}

      {!wrong && (
        <div className="sol">
          <ol>{p.steps.map((s, i) => <li key={i}><Tex>{s}</Tex></li>)}</ol>
          {p.insight && <p className="ins"><Tex>{p.insight}</Tex></p>}
        </div>
      )}

      {run.state === 'shown' && run.first === false && run.mode !== 'place' && run.kind !== 'drill' && (run.tag
        ? <p className="mute">Noted: {ERROR_NAME[run.tag]}. This one comes back for review tomorrow.</p>
        : <>
          <h2>What went wrong?</h2>
          <div className="chips">{(Object.keys(ERROR_NAME) as ErrorTag[]).map(t => <button key={t} className="chip" onClick={() => a.tag(t)}>{ERROR_NAME[t]}</button>)}</div>
        </>)}

      <div className="actions">
        {wrong ? <>
          <button className="btn sec" onClick={a.retry}>Try again</button>
          <button className="btn sec" onClick={a.show}>Show solution</button>
        </> : <button className="btn" onClick={a.next}>{last ? 'Finish session' : run.mode === 'free' ? 'Next problem' : 'Next'}</button>}
      </div>
    </section>
  );
}

export function Concept({ S, onGot, onQuit }: { S: UserState; onGot: () => void; onQuit: () => void }) {
  const s = S.session!, it = s.items[s.i];
  if (it.k !== 'concept') return null;
  const h = H[it.h];
  return (
    <>
      <TopBar label={S.h[it.h]?.seen ? 'Revisit an idea' : 'New idea'} onQuit={onQuit} />
      <Segments n={s.items.length} i={s.i} />
      <article className="concept">
        <div className="meta">{h.domains.map(d => DOMAIN_NAME[d]).join(' · ')}</div>
        <h1>{h.name}</h1>
        <p className="lead"><Tex>{h.summary}</Tex></p>
        <p><Tex>{h.explanation}</Tex></p>
        <h2>Ask yourself</h2>
        <ul>{h.cues.map((c, i) => <li key={i}><Tex>{c}</Tex></li>)}</ul>
      </article>
      <button className="btn" onClick={onGot}>Got it, try a problem</button>
    </>
  );
}

export function Done({ S, onHome, onMore }: { S: UserState; onHome: () => void; onMore: () => void }) {
  const res = (S.session?.res ?? []).filter(r => r && r.k !== 'concept');
  const ok = res.filter(r => r!.ok).length;
  const hints = res.reduce((n, r) => n + (r!.h ?? 0), 0);
  const deltas: Partial<Record<Domain, number>> = {};
  for (const r of res) if (r!.d && r!.dl) deltas[r!.d] = (deltas[r!.d] ?? 0) + r!.dl;
  const streak = shownStreak(S);
  return (
    <>
      <Mark />
      <h1>Session done</h1>
      <p className="mute">{streak} day streak. Come back tomorrow for the next step.</p>
      <div className="stats">
        <div><b>{ok}/{res.length}</b><span>right first try</span></div>
        <div><b>{hints}</b><span>hints used</span></div>
        <div><b>{streak}</b><span>day streak</span></div>
      </div>
      {Object.keys(deltas).length > 0 && <>
        <h2>Rating change</h2>
        {(Object.entries(deltas) as [Domain, number][]).map(([d, v]) => <div className="set" key={d}><span>{DOMAIN_NAME[d]}</span><b>{v > 0 ? '+' : ''}{v}</b></div>)}
      </>}
      <div className="actions">
        <button className="btn" onClick={onHome}>Back to today</button>
        <button className="btn sec" onClick={onMore}>One more problem</button>
      </div>
    </>
  );
}
