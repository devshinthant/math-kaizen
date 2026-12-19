import { useState } from 'react';
import { H, HS, P, PB } from '../content/index.ts';
import { effTier } from '../lib/engine.ts';
import { DOMAINS, DOMAIN_NAME, ERROR_NAME, TIER_NAME, type Problem, type UserState } from '../lib/types.ts';
import { Figure } from '../components/Figure.tsx';
import { Tex } from '../components/Tex.tsx';
import { Segments, TopBar } from '../components/ui.tsx';

const status = (S: UserState, id: string) =>
  S.h[id]?.weak ? <span className="pill bad">Needs work</span>
  : S.h[id]?.seen ? <span className="pill">Learned</span>
  : <span className="pill due">New</span>;

/** The next idea worth learning: the first unseen one at or below your highest level. */
export function nextIdea(S: UserState) {
  const top = Math.max(...DOMAINS.map(d => effTier(S, d)));
  return HS.find(h => !S.h[h.id]?.seen && h.minTier <= top) ?? HS.find(h => !S.h[h.id]?.seen) ?? null;
}

export function Learn({ S, onLesson }: { S: UserState; onLesson: (id: string) => void }) {
  const next = nextIdea(S);
  const learned = HS.filter(h => S.h[h.id]?.seen).length;
  return (
    <>
      <h1>Learn</h1>
      <p className="mute">Each idea is a short lesson: the intuition, a worked example you reveal step by step, then practice. {learned} of {HS.length} learned.</p>
      {next && (
        <button className="next" onClick={() => onLesson(next.id)}>
          <small>Up next · {next.domains.map(d => DOMAIN_NAME[d]).join(', ')}</small>
          <b>{next.name}</b>
          <span><Tex>{next.summary}</Tex></span>
        </button>
      )}
      {DOMAINS.map(d => (
        <section key={d}>
          <h2>{DOMAIN_NAME[d]}</h2>
          <ul className="hl">
            {HS.filter(h => h.domains[0] === d).map(h => (
              <li key={h.id}>
                <button className="row" onClick={() => onLesson(h.id)}>
                  <div>{h.name}<small>T{h.minTier} {TIER_NAME[h.minTier]}</small></div>
                  {status(S, h.id)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export function ProblemRows({ S, list, onOpen, onTry }: { S: UserState; list: Problem[]; onOpen: (id: string) => void; onTry: (id: string) => void }) {
  return (
    <ul className="hl">
      {list.map(p => {
        const done = !!S.solved[p.id!], tried = !!S.seen[p.id!];
        return (
          <li key={p.id}>
            <button className="row" onClick={() => (tried ? onOpen : onTry)(p.id!)}>
              <div><span className="clamp"><Tex>{p.statement}</Tex></span><small>{DOMAIN_NAME[p.domain]} · T{p.tier}</small></div>
              <span className={`pill${tried ? '' : ' due'}`}>{done ? 'Solved · see solution' : tried ? 'See solution' : 'Try it'}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** One quick question right after the worked example: watch, then try one yourself. Doesn't affect ratings. */
function YourTurn({ check }: { check: { q: string; answer: number; why: string } }) {
  const [value, setValue] = useState('');
  const [state, setState] = useState<'ask' | 'wrong' | 'right' | 'shown'>('ask');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = value.trim().replace(/[,\s]/g, '');
    if (!/^\d+$/.test(v)) return;
    setState(+v === check.answer ? 'right' : 'wrong');
  };
  return (
    <>
      <h2>Your turn</h2>
      <div className="card">
        <div className="q"><Tex>{check.q}</Tex></div>
        {(state === 'ask' || state === 'wrong') && (
          <form className="ans" autoComplete="off" onSubmit={submit}>
            <input inputMode="numeric" enterKeyHint="done" placeholder="Your answer" aria-label="Your answer"
              value={value} onChange={e => { setValue(e.target.value); if (state === 'wrong') setState('ask'); }} />
            <button className="btn">Check</button>
          </form>
        )}
        {state === 'wrong' && <p className="msg">Not yet. Look at the worked example again, then try once more.</p>}
        {(state === 'ask' || state === 'wrong') && <button className="link" onClick={() => setState('shown')}>Show the answer</button>}
      </div>
      {(state === 'right' || state === 'shown') && (
        <section className={`fb ${state === 'right' ? 'ok' : 'bad'}`}>
          <h3>{state === 'right' ? 'Correct' : `The answer is ${check.answer}`}</h3>
          <p><Tex>{check.why}</Tex></p>
        </section>
      )}
    </>
  );
}

export interface LessonProps {
  S: UserState;
  id: string;
  /** In today's session: show progress and continue to the core problem instead of listing problems. */
  session?: { onGot: () => void };
  /** Opened from a problem: the main button goes back to it. */
  fromRun?: boolean;
  onBack: () => void;
  onPractice: (id: string) => void;
  onOpen: (problemId: string) => void;
  onTry: (problemId: string) => void;
}

export function Lesson({ S, id, session, fromRun, onBack, onPractice, onOpen, onTry }: LessonProps) {
  const h = H[id];
  const [shown, setShown] = useState(1);
  if (!h) return null;
  const ex = h.example, all = shown >= ex.steps.length;
  const s = session ? S.session : null;
  const related = P.filter(p => p.heuristic === id || p.secondary.includes(id)).sort((a, b) => a.rating - b.rating);
  return (
    <>
      <TopBar label={session ? (S.h[id]?.seen ? 'Revisit an idea' : 'New idea') : 'Lesson'} onQuit={onBack} back={!session} />
      {s && <Segments n={s.items.length} i={s.i} />}
      <article className="concept">
        <div className="meta">{h.domains.map(d => DOMAIN_NAME[d]).join(' · ')} · from T{h.minTier}</div>
        <h1>{h.name}</h1>
        <p className="lead"><Tex>{h.summary}</Tex></p>
        {h.explanation.map((x, i) => <p key={i}><Tex>{x}</Tex></p>)}
        <Figure id={h.fig} />

        <h2>Worked example</h2>
        <div className="card">
          <div className="q"><Tex>{ex.q}</Tex></div>
          <Figure id={ex.fig} />
        </div>
        <ol className="wsteps">
          {ex.steps.slice(0, shown).map((v, i) => <li key={i}><Tex>{v}</Tex></li>)}
        </ol>
        {!all && <>
          <p className="mute small">Before you reveal the next step, try to guess it.</p>
          <div className="actions">
            <button className="btn sec" onClick={() => setShown(shown + 1)}>Next step · {shown + 1} of {ex.steps.length}</button>
            <button className="btn sec" onClick={() => setShown(ex.steps.length)}>Show all</button>
          </div>
        </>}

        {all && <>
          <YourTurn key={id} check={h.check} />
          <h2>Watch out</h2>
          <p className="warnbox"><Tex>{h.pitfall}</Tex></p>
          <h2>When to reach for it</h2>
          <ul>{h.cues.map((c, i) => <li key={i}><Tex>{c}</Tex></li>)}</ul>
        </>}
      </article>

      {all && (session
        ? <button className="btn acc" onClick={session.onGot}>Got it, try a problem</button>
        : fromRun
          ? <button className="btn acc" onClick={onBack}>Back to the problem</button>
          : <button className="btn acc" onClick={() => onPractice(id)}>Practice this idea</button>)}

      {!session && !fromRun && related.length > 0 && <>
        <h2>Problems that use it</h2>
        <ProblemRows S={S} list={related} onOpen={onOpen} onTry={onTry} />
      </>}
    </>
  );
}

/** Full worked solution for a bank problem you have already met. */
export function Solution({ id, onBack, onLesson, onPractice }: {
  id: string; onBack: () => void; onLesson: (id: string) => void; onPractice: (id: string) => void;
}) {
  const p = PB[id];
  if (!p) return null;
  const ideas = [p.heuristic, ...p.secondary].filter(x => H[x]);
  return (
    <>
      <TopBar label="Solution" onQuit={onBack} back />
      <article className="card">
        <div className="meta">{DOMAIN_NAME[p.domain]} · T{p.tier} {TIER_NAME[p.tier]}</div>
        <div className="q"><Tex>{p.statement}</Tex></div>
        <Figure id={p.fig} />
      </article>
      <section className="fb ok">
        <h3>The answer is {p.answer}</h3>
        <div className="sol">
          <ol>{p.steps.map((s, i) => <li key={i}><Tex>{s}</Tex></li>)}</ol>
          <Figure id={p.solFig} />
          {p.insight && <p className="ins"><Tex>{p.insight}</Tex></p>}
        </div>
      </section>
      <h2>Hints, in order</h2>
      <ol className="hints">{p.hints.map((x, i) => <li key={i}><Tex>{x}</Tex></li>)}</ol>
      {p.errors.length > 0 && <>
        <h2>Common mistakes</h2>
        <ul className="hl">
          {p.errors.map(e => <li key={e.answer}><div><b>{e.answer}</b> · {ERROR_NAME[e.tag]}<small><Tex>{e.explanation}</Tex></small></div></li>)}
        </ul>
      </>}
      <h2>Ideas used</h2>
      <div className="chips">{ideas.map(x => <button key={x} className="chip tool" onClick={() => onLesson(x)}>{H[x].name}</button>)}</div>
      <div className="actions"><button className="btn" onClick={() => onPractice(p.heuristic)}>Try a similar problem</button></div>
    </>
  );
}
