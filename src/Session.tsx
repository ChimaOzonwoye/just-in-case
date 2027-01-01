import { useLayoutEffect, useState } from 'preact/hooks';
import type { Screen } from './App';
import { Title } from './Title';
import { FaceDownPhone } from './art';
import { QUIET } from './phoneSteps';
import { clock, count, isSetUp, length, list, times, type Active, type Session, type State, type Why } from './state';

export const WHY: Record<Why, { label: string; note: string }> = {
  nothing: { label: 'Just in case', note: 'Nothing had come in' },
  waited: { label: 'A message or call', note: 'It could have waited' },
  urgent: { label: 'Something urgent', note: 'It could not wait' },
  needed: { label: 'I needed my phone', note: 'For something else' },
};

// Screens switch off for a moment when a phone is turned over or a call comes
// in. Anything shorter than this is not treated as picking the phone up.
const GLANCE = 5_000;
const FORGOTTEN = 3 * 60 * 60_000;

export const wasAway = (active: Active) => active.leftAt !== undefined && Date.now() - active.leftAt >= GLANCE;

const Reasons = ({ onPick }: { onPick: (why: Why) => void }) => (
  <div class="reasons">
    {(Object.keys(WHY) as Why[]).map((why) => (
      <button key={why} type="button" onClick={() => onPick(why)}>
        <strong>{WHY[why].label}</strong>
        {WHY[why].note}
      </button>
    ))}
  </div>
);

export function Running({ state, latest, update, onFinished }: Screen & { onFinished: (session: Session) => void }) {
  const active = state.active!;
  const [asking, setAsking] = useState(() => wasAway(active));
  const [ending, setEnding] = useState<{ end?: number }>();
  const [noted, setNoted] = useState(false);
  const away = active.leftAt === undefined ? 0 : Date.now() - active.leftAt;
  const people = list(state.people.map((person) => person.name));

  // A locked phone pauses the page before it can redraw, so this reads the
  // latest state directly instead of waiting for the next render. It listens from
  // the first moment, since people lock their phone right after they start.
  useLayoutEffect(() => {
    const watch = () => {
      const now = latest().active;
      if (!now) return;
      if (document.visibilityState === 'hidden') {
        if (now.leftAt === undefined) update({ active: { ...now, leftAt: Date.now() } });
      } else if (wasAway(now)) {
        setNoted(false);
        setAsking(true);
      } else if (now.leftAt !== undefined) {
        update({ active: { ...now, leftAt: undefined } });
      }
    };
    document.addEventListener('visibilitychange', watch);
    return () => document.removeEventListener('visibilitychange', watch);
  }, []);

  function note(why: Why) {
    update({ active: { ...active, leftAt: undefined, checks: [...active.checks, { at: Date.now(), why }] } });
    setAsking(false);
    setNoted(true);
  }

  function finish(end?: number) {
    if (active.checks.some((check) => check.why === 'urgent')) return close(true, end);
    setEnding({ end });
  }

  function close(urgent: boolean, end?: number) {
    const { activity, start, checks } = active;
    const session: Session = { activity, start, checks, urgent, ...(end === undefined ? {} : { end }) };
    update({ active: undefined, sessions: [...state.sessions, session] });
    onFinished(session);
  }

  if (ending) {
    return (
      <div class="ask" key="end">
        <Title>Did anything urgent come in?</Title>
        {state.words ? (
          <p class="lead">You said an emergency is: “{state.words}”</p>
        ) : (
          <p class="lead">You decide what counts. Have a look if you are not sure.</p>
        )}
        <div class="reasons">
          <button type="button" onClick={() => close(false, ending.end)}>
            <strong>No</strong>
            Nothing that could not wait
          </button>
          <button type="button" onClick={() => close(true, ending.end)}>
            <strong>Yes</strong>
            Something could not wait
          </button>
        </div>
        <button type="button" class="text center" onClick={() => setEnding(undefined)}>
          Back
        </button>
      </div>
    );
  }

  if (asking) {
    return (
      <div class="ask" key="ask">
        <Title>Why did you pick it up?</Title>
        <p class="lead">{away ? `You put it down ${length(away)} ago.` : 'One tap, then put it back down.'}</p>
        <Reasons onPick={note} />
        {away >= FORGOTTEN ? (
          <button type="button" class="main" onClick={() => finish()}>
            I finished a while ago
          </button>
        ) : (
          <button type="button" class="main" onClick={() => finish(Date.now())}>
            I’m finished
          </button>
        )}
        {!away && (
          <button type="button" class="text center" onClick={() => setAsking(false)}>
            Back
          </button>
        )}
      </div>
    );
  }

  return (
    <div class="running" key="running">
      <FaceDownPhone />
      <p class="since">
        {active.activity}, since {clock(active.start)}
      </p>
      <Title>Lock your phone and turn it over</Title>
      <p class="lead">Leave this page open. When you come back, one tap says why.</p>
      {isSetUp(state) ? (
        <p class="tip">
          Turn on {QUIET[state.phone!]} first. {people} can still get through.
        </p>
      ) : (
        <p class="tip">This page does not silence your phone or make a sound.</p>
      )}
      <p class="noted" role="status">
        {noted && (
          <>
            Noted. {count(active.checks.length, 'check')} so far.{' '}
            <button
              type="button"
              class="text"
              onClick={() => {
                update({ active: { ...active, checks: active.checks.slice(0, -1) } });
                setNoted(false);
              }}
            >
              Undo
            </button>
          </>
        )}
      </p>
      <div class="pair">
        <button type="button" class="outline" onClick={() => setAsking(true)}>
          I checked it
        </button>
        <button type="button" class="outline" onClick={() => finish(Date.now())}>
          I’m finished
        </button>
      </div>
    </div>
  );
}

export function checksLine({ checks }: Session): string {
  if (!checks.length) return 'You did not check your phone.';
  const idle = checks.filter((check) => check.why === 'nothing').length;
  const all = `You checked your phone ${times(checks.length)}`;
  if (!idle) return `${all}.`;
  if (checks.length === 1) return `${all}, just in case.`;
  return `${all}. ${idle === checks.length ? (idle === 2 ? 'Both were' : 'Every one was') : idle === 1 ? 'One was' : `${idle} were`} just in case.`;
}

export function Result({
  session,
  state,
  onDone,
}: {
  session: Session;
  state: State;
  onDone: () => void;
}) {
  return (
    <div class="result" key="result">
      <p class="since">
        {session.activity}
        {session.end !== undefined && `, ${length(session.end - session.start)}`}
      </p>
      <Title>{session.urgent ? 'Something urgent came in.' : 'Nothing urgent came in.'}</Title>
      <p class="lead">{checksLine(session)}</p>
      {session.urgent && !isSetUp(state) && (
        <a class="card link" href="#people" onClick={onDone}>
          <span>
            <strong>Make sure you hear it next time</strong>
            Choose who gets through
          </span>
        </a>
      )}
      <div class="push">
        <button type="button" class="main" onClick={onDone}>
          Done
        </button>
        <a class="text center" href="#history" onClick={onDone}>
          See all my sessions
        </a>
      </div>
    </div>
  );
}
