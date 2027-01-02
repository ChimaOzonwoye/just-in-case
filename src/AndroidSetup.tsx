import { useState } from 'preact/hooks';
import type { Screen } from './App';
import { Icon } from './art';
import { allowed, bridge, usePhone, type Permission } from './phone';
import { Title } from './Title';
import { inSentence } from './state';

// Android needs three approvals. After those, the app does on its own what the
// web version can only describe.
export function AndroidSetup({ state, onLeave }: Screen & { onLeave: () => void }) {
  const { status } = usePhone()!;
  const [asked, setAsked] = useState(false);
  const people = inSentence(state.people!);
  const permissions: [Permission, string, string][] = [
    ['contacts', 'Contacts and calls', `Knows when it’s ${people} calling.`],
    ['notifications', 'Notifications', `Knows when a message is from ${people}. What it says is never saved.`],
    ['dnd', 'Do Not Disturb', 'Silences everything else, then turns itself off when you finish.'],
  ];
  const ready = allowed(status);

  return (
    <>
      <a class="back" href="#">
        <Icon name="back" />
        Back
      </a>
      <Title>{ready ? 'You’re all set' : `Let ${people} through`}</Title>
      <p class="lead">
        {ready
          ? `${people} can always reach you. From now on, it takes one tap to start.`
          : 'Turn these on once. Just in Case takes care of the rest.'}
      </p>
      <ul class="allow">
        {permissions.map(([what, title, note]) => (
          <li key={what}>
            <span>
              <strong>{title}</strong>
              {note}
            </span>
            {status[what] ? (
              <span class="done" role="img" aria-label="On">
                <Icon name="check" />
              </span>
            ) : (
              <button
                type="button"
                aria-label={`Allow ${title}`}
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
            <strong>Can’t turn on notifications?</strong> Android locks this for apps from outside Google Play. In app
            settings, tap the three dots, then Allow restricted settings. Come back and tap Allow again.
          </p>
          <button type="button" class="text" onClick={() => bridge!.allow('unlock')}>
            Open app settings
          </button>
        </div>
      )}
      {ready ? (
        <>
          <button type="button" class="main" onClick={onLeave}>
            Start session
          </button>
          <button type="button" class="text center" onClick={() => bridge!.hear()}>
            Play the alert sound
          </button>
        </>
      ) : (
        <button type="button" class="text center" onClick={onLeave}>
          Start without these
        </button>
      )}
    </>
  );
}
