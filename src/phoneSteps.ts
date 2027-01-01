import { list, type Person, type Phone } from './state';

export const PHONES: Record<Phone, string> = {
  iphone: 'iPhone',
  pixel: 'Google Pixel',
  galaxy: 'Samsung Galaxy',
};

interface Source {
  name: string;
  url: string;
}

// Menu names change with phone updates. When checking these steps again, read
// every page listed here and then update the date.
export const CHECKED = '2027-01-01';
const WELLBEING = { name: 'Google: Digital Wellbeing', url: 'https://support.google.com/android/answer/9346420' };
export const SOURCES: Record<Phone, Source[]> = {
  iphone: [
    { name: 'Apple: set up a Focus', url: 'https://support.apple.com/guide/iphone/set-up-a-focus-iphd6288a67f/ios' },
    {
      name: 'Apple: allow or silence notifications',
      url: 'https://support.apple.com/guide/iphone/allow-or-silence-notifications-for-a-focus-iph21d43af5b/ios',
    },
  ],
  pixel: [{ name: 'Google: Modes', url: 'https://support.google.com/pixelphone/answer/6111295' }, WELLBEING],
  galaxy: [
    { name: 'Samsung: Do not disturb', url: 'https://www.samsung.com/us/support/answer/ANS10002889/' },
    WELLBEING,
  ],
};

export interface SetupStep {
  text: string;
  note?: string;
}

// Only the steps that let the right people through are required. The rest
// help, but asking for them up front would put people off finishing.
interface Guide {
  steps: SetupStep[];
  optional: SetupStep[];
}

interface Access {
  texts: string[];
  calls: string[];
  repeats: string[];
}

function access(people: Person[]): Access {
  const reachedBy = (via: Person['via']) => people.filter((person) => person.via === via).map((person) => person.name);
  return { texts: reachedBy('any'), calls: reachedBy('call'), repeats: reachedBy('twice') };
}

function repeatStep(repeats: string[], label: string, minutes: number): SetupStep {
  return repeats.length
    ? {
        text: `Turn on ${label}.`,
        note: `This lets in anyone who calls twice within ${minutes} minutes, not only ${list(repeats)}.`,
      }
    : { text: `Turn off ${label}.`, note: 'Leave it on if you want anyone who calls twice to get through.' };
}

const PAUSE_APPS: SetupStep = {
  text: 'Open Settings, tap Digital Wellbeing, then Focus mode, and choose the apps that pull you in.',
  note: 'You cannot open them while Focus mode is on. Turn it on each time, or set a schedule.',
};

// One mode covers every activity, so setup happens once.
const MODE = 'Just in Case';

function iphone({ texts, calls, repeats }: Access): Guide {
  const people = texts.length ? `and add ${list(texts)}` : 'and leave the list empty';
  const repeated = repeatStep(repeats, 'Allow Repeated Calls', 3);
  return {
    steps: [
      {
        text: `Open Settings, tap Focus, the plus sign, then Custom. Name it “${MODE}”, tap Next, then Customize Focus.`,
      },
      { text: `Tap People, then Allow Notifications From, ${people}.` },
      ...(repeats.length ? [repeated] : []),
      ...calls.map((person) => ({
        text: `Open Contacts, pick ${person}, tap Edit, then Ringtone, and turn on Emergency Bypass.`,
        note: 'Leave it off under Text Tone. Their calls will then ring at all times, even when your iPhone is silenced.',
      })),
      { text: `Open Control Center, tap Focus, then tap “${MODE}” to turn it on.` },
    ],
    optional: [
      { text: 'In this Focus, choose a Home Screen page that leaves out the apps that pull you in.' },
      { text: 'In this Focus, tap Apps, then Allow Notifications From, and add only the apps you need.' },
      ...(repeats.length ? [] : [repeated]),
    ],
  };
}

function allowPeople({ texts, calls }: Access): SetupStep {
  const callers = [...texts, ...calls];
  if (!callers.length) return { text: 'Allow no one for messages or calls.' };
  return {
    text: texts.length
      ? `Allow messages from ${list(texts)}, and calls from ${list(callers)}.`
      : `Allow calls from ${list(callers)}, and messages from no one.`,
    note: 'If your phone offers only groups, such as starred or favorite contacts, add them to that group and choose it.',
  };
}

function pixel(allowed: Access): Guide {
  const repeated = repeatStep(allowed.repeats, 'Allow repeat callers', 15);
  return {
    steps: [
      { text: `Open Settings, tap Modes, then Create your own mode. Name it “${MODE}” and tap Done.` },
      { text: 'Under Notification filters, tap People.' },
      allowPeople(allowed),
      ...(allowed.repeats.length ? [repeated] : []),
      { text: `Swipe down from the top of your screen, tap Modes, then “${MODE}” to turn it on.` },
    ],
    optional: [
      PAUSE_APPS,
      { text: 'Under Notification filters, tap Apps, and allow only the apps you need.' },
      ...(allowed.repeats.length ? [] : [repeated]),
    ],
  };
}

function galaxy(allowed: Access): Guide {
  const repeated = repeatStep(allowed.repeats, 'Repeat callers', 15);
  return {
    steps: [
      {
        text: 'Open Settings, search for Do not disturb, then tap Calls and messages.',
      },
      allowPeople(allowed),
      ...(allowed.repeats.length ? [repeated] : []),
      { text: 'Swipe down from the top of your screen and tap Do not disturb to turn it on.' },
    ],
    optional: [
      PAUSE_APPS,
      { text: 'In Do not disturb, tap App notifications, and allow only the apps you need.' },
      ...(allowed.repeats.length ? [] : [repeated]),
    ],
  };
}

const GUIDES = { iphone, pixel, galaxy };

function test({ texts, calls, repeats }: Access): string {
  if (texts.length) return `Lock your phone and ask ${texts[0]} to text you.`;
  if (calls.length) return `Lock your phone and ask ${calls[0]} to call you.`;
  return `Lock your phone and ask ${repeats[0]} to call you twice in a row.`;
}

export function phoneGuide(people: Person[], phone: Phone): Guide & { test: string } {
  const allowed = access(people);
  return { ...GUIDES[phone](allowed), test: test(allowed) };
}

// What the person turns on each time, in the words their phone uses.
export const QUIET: Record<Phone, string> = {
  iphone: `the “${MODE}” Focus`,
  pixel: `the “${MODE}” mode`,
  galaxy: 'Do not disturb',
};

export function guessPhone(): Phone | undefined {
  if (/iPhone/.test(navigator.userAgent)) return 'iphone';
  if (/Pixel/.test(navigator.userAgent)) return 'pixel';
  if (/SamsungBrowser|SM-/.test(navigator.userAgent)) return 'galaxy';
}
