import { useEffect, useState } from 'preact/hooks';

// What the Android app adds to the page. In a browser none of this exists, and
// the app falls back to showing people how to set up their phone themselves.
interface Bridge {
  status(): string;
  allow(what: Permission | 'unlock'): void;
  pick(): void;
  add(name: string): void;
  // Plays the sound a chosen person's message makes.
  hear(): void;
  start(people: string, activity: string): void;
  stop(): void;
  report(): string;
  save(text: string): void;
  forget(): void;
  tint(top: string, bottom: string): void;
}

export type Permission = 'dnd' | 'contacts' | 'notifications';

export interface Status {
  dnd: boolean;
  contacts: boolean;
  notifications: boolean;
  // Everyone added, from contacts or by username.
  people: string[];
  // A session is running, and the phone confirms it is quiet.
  active: boolean;
  quiet: boolean;
  // Another setting silences everything, even alarms.
  muted: boolean;
  // Why Do Not Disturb did not turn on.
  problem: string | null;
}

export interface Report {
  // Chosen people who called or wrote, one entry each time.
  rang: string[];
  wrote: string[];
  silenced: number;
  unlocks: number;
}

export const bridge = (window as { JustInCase?: Bridge }).JustInCase;

export const readStatus = (): Status => JSON.parse(bridge!.status());
export const readReport = (): Report | undefined => bridge && JSON.parse(bridge.report());
export const allowed = ({ dnd, contacts, notifications }: Status) => dnd && contacts && notifications;

// Android says when something changed: a permission, a picked person, a call.
export function usePhone() {
  const read = () => (bridge ? { status: readStatus(), report: readReport()! } : undefined);
  const [phone, setPhone] = useState(read);
  useEffect(() => {
    if (!bridge) return;
    const refresh = () => setPhone(read());
    refresh();
    addEventListener('phone', refresh);
    return () => removeEventListener('phone', refresh);
  }, []);
  return phone;
}
