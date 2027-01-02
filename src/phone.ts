import { useEffect, useState } from 'preact/hooks';

// What the Android app adds to the page. In a browser none of this exists, and
// the app falls back to showing people how to set up their phone themselves.
interface Bridge {
  status(): string;
  allow(what: Permission): void;
  pick(): void;
  start(people: string, activity: string): void;
  stop(): void;
  report(): string;
  save(text: string): void;
  forget(): void;
  tint(top: string, bottom: string): void;
}

export type Permission = 'dnd' | 'contacts' | 'calls';

export interface Status {
  dnd: boolean;
  contacts: boolean;
  calls: boolean;
  // The names picked from the phone's contacts.
  people: string[];
  // A session is running, and the phone confirms it is quiet.
  active: boolean;
  quiet: boolean;
  // Chosen people another Do Not Disturb setting would still block.
  blocked: string[];
}

export interface Report {
  // Chosen people who called, one entry per call.
  rang: string[];
  silenced: number;
  unlocks: number;
}

export const bridge = (window as { JustInCase?: Bridge }).JustInCase;

export const readStatus = (): Status => JSON.parse(bridge!.status());
export const readReport = (): Report | undefined => bridge && JSON.parse(bridge.report());
export const allowed = ({ dnd, contacts, calls }: Status) => dnd && contacts && calls;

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
