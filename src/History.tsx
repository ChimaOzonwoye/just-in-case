import { useState } from 'preact/hooks';
import type { Screen } from './App';
import { Dots, Icon } from './art';
import { tripsLine } from './Session';
import { bridge } from './phone';
import { Title } from './Title';
import { byActivity, comparison, length, whoNeeded, type Session } from './state';

const day = (time: number) =>
  new Date(time).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

export function History({ state, update, onDelete }: Screen & { onDelete: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [removed, setRemoved] = useState<Session>();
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
        <p class="lead">Put your phone away once, and your answer starts here.</p>
        <a class="main" href="#">
          Put my phone away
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
        <h2>Your sessions</h2>
        <ul class="rows">
          {[...sessions].reverse().map((session) => (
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
      </section>

      <section class="data">
        <p>Your history lives only {bridge ? 'on this phone' : 'in this browser'}. Delete it and it’s gone for good.</p>
        {deleting ? (
          <div class="pair" role="group" aria-label="Delete everything?">
            <button type="button" class="outline" ref={(button) => button?.focus()} onClick={() => setDeleting(false)}>
              Keep it
            </button>
            <button type="button" class="danger" onClick={onDelete}>
              Yes, delete it all
            </button>
          </div>
        ) : (
          <div class="pair">
            <button type="button" class="outline" onClick={download}>
              Save a copy
            </button>
            <button type="button" class="outline" onClick={() => setDeleting(true)}>
              Delete everything
            </button>
          </div>
        )}
      </section>
      {undo}
    </>
  );
}
