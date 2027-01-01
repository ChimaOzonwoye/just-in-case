import type { Ref } from 'preact';
import { useState } from 'preact/hooks';
import type { Rules } from './rules';
import { access, CHECKED, PHONES, SOURCES, setupSteps, summary, tickId, type Phone } from './phoneSteps';

interface Props {
  rules: Rules;
  heading: Ref<HTMLHeadingElement>;
  onChange: (rules: Rules) => void;
  onBack: () => void;
}

const checked = new Date(`${CHECKED}T00:00:00Z`).toLocaleDateString('en', { dateStyle: 'long', timeZone: 'UTC' });

// The browser can tell an iPhone apart, but not one Android maker from another.
const detected: Phone | undefined = /iPhone/.test(navigator.userAgent) ? 'iphone' : undefined;

export function Setup({ rules, heading, onChange, onBack }: Props) {
  const [place, setPlace] = useState(rules.situations[0]);
  const phone = rules.phone ?? detected;
  const steps = phone ? setupSteps(rules, phone, place) : [];
  const done = steps.filter((step) => rules.ticks.includes(tickId(phone!, place, step)));
  const allowed = access(rules, place);
  const someoneGetsThrough = allowed.texts.length + allowed.calls.length + allowed.repeats.length > 0;

  function toggle(id: string) {
    const ticks = rules.ticks.includes(id) ? rules.ticks.filter((tick) => tick !== id) : [...rules.ticks, id];
    onChange({ ...rules, ticks });
  }

  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        Set up your phone
      </h1>
      <p>Your phone does the filtering. These steps match it to your answers.</p>

      <fieldset>
        <legend>Your phone</legend>
        <div class="chips">
          {(Object.keys(PHONES) as Phone[]).map((name) => (
            <button
              key={name}
              type="button"
              class="chip"
              aria-pressed={phone === name}
              onClick={() => onChange({ ...rules, phone: name })}
            >
              {PHONES[name]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Situation</legend>
        <div class="chips">
          {rules.situations.map((name) => (
            <button key={name} type="button" class="chip" aria-pressed={place === name} onClick={() => setPlace(name)}>
              {name}
            </button>
          ))}
        </div>
      </fieldset>

      <section class="allowed">
        <h2>Who gets through</h2>
        {summary(allowed).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </section>

      {phone ? (
        <>
          <h2>
            Steps{' '}
            <span class="count" role="status">
              {done.length} of {steps.length} done
            </span>
          </h2>
          <ol class="steps">
            {steps.map((step) => {
              const id = tickId(phone, place, step);
              return (
                <li key={id}>
                  <label>
                    <input type="checkbox" checked={rules.ticks.includes(id)} onChange={() => toggle(id)} />
                    <span>
                      {step.text}
                      {step.note && <small>{step.note}</small>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ol>
          {done.length === steps.length && (
            <div class="finished" role="status">
              <h2>You can put your phone down now.</h2>
              <p>
                {someoneGetsThrough
                  ? 'There is no just in case left to keep your screen on. You heard it work, so if someone you let through needs you, you will hear it.'
                  : 'You chose to let everything wait, so there is nothing to check for.'}
              </p>
            </div>
          )}
          <p class="source">
            Steps checked on {checked} against{' '}
            {SOURCES[phone].map((source, index) => (
              <>
                {index > 0 && ' and '}
                <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                  {source.name}
                </a>
              </>
            ))}
            . Names can differ on your version.
          </p>
        </>
      ) : (
        <p>
          Pick your phone to see the steps. On another Android phone, search Settings for Do Not Disturb and use the list
          above.
        </p>
      )}

      <div class="actions">
        <button type="button" class="quiet" onClick={onBack}>
          Back to my pattern
        </button>
      </div>
    </>
  );
}
