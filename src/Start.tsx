import { useEffect, useRef, useState } from 'preact/hooks';
import type { Screen } from './App';
import { Avatar, Avatars, Icon, IncomingCall, PhoneUp } from './art';
import { bridge, usePhone } from './phone';
import { Sheet } from './Sheet';
import { Title } from './Title';
import { ACTIVITIES, isSetUp, PEOPLE } from './state';

export function Welcome({ onDone }: { onDone: () => void }) {
  return (
    <div class="welcome">
      <IncomingCall />
      <Title>No more “just in case.”</Title>
      <p class="lead">Put your phone down without missing the people who matter.</p>
      <ol class="how">
        <li>
          <strong>Pick your people</strong>
          Their calls and messages always come through.
        </li>
        <li>
          <strong>Put your phone down</strong>
          Everything else stays silent.
        </li>
        <li>
          <strong>See who needed you</strong>
          And how often it could wait.
        </li>
      </ol>
      <button type="button" class="main" onClick={onDone}>
        Get started
      </button>
    </div>
  );
}

interface OwnProps {
  id: string;
  label: string;
  hint?: string;
  max: number;
  onAdd: (text: string) => void;
}

function Own({ id, label, hint, max, onAdd }: OwnProps) {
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
      {hint && <small id={`${id}-hint`}>{hint}</small>}
      <input
        id={id}
        aria-describedby={hint && `${id}-hint`}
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
  const [sheet, setSheet] = useState<'activity' | 'people'>();
  const [naming, setNaming] = useState(false);
  // Kept while this screen is open, so unticking a name does not remove it.
  const [typed, setTyped] = useState<string[]>([]);
  const { activity, people } = state;
  const ownActivity = ACTIVITIES.includes(activity) ? undefined : activity;
  const phone = usePhone();
  const listed = phone ? phone.status.people : [...PEOPLE, ...typed];
  const names = [...new Set([...listed, ...(people ?? [])])];

  // Android adds the picked contact to its list. Tick it straight away.
  const known = useRef(phone?.status.people);
  useEffect(() => {
    const added = phone?.status.people.find((name) => !known.current!.includes(name));
    known.current = phone?.status.people;
    if (added && !people?.includes(added)) toggle(added);
  }, [phone]);

  function openPeople() {
    setNaming(false);
    setSheet('people');
  }

  function toggle(name: string) {
    const chosen = people ?? [];
    update({ people: chosen.includes(name) ? chosen.filter((other) => other !== name) : [...chosen, name] });
  }

  function add(name: string) {
    if (bridge && !names.includes(name)) {
      bridge.add(name);
      return setNaming(false);
    }
    setTyped([...typed, name]);
    if (!people?.includes(name)) toggle(name);
    setNaming(false);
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
        <PhoneUp people={people} ready={isSetUp(state)} />
      </div>

      {people === undefined ? (
        <button type="button" class="main" onClick={openPeople}>
          Pick your people
        </button>
      ) : (
        <>
          <button type="button" class="row" onClick={openPeople}>
            <Avatars people={people} />
            <span>
              <small>Can always reach you</small>
              <strong>{people.join(', ') || 'No one'}</strong>
            </span>
            <em>Change</em>
          </button>
          <button type="button" class="main" onClick={onLeave}>
            Start session
          </button>
        </>
      )}

      <Sheet title="What are you making time for?" open={sheet === 'activity'} onClose={() => setSheet(undefined)}>
        {sheet === 'activity' && (
          <Own id="activity" label="Name" max={24} onAdd={(text) => {
              update({ activity: text });
              setSheet(undefined);
            }} />
        )}
      </Sheet>

      <Sheet title={naming && bridge ? 'Add someone by name' : 'Who can always reach you?'} open={sheet === 'people'} onClose={() => setSheet(undefined)}>
        {naming ? (
          <Own
            id="person"
            label={bridge ? 'Name or username' : 'Name'}
            hint={bridge ? 'Type it the way WhatsApp, Instagram, or another app shows it. For example, Maya or @maya.j' : undefined}
            max={bridge ? 40 : 20}
            onAdd={add}
          />
        ) : (
          <div class="list">
            {names.map((name) => (
              <button key={name} type="button" aria-pressed={!!people?.includes(name)} onClick={() => toggle(name)}>
                <Avatar person={name} />
                {name}
                <Icon name="check" />
              </button>
            ))}
            {bridge && (
              <button type="button" onClick={() => bridge!.pick()}>
                <span class="avatar">
                  <Icon name="add" />
                </span>
                Choose from contacts
              </button>
            )}
            <button type="button" onClick={() => setNaming(true)}>
              <span class="avatar">
                <Icon name={bridge ? 'at' : 'add'} />
              </span>
              {bridge ? 'Add by name or username' : 'Someone else'}
            </button>
            <button type="button" aria-pressed={people?.length === 0} onClick={() => update({ people: [] })}>
              <Avatar person="" />
              No one
              <Icon name="check" />
            </button>
          </div>
        )}
        {!naming && (
          <button type="button" class="main" disabled={!people} onClick={() => setSheet(undefined)}>
            Done
          </button>
        )}
        {!!people?.length && !naming && isSetUp(state) &&
          (bridge ? (
            <button type="button" class="text center" onClick={() => bridge!.hear()}>
              Play the alert sound
            </button>
          ) : (
            <a class="text center" href="#setup">
              See the setup steps
            </a>
          ))}
      </Sheet>
    </div>
  );
}
