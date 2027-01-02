import { useState } from 'preact/hooks';
import type { Screen } from './App';
import { Dots, Icon } from './art';
import { tripsLine } from './Session';
import { bridge } from './phone';
import { Title } from './Title';
import { byActivity, comparison, length, whoNeeded, type Session } from './state';

const date = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
const day = (time: number) => date.format(time);

// Long lists are slow to draw on older phones.
const PAGE = 30;

export function History({ state, update, onDelete }: Screen & { onDelete: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [removed, setRemoved] = useState<Session>();
  const [shown, setShown] = useState(PAGE);
  const { sessions } = state;
  const needed = sessions.filter((session) => session.needed).length;
  const groups = new Set(sessions.map((session) => JSON.stringify(session.people)));
  const who = groups.size === 1 ? whoNeeded(sessions[0].people) : 'Someone';
  const compared = comparison(byActivity(sessions));

  function download() {
    if (bridge) return bridge.save(JSON.stringify(sessions, null, 2));
    const url = URL.createObjectURL(new Blob([JSON.stringify(sessions, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'just-in-case.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const undo = (
    <div class="undo" role="status">
      {removed && (
        <p>
          Session removed
          <button
            type="button"
            onClick={() => {
              update({ sessions: [...sessions, removed].sort((a, b) => a.start - b.start) });
              setRemoved(undefined);
            }}
          >
            Undo
          </button>
        </p>
      )}
    </div>
  );

  if (!sessions.length) {
    return (
      <>
        <Title>How often can it wait?</Title>
        <p class="lead">Finish your first session to find out.</p>
        <a class="main" href="#">
          Start a session
        </a>
        {undo}
      </>
    );
  }

  return (
    <>
      <Title>
        {who} needed you {needed} of {sessions.length} {sessions.length === 1 ? 'time' : 'times'}.
      </Title>
      <Dots sessions={sessions} />
      {compared && <p class="lead">{compared}</p>}

      <section class="card">
        <h2>Sessions</h2>
        <ul class="rows">
          {[...sessions].reverse().slice(0, shown).map((session) => (
            <li key={session.start}>
              <Icon name={session.activity} />
              <div>
                <strong>
                  {session.activity}
                  {session.end !== undefined && `, ${length(session.end - session.start)}`}
                </strong>
                <span>
                  {session.needed ? `${whoNeeded(session.people)} needed you.` : 'It could wait.'}{' '}
                  {session.trips.length > 0 && tripsLine(session)}
                </span>
                <small>{day(session.start)}</small>
              </div>
              <button
                type="button"
                class="round"
                aria-label={`Remove ${session.activity}, ${day(session.start)}`}
                onClick={() => {
                  setRemoved(session);
                  update({ sessions: sessions.filter((other) => other !== session) });
                }}
              >
                <Icon name="close" />
              </button>
            </li>
          ))}
        </ul>
        {sessions.length > shown && (
          <button type="button" class="text center" onClick={() => setShown(shown + PAGE)}>
            Show older sessions
          </button>
        )}
      </section>

      <section class="data">
        <p>{deleting ? 'Delete all your sessions? You can’t undo this.' : `Saved only ${bridge ? 'on this phone' : 'in this browser'}.`}</p>
        {deleting ? (
          <div class="pair" role="group" aria-label="Delete history?">
            <button type="button" class="outline" ref={(button) => button?.focus()} onClick={() => setDeleting(false)}>
              Cancel
            </button>
            <button type="button" class="danger" onClick={onDelete}>
              Delete
            </button>
          </div>
        ) : (
          <div class="pair">
            <button type="button" class="outline" onClick={download}>
              Export
            </button>
            <button type="button" class="outline" onClick={() => setDeleting(true)}>
              Delete history
            </button>
          </div>
        )}
      </section>
      {undo}
    </>
  );
}
