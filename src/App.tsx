import type { TargetedSubmitEvent } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { load, save, type Definition } from './storage';

// An installed iPhone app does not share storage with Safari, so answers typed
// in the browser would be missing after installing.
const shouldInstallFirst = 'standalone' in navigator && !navigator.standalone && navigator.maxTouchPoints > 0;

type Status = 'loading' | 'editing' | 'saved' | 'unavailable';

export function App() {
  const [status, setStatus] = useState<Status>('loading');
  const [definition, setDefinition] = useState<Definition>();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    load('definition').then(
      (found) => {
        setDefinition(found);
        setDraft(found?.text ?? '');
        setStatus(found ? 'saved' : 'editing');
      },
      () => setStatus('unavailable'),
    );
  }, []);

  useLayoutEffect(() => {
    if (moveFocus.current) heading.current?.focus();
    moveFocus.current = false;
  }, [status]);

  function show(next: Status) {
    moveFocus.current = true;
    setError('');
    setStatus(next);
  }

  async function submit(event: TargetedSubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) {
      setError('Write your answer first, then save it.');
      return;
    }
    const next = { text, savedAt: new Date().toISOString() };
    try {
      await save('definition', next);
    } catch {
      setError('Your answer could not be saved on this device. It is still here, so you can try again.');
      return;
    }
    setDefinition(next);
    setDraft(text);
    show('saved');
  }

  return (
    <>
      <header>Just in Case</header>
      <main>
        {shouldInstallFirst && (
          <aside>
            <strong>Add this app to your Home Screen first.</strong> In your browser, open the Share menu and choose Add to
            Home Screen. Answers you write here will not move to the installed app.
          </aside>
        )}

        {status === 'unavailable' && (
          <>
            <h1>Your answers cannot be saved here</h1>
            <p>This browser is not letting the app store anything. Leaving private browsing may help.</p>
          </>
        )}

        {status === 'editing' && (
          <form onSubmit={submit} noValidate>
            <h1 ref={heading} tabIndex={-1}>
              <label for="definition">What counts as an emergency for you?</label>
            </h1>
            <p id="hint">Use your own words. There is no right answer.</p>
            <textarea
              id="definition"
              rows={6}
              value={draft}
              aria-describedby={error ? 'hint error' : 'hint'}
              aria-invalid={Boolean(error)}
              onInput={(event) => setDraft(event.currentTarget.value)}
            />
            <p id="error" class="error" role="alert">
              {error}
            </p>
            <div class="actions">
              <button type="submit">Save my answer</button>
              {definition && (
                <button
                  type="button"
                  class="quiet"
                  onClick={() => {
                    setDraft(definition.text);
                    show('saved');
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        {status === 'saved' && definition && (
          <>
            <h1 ref={heading} tabIndex={-1}>
              An emergency, in your words
            </h1>
            <blockquote>{definition.text}</blockquote>
            <div class="actions">
              <button type="button" class="quiet" onClick={() => show('editing')}>
                Change my answer
              </button>
            </div>
          </>
        )}
      </main>
      <footer>Your answer stays on this device.</footer>
    </>
  );
}
