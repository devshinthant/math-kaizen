import { effTier } from '../lib/engine.ts';
import { DOMAINS, DOMAIN_NAME, TIER_NAME, type Tier, type UserState } from '../lib/types.ts';
import { Mark } from '../components/ui.tsx';

const LEVELS: [Tier, string, string][] = [
  [1, 'Beginner', 'Fractions, primes, basic counting and angles.'],
  [2, 'Intermediate', 'Comfortable with school algebra; new to contest problems.'],
  [3, 'Advanced', 'You have solved AMC-style problems before.'],
];

export function Onboard({ onLevel, onPlace }: { onLevel: (t: Tier) => void; onPlace: () => void }) {
  return (
    <>
      <Mark />
      <h1>Where do you want to start?</h1>
      <p className="mute">Pick one level for all four areas, or take a short placement that sets each area separately. You can move any area up or down later.</p>
      <div className="lv">
        {LEVELS.map(([t, n, d]) => <button key={t} className="lvb" onClick={() => onLevel(t)}><b>{n}</b><span>{d}</span></button>)}
      </div>
      <button className="btn acc" onClick={onPlace}>Take the placement · 12 questions</button>
      <p className="mute small note">No hints, no timer. “I don’t know yet” is a fine answer.</p>
    </>
  );
}

export function PlaceDone({ S, onStart }: { S: UserState; onStart: () => void }) {
  return (
    <>
      <Mark />
      <h1>You’re placed</h1>
      <p className="mute">Each area starts at its own level. Ratings adjust as you train, so a rough placement corrects itself within days.</p>
      {DOMAINS.map(d => { const t = effTier(S, d); return <div className="set" key={d}><span>{DOMAIN_NAME[d]}</span><b>T{t} {TIER_NAME[t]}</b></div>; })}
      <div className="actions"><button className="btn acc" onClick={onStart}>Start training</button></div>
    </>
  );
}
