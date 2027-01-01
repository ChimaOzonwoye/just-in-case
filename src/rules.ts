import type { Phone } from './phoneSteps';

export type Answer = 'now' | 'wait';

// What someone says about a person's texts: all of them are urgent, none are,
// or only the ones that come with a sign.
export type Sign = 'call' | 'twice' | 'word';
export type Claim = 'any' | 'none' | Sign;

export interface Rules {
  people: string[];
  claims: Record<string, Claim>;
  situations: string[];
  answers: Record<string, Answer>;
  ticks: string[];
  phone?: Phone;
}

export interface Situation {
  now: string;
  during: string;
  scene: 'work' | 'study' | 'people' | 'sleep' | 'other';
}

export const MAX_PEOPLE = 4;
export const MAX_SITUATIONS = 3;
export const PEOPLE = ['Mom', 'Dad', 'Partner', 'Sibling', 'Friend', 'Manager'];

const ROLES = ['Partner', 'Sibling', 'Friend', 'Manager'];

// Mom and Dad read as names, but "Friend texts you" does not.
export const nameInSentence = (person: string) =>
  ROLES.includes(person) ? `your ${person.toLowerCase()}` : person;

const SITUATIONS: Record<string, Situation> = {
  Work: { now: 'You are at work.', during: 'while you are at work', scene: 'work' },
  Studying: { now: 'You are studying.', during: 'while you are studying', scene: 'study' },
  'Family and friends': {
    now: 'You are with family or friends.',
    during: 'while you are with family or friends',
    scene: 'people',
  },
  Sleep: { now: 'You are asleep.', during: 'while you are asleep', scene: 'sleep' },
};

export const SITUATION_NAMES = Object.keys(SITUATIONS);

export function situation(name: string): Situation {
  return Object.hasOwn(SITUATIONS, name)
    ? SITUATIONS[name]
    : { now: `“${name}”`, during: `during “${name}”`, scene: 'other' };
}

const key = (person: string, place: string) => JSON.stringify([person, place]);

export const getAnswer = (rules: Rules, person: string, place: string): Answer | undefined =>
  rules.answers[key(person, place)];

// Answers are kept even when a person or situation is removed, so adding one
// back does not mean answering again.
export function setAnswer(rules: Rules, person: string, place: string, answer: Answer): Rules {
  return { ...rules, answers: { ...rules.answers, [key(person, place)]: answer } };
}

// All messages for one situation come before the next. Seeing the same person
// back to back would invite people to match their last answer.
export function messages(rules: Rules) {
  return rules.situations.flatMap((place) => rules.people.map((person) => ({ person, place })));
}

// The first release had no claims, and had "only if they call" as an answer.
// That is now a sign, so the text itself is one that could wait.
export function upgrade(saved: Omit<Rules, 'claims' | 'ticks'> & Partial<Rules>): Rules {
  const answers = Object.entries(saved.answers).map(([id, answer]) => [id, answer === 'now' ? 'now' : 'wait']);
  return {
    ...saved,
    claims: saved.claims ?? {},
    ticks: saved.ticks ?? [],
    answers: Object.fromEntries(answers),
  };
}

export const isSign = (claim?: Claim): claim is Sign => claim === 'call' || claim === 'twice' || claim === 'word';

function claimInWords(claim: Claim, person: string) {
  const name = nameInSentence(person);
  if (claim === 'any') return `any text from ${name} is an emergency`;
  if (claim === 'none') return `a text from ${name} is not an emergency`;
  return `only some texts from ${name} are an emergency`;
}

const list = (parts: string[]) =>
  parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;

// Sets what the person said next to what they did, and stops there. Which of
// the two is right is never the app's call.
export function describe(rules: Rules): string {
  const found = rules.people.map((person) => {
    const claim = rules.claims[person];
    const places = (wanted: Answer) =>
      rules.situations
        .filter((place) => getAnswer(rules, person, place) === wanted)
        .map((place) => situation(place).during);
    const now = places('now');
    const wait = places('wait');
    const text = isSign(claim) ? 'An ordinary one' : 'It';
    const said = `You said ${claimInWords(claim, person)}. ${text}`;

    if (now.length && wait.length) {
      return { weight: claim === 'any' ? 3 : 2, text: `${said} can wait ${list(wait)}, but gets an answer ${list(now)}.` };
    }
    if (claim === 'any' && wait.length) return { weight: 1, text: `${said} can wait in every situation you picked.` };
    if (claim !== 'any' && now.length) {
      return { weight: 1, text: `${said} still gets an answer in every situation you picked.` };
    }
    return { weight: 0, text: 'What you said and what you would do match in every situation you picked.' };
  });
  return found.reduce((top, next) => (next.weight > top.weight ? next : top)).text;
}
