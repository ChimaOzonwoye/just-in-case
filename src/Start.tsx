import { useState } from 'preact/hooks';
import type { Screen } from './App';
import { Icon, Message } from './art';
import { Title } from './Title';
import { ACTIVITIES, inSentence, isSetUp, PEOPLE } from './state';

export function Welcome({ onDone }: { onDone: () => void }) {
  return (
    <div class="welcome">
      <Message person="Friend" />
      <Title>Answer now, or can it wait?</Title>
      <p class="lead">Leave your phone in another room. If it’s someone who matters, you’ll hear it ring.</p>
      <ol class="how">
        <li>Choose the one person you’d get up for.</li>
        <li>Put your phone out of reach, with the ringer up.</li>
        <li>Come back later and see if they needed you.</li>
      </ol>
      <button type="button" class="main" onClick={onDone}>
        Try it now
      </button>
    </div>
  );
}

function Own({ id, label, max, onAdd }: { id: string; label: string; max: number; onAdd: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <form
      class="add"
      onSubmit={(event) => {
        event.preventDefault();
        onAdd(text.trim());
      }}
    >
      <label for={id}>{label}</label>
      <div>
        <input
          id={id}
          ref={(input) => input?.focus()}
          maxLength={max}
          autocomplete="off"
          value={text}
          onInput={(event) => setText(event.currentTarget.value)}
        />
        <button type="submit">{text.trim() ? 'Add' : 'Cancel'}</button>
      </div>
    </form>
  );
}

export function Start({ state, update, onLeave }: Screen & { onLeave: () => void }) {
  const [adding, setAdding] = useState<'activity' | 'person'>();
  const ownActivity = ACTIVITIES.includes(state.activity) ? undefined : state.activity;
  const ownPerson = !state.person || PEOPLE.includes(state.person) ? undefined : state.person;

  function add(field: 'activity' | 'person', text: string) {
    if (text) update({ [field]: text });
    setAdding(undefined);
  }

  return (
    <>
      <Title>What are you making time for?</Title>
      <div class="activities" role="group" aria-label="What you are making time for">
        {ACTIVITIES.map((activity) => (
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
        <button type="button" aria-pressed={!!ownActivity} onClick={() => setAdding('activity')}>
          <Icon name="other" />
          {ownActivity ?? 'Something else'}
        </button>
      </div>
      {adding === 'activity' && (
        <Own id="activity" label="What are you doing?" max={24} onAdd={(text) => add('activity', text)} />
      )}

      <h2>Who would you get up for?</h2>
      <div class="chips" role="group" aria-label="Who would you get up for?">
        {PEOPLE.map((person) => (
          <button
            key={person}
            type="button"
            aria-pressed={person === state.person}
            onClick={() => update({ person })}
          >
            {person}
          </button>
        ))}
        <button type="button" aria-pressed={!!ownPerson} onClick={() => setAdding('person')}>
          {ownPerson ?? 'Someone else'}
        </button>
        <button type="button" aria-pressed={state.person === ''} onClick={() => update({ person: '' })}>
          No one
        </button>
      </div>
      {adding === 'person' && <Own id="person" label="Their name" max={20} onAdd={(text) => add('person', text)} />}

      <button type="button" class="main" disabled={state.person === undefined} onClick={onLeave}>
        {state.person === undefined ? 'Choose someone, or no one' : 'Put my phone away'}
      </button>
      <div class="links">
        <a class="text" href="#how">
          How it works
        </a>
        {state.person && isSetUp(state) && (
          <a class="text" href="#setup">
            How {inSentence(state.person)} gets through
          </a>
        )}
      </div>
    </>
  );
}
