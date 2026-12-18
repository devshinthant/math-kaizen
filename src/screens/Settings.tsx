import { useState } from 'react';
import { HS, P } from '../content/index.ts';
import { freshState, tierOf } from '../lib/engine.ts';
import { isValidState, replaceState, update } from '../lib/store.ts';
import { DOMAINS, DOMAIN_NAME, TIER_NAME, type Tier, type UserState } from '../lib/types.ts';

export function Settings({ S, onPlace, onReset, toast }: { S: UserState; onPlace: () => void; onReset: () => void; toast: (t: string) => void }) {
  const [backup, setBackup] = useState('');
  const [armed, setArmed] = useState(false);

  const copy = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(S)); toast('Backup copied'); }
    catch { setBackup(JSON.stringify(S)); toast('Copy blocked: the backup is in the box below'); }
  };
  const restore = () => {
    try {
      const o: unknown = JSON.parse(backup.trim());
      if (!isValidState(o)) throw new Error();
      replaceState(o); setBackup(''); toast('Progress restored');
    } catch { toast('That isn’t a Kaizen Math backup'); }
  };
  const reset = () => {
    if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 4000); return; }
    replaceState(freshState()); setArmed(false); onReset(); toast('Progress erased');
  };

  return (
    <>
      <h1>Settings</h1>
      <h2>Level per area</h2>
      {DOMAINS.map(d => (
        <div className="set" key={d}>
          <label htmlFor={`lv-${d}`}>{DOMAIN_NAME[d]}</label>
          <select id={`lv-${d}`} value={S.dom[d].ov} onChange={e => { const v = +e.target.value as Tier | 0; update(x => { x.dom[d].ov = v; }); }}>
            <option value={0}>Auto (T{tierOf(S.dom[d].r)})</option>
            {([1, 2, 3, 4] as Tier[]).map(t => <option key={t} value={t}>T{t} {TIER_NAME[t]}</option>)}
          </select>
        </div>
      ))}
      <p className="mute small note">Auto follows your rating. Fix a level to drop down for foundations or jump ahead.</p>

      <h2>Placement</h2>
      <button className="btn sec" onClick={onPlace}>Retake the placement</button>

      <h2>Backup</h2>
      <p className="mute small">Progress is saved on this device. Copy a backup now and then, or before switching phones.</p>
      <button className="btn sec" onClick={copy}>Copy backup</button>
      <label htmlFor="bk" className="mute small" style={{ display: 'block', marginTop: 12 }}>Restore: paste a backup here</label>
      <textarea id="bk" spellCheck={false} value={backup} onChange={e => setBackup(e.target.value)} />
      <button className="btn sec" onClick={restore} disabled={!backup.trim()}>Restore backup</button>

      <h2>Reset</h2>
      <button className="btn warn" onClick={reset}>{armed ? 'Tap again to erase everything' : 'Reset all progress'}</button>

      <p className="mute small note">Bank: {P.length} problems from T1 to T4, {HS.length} ideas, plus endless generated warm-ups. Proof-based tiers are not included yet.</p>
    </>
  );
}
