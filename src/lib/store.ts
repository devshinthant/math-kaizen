// One external store for all progress, saved to localStorage on every change (the PWA's own storage).
import { useSyncExternalStore } from 'react';
import { freshState } from './engine.ts';
import { DOMAINS, type UserState } from './types.ts';

const KEY = 'kaizen-math-v1';

export function isValidState(o: unknown): o is UserState {
  const s = o as UserState;
  return !!s && s.v === 1 && DOMAINS.every(d => typeof s.dom?.[d]?.r === 'number');
}
function loadLocal(): UserState | null {
  try { const o = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return isValidState(o) ? { ...freshState(), ...o } : null; } catch { return null; }
}
function saveLocal(s: UserState) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }

let state: UserState = loadLocal() ?? freshState();
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export const getState = () => state;
export const useAppState = () => useSyncExternalStore(subscribe, getState);

function commit(next: UserState) { state = next; saveLocal(next); emit(); }

/** Mutate a copy of the state; returns whatever fn returns. */
export function update<T>(fn: (d: UserState) => T): T {
  const next = structuredClone(state);
  const out = fn(next);
  next.updatedAt = Date.now();
  commit(next);
  return out;
}
export function replaceState(next: UserState) { commit({ ...freshState(), ...next, updatedAt: Date.now() }); }

// Ask the browser not to evict our storage (installed PWAs usually get this automatically).
try { void navigator.storage?.persist?.(); } catch { /* not supported */ }
