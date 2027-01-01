import type { ComponentChildren, TargetedSubmitEvent } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Picker } from './Picker';
import {
  describe,
  getAnswer,
  MAX_PEOPLE,
  MAX_SITUATIONS,
  messages,
  nameInSentence,
  PEOPLE,
  setAnswer,
  situation,
  SITUATION_NAMES,
  type Answer,
  type Rules,
} from './rules';
import { Drawing, Message } from './Scene';
import { load, save } from './storage';

// An installed iPhone app does not share storage with Safari, so answers given
// in the browser would be missing after installing.
const shouldInstallFirst = 'standalone' in navigator && !navigator.standalone && navigator.maxTouchPoints > 0;

const EMPTY: Rules = { people: [], situations: [], answers: {} };
const ANSWERS: Answer[] = ['now', 'call', 'wait'];
const BUTTON_TEXT: Record<Answer, string> = {
  now: 'Answer now',
  call: 'Only if they call',
  wait: 'It can wait',
};
const CELL_TEXT: Record<Answer, string> = { now: 'Now', call: 'If they call', wait: 'Waits' };

type Step = 'loading' | 'unavailable' | 'welcome' | 'words' | 'people' | 'situations' | 'react' | 'pattern';

const firstUnanswered = (rules: Rules) =>
  messages(rules).findIndex(({ person, place }) => !getAnswer(rules, person, place));

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

export function App() {
  const [step, setStep] = useState<Step>('loading');
  const [words, setWords] = useState('');
  const [rules, setRules] = useState<Rules>(EMPTY);
  const [position, setPosition] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    Promise.all([load('definition'), load('rules')]).then(
      ([definition, saved]) => {
        setWords(definition?.text ?? '');
        if (!saved) return setStep(definition ? 'people' : 'welcome');
        setRules(saved);
        if (saved.people.length === 0) setStep('people');
        else if (saved.situations.length < 2) setStep('situations');
        else showMessages(saved);
      },
      () => setStep('unavailable'),
    );
  }, []);

  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step, position]);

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

  function submitWords(event: TargetedSubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    keep(save('definition', { text: words.trim(), savedAt: new Date().toISOString() }));
    go(firstUnanswered(rules) === -1 && rules.people.length ? 'pattern' : 'people');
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
              <button type="button" disabled={rules.people.length === 0} onClick={() => go('situations')}>
                Next
              </button>
              <button type="button" class="quiet" onClick={() => go('words')}>
                Back
              </button>
            </div>
          </>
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
                    <th scope="row">{person}</th>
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
                              update(setAnswer(rules, person, name, ANSWERS[(ANSWERS.indexOf(value) + 1) % 3]))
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
            {words.trim() && (
              <blockquote>
                <span>An emergency, in your words</span>
                {words}
              </blockquote>
            )}
            <div class="actions">
              <button type="button" class="quiet" onClick={() => go('people')}>
                Change people or situations
              </button>
              <button type="button" class="quiet" onClick={() => go('words')}>
                {words.trim() ? 'Change my words' : 'Say what an emergency is'}
              </button>
            </div>
          </>
        )}
      </main>
      <footer>Your answers stay on this device.</footer>
    </div>
  );
}
