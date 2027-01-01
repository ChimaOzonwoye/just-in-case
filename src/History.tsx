import { useState } from 'preact/hooks';
import type { Screen } from './App';
import { tripsLine } from './Session';
import { Title } from './Title';
import { byActivity, comparison, length, startSentence } from './state';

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
  const { sessions } = state;
  const needed = sessions.filter((session) => session.needed).length;
  const names = new Set(sessions.map((session) => session.person));
  const who = names.size === 1 ? startSentence([...names][0]) : 'Someone';
  const compared = comparison(byActivity(sessions));

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(sessions, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'just-in-case.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!sessions.length) {
    return (
      <>
        <Title>How often can it wait?</Title>
        <p class="lead">Put your phone away once, and your answer starts here.</p>
        <a class="main" href="#">
          Put my phone away
        </a>
      </>
    );
  }

  return (
    <>
      <Title>
        {who} needed you {needed} of {sessions.length} {sessions.length === 1 ? 'time' : 'times'}.
      </Title>
      <div class="dots" aria-hidden="true">
        {sessions.slice(-60).map((session) => (
          <i key={session.start} data-needed={session.needed} />
        ))}
      </div>
      {compared && <p class="lead">{compared}</p>}

      <section class="card">
        <h2>Your sessions</h2>
        <ul class="rows">
          {[...sessions].reverse().map((session) => (
            <li key={session.start}>
              <strong>
                {session.activity}
                {session.end !== undefined && `, ${length(session.end - session.start)}`}
              </strong>
              <span>
                {session.needed ? `${startSentence(session.person)} needed you.` : 'It could wait.'} {tripsLine(session)}
              </span>
              <span class="meta">
                {day(session.start)}
                <button
                  type="button"
                  class="text"
                  aria-label={`Remove ${session.activity}, ${day(session.start)}`}
                  onClick={() => update({ sessions: sessions.filter((other) => other !== session) })}
                >
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section class="data">
        <p>Your history lives only in this browser. Delete it and it’s gone for good.</p>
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
    </>
  );
}
