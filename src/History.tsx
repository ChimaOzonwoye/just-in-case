import { Title } from './Title';
import { useState } from 'preact/hooks';
import type { Screen } from './App';
import { checksLine, WHY } from './Session';
import { byActivity, clock, comparison, count, length, perHour, type Why } from './state';

const day = (time: number) =>
  new Date(time).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

export function History({ state, update, onDelete }: Screen & { onDelete: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const { sessions } = state;
  const checks = sessions.flatMap((session) => session.checks);
  const urgent = sessions.filter((session) => session.urgent).length;
  const rows = byActivity(sessions);
  const compared = comparison(rows);

  function download() {
    const { people, words, sessions } = state;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ people, words, sessions }, null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'just-in-case.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      {sessions.length === 0 ? (
        <>
          <Title>Nothing here yet</Title>
          <p class="lead">
            Each time you put your phone down, this page keeps count of how often you checked it and whether anything
            was urgent.
          </p>
          <a class="main" href="#">
            Put my phone down
          </a>
        </>
      ) : (
        <>
          <Title>
            {count(sessions.length, 'session')}. {urgent === 0 ? 'Nothing urgent.' : `${urgent} had something urgent.`}
          </Title>
          {compared && <p class="lead">{compared}</p>}

          <section class="card">
            <h2>{checks.length ? `Why you checked, ${checks.length} in all` : 'You have not checked once'}</h2>
            {checks.length > 0 && (
              <ul class="bars">
                {(Object.keys(WHY) as Why[]).map((why) => {
                  const number = checks.filter((check) => check.why === why).length;
                  return (
                    <li key={why}>
                      <span>{WHY[why].label}</span>
                      <span>{number}</span>
                      <i>
                        <b data-why={why} style={{ width: `${(number / checks.length) * 100}%` }} />
                      </i>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {rows.length > 0 && (
            <section class="card">
              <h2>By activity</h2>
              <ul class="rows">
                {rows.map((row) => (
                  <li key={row.activity}>
                    <strong>{row.activity}</strong>
                    <span>
                      {length(row.ms)}, {count(row.checks, 'check')}
                      {row.ms >= 3_600_000 && `, ${Math.round(perHour(row) * 10) / 10} an hour`}
                    </span>
                  </li>
                ))}
              </ul>
              {!compared && <p class="fine">Spend an hour on two activities to see how they compare.</p>}
            </section>
          )}

          <section class="card">
            <h2>Sessions</h2>
            <ul class="rows">
              {[...sessions].reverse().map((session) => (
                <li key={session.start}>
                  <strong>
                    {session.activity}
                    {session.end !== undefined && `, ${length(session.end - session.start)}`}
                  </strong>
                  <span>
                    {day(session.start)}, {clock(session.start)}. {checksLine(session)}
                    {session.urgent && ' Something urgent came in.'}
                  </span>
                  <button
                    type="button"
                    class="text"
                    aria-label={`Remove ${session.activity}, ${day(session.start)}, ${clock(session.start)}`}
                    onClick={() => update({ sessions: sessions.filter((other) => other !== session) })}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <section class="data">
        <h2>Your data</h2>
        <p>Everything is kept in this browser. Clearing its data, or deleting here, removes it for good.</p>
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
