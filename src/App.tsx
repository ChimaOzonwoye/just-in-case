import type { ComponentChildren, TargetedSubmitEvent } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Picker } from './Picker';
import {
  describe,
  getAnswer,
  isSign,
  MAX_PEOPLE,
  MAX_SITUATIONS,
  messages,
  nameInSentence,
  PEOPLE,
  setAnswer,
  situation,
  SITUATION_NAMES,
  upgrade,
  type Answer,
  type Claim,
  type Rules,
  type Sign,
} from './rules';
import { Drawing, Message } from './Scene';
import { Setup } from './Setup';
import { load, save } from './storage';

// An installed iPhone app does not share storage with Safari, so answers given
// in the browser would be missing after installing.
const shouldInstallFirst = 'standalone' in navigator && !navigator.standalone && navigator.maxTouchPoints > 0;

const EMPTY: Rules = { people: [], claims: {}, situations: [], answers: {}, ticks: [] };
const ANSWERS: Answer[] = ['now', 'wait'];
const BUTTON_TEXT: Record<Answer, string> = {
  now: 'Answer now',
  wait: 'It can wait',
};
const CELL_TEXT: Record<Answer, string> = { now: 'Now', wait: 'Waits' };
const CLAIM_TEXT: Record<Claim, string> = {
  any: 'Any text is urgent',
  none: 'Not urgent',
  call: 'Urgent if they call',
  twice: 'Urgent if they call twice',
  word: 'Urgent with a word',
};
const SIGNS: Record<Sign, { choose: string; reminder: string; tell: string }> = {
  call: {
    choose: 'They call',
    reminder: 'You said they call when it is urgent. This is only a text.',
    tell: 'If it is urgent, call me.',
  },
  twice: {
    choose: 'They call twice in a row',
    reminder: 'You said they call twice when it is urgent. This is only a text.',
    tell: 'If it is urgent, call me twice in a row.',
  },
  word: {
    choose: 'They use a word we agree on',
    reminder: 'You said they use an agreed word when it is urgent. This text does not have it.',
    tell: 'If it is urgent, start your text with the word we agreed on.',
  },
};

type Step = 'loading' | 'unavailable' | 'welcome' | 'words' | 'people' | 'claims' | 'situations' | 'react' | 'pattern' | 'setup';

const firstUnanswered = (rules: Rules) =>
  messages(rules).findIndex(({ person, place }) => !getAnswer(rules, person, place));

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

const isComplete = (rules: Rules) =>
  rules.people.length > 0 && rules.situations.length > 1 && !unclaimed(rules) && firstUnanswered(rules) === -1;

const unclaimed = (rules: Rules) => rules.people.find((person) => !rules.claims[person]);

export function App() {
  const [step, setStep] = useState<Step>('loading');
  const [words, setWords] = useState('');
  const [rules, setRules] = useState<Rules>(EMPTY);
  const [position, setPosition] = useState(0);
  const [asking, setAsking] = useState('');
  const [choosingSign, setChoosingSign] = useState(false);
  const [editingClaim, setEditingClaim] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    Promise.all([load('definition'), load('rules')]).then(
      ([definition, saved]) => {
        setWords(definition?.text ?? '');
        if (!saved) return setStep(definition ? 'people' : 'welcome');
        const current = upgrade(saved);
        setRules(current);
        if (current.people.length === 0) setStep('people');
        else if (unclaimed(current)) showClaims(current);
        else if (current.situations.length < 2) setStep('situations');
        else showMessages(current);
      },
      () => setStep('unavailable'),
    );
  }, []);

  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step, position, asking, choosingSign]);

  function go(next: Step) {
    moveFocus.current = true;
    setStep(next);
  }

  function keep(saving: Promise<void>) {
    return saving.then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  }

  function update(next: Rules) {
    setRules(next);
    return keep(save('rules', next));
  }

  function showMessages(current: Rules) {
    const next = firstUnanswered(current);
    if (next === -1) return setStep('pattern');
    setPosition(next);
    setStep('react');
  }

  function showClaims(current: Rules) {
    const person = unclaimed(current);
    setChoosingSign(false);
    if (!person) return setStep('situations');
    setAsking(person);
    setStep('claims');
  }

  async function claim(value: Claim) {
    const next = { ...rules, claims: { ...rules.claims, [asking]: value } };
    await update(next);
    moveFocus.current = true;
    setChoosingSign(false);
    if (!editingClaim) return showClaims(next);
    setEditingClaim(false);
    setStep('pattern');
  }

  function backFromClaim() {
    moveFocus.current = true;
    if (choosingSign) return setChoosingSign(false);
    if (editingClaim) {
      setEditingClaim(false);
      return setStep('pattern');
    }
    const earlier = rules.people[rules.people.indexOf(asking) - 1];
    if (earlier) setAsking(earlier);
    else setStep('people');
  }

  function submitWords(event: TargetedSubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    keep(save('definition', { text: words.trim(), savedAt: new Date().toISOString() }));
    go(isComplete(rules) ? 'pattern' : 'people');
  }

  // Moves on only once the answer is stored, so closing the app never loses it
  // and a double tap cannot answer the next message by accident.
  async function answer(value: Answer) {
    const { person, place } = messages(rules)[position];
    const next = setAnswer(rules, person, place, value);
    await update(next);
    moveFocus.current = true;
    showMessages(next);
  }

  function title(children: ComponentChildren) {
    return (
      <h1 ref={heading} tabIndex={-1}>
        {children}
      </h1>
    );
  }

  const current = step === 'react' ? messages(rules)[position] : undefined;
  const place = current && situation(current.place);

  return (
    <div class="page" data-scene={place?.scene}>
      <header>
        <img src="./icon.svg" alt="" width="36" height="36" />
        Just in Case
      </header>
      <main>
        {saveFailed && (
          <p class="notice" role="alert">
            Your last answer could not be saved on this device. You can keep going, but it may be gone next time.
          </p>
        )}

        {step === 'unavailable' && (
          <>
            {title('Your answers cannot be saved here')}
            <p>This browser is not letting the app store anything. Leaving private browsing may help.</p>
          </>
        )}

        {step === 'welcome' && (
          <>
            {shouldInstallFirst && (
              <aside class="notice">
                <strong>Add this app to your Home Screen first.</strong> In your browser, open the Share menu and choose
                Add to Home Screen. Answers you give here will not move to the installed app.
              </aside>
            )}
            <Message person="Friend" />
            {title('Answer now, or can it wait?')}
            <p>
              You keep your phone close just in case. React to a few messages and see who can interrupt you at work,
              while studying, or with the people around you.
            </p>
            <div class="actions">
              <button type="button" onClick={() => go('words')}>
                Start
              </button>
              <span class="aside-text">Mostly taps. No account.</span>
            </div>
          </>
        )}

        {step === 'words' && (
          <form onSubmit={submitWords}>
            {title(<label for="definition">What counts as an emergency for you?</label>)}
            <p id="hint">A few words are enough.</p>
            <input
              id="definition"
              autocomplete="off"
              enterkeyhint="next"
              aria-describedby="hint"
              value={words}
              onInput={(event) => setWords(event.currentTarget.value)}
            />
            <div class="actions">
              <button type="submit">{words.trim() ? 'Next' : 'Skip'}</button>
            </div>
          </form>
        )}

        {step === 'people' && (
          <>
            {title('Who messages you?')}
            <p>Pick a mix: people who matter most, and people who just text a lot.</p>
            <Picker
              options={PEOPLE}
              picked={rules.people}
              max={MAX_PEOPLE}
              addLabel="Add someone"
              onChange={(people) => update({ ...rules, people })}
            />
            <div class="actions">
              <button
                type="button"
                disabled={rules.people.length === 0}
                onClick={() => {
                  moveFocus.current = true;
                  showClaims(rules);
                }}
              >
                Next
              </button>
              <button type="button" class="quiet" onClick={() => go('words')}>
                Back
              </button>
            </div>
          </>
        )}

        {step === 'claims' && (
          <div class="react">
            <div key={`${asking} ${choosingSign}`} class="arrive">
              {title(
                choosingSign
                  ? 'How will you know which is which?'
                  : `Is any text from ${nameInSentence(asking)} an emergency?`,
              )}
              <p>
                {choosingSign
                  ? `Pick the sign that a message from ${nameInSentence(asking)} is urgent.`
                  : 'Think of an ordinary day, and everything they send you.'}
              </p>
            </div>
            <div class="answers">
              {(choosingSign
                ? (Object.keys(SIGNS) as Sign[]).map((sign) => [SIGNS[sign].choose, rules.claims[asking] === sign, () => claim(sign)] as const)
                : ([
                    ['Yes, any text', rules.claims[asking] === 'any', () => claim('any')],
                    [
                      'Only some',
                      isSign(rules.claims[asking]),
                      () => {
                        moveFocus.current = true;
                        setChoosingSign(true);
                      },
                    ],
                    ['No', rules.claims[asking] === 'none', () => claim('none')],
                  ] as const)
              ).map(([text, chosen, choose]) => (
                <button key={text} type="button" aria-current={chosen ? 'true' : undefined} onClick={choose}>
                  {text}
                </button>
              ))}
            </div>
            <div class="progress">
              <button type="button" class="text" onClick={backFromClaim}>
                Back
              </button>
              {!editingClaim && (
                <span>
                  {rules.people.indexOf(asking) + 1} of {rules.people.length}
                </span>
              )}
            </div>
          </div>
        )}

        {step === 'situations' && (
          <>
            {title('Which situations do you want to compare?')}
            <p>Pick two or three.</p>
            <Picker
              options={SITUATION_NAMES}
              picked={rules.situations}
              max={MAX_SITUATIONS}
              addLabel="Add your own"
              onChange={(situations) => update({ ...rules, situations })}
            />
            <div class="actions">
              <button
                type="button"
                disabled={rules.situations.length < 2}
                onClick={() => {
                  moveFocus.current = true;
                  showMessages(rules);
                }}
              >
                Next
              </button>
              <button type="button" class="quiet" onClick={() => go('people')}>
                Back
              </button>
            </div>
          </>
        )}

        {current && place && (
          <div class="react">
            <Drawing scene={place.scene} />
            <div key={position} class="arrive">
              {title(
                <>
                  <span class="while">{place.now}</span>{' '}
                  {capitalize(nameInSentence(current.person))} texts you.
                </>,
              )}
              <Message person={current.person} />
              {isSign(rules.claims[current.person]) && (
                <p class="reminder">{SIGNS[rules.claims[current.person] as Sign].reminder}</p>
              )}
            </div>
            <div class="answers">
              {ANSWERS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-current={getAnswer(rules, current.person, current.place) === value ? 'true' : undefined}
                  onClick={() => answer(value)}
                >
                  {BUTTON_TEXT[value]}
                </button>
              ))}
            </div>
            <div class="progress">
              <button
                type="button"
                class="text"
                onClick={() => {
                  if (position === 0) return go('situations');
                  moveFocus.current = true;
                  setPosition(position - 1);
                }}
              >
                Back
              </button>
              <span>
                {position + 1} of {messages(rules).length}
              </span>
            </div>
          </div>
        )}

        {step === 'pattern' && (
          <>
            {title('Your pattern')}
            <p class="finding" role="status">
              {describe(rules)}
            </p>
            <table>
              <thead>
                <tr>
                  <td />
                  {rules.situations.map((name) => (
                    <th key={name} scope="col">
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rules.people.map((person) => (
                  <tr key={person}>
                    <th scope="row">
                      {person}
                      <button
                        type="button"
                        class="claim"
                        aria-label={`${person}: ${CLAIM_TEXT[rules.claims[person]]}. Change`}
                        onClick={() => {
                          setAsking(person);
                          setEditingClaim(true);
                          go('claims');
                        }}
                      >
                        {CLAIM_TEXT[rules.claims[person]]}
                      </button>
                    </th>
                    {rules.situations.map((name) => {
                      const value = getAnswer(rules, person, name)!;
                      return (
                        <td key={name}>
                          <button
                            type="button"
                            class="cell"
                            data-answer={value}
                            aria-label={`${person}, ${name}: ${CELL_TEXT[value]}. Change`}
                            onClick={() =>
                              update(setAnswer(rules, person, name, ANSWERS[(ANSWERS.indexOf(value) + 1) % 2]))
                            }
                          >
                            {CELL_TEXT[value]}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p>Keep it, or tap any answer to change it.</p>
            {rules.people.some((person) => isSign(rules.claims[person])) && (
              <section>
                <h2>Tell them the sign</h2>
                <ul>
                  {rules.people.map((person) => {
                    const sign = rules.claims[person];
                    return (
                      isSign(sign) && (
                        <li key={person}>
                          <strong>{person}:</strong> “{SIGNS[sign].tell}”
                        </li>
                      )
                    );
                  })}
                </ul>
              </section>
            )}
            {words.trim() && (
              <blockquote>
                <span>An emergency, in your words</span>
                {words}
              </blockquote>
            )}
            <div class="actions">
              <button type="button" onClick={() => go('setup')}>
                Set up my phone
              </button>
              <button type="button" class="quiet" onClick={() => go('people')}>
                Change people or situations
              </button>
              <button type="button" class="quiet" onClick={() => go('words')}>
                {words.trim() ? 'Change my words' : 'Say what an emergency is'}
              </button>
            </div>
          </>
        )}

        {step === 'setup' && (
          <Setup rules={rules} heading={heading} onChange={update} onBack={() => go('pattern')} />
        )}
      </main>
      <footer>Your answers stay on this device.</footer>
    </div>
  );
}
