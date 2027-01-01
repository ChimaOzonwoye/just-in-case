import { useLayoutEffect, useState } from 'preact/hooks';
import type { Screen } from './App';
import { FaceDownPhone } from './art';
import { QUIET } from './phoneSteps';
import { Title } from './Title';
import {
  inSentence,
  isSetUp,
  length,
  startSentence,
  times,
  type Active,
  type Session,
  type State,
  type Why,
} from './state';

// Screens switch off for a moment when a phone is moved or a call comes in.
// Anything shorter than this is not treated as coming back.
const GLANCE = 5_000;
const FORGOTTEN = 3 * 60 * 60_000;

const wasAway = (active: Active) => active.leftAt !== undefined && Date.now() - active.leftAt >= GLANCE;
const quiet = (state: State) => (isSetUp(state) ? QUIET[state.phone!] : 'Do Not Disturb');

export function Running({ state, latest, update, onFinished }: Screen & { onFinished: (session: Session) => void }) {
  const active = state.active!;
  const [asking, setAsking] = useState(() => wasAway(active));
  const [ending, setEnding] = useState<{ end?: number }>();
  const away = active.leftAt === undefined ? 0 : Date.now() - active.leftAt;
  const person = inSentence(active.person);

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
        setAsking(true);
      } else if (now.leftAt !== undefined) {
        update({ active: { ...now, leftAt: undefined } });
      }
    };
    document.addEventListener('visibilitychange', watch);
    return () => document.removeEventListener('visibilitychange', watch);
  }, []);

  function trip(why: Why) {
    update({ active: { ...active, leftAt: undefined, trips: [...active.trips, why] } });
    setAsking(false);
  }

  function finish(end?: number) {
    if (active.trips.includes('person')) close(true, end);
    else setEnding({ end });
  }

  function close(needed: boolean, end?: number) {
    const { leftAt, ...rest } = active;
    const session: Session = { ...rest, needed, ...(end === undefined ? {} : { end }) };
    update({ active: undefined, sessions: [...state.sessions, session] });
    onFinished(session);
  }

  if (ending) {
    return (
      <div class="ask" key="end">
        <Title>Did {person} need you?</Title>
        <p class="lead">Check your calls and messages first.</p>
        <div class="reasons">
          <button type="button" onClick={() => close(false, ending.end)}>
            <strong>No</strong>
            It could wait
          </button>
          <button type="button" onClick={() => close(true, ending.end)}>
            <strong>Yes</strong>
            It couldn’t wait
          </button>
        </div>
        <button type="button" class="text center" onClick={() => setEnding(undefined)}>
          Back
        </button>
      </div>
    );
  }

  if (asking) {
    const reasons: [Why, string, string][] = [
      ['person', `${startSentence(active.person)} needed me`, 'It couldn’t wait'],
      ['habit', 'Just checking', 'Nothing was waiting for me'],
      ['needed', 'I needed my phone', 'Maps, music, a quick search'],
    ];
    return (
      <div class="ask" key="ask">
        <Title>What brought you back?</Title>
        <p class="lead">You left your phone alone for {length(away)}.</p>
        <div class="reasons">
          {reasons.map(([why, label, note]) => (
            <button key={why} type="button" onClick={() => trip(why)}>
              <strong>{label}</strong>
              {note}
            </button>
          ))}
        </div>
        <button
          type="button"
          class="main"
          onClick={() => finish(away >= FORGOTTEN ? undefined : Date.now())}
        >
          {away >= FORGOTTEN ? 'I was done a while ago' : 'I’m done'}
        </button>
      </div>
    );
  }

  return (
    <div class="running" key={active.trips.length}>
      <FaceDownPhone />
      <Title>{active.trips.length ? 'Now leave it there again' : 'Now leave it in another room'}</Title>
      <ol class="how">
        <li>
          Turn on {quiet(state)}.{isSetUp(state) && ` Only calls from ${person} get through.`}
        </li>
        <li>{active.person ? 'Turn your ringer up and lock your phone.' : 'Lock your phone.'}</li>
        <li>Put it somewhere you’d have to get up for.</li>
      </ol>
      {(active.activity === 'Studying' || active.activity === 'Work') && (
        <p class="tip">On a laptop? Close the social tabs too.</p>
      )}
      <button type="button" class="outline" onClick={() => finish(Date.now())}>
        I’m done
      </button>
    </div>
  );
}

export function tripsLine({ trips }: Session): string {
  if (!trips.length) return 'You left your phone alone the whole time.';
  const habit = trips.filter((why) => why === 'habit').length;
  const went = `You went back ${times(trips.length)}`;
  if (!habit) return `${went}.`;
  return habit === trips.length ? `${went}, just to check.` : `${went}, ${times(habit)} just to check.`;
}

export function Result({ session, state, onDone }: { session: Session; state: State; onDone: () => void }) {
  return (
    <div class="result" key="result">
      <p class="since">
        {session.activity}
        {session.end !== undefined && `, ${length(session.end - session.start)}`}
      </p>
      <Title>{session.needed ? `${startSentence(session.person)} needed you.` : 'It could wait.'}</Title>
      <p class="lead">{tripsLine(session)}</p>
      <p class="tip">Turn off {quiet(state)} to hear from everyone again.</p>
      <div class="push">
        <button type="button" class="main" onClick={onDone}>
          Done
        </button>
        <a class="text center" href="#history" onClick={onDone}>
          See how often it could wait
        </a>
      </div>
    </div>
  );
}
