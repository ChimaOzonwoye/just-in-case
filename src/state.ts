export type Why = 'person' | 'habit' | 'needed';
export type Phone = 'iphone' | 'pixel' | 'galaxy';

export interface Session {
  activity: string;
  person: string;
  start: number;
  trips: Why[];
  // Whether the person they stayed reachable for needed them.
  needed: boolean;
  // Missing when they forgot to finish, so the length is not known.
  end?: number;
}

export interface Active {
  activity: string;
  person: string;
  start: number;
  trips: Why[];
  leftAt?: number;
}

export interface State {
  version: 2;
  welcomed: boolean;
  activity: string;
  // Empty when they chose no one, and missing until they choose.
  person?: string;
  phone?: Phone;
  // The phone and person last tested, so a change asks for setup again.
  tested?: string;
  active?: Active;
  sessions: Session[];
}

export const ACTIVITIES = ['Studying', 'Work', 'Family and friends'];
export const PEOPLE = ['Mom', 'Dad', 'Partner'];

const KEY = 'just-in-case';
const EMPTY: State = { version: 2, welcomed: false, activity: ACTIVITIES[0], sessions: [] };

// localStorage rather than IndexedDB because a phone can close the page the
// moment it locks. Only a write that finishes immediately is sure to be kept.
export function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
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

export const setupKey = (phone: Phone, person: string) => JSON.stringify([phone, person]);
export const isSetUp = ({ phone, person, tested }: State) => !!phone && !!person && tested === setupKey(phone, person);

export function length(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'less than a minute';
  const part = (number: number, unit: string) => (number ? `${number} ${unit}${number === 1 ? '' : 's'}` : '');
  return [part(Math.floor(minutes / 60), 'hour'), part(minutes % 60, 'minute')].filter(Boolean).join(' ');
}

export const times = (number: number) => (number === 1 ? 'once' : number === 2 ? 'twice' : `${number} times`);

// Presets read as relationships, and names people type stay as typed.
export const inSentence = (person: string) =>
  person === 'Partner' ? 'your partner' : person || 'anyone';
export const startSentence = (person: string) => (person === 'Partner' ? 'Your partner' : person || 'Someone');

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
  return `You went back just to check ${say(ready[0])}, and ${say(ready[ready.length - 1])}.`;
}
