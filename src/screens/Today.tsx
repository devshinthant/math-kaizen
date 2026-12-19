import { H, HS, PB } from '../content/index.ts';
import { shownStreak } from '../lib/engine.ts';
import { today } from '../lib/dates.ts';
import { DOMAINS, DOMAIN_NAME, type Domain, type SessionItem, type UserState } from '../lib/types.ts';
import { DomainRows } from '../components/ui.tsx';
import { nextIdea } from './Learn.tsx';

export const ITEM_LABEL = { drill: 'Warm-up', review: 'Review', concept: 'New idea', core: 'Core problem', stretch: 'Stretch' } as const;
const PLACEHOLDER: SessionItem[] = [
  { k: 'drill', p: null! }, { k: 'drill', p: null! }, { k: 'drill', p: null! },
  { k: 'concept', h: '' }, { k: 'core', id: '' }, { k: 'stretch', id: '' },
];

function detail(it: SessionItem) {
  if (it.k === 'concept') return H[it.h]?.name ?? '';
  if (it.k === 'drill') return it.p ? DOMAIN_NAME[it.p.domain] : '';
  const p = PB[it.id];
  return p ? `${DOMAIN_NAME[p.domain]} · T${p.tier}` : '';
}

export function Today({ S, onStart, onFree, onFocus, onLesson }: {
  S: UserState; onStart: () => void; onFree: (d: Domain) => void; onFocus: (h: string) => void; onLesson: (h: string) => void;
}) {
  const next = nextIdea(S);
  const s = S.session?.date === today() ? S.session : null;
  const items = s ? s.items : PLACEHOLDER;
  const i = s ? (s.done ? items.length : s.i) : -1;
  const weak = HS.filter(h => S.h[h.id]?.weak);
  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <>
      <p className="date">{date}</p>
      <div className="streak"><b>{shownStreak(S)}</b><span>day streak<br /><span className="mute">best {S.streak.best}</span></span></div>
      <ol className="steps">
        {items.map((it, j) => (
          <li key={j} className={j < i ? 'on' : j === i ? 'now' : ''}>
            <span className="dot" /><span>{ITEM_LABEL[it.k]}</span><small>{detail(it)}</small>
          </li>
        ))}
      </ol>
      <button className={`btn ${s?.done ? 'sec' : 'acc'}`} onClick={onStart}>
        {!s ? 'Start today’s session' : s.done ? 'One more problem' : `Continue · ${i + 1} of ${items.length}`}
      </button>
      <p className="mute small note">
        {s?.done ? 'Today’s session is done. Extra problems still count toward your ratings.' : 'About 15 minutes: 3 warm-ups, 1 new idea, 1 core problem, 1 stretch.'}
      </p>
      {next && <>
        <h2>Learn something new</h2>
        <button className="next" onClick={() => onLesson(next.id)}>
          <small>Lesson · {next.domains.map(d => DOMAIN_NAME[d]).join(', ')}</small>
          <b>{next.name}</b>
        </button>
      </>}
      {weak.length > 0 && <>
        <h2>Needs work</h2>
        <div className="chips">{weak.map(h => <button key={h.id} className="chip tool" onClick={() => onFocus(h.id)}>{h.name}</button>)}</div>
      </>}
      <h2>Your level</h2>
      <DomainRows S={S} />
      <h2>Free practice</h2>
      <div className="grid2">{DOMAINS.map(d => <button key={d} className="btn sec" onClick={() => onFree(d)}>{DOMAIN_NAME[d]}</button>)}</div>
    </>
  );
}
