import { getAnswer, nameInSentence, type Rules } from './rules';

export type Phone = 'iphone' | 'pixel' | 'galaxy';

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

interface Access {
  texts: string[];
  calls: string[];
  repeats: string[];
  words: string[];
}

// What each person's answers ask the phone to do in one situation. Someone
// whose texts can wait still gets through with the sign they agreed on.
export function access(rules: Rules, place: string): Access {
  const waiting = rules.people.filter((person) => getAnswer(rules, person, place) === 'wait');
  const withClaim = (claim: string) => waiting.filter((person) => rules.claims[person] === claim);
  return {
    texts: rules.people.filter((person) => getAnswer(rules, person, place) === 'now'),
    calls: withClaim('call'),
    repeats: withClaim('twice'),
    words: withClaim('word'),
  };
}

const names = (people: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(people);
const inSentence = (people: string[]) => names(people.map(nameInSentence));
const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);

export function summary({ texts, calls, repeats, words }: Access): string[] {
  const lines = [];
  if (texts.length) lines.push(`${sentence(inSentence(texts))} can text or call.`);
  if (calls.length) lines.push(`${sentence(inSentence(calls))} can call.`);
  if (repeats.length) lines.push(`${sentence(inSentence(repeats))} can call twice.`);
  if (words.length) {
    lines.push(
      `Phones have no setting here for an agreed word, so texts from ${inSentence(words)} will wait. A call is a sign your phone can act on.`,
    );
  }
  lines.push(texts.length + calls.length + repeats.length ? 'Everyone else waits.' : 'Everyone waits.');
  return lines;
}

function repeatStep(repeats: string[], label: string, minutes: number): SetupStep {
  return repeats.length
    ? {
        text: `Turn on ${label}.`,
        note: `This lets in anyone who calls twice within ${minutes} minutes, not only ${inSentence(repeats)}.`,
      }
    : { text: `Turn off ${label}.`, note: 'Leave it on if you want anyone who calls twice to get through.' };
}

const PAUSE_APPS: SetupStep = {
  text: 'Open Settings, tap Digital Wellbeing, then Focus mode, and choose the apps that pull you in.',
  note: 'You cannot open them while Focus mode is on. Turn it on each time, or set a schedule.',
};

function iphone(place: string, { texts, calls, repeats }: Access): SetupStep[] {
  const provided = place === 'Work' || place === 'Sleep';
  const steps: SetupStep[] = provided
    ? [{ text: `Open Settings, tap Focus, then tap ${place}.` }]
    : [
        { text: 'Open Settings, tap Focus, tap the plus sign, then tap Custom.' },
        { text: `Name it “${place}”, tap Next, then tap Customize Focus.` },
      ];
  steps.push(
    {
      text: texts.length
        ? `Tap People, then Allow Notifications From, and add ${names(texts)}.`
        : 'Tap People, then Allow Notifications From, and leave the list empty.',
    },
    repeatStep(repeats, 'Allow Repeated Calls', 3),
  );
  for (const person of calls) {
    steps.push({
      text: `Open Contacts, pick ${person}, tap Edit, then Ringtone, and turn on Emergency Bypass.`,
      note: 'Leave it off under Text Tone. Their calls will then ring at all times, even when your iPhone is silenced.',
    });
  }
  steps.push(
    { text: `Back in this Focus, tap Apps, then Allow Notifications From, and add only the apps you need.` },
    { text: 'Choose a Home Screen page for this Focus that leaves out the apps that pull you in.' },
    { text: `Open Control Center, tap Focus, then tap “${place}” to turn it on.` },
  );
  return steps;
}

function peopleSteps({ texts, calls }: Access): SetupStep[] {
  const callers = [...texts, ...calls];
  return [
    { text: texts.length ? `For messages, allow ${names(texts)}.` : 'For messages, allow no one.' },
    {
      text: callers.length ? `For calls, allow ${names(callers)}.` : 'For calls, allow no one.',
      note: callers.length
        ? 'If your phone offers only groups, such as starred or favorite contacts, add them to that group and choose it.'
        : undefined,
    },
  ];
}

function pixel(place: string, allowed: Access): SetupStep[] {
  return [
    { text: 'Open Settings, tap Modes, then Create your own mode.' },
    { text: `Name it “${place}”, choose an icon, then tap Done.` },
    { text: 'Under Notification filters, tap People.' },
    ...peopleSteps(allowed),
    repeatStep(allowed.repeats, 'Allow repeat callers', 15),
    { text: 'Under Notification filters, tap Apps, and allow only the apps you need.' },
    PAUSE_APPS,
    { text: `Swipe down from the top of your screen, tap Modes, then “${place}” to turn it on.` },
  ];
}

function galaxy(_place: string, allowed: Access): SetupStep[] {
  return [
    {
      text: 'Open Settings, then search for and select Do not disturb.',
      note: 'These steps use one list for every situation, so come back and change it when your situation changes.',
    },
    { text: 'Under Allowed during Do not disturb, tap Calls and messages.' },
    ...peopleSteps(allowed),
    repeatStep(allowed.repeats, 'Repeat callers', 15),
    { text: 'Go back, tap App notifications, and allow only the apps you need.' },
    PAUSE_APPS,
    { text: 'Swipe down from the top of your screen and tap Do not disturb to turn it on.' },
  ];
}

const GUIDES = { iphone, pixel, galaxy };

// Silence is only reassuring to someone who has heard the exception work, so
// every guide that lets someone through ends with a test.
function testStep({ texts, calls, repeats }: Access): SetupStep[] {
  const [person, action] = texts.length
    ? [texts[0], 'text you the way they usually do']
    : calls.length
      ? [calls[0], 'call you']
      : [repeats[0], 'call you twice in a row'];
  return person
    ? [{ text: `Test it: lock your phone, ask ${nameInSentence(person)} to ${action}, and check that you hear it.` }]
    : [];
}

export function setupSteps(rules: Rules, phone: Phone, place: string): SetupStep[] {
  const allowed = access(rules, place);
  return [...GUIDES[phone](place, allowed), ...testStep(allowed)];
}

// Ticks are tied to the wording, so a step that changes with a new answer
// shows as not done.
export const tickId = (phone: Phone, place: string, step: SetupStep) => JSON.stringify([phone, place, step.text]);
