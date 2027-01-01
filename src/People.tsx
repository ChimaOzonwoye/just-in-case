import { Title } from './Title';
import { useState } from 'preact/hooks';
import { Icon } from './art';
import type { Screen } from './App';
import { CHECKED, guessPhone, phoneGuide, PHONES, QUIET, SOURCES, type SetupStep } from './phoneSteps';
import { isSetUp, list, MAX_PEOPLE, setupKey, type Phone, type Via } from './state';

const SUGGESTED = ['Mom', 'Dad', 'Partner', 'Sibling', 'Friend', 'Manager'];
const VIA: Record<Via, string> = { any: 'Any text or call', call: 'Calls only', twice: 'If they call twice' };

export function People({ state, update }: Screen) {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const { people } = state;
  const full = people.length >= MAX_PEOPLE;
  const unused = SUGGESTED.filter((name) => !people.some((person) => person.name === name));

  function add(name: string) {
    if (name && !full && !people.some((person) => person.name.toLowerCase() === name.toLowerCase())) {
      update({ people: [...people, { name, via: 'call' }] });
    }
    setText('');
    setAdding(false);
  }

  return (
    <>
      <Title>Who gets through?</Title>
      <p class="lead">
        Choose the few people who can reach you while your phone is down. Then there is nothing to check for.
      </p>

      {people.map((person) => (
        <section key={person.name} class="card person">
          <h2>{person.name}</h2>
          <button
            type="button"
            class="text"
            aria-label={`Remove ${person.name}`}
            onClick={() => update({ people: people.filter((other) => other !== person) })}
          >
            Remove
          </button>
          <div class="choices" role="group" aria-label={`What gets ${person.name} through`}>
            {(Object.keys(VIA) as Via[]).map((via) => (
              <button
                key={via}
                type="button"
                aria-pressed={person.via === via}
                onClick={() => update({ people: people.map((other) => (other === person ? { ...person, via } : other)) })}
              >
                {VIA[via]}
              </button>
            ))}
          </div>
        </section>
      ))}

      {full ? (
        <p class="fine">That is the most you can add. Fewer people means fewer interruptions.</p>
      ) : (
        <div class="chips">
          {unused.map((name) => (
            <button key={name} type="button" aria-label={`Add ${name}`} onClick={() => add(name)}>
              + {name}
            </button>
          ))}
          {!adding && (
            <button type="button" onClick={() => setAdding(true)}>
              + Someone else
            </button>
          )}
        </div>
      )}
      {adding && !full && (
        <form
          class="add"
          onSubmit={(event) => {
            event.preventDefault();
            add(text.trim());
          }}
        >
          <label for="person">Their name</label>
          <div>
            <input
              id="person"
              ref={(input) => input?.focus()}
              maxLength={20}
              autocomplete="off"
              value={text}
              onInput={(event) => setText(event.currentTarget.value)}
            />
            <button type="submit">{text.trim() ? 'Add' : 'Cancel'}</button>
          </div>
        </form>
      )}

      {people.length > 0 &&
        (isSetUp(state) ? (
          <a class="card link" href="#setup">
            <span>
              <strong>Your phone is set up</strong>
              You tested it. See the steps again
            </span>
            <Icon name="arrow" />
          </a>
        ) : (
          <>
            <a class="main" href="#setup">
              Set up my phone
            </a>
            <p class="fine center">This list changes nothing until you do. It takes a few minutes, once.</p>
          </>
        ))}

      <section class="words">
        <label for="words">What is an emergency to you?</label>
        <p id="words-hint">Optional. You will see it when you finish a session.</p>
        <input
          id="words"
          aria-describedby="words-hint"
          autocomplete="off"
          maxLength={120}
          value={state.words}
          onChange={(event) => update({ words: event.currentTarget.value.trim() })}
        />
      </section>
    </>
  );
}

const Steps = ({ items }: { items: SetupStep[] }) => (
  <ol class="steps">
    {items.map(({ text, note }) => (
      <li key={text}>
        {text}
        {note && <small>{note}</small>}
      </li>
    ))}
  </ol>
);

export function Setup({ state, update }: Screen) {
  const [finished, setFinished] = useState(false);
  const phone = state.phone ?? guessPhone();

  if (finished) {
    return (
      <div class="result">
        <Title>You can put your phone down now.</Title>
        <p class="lead">
          There is no just in case left to keep your screen on. You heard it work, so if someone you let through needs
          you, you will hear it.
        </p>
        <p class="tip">Each time, turn on {QUIET[state.phone!]} before you put it down.</p>
        <a class="main push" href="#">
          Done
        </a>
      </div>
    );
  }

  const guide = phone && phoneGuide(state.people, phone);
  return (
    <>
      <a class="back" href="#people">
        <Icon name="back" />
        Who gets through
      </a>
      <Title>Set up your phone</Title>
      <p class="lead">So {list(state.people.map((person) => person.name))} can reach you and everyone else waits.</p>
      <div class="choices" role="group" aria-label="Your phone">
        {(Object.keys(PHONES) as Phone[]).map((name) => (
          <button key={name} type="button" aria-pressed={name === phone} onClick={() => update({ phone: name })}>
            {PHONES[name]}
          </button>
        ))}
      </div>
      {guide && (
        <>
          <Steps items={guide.steps} />
          <section class="card">
            <h2>Now test it</h2>
            <p>{guide.test} Did you hear it?</p>
            <button
              type="button"
              class="main"
              onClick={() => {
                update({ phone, tested: setupKey({ ...state, phone }) });
                setFinished(true);
              }}
            >
              Yes, I heard it
            </button>
            <details>
              <summary>No, I didn’t</summary>
              <p>
                Turn your volume up and check that the name in the steps matches the contact who reached out. If a menu
                looks different, your phone may use other names.
              </p>
            </details>
          </section>
          <details>
            <summary>Keep distracting apps out of reach</summary>
            <Steps items={guide.optional} />
          </details>
          <p class="fine">
            Checked{' '}
            {new Date(`${CHECKED}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}{' '}
            against{' '}
            {SOURCES[phone].map(({ name, url }, index) => (
              <>
                {index > 0 && ' and '}
                <a href={url} target="_blank" rel="noreferrer">
                  {name}
                </a>
              </>
            ))}
            .
          </p>
        </>
      )}
    </>
  );
}
