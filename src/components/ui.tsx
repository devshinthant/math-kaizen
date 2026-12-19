import { effTier } from '../lib/engine.ts';
import { DOMAINS, DOMAIN_NAME, TIER_NAME, type UserState } from '../lib/types.ts';

export function DomainRows({ S }: { S: UserState }) {
  return DOMAINS.map(d => {
    const D = S.dom[d], r = Math.round(D.r), t = effTier(S, d);
    const w = Math.max(3, Math.min(100, (r - 700) / 9));   // 700 → 1600 maps to 0 → 100%
    return (
      <div className="dm" key={d}>
        <span>{DOMAIN_NAME[d]}</span>
        <span className="mute">T{t} {TIER_NAME[t]}{D.ov ? ' (fixed)' : ''} · <b>{r}</b></span>
        <div className="meter"><i style={{ width: `${w}%` }} /></div>
      </div>
    );
  });
}

export function Segments({ n, i }: { n: number; i: number }) {
  return <div className="seg">{Array.from({ length: n }, (_, j) => <i key={j} className={j < i ? 'on' : j === i ? 'now' : ''} />)}</div>;
}

export function TopBar({ label, onQuit, right, back }: { label: string; onQuit: () => void; right?: React.ReactNode; back?: boolean }) {
  return (
    <div className="bar">
      <button className="x" onClick={onQuit} aria-label={back ? 'Back' : 'Leave'}>{back ? '‹' : '×'}</button>
      <span className="lab">{label}</span>
      {right}
    </div>
  );
}

export const Mark = () => <div className="mark" aria-hidden="true"><Steps /></div>;
export const Steps = () => (
  <svg viewBox="0 0 512 512" width="60%" height="60%"><g fill="currentColor">
    <rect x="72" y="300" width="88" height="140" rx="18" /><rect x="212" y="200" width="88" height="240" rx="18" /><rect x="352" y="72" width="88" height="368" rx="18" />
  </g></svg>
);
