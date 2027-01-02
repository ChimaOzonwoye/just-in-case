import { allowed, bridge, readStatus } from './phone';

export type Why = 'person' | 'habit' | 'needed';
export type Phone = 'iphone' | 'pixel' | 'galaxy';

export interface Session {
  activity: string;
  people: string[];
  start: number;
  trips: Why[];
  // Whether anyone they stayed reachable for needed them.
  needed: boolean;
  // Missing when they forgot to finish, so the length is not known.
  end?: number;
  // Counted by the Android app only.
  silenced?: number;
  unlocks?: number;
}

export interface Active {
  activity: string;
  people: string[];
  start: number;
  trips: Why[];
  leftAt?: number;
}

export interface State {
  version: 3;
  welcomed: boolean;
  activity: string;
  // Empty when they chose no one, and missing until they choose.
  people?: string[];
  phone?: Phone;
  // The phone and people last set up, for calls and messages, so a change asks for setup again.
  tested?: string;
  active?: Active;
  sessions: Session[];
}

export const ACTIVITIES = ['Studying', 'Work', 'Family and friends'];
export const PEOPLE = ['Mom', 'Dad', 'Partner'];

const KEY = 'just-in-case';
const EMPTY: State = { version: 3, welcomed: false, activity: ACTIVITIES[0], sessions: [] };

// Version 2 allowed one person, and an empty name meant no one.
function upgrade(saved: any): State {
  const many = ({ person, ...rest }: any) => (person === undefined ? rest : { ...rest, people: person ? [person] : [] });
  return {
    ...EMPTY,
    ...many(saved),
    version: EMPTY.version,
    active: saved.active && many(saved.active),
    sessions: (saved.sessions ?? []).map(many),
  };
}

// localStorage rather than IndexedDB because a phone can close the page the
// moment it locks. Only a write that finishes immediately is sure to be kept.
export function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved?.version === 2) return upgrade(saved);
    return saved?.version === EMPTY.version ? { ...EMPTY, ...saved } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function save(state: State): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clear(): State {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  return EMPTY;
}

export const setupKey = (phone: Phone, people: string[]) => JSON.stringify([phone, 'messages', ...[...people].sort()]);
export const isSetUp = ({ phone, people, tested }: State) => {
  if (bridge) return allowed(readStatus());
  return !!phone && !!people?.length && tested === setupKey(phone, people);
};

export function length(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'less than a minute';
  const part = (number: number, unit: string) => (number ? `${number} ${unit}${number === 1 ? '' : 's'}` : '');
  return [part(Math.floor(minutes / 60), 'hour'), part(minutes % 60, 'minute')].filter(Boolean).join(' ');
}

export const times = (number: number) => (number === 1 ? 'once' : number === 2 ? 'twice' : `${number} times`);

// Presets read as relationships, and names people type stay as typed.
export function inSentence(people: string[], word: 'and' | 'or' = 'and'): string {
  const names = people.map((person) => (person === 'Partner' ? 'your partner' : person));
  const type = word === 'and' ? 'conjunction' : 'disjunction';
  return names.length ? new Intl.ListFormat('en', { type }).format(names) : 'anyone';
}

// The app does not ask which of several people it was.
export const whoNeeded = (people: string[]) =>
  people.length !== 1 ? 'Someone' : people[0] === 'Partner' ? 'Your partner' : people[0];

const DURING: Record<string, string> = {
  Studying: 'while studying',
  Work: 'at work',
  'Family and friends': 'with family and friends',
};

export interface Row {
  activity: string;
  sessions: number;
  wentBack: number;
}

export function byActivity(sessions: Session[]): Row[] {
  const rows = new Map<string, Row>();
  for (const { activity, trips } of sessions) {
    const row = rows.get(activity) ?? { activity, sessions: 0, wentBack: 0 };
    row.sessions++;
    if (trips.includes('habit')) row.wentBack++;
    rows.set(activity, row);
  }
  return [...rows.values()].sort((a, b) => b.wentBack / b.sessions - a.wentBack / a.sessions);
}

// Three sessions each is enough to describe and too few to call a pattern, so
// the sentence gives the counts and draws no conclusion.
export function comparison(rows: Row[]): string | undefined {
  const ready = rows.filter((row) => row.sessions >= 3);
  if (ready.length < 2) return;
  const say = ({ activity, sessions, wentBack }: Row) =>
    `${wentBack} of ${sessions} times ${DURING[activity] ?? `during “${activity}”`}`;
  return `You picked up your phone just to check ${say(ready[0])}, and ${say(ready[ready.length - 1])}.`;
}
