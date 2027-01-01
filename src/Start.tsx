import { Title } from './Title';
import { useState } from 'preact/hooks';
import { Icon, Message } from './art';
import type { Screen } from './App';
import { ACTIVITIES, isSetUp, list } from './state';

export function Welcome({ onDone }: { onDone: () => void }) {
  return (
    <div class="welcome">
      <Message person="Friend" />
      <Title>Answer now, or can it wait?</Title>
      <p class="lead">
        You keep your phone close, just in case someone needs you. Put it down for a while and find out how often they
        really do.
      </p>
      <ol class="how">
        <li>Say what you are putting your phone down for.</li>
        <li>Lock it and turn it over.</li>
        <li>If you pick it up, tap why.</li>
      </ol>
      <button type="button" class="main" onClick={onDone}>
        Get started
      </button>
      <p class="fine">No account. Stop whenever you like.</p>
    </div>
  );
}

export function Start({ state, update }: Screen) {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const own = ACTIVITIES.includes(state.activity) ? undefined : state.activity;
  const names = state.people.map((person) => person.name);

  return (
    <>
      <Title>What are you putting your phone down for?</Title>
      <div class="activities" role="group" aria-label="Activity">
        {[...ACTIVITIES, ...(own ? [own] : [])].map((activity) => (
          <button
            key={activity}
            type="button"
            aria-pressed={activity === state.activity}
            onClick={() => update({ activity })}
          >
            <Icon name={activity} />
            {activity}
          </button>
        ))}
        {!own && !adding && (
          <button type="button" onClick={() => setAdding(true)}>
            <Icon name="other" />
            Something else
          </button>
        )}
      </div>
      {own && !adding && (
        <button type="button" class="text" onClick={() => setAdding(true)}>
          Change “{own}”
        </button>
      )}
      {adding && (
        <form
          class="add"
          onSubmit={(event) => {
            event.preventDefault();
            if (text.trim()) update({ activity: text.trim() });
            setText('');
            setAdding(false);
          }}
        >
          <label for="activity">What is it?</label>
          <div>
            <input
              id="activity"
              ref={(input) => input?.focus()}
              maxLength={24}
              autocomplete="off"
              value={text}
              onInput={(event) => setText(event.currentTarget.value)}
            />
            <button type="submit">{text.trim() ? 'Add' : 'Cancel'}</button>
          </div>
        </form>
      )}
      <a class="card link" href="#people">
        <span>
          <strong>Who gets through</strong>
          {names.length === 0
            ? 'Let the people who matter reach you'
            : isSetUp(state)
              ? list(names)
              : `${list(names)}. Phone not set up yet`}
        </span>
        <Icon name="arrow" />
      </a>
      <button
        type="button"
        class="main"
        onClick={() => update({ active: { activity: state.activity, start: Date.now(), checks: [] } })}
      >
        Put my phone down
      </button>
      <a class="text center" href="#how">
        How it works
      </a>
    </>
  );
}
