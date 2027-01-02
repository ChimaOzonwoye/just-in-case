import { inSentence, type Phone } from './state';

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
export const CHECKED = '2027-01-02';
export const SOURCES: Record<Phone, Source[]> = {
  iphone: [
    { name: 'Apple: set up a Focus', url: 'https://support.apple.com/guide/iphone/set-up-a-focus-iphd6288a67f/ios' },
    {
      name: 'Apple: allow or silence notifications',
      url: 'https://support.apple.com/guide/iphone/allow-or-silence-notifications-for-a-focus-iph21d43af5b/ios',
    },
  ],
  pixel: [{ name: 'Google: Modes', url: 'https://support.google.com/pixelphone/answer/6111295' }],
  galaxy: [
    { name: 'Samsung: Do Not Disturb', url: 'https://www.samsung.com/us/support/answer/ANS10002889/' },
  ],
};

export interface SetupStep {
  text: string;
  note?: string;
}

// One mode covers every activity, so setup happens once.
const MODE = 'Just in Case';

// Calls and messages both get in. Leaving either out would be a reason to look.
const GUIDES: Record<Phone, (people: string[]) => SetupStep[]> = {
  iphone: (people) => [
    {
      text: `Open Settings, tap Focus, the plus sign, then Custom. Name it “${MODE}”, tap Next, then Customize Focus.`,
    },
    {
      text: `Tap People, then Allow Notifications From, and add ${inSentence(people)}.`,
      note: 'This lets in their calls, and their messages in apps that support it.',
    },
    { text: `Open Control Center, tap Focus, then tap “${MODE}” to turn it on.` },
  ],
  pixel: (people) => [
    { text: `Open Settings, tap Modes, then Create your own mode. Name it “${MODE}” and tap Done.` },
    { text: 'Under Notification filters, tap People.' },
    allowBoth(people),
    { text: `Swipe down from the top of your screen, tap Modes, then “${MODE}” to turn it on.` },
  ],
  galaxy: (people) => [
    { text: 'Open Settings, search for Do Not Disturb, then tap Calls and messages.' },
    allowBoth(people),
    { text: 'Swipe down from the top of your screen and tap Do Not Disturb to turn it on.' },
  ],
};

const allowBoth = (people: string[]): SetupStep => ({
  text: `Allow calls and messages from ${inSentence(people)}.`,
  note: 'If your phone offers only groups, such as starred or favorite contacts, add them to that group and choose it.',
});

export const phoneGuide = (phone: Phone, people: string[]) => GUIDES[phone](people);

// What the person turns on each time, in the words their phone uses.
export const QUIET: Record<Phone, string> = {
  iphone: `the “${MODE}” Focus`,
  pixel: `the “${MODE}” mode`,
  galaxy: 'Do Not Disturb',
};

export function guessPhone(): Phone | undefined {
  if (/iPhone/.test(navigator.userAgent)) return 'iphone';
  if (/Pixel/.test(navigator.userAgent)) return 'pixel';
  if (/SamsungBrowser|SM-/.test(navigator.userAgent)) return 'galaxy';
}
