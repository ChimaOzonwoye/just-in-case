import { useEffect, useRef, useState } from 'preact/hooks';
import type { Screen } from './App';
import { Avatar, Avatars, Icon, IncomingCall, PhoneUp } from './art';
import { bridge, usePhone } from './phone';
import { Sheet } from './Sheet';
import { Title } from './Title';
import { ACTIVITIES, inSentence, isSetUp, PEOPLE } from './state';

export function Welcome({ onDone }: { onDone: () => void }) {
  return (
    <div class="welcome">
      <IncomingCall />
      <Title>Answer now, or can it wait?</Title>
      <p class="lead">Put your phone away with peace of mind. If someone who matters reaches out, you’ll hear it.</p>
      <ol class="how">
        <li>Choose who can reach you.</li>
        <li>Put your phone away. Everyone else stays quiet.</li>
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
          Choose who can reach you
        </button>
      ) : (
        <>
          <button type="button" class="row" onClick={openPeople}>
            <Avatars people={people} />
            <span>
              <small>Who can reach you</small>
              <strong>{people.join(', ') || 'No one'}</strong>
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
          <Own id="activity" label="Give it a name" max={24} onAdd={(text) => {
              update({ activity: text });
              setSheet(undefined);
            }} />
        )}
      </Sheet>

      <Sheet title="Who can reach you?" open={sheet === 'people'} onClose={() => setSheet(undefined)}>
        {naming ? (
          <Own id="person" label={bridge ? 'Name or username, as it shows on their messages' : 'Their name'} max={bridge ? 40 : 20} onAdd={add} />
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
                Add from contacts
              </button>
            )}
            <button type="button" onClick={() => setNaming(true)}>
              <span class="avatar">
                <Icon name={bridge ? 'at' : 'add'} />
              </span>
              {bridge ? 'Add by username' : 'Someone else'}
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
        {people && !naming && isSetUp(state) && (
          <a class="text center" href="#setup">
            Check how {inSentence(people)} {people.length > 1 ? 'get' : 'gets'} through
          </a>
        )}
      </Sheet>
    </div>
  );
}
