import { useState } from 'preact/hooks';
import type { Screen } from './App';
import { Avatar, Icon, IncomingCall, PhoneUp } from './art';
import { Sheet } from './Sheet';
import { Title } from './Title';
import { ACTIVITIES, inSentence, isSetUp, PEOPLE } from './state';

export function Welcome({ onDone }: { onDone: () => void }) {
  return (
    <div class="welcome">
      <IncomingCall />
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
        if (text.trim()) onAdd(text.trim());
      }}
    >
      <label for={id}>{label}</label>
      <input
        id={id}
        ref={(input) => input?.focus()}
        maxLength={max}
        autocomplete="off"
        value={text}
        onInput={(event) => setText(event.currentTarget.value)}
      />
      <button type="submit" class="main" disabled={!text.trim()}>
        Add
      </button>
    </form>
  );
}

const SHORT: Record<string, string> = { 'Family and friends': 'People' };

export function Start({ state, update, onLeave }: Screen & { onLeave: () => void }) {
  const [sheet, setSheet] = useState<'activity' | 'person'>();
  const [naming, setNaming] = useState(false);
  const { activity, person } = state;
  const ownActivity = ACTIVITIES.includes(activity) ? undefined : activity;
  const people = !person || PEOPLE.includes(person) ? PEOPLE : [...PEOPLE, person];

  function choosePerson() {
    setNaming(false);
    setSheet('person');
  }

  function choose(change: { activity?: string; person?: string }) {
    update(change);
    setSheet(undefined);
  }

  return (
    <div class="start">
      <Title>What are you making time for?</Title>
      <div class="activities" role="group" aria-label="What you are making time for">
        {ACTIVITIES.map((name) => (
          <button key={name} type="button" aria-pressed={name === activity} onClick={() => update({ activity: name })}>
            <Icon name={name} />
            <span>{SHORT[name] ?? name}</span>
          </button>
        ))}
        <button type="button" aria-pressed={!!ownActivity} onClick={() => setSheet('activity')}>
          <Icon name="other" />
          <span>{ownActivity ?? 'Other'}</span>
        </button>
      </div>

      <div class="stage">
        <PhoneUp person={person} ready={isSetUp(state)} />
      </div>

      {person === undefined ? (
        <button type="button" class="main" onClick={choosePerson}>
          Choose who you’d get up for
        </button>
      ) : (
        <>
          <button type="button" class="row" onClick={choosePerson}>
            <Avatar person={person} />
            <span>
              <small>Who you’d get up for</small>
              <strong>{person || 'No one'}</strong>
            </span>
            <em>Change</em>
          </button>
          <button type="button" class="main" onClick={onLeave}>
            Put my phone away
          </button>
        </>
      )}

      <Sheet title="What are you doing?" open={sheet === 'activity'} onClose={() => setSheet(undefined)}>
        {sheet === 'activity' && (
          <Own id="activity" label="Give it a name" max={24} onAdd={(text) => choose({ activity: text })} />
        )}
      </Sheet>

      <Sheet title="Who would you get up for?" open={sheet === 'person'} onClose={() => setSheet(undefined)}>
        {naming ? (
          <Own id="person" label="Their name" max={20} onAdd={(text) => choose({ person: text })} />
        ) : (
          <div class="list">
            {people.map((name) => (
              <button key={name} type="button" aria-pressed={name === person} onClick={() => choose({ person: name })}>
                <Avatar person={name} />
                {name}
                <Icon name="check" />
              </button>
            ))}
            <button type="button" onClick={() => setNaming(true)}>
              <span class="avatar">
                <Icon name="add" />
              </span>
              Someone else
            </button>
            <button type="button" aria-pressed={person === ''} onClick={() => choose({ person: '' })}>
              <Avatar person="" />
              No one
              <Icon name="check" />
            </button>
          </div>
        )}
        {person && !naming && isSetUp(state) && (
          <a class="text center" href="#setup">
            Check how {inSentence(person)} gets through
          </a>
        )}
      </Sheet>
    </div>
  );
}
