export type Answer = 'now' | 'call' | 'wait';

export interface Rules {
  people: string[];
  situations: string[];
  answers: Record<string, Answer>;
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

const STRENGTH: Record<Answer, number> = { wait: 0, call: 1, now: 2 };

const GETS_THROUGH: Record<Answer, string> = {
  now: 'gets an answer right away',
  call: 'can wait unless they call',
  wait: 'can wait',
};

// Describes the widest gap in the person's own answers. It states the gap and
// stops there: which answer is right is never the app's call.
export function describe(rules: Rules): string {
  let widest = { gap: 0, text: 'You gave each person the same answer in every situation.' };
  for (const person of rules.people) {
    const given = rules.situations
      .map((place) => ({ place, answer: getAnswer(rules, person, place)! }))
      .sort((a, b) => STRENGTH[a.answer] - STRENGTH[b.answer]);
    const low = given[0];
    const high = given[given.length - 1];
    const gap = STRENGTH[high.answer] - STRENGTH[low.answer];
    if (gap > widest.gap) {
      widest = {
        gap,
        text:
          `A text from ${nameInSentence(person)} ${GETS_THROUGH[low.answer]} ${situation(low.place).during}, ` +
          `but ${GETS_THROUGH[high.answer]} ${situation(high.place).during}.`,
      };
    }
  }
  return widest.text;
}
