import type { Screen } from './App';
import { Icon } from './art';
import { CHECKED, guessPhone, phoneGuide, PHONES, SOURCES } from './phoneSteps';
import { Title } from './Title';
import { inSentence, isSetUp, setupKey, type Phone } from './state';

// Shown once, on the way to the first session with someone. Hearing the ring
// is what makes it possible to leave the phone in another room.
export function Setup({ state, update, onLeave }: Screen & { onLeave: () => void }) {
  const phone = state.phone ?? guessPhone();
  const chosen = state.person!;
  const person = inSentence(chosen);

  return (
    <>
      <a class="back" href="#">
        <Icon name="back" />
        Back
      </a>
      <Title>Make sure you hear {person}</Title>
      <p class="lead">Do this once. After that, their calls ring and everything else stays quiet.</p>
      <div class="choices" role="group" aria-label="Your phone">
        {(Object.keys(PHONES) as Phone[]).map((name) => (
          <button key={name} type="button" aria-pressed={name === phone} onClick={() => update({ phone: name })}>
            {PHONES[name]}
          </button>
        ))}
      </div>
      {phone && (
        <>
          <ol class="steps">
            {phoneGuide(phone, person).map(({ text, note }) => (
              <li key={text}>
                {text}
                {note && <small>{note}</small>}
              </li>
            ))}
            <li>Turn your ringer up, leave your phone in the other room, and ask {person} to call.</li>
          </ol>
          <p class="fine">
            Menu looks different? See{' '}
            {SOURCES[phone].map(({ name, url }, index) => (
              <>
                {index > 0 && ' or '}
                <a href={url} target="_blank" rel="noreferrer">
                  {name}
                </a>
              </>
            ))}
            . Steps from{' '}
            {new Date(`${CHECKED}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.
          </p>
          <button
            type="button"
            class="main"
            onClick={() => {
              update({ phone, tested: setupKey(phone, chosen) });
              onLeave();
            }}
          >
            I heard it ring
          </button>
        </>
      )}
      {!isSetUp(state) && (
        <button type="button" class="text center" onClick={onLeave}>
          Skip for now
        </button>
      )}
    </>
  );
}
