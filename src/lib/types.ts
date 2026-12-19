export type Domain = 'NT' | 'COMB' | 'ALG' | 'GEOM';
export type Tier = 1 | 2 | 3 | 4;
export type ErrorTag = 'wrong-tool' | 'slip' | 'missed-case' | 'off-by-one' | 'no-idea' | 'misread';

export const DOMAINS: Domain[] = ['NT', 'COMB', 'ALG', 'GEOM'];
export const DOMAIN_NAME: Record<Domain, string> = { NT: 'Number theory', COMB: 'Combinatorics', ALG: 'Algebra', GEOM: 'Geometry' };
export const TIER_NAME: Record<Tier, string> = { 1: 'Foundations', 2: 'High-school core', 3: 'AMC-style', 4: 'AIME-style' };
export const TIER_RATING: Record<Tier, number> = { 1: 800, 2: 1000, 3: 1200, 4: 1400 };
export const ERROR_NAME: Record<ErrorTag, string> = {
  'wrong-tool': 'Wrong tool', slip: 'Arithmetic slip', 'missed-case': 'Missed a case',
  'off-by-one': 'Off by one', 'no-idea': 'No idea where to start', misread: 'Misread the question',
};

/** A reusable problem-solving idea ("tool"), taught as a short lesson with a worked example. */
export interface Heuristic {
  id: string;
  name: string;
  domains: Domain[];
  minTier: Tier;
  summary: string;
  explanation: string[];    // paragraphs
  fig?: string;             // figure id shown with the explanation
  example: { q: string; fig?: string; steps: string[] };
  check: { q: string; answer: number; why: string };   // 'your turn' question after the example
  pitfall: string;
  cues: string[];
}

export interface CommonError { answer: number; tag: ErrorTag; explanation: string }

/** Bank problems have an id and a rating; generated warm-up drills have id null. */
export interface Problem {
  id: string | null;
  domain: Domain;
  tier: Tier;
  rating: number;
  heuristic: string;
  secondary: string[];
  statement: string;
  answer: number;
  hints: string[];   // ordered: nudge → tool → (direction) → key step
  steps: string[];
  insight: string;
  errors: CommonError[];
  fig?: string;      // figure shown with the question
  solFig?: string;   // figure shown with the solution
  figSrc?: string;   // generated drills: an inline figure script instead of an id
}

export interface RatingState { r: number; n: number }
export interface DomainState extends RatingState { ov: Tier | 0 }   // ov: manual tier override, 0 = auto
export interface HeuristicState extends RatingState {
  box: number; due: string; seen: boolean; weak: boolean;
  g: number; gr: number;                      // tool guesses made / guessed right
  err: Partial<Record<ErrorTag, number>>;
}
export interface ReviewCard { box: number; due: string }

export type ItemKind = 'drill' | 'review' | 'concept' | 'core' | 'stretch';
export type SessionItem =
  | { k: 'drill'; p: Problem }
  | { k: 'review' | 'core' | 'stretch'; id: string }
  | { k: 'concept'; h: string };
export interface ItemResult { k: ItemKind; ok?: boolean | null; h?: number; dl?: number; d?: Domain }
/** dv: drill format version; sessions saved before drills had diagrams have none. */
export interface Session { date: string; items: SessionItem[]; i: number; res: (ItemResult | null)[]; cd: Domain; done: boolean; dv?: number }

export interface Placement { i: number; tier: Record<Domain, Tier>; best: Partial<Record<Domain, Tier>>; used: string[]; done?: boolean }

export interface LogEntry { id?: string; d: Domain; k: string; ok: boolean; hn?: number; s: number; g?: string; e?: string; t: number }

export interface UserState {
  v: 1;
  updatedAt: number;
  placed: boolean;
  dom: Record<Domain, DomainState>;
  h: Record<string, HeuristicState>;
  rev: Record<string, ReviewCard>;
  solved: Record<string, 1>;
  seen: Record<string, 1>;
  log: LogEntry[];
  streak: { cur: number; best: number; last: string };
  session: Session | null;
  lastCoreD: Domain | '';
  drills: { n: number; ok: number; sec: number };
  place: Placement | null;
}

export type RunMode = 'session' | 'free' | 'place';
export type RunKind = Exclude<ItemKind, 'concept'> | 'free' | 'place';
export interface Run {
  mode: RunMode;
  kind: RunKind;
  p: Problem;
  hints: number;
  guess: string | null;     // heuristic id, 'unsure', or null (not asked yet)
  needGuess: boolean;
  opts: string[];
  t0: number;
  first: boolean | null;    // result of the first check; only this one counts for ratings
  sec: number;
  state: 'ask' | 'wrong' | 'right' | 'shown';
  err: CommonError | null;
  tag: ErrorTag | null;
  delta: number;
  focusH: string | null;    // free practice focused on one heuristic
}
