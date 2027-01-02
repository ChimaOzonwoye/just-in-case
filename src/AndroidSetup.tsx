import { useEffect, useRef, useState } from 'preact/hooks';
import type { Screen } from './App';
import { Icon } from './art';
import { allowed, bridge, usePhone, type Permission } from './phone';
import { Title } from './Title';
import { inSentence, setupKey } from './state';

const PERMISSIONS: [Permission, string, string][] = [
  ['contacts', 'Recognize their calls', 'Matches phone calls to the people you chose.'],
  [
    'notifications',
    'Recognize their messages',
    'Checks the name on new notifications, in any app, during a session. Never stores what they say.',
  ],
  ['dnd', 'Silence everything else', 'Turns Do Not Disturb on when you start and off when you finish.'],
];

// Android needs three approvals. After those, the app does on its own what the
// web version can only describe.
export function AndroidSetup({ state, update, onLeave }: Screen & { onLeave: () => void }) {
  const { status, report } = usePhone()!;
  const [asked, setAsked] = useState(false);
  const [testing, setTesting] = useState(false);
  const left = useRef(false);
  const chosen = state.people!;
  const people = inSentence(chosen);
  const heard = chosen.filter((person) => report.rang.includes(person) || report.wrote.includes(person));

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
                  <button
                    type="button"
                    aria-label={`Allow: ${title}`}
                    onClick={() => {
                      if (what === 'notifications') setAsked(true);
                      bridge!.allow(what);
                    }}
                  >
                    Allow
                  </button>
                )}
              </li>
            ))}
          </ul>
          {asked && !status.notifications && (
            <div class="notice">
              <p>
                <strong>Couldn’t turn on messages?</strong> Android holds this back for apps from outside Google Play. Open
                the app’s settings, tap the three dots at the top, then Allow restricted settings. Then come back and tap
                Allow again.
              </p>
              <button type="button" class="text" onClick={() => bridge!.allow('unlock')}>
                Open app settings
              </button>
            </div>
          )}
        </>
      ) : !testing ? (
        <>
          <p class="lead">Try it before you rely on it.</p>
          <ol class="how">
            <li>Start the test. Everything else goes quiet.</li>
            <li>Put your phone where you plan to leave it.</li>
            <li>
              Ask {people} to call or message you{chosen.length > 1 && ', one at a time'}.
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
            {heard.length ? `${inSentence(heard)} got through. Did you hear it?` : `Waiting for ${people} to call or message.`}
          </p>
          <ul class="allow">
            {chosen.map((person) => (
              <li key={person}>
                <strong>{person}</strong>
                {heard.includes(person) ? (
                  <span class="done" role="img" aria-label="Got through">
                    <Icon name="check" />
                  </span>
                ) : (
                  <small>Not yet</small>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            class="main"
            disabled={heard.length < chosen.length}
            onClick={() => {
              left.current = true;
              update({ tested: setupKey('android', chosen) });
              onLeave();
            }}
          >
            {chosen.length > 1 ? 'I heard each one' : 'I heard it'}
          </button>
        </>
      )}
      {status.problem && <p class="fine">Your phone reported a problem: {status.problem}</p>}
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
