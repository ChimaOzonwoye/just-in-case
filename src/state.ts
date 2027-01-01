export type Via = 'any' | 'call' | 'twice';
export type Why = 'urgent' | 'waited' | 'nothing' | 'needed';
export type Phone = 'iphone' | 'pixel' | 'galaxy';

export interface Person {
  name: string;
  via: Via;
}

export interface Check {
  at: number;
  why: Why;
}

export interface Session {
  activity: string;
  start: number;
  checks: Check[];
  // Missing when the person forgot to finish, so the length is not known.
  end?: number;
  // Something urgent arrived, whether or not it was seen in time.
  urgent: boolean;
}

export interface Active {
  activity: string;
  start: number;
  checks: Check[];
  leftAt?: number;
}

export interface State {
  welcomed: boolean;
  activity: string;
  people: Person[];
  words: string;
  phone?: Phone;
  // The people and phone that were last tested. Setup counts as done only
  // while it still matches the current choices.
  tested?: string;
  active?: Active;
  sessions: Session[];
}

export const ACTIVITIES = ['Studying', 'Work', 'Family and friends'];
export const MAX_PEOPLE = 5;

const KEY = 'just-in-case';
const EMPTY: State = { welcomed: false, activity: ACTIVITIES[0], people: [], words: '', sessions: [] };

// localStorage rather than IndexedDB because a phone can close the page the
// moment it locks. Only a write that finishes immediately is sure to be kept.
export function load(): State {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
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

export const setupKey = (state: State) => JSON.stringify([state.phone, state.people]);
export const isSetUp = (state: State) => state.people.length > 0 && state.tested === setupKey(state);

const MINUTE = 60_000;

export function length(ms: number): string {
  const minutes = Math.floor(ms / MINUTE);
  if (minutes < 1) return 'less than a minute';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const part = (count: number, unit: string) => (count ? `${count} ${unit}${count === 1 ? '' : 's'}` : '');
  return [part(hours, 'hour'), part(rest, 'minute')].filter(Boolean).join(' ');
}

export const count = (number: number, one: string) =>
  `${number} ${one}${number === 1 ? '' : 's'}`;
export const times = (number: number) => (number === 1 ? 'once' : number === 2 ? 'twice' : `${number} times`);
export const list = (names: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(names);
export const clock = (time: number) =>
  new Date(time).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export interface Row {
  activity: string;
  sessions: number;
  ms: number;
  checks: number;
}

// Checks are compared by the hour, because a long work day would otherwise look
// worse than a short study session. Sessions of unknown length are left out.
export function byActivity(sessions: Session[]): Row[] {
  const rows = new Map<string, Row>();
  for (const { activity, start, end, checks } of sessions) {
    if (end === undefined) continue;
    const row = rows.get(activity) ?? { activity, sessions: 0, ms: 0, checks: 0 };
    row.sessions++;
    row.ms += end - start;
    row.checks += checks.length;
    rows.set(activity, row);
  }
  return [...rows.values()].sort((a, b) => b.ms - a.ms);
}

export const perHour = (row: Row) => (row.checks / row.ms) * 60 * MINUTE;

const during = (activity: string) =>
  ({ Studying: 'while studying', Work: 'at work', 'Family and friends': 'with family and friends' })[activity] ??
  `during “${activity}”`;

// An hour each is enough to show a difference, and too little to call a habit,
// so the sentence only describes what was recorded.
export function comparison(rows: Row[]): string | undefined {
  const ready = rows.filter((row) => row.ms >= 60 * MINUTE).sort((a, b) => perHour(b) - perHour(a));
  if (ready.length < 2) return;
  const [most, least] = [ready[0], ready[ready.length - 1]];
  const [high, low] = [perHour(most), perHour(least)].map((rate) => Math.round(rate * 10) / 10);
  if (high === low) return `So far you check about as often ${during(most.activity)} as ${during(least.activity)}.`;
  const rate = (value: number) => (value === 1 ? 'once' : `${value} times`);
  return `So far you check about ${rate(high)} an hour ${during(most.activity)}, and ${low ? rate(low) : 'not at all'} ${during(least.activity)}.`;
}
