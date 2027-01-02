import { useState } from 'preact/hooks';
import { Dots, PhoneDown } from './art';
import { animate } from './motion';
import { QUIET } from './phoneSteps';
import { allowed, bridge, readReport, readStatus, usePhone, type Report, type Status } from './phone';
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
    else if (knowsNoOneCame(active)) close(false, end);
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
        <p class="lead">{phone ? reachedLine(phone.report, active.people) : 'Check your calls and messages first.'}</p>
        <div class="reasons">
          <button type="button" onClick={() => close(false, ending.end)}>
            <strong>It could wait</strong>
            Nothing urgent
          </button>
          <button type="button" onClick={() => close(true, ending.end)}>
            <strong>It couldn’t wait</strong>
            Worth picking up for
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
      ['person', `${whoNeeded(active.people)} needed you`, 'It couldn’t wait'],
      ['habit', 'Just checking', 'No real reason'],
      ['needed', 'Something else', 'Music, maps, a quick search'],
    ];
    return (
      <div class="ask" key="ask">
        <Title>What brought you back?</Title>
        <p class="lead">You were away from your phone for {length(away)}.</p>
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
          {away >= FORGOTTEN ? 'I finished a while ago' : 'End session'}
        </button>
      </div>
    );
  }

  return (
    <div class="running" key={active.trips.length}>
      <div class="stage">
        <PhoneDown />
      </div>
      <Title>{active.trips.length ? 'Put it back down.' : 'Your phone can be put down now.'}</Title>
      <p class="lead">{promise(active.people, phone?.status)}</p>
      {!phone?.status.quiet && (
        <ol class="how">
          <li>
            Turn on {quiet(state)}.
            {phone?.status.problem && <small>It couldn’t turn on by itself ({phone.status.problem}).</small>}
          </li>
          {active.people.length > 0 && <li>Turn your sound up.</li>}
          <li>Lock your phone and leave it out of reach.</li>
        </ol>
      )}
      {!bridge && (active.activity === 'Studying' || active.activity === 'Work') && (
        <p class="tip">Using a laptop? Close the distracting tabs too.</p>
      )}
      <button type="button" class="outline" onClick={() => finish(Date.now())}>
        End session
      </button>
    </div>
  );
}

function promise(people: string[], status?: Status): string {
  if (status?.muted) return 'Your phone is on total silence, so no one can get through. Turn that off in your sound settings.';
  if (!people.length) return 'Nothing to check, and no “just in case.”';
  const how = status && !status.notifications ? 'calls' : 'calls or messages you';
  return `There’s no “just in case” now. If ${inSentence(people, 'or')} ${how}, you’ll be notified.`;
}

// Only the Android app can tell, and only once it may see who is reaching out.
function knowsNoOneCame({ people }: Active): boolean {
  const report = readReport();
  return !!report && people.length > 0 && allowed(readStatus()) && !report.rang.length && !report.wrote.length;
}

function reachedLine({ rang, wrote, silenced }: Report, people: string[]): string {
  const lines = [];
  if (rang.length) lines.push(`${inSentence([...new Set(rang)])} called.`);
  if (wrote.length) lines.push(`${inSentence([...new Set(wrote)])} messaged you.`);
  if (!lines.length && people.length) lines.push(`Nothing from ${inSentence(people, 'or')}.`);
  if (silenced) lines.push(`${silenced} other ${silenced === 1 ? 'call' : 'calls'} stayed quiet.`);
  return lines.join(' ');
}

// Each time they came back took one unlock, and so did finishing. Only what is
// left over went unmentioned.
export function unlocksLine({ unlocks = 0, trips }: Session): string {
  const more = unlocks - trips.length - 1;
  return more > 0 ? ` You ${trips.length ? 'also ' : ''}unlocked your phone ${times(more)} without opening Just in Case.` : '';
}

export function tripsLine({ trips }: Session): string {
  if (!trips.length) return 'You didn’t pick up your phone once.';
  const habit = trips.filter((why) => why === 'habit').length;
  const went = `You picked up your phone ${times(trips.length)}`;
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
        {bridge && `${reachedLine(readReport()!, session.people)} `}
        {unlocksLine(session) && !session.trips.length ? '' : tripsLine(session)}
        {unlocksLine(session)}
      </p>
      {sessions.length > 1 && (
        <div class="sofar">
          <Dots sessions={sessions} />
          <p>
            It could wait {waited} of {sessions.length} times so far.
          </p>
        </div>
      )}
      <p class="tip">
        {bridge ? 'Just in Case is off. Your notifications are back to normal.' : `Turn off ${quiet(state)} to hear from everyone again.`}
      </p>
      <div class="push">
        <button type="button" class="main" onClick={onDone}>
          Done
        </button>
        <button type="button" class="text center" onClick={onHistory}>
          View history
        </button>
      </div>
    </div>
  );
}
