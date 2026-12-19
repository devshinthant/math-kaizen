import { HS, P, PB } from '../content/index.ts';
import { shortDate, today } from '../lib/dates.ts';
import type { UserState } from '../lib/types.ts';
import { DomainRows } from '../components/ui.tsx';
import { ProblemRows } from './Learn.tsx';

export function Progress({ S, onOpen, onLesson }: { S: UserState; onOpen: (id: string) => void; onLesson: (id: string) => void }) {
  const L = S.log.filter(l => l.k !== 'drill' && l.k !== 'place');
  const ok = L.filter(l => l.ok).length;
  const solved = Object.keys(S.solved).filter(id => PB[id]).length;
  const avg = S.drills.ok ? Math.round(S.drills.sec / S.drills.ok) : 0;
  const met = HS.filter(h => S.h[h.id]);
  const t = today();
  const recent = [...new Set([...S.log].reverse().map(l => l.id).filter((id): id is string => !!id && !!PB[id]))].slice(0, 8).map(id => PB[id]);
  const stats: [string | number, string][] = [
    [`${solved}/${P.length}`, 'bank problems solved'],
    [L.length ? `${Math.round((ok / L.length) * 100)}%` : '–', 'right first try'],
    [S.drills.n, 'warm-ups done'],
    [avg ? `${avg}s` : '–', 'average warm-up'],
    [S.streak.best, 'best streak'],
  ];
  return (
    <>
      <h1>Progress</h1>
      <div className="stats">{stats.map(([b, s]) => <div key={s}><b>{b}</b><span>{s}</span></div>)}</div>
      <h2>Areas</h2>
      <DomainRows S={S} />
      {recent.length > 0 && <>
        <h2>Recent problems</h2>
        <ProblemRows S={S} list={recent} onOpen={onOpen} onTry={onOpen} />
      </>}
      <h2>Ideas</h2>
      {met.length ? (
        <ul className="hl">
          {met.map(h => {
            const x = S.h[h.id];
            const pill = x.weak ? <span className="pill bad">Needs work</span>
              : x.due && x.due <= t ? <span className="pill due">Due</span>
              : x.due ? <span className="pill">Review {shortDate(x.due)}</span>
              : <span className="pill">Seen</span>;
            return (
              <li key={h.id}>
                <button className="row" onClick={() => onLesson(h.id)}>
                  <div>{h.name}<small>Rating {Math.round(x.r)} · tool spotted {x.gr} of {x.g}</small></div>
                  {pill}
                </button>
              </li>
            );
          })}
        </ul>
      ) : <p className="mute">Ideas show up here once you meet them in a session.</p>}
      <p className="mute small note">{HS.length - met.length} of {HS.length} ideas not met yet.</p>
    </>
  );
}
