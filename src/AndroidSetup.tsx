import { useEffect, useRef, useState } from 'preact/hooks';
import type { Screen } from './App';
import { Icon } from './art';
import { allowed, bridge, usePhone, type Permission } from './phone';
import { Title } from './Title';
import { inSentence, setupKey } from './state';

const PERMISSIONS: [Permission, string, string][] = [
  ['contacts', 'Know who is calling', 'Reads your contacts to match a call to the people you chose.'],
  ['calls', 'Keep other calls quiet', 'Calls from everyone else stop ringing during a session.'],
  ['dnd', 'Silence everything else', 'Turns Do Not Disturb on when you start and off when you finish.'],
];

// Android needs three approvals. After those, the app does on its own what the
// web version can only describe.
export function AndroidSetup({ state, update, onLeave }: Screen & { onLeave: () => void }) {
  const { status, report } = usePhone()!;
  const [testing, setTesting] = useState(false);
  const left = useRef(false);
  const chosen = state.people!;
  const people = inSentence(chosen);
  const rang = chosen.filter((person) => report.rang.includes(person));

  // Going back part way through a test must not leave the phone silenced.
  useEffect(
    () => () => {
      if (!left.current) bridge!.stop();
    },
    [],
  );

  return (
    <>
      <a class="back" href="#">
        <Icon name="back" />
        Back
      </a>
      <Title>Make sure you hear {people}</Title>
      {!allowed(status) ? (
        <>
          <p class="lead">Allow these once, and Just in Case handles the rest.</p>
          <ul class="allow">
            {PERMISSIONS.map(([what, title, note]) => (
              <li key={what}>
                <span>
                  <strong>{title}</strong>
                  {note}
                </span>
                {status[what] ? (
                  <span class="done" role="img" aria-label="Allowed">
                    <Icon name="check" />
                  </span>
                ) : (
                  <button type="button" aria-label={`Allow: ${title}`} onClick={() => bridge!.allow(what)}>
                    Allow
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : !testing ? (
        <>
          <p class="lead">Try it before you rely on it.</p>
          <ol class="how">
            <li>Start the test. Your phone goes quiet and the ringer goes up.</li>
            <li>Leave your phone in the other room.</li>
            <li>
              Ask {people} to call{chosen.length > 1 && ', one at a time'}.
            </li>
          </ol>
          <button
            type="button"
            class="main"
            onClick={() => {
              bridge!.start(JSON.stringify(chosen), 'Test');
              setTesting(true);
            }}
          >
            Start the test
          </button>
        </>
      ) : (
        <>
          <p class="lead" role="status">
            {rang.length ? `${inSentence(rang)} called. Did you hear it?` : `Waiting for ${people} to call.`}
          </p>
          <ul class="allow">
            {chosen.map((person) => (
              <li key={person}>
                <strong>{person}</strong>
                {rang.includes(person) ? (
                  <span class="done" role="img" aria-label="Called">
                    <Icon name="check" />
                  </span>
                ) : (
                  <small>No call yet</small>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            class="main"
            disabled={rang.length < chosen.length}
            onClick={() => {
              left.current = true;
              update({ tested: setupKey('android', chosen) });
              onLeave();
            }}
          >
            {chosen.length > 1 ? 'I heard each one ring' : 'I heard it ring'}
          </button>
        </>
      )}
      <button
        type="button"
        class="text center"
        onClick={() => {
          left.current = true;
          onLeave();
        }}
      >
        Skip for now
      </button>
    </>
  );
}
