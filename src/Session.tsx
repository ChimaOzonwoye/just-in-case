import { useState } from 'preact/hooks';
import { Dots, PhoneDown } from './art';
import { animate } from './motion';
import { QUIET } from './phoneSteps';
import { bridge, readReport, usePhone, type Report, type Status } from './phone';
import { Title } from './Title';
import {
  inSentence,
  isSetUp,
  length,
  times,
  whoNeeded,
  type Active,
  type Session,
  type State,
  type Why,
} from './state';

// Screens switch off for a moment when a phone is moved or a call comes in.
// Anything shorter than this is not treated as coming back.
const GLANCE = 5_000;
const FORGOTTEN = 3 * 60 * 60_000;

export const wasAway = (active: Active) => active.leftAt !== undefined && Date.now() - active.leftAt >= GLANCE;
const quiet = (state: State) => (isSetUp(state) && !bridge ? QUIET[state.phone!] : 'Do Not Disturb');

interface RunningProps {
  state: State;
  asking: boolean;
  onTrip: (active: Active) => void;
  onFinished: (session: Session) => void;
}

export function Running({ state, asking, onTrip, onFinished }: RunningProps) {
  const active = state.active!;
  const [ending, setEnding] = useState<{ end?: number }>();
  const phone = usePhone();
  const away = active.leftAt === undefined ? 0 : Date.now() - active.leftAt;

  const trip = (why: Why) => onTrip({ ...active, leftAt: undefined, trips: [...active.trips, why] });

  function finish(end?: number) {
    if (active.trips.includes('person')) close(true, end);
    else animate('forward', () => setEnding({ end }));
  }

  function close(needed: boolean, end?: number) {
    const { leftAt, ...rest } = active;
    const report = readReport();
    onFinished({
      ...rest,
      needed,
      ...(end === undefined ? {} : { end }),
      ...(report && { silenced: report.silenced, unlocks: report.unlocks }),
    });
  }

  if (ending) {
    return (
      <div class="ask" key="end">
        <Title>Did {inSentence(active.people, 'or')} need you?</Title>
        <p class="lead">{phone && `${reachedLine(phone.report, active.people)} `}Check your calls and messages first.</p>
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
        <button type="button" class="text center" onClick={() => animate('back', () => setEnding(undefined))}>
          Back
        </button>
      </div>
    );
  }

  if (asking) {
    const reasons: [Why, string, string][] = [
      ['person', `${whoNeeded(active.people)} needed me`, 'It couldn’t wait'],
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
      <div class="stage">
        <PhoneDown />
      </div>
      <Title>{active.trips.length ? 'Now put it away again' : 'Now put your phone away'}</Title>
      <ol class="how">
        {phone?.status.quiet ? (
          <li>{quietLine(phone.status, active.people)}</li>
        ) : (
          <li>
            Turn on {quiet(state)}.
            {!phone && isSetUp(state) && ` Only ${inSentence(active.people)} can get through.`}
          </li>
        )}
        <li>{active.people.length && !phone?.status.quiet ? 'Turn your sound up and lock your phone.' : 'Lock your phone.'}</li>
        <li>Put it out of reach.</li>
      </ol>
      {phone?.status.problem && <p class="fine">Your phone reported a problem: {phone.status.problem}</p>}
      {(active.activity === 'Studying' || active.activity === 'Work') && (
        <p class="tip">On a laptop? Close the social tabs too.</p>
      )}
      <button type="button" class="outline" onClick={() => finish(Date.now())}>
        I’m done
      </button>
    </div>
  );
}

function quietLine({ notifications, muted }: Status, people: string[]): string {
  if (muted) return 'Your phone is set to total silence, so nothing can sound. Turn that off in its sound settings.';
  if (!people.length) return 'Do Not Disturb is on. Nothing will sound.';
  const what = notifications ? 'calls and messages' : 'phone calls';
  return `Do Not Disturb is on. You’ll still hear ${what} from ${inSentence(people)}.`;
}

function reachedLine({ rang, wrote, silenced }: Report, people: string[]): string {
  const lines = [];
  if (rang.length) lines.push(`${inSentence([...new Set(rang)])} called.`);
  if (wrote.length) lines.push(`${inSentence([...new Set(wrote)])} sent a message.`);
  if (!lines.length && people.length) lines.push(`Nothing from ${inSentence(people, 'or')}.`);
  if (silenced) lines.push(`${silenced} other ${silenced === 1 ? 'call' : 'calls'} stayed quiet.`);
  return lines.join(' ');
}

// Each time they came back took one unlock, and so did finishing. Only what is
// left over went unmentioned.
export function unlocksLine({ unlocks = 0, trips }: Session): string {
  const more = unlocks - trips.length - 1;
  return more > 0 ? ` You ${trips.length ? 'also ' : ''}unlocked your phone ${times(more)} without coming here.` : '';
}

export function tripsLine({ trips }: Session): string {
  if (!trips.length) return 'You left your phone alone the whole time.';
  const habit = trips.filter((why) => why === 'habit').length;
  const went = `You went back ${times(trips.length)}`;
  if (!habit) return `${went}.`;
  return habit === trips.length ? `${went}, just to check.` : `${went}, ${times(habit)} just to check.`;
}

interface ResultProps {
  session: Session;
  state: State;
  onDone: () => void;
  onHistory: () => void;
}

export function Result({ session, state, onDone, onHistory }: ResultProps) {
  const { sessions } = state;
  const waited = sessions.filter(({ needed }) => !needed).length;
  return (
    <div class="result" key="result">
      <p class="since">
        {session.activity}
        {session.end !== undefined && `, ${length(session.end - session.start)}`}
      </p>
      <Title>{session.needed ? `${whoNeeded(session.people)} needed you.` : 'It could wait.'}</Title>
      <p class="lead">
        {unlocksLine(session) && !session.trips.length ? '' : tripsLine(session)}
        {unlocksLine(session)}
      </p>
      {sessions.length > 1 && (
        <div class="sofar">
          <Dots sessions={sessions} />
          <p>
            So far, it could wait {waited} of {sessions.length} times.
          </p>
        </div>
      )}
      <p class="tip">
        {bridge ? 'Your phone is back to how it was.' : `Turn off ${quiet(state)} to hear from everyone again.`}
      </p>
      <div class="push">
        <button type="button" class="main" onClick={onDone}>
          Done
        </button>
        <button type="button" class="text center" onClick={onHistory}>
          See your history
        </button>
      </div>
    </div>
  );
}
