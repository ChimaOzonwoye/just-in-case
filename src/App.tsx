import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon, Logo } from './art';
import { History } from './History';
import { People, Setup } from './People';
import { Result, Running } from './Session';
import { Start, Welcome } from './Start';
import { ACTIVITIES, clear, load, save, type Session, type State } from './state';

export interface Screen {
  state: State;
  latest: () => State;
  update: (change: Partial<State>) => void;
}

const TABS = [
  { view: '', icon: 'start', label: 'Start' },
  { view: 'history', icon: 'history', label: 'History' },
  { view: 'people', icon: 'people', label: 'People' },
];

const SCENES = ['study', 'work', 'people'];
const sceneOf = (activity: string) => SCENES[ACTIVITIES.indexOf(activity)] ?? 'other';

// Views live in the address, so the phone's own back button moves between them
// instead of closing the app.
const currentView = () => location.hash.slice(1);

export function App() {
  const [state, setState] = useState(load);
  const [saved, setSaved] = useState(true);
  const [view, setView] = useState(currentView);
  const [finished, setFinished] = useState<Session>();
  const latest = useRef(state);

  function replace(next: State) {
    latest.current = next;
    setState(next);
  }

  function update(change: Partial<State>) {
    const next = { ...latest.current, ...change };
    setSaved(save(next));
    replace(next);
  }

  useEffect(() => {
    const show = () => setView(currentView());
    // Another open copy may have saved something newer.
    const sync = () => replace(load());
    addEventListener('hashchange', show);
    addEventListener('storage', sync);
    return () => {
      removeEventListener('hashchange', show);
      removeEventListener('storage', sync);
    };
  }, []);

  const screen = { state, latest: () => latest.current, update };
  const inSession = !!state.active || !!finished;
  const welcome = !state.welcomed || view === 'how';
  const tab = view === 'setup' ? 'people' : TABS.some((item) => item.view === view) ? view : '';

  let body;
  if (state.active) body = <Running {...screen} onFinished={setFinished} />;
  else if (finished)
    body = <Result session={finished} state={state} onDone={() => setFinished(undefined)} />;
  else if (welcome)
    body = (
      <Welcome
       
        onDone={() => {
          update({ welcomed: true });
          location.hash = '';
        }}
      />
    );
  else if (view === 'history')
    body = (
      <History
        {...screen}
        onDelete={() => {
          replace(clear());
          location.hash = '';
        }}
      />
    );
  else if (view === 'setup' && state.people.length) body = <Setup {...screen} />;
  else if (tab === 'people') body = <People {...screen} />;
  else body = <Start {...screen} />;

  const scene = inSession || (!welcome && tab === '') ? sceneOf(finished?.activity ?? state.active?.activity ?? state.activity) : 'study';

  return (
    <div class="page" data-scene={scene}>
      <header>
        <div>
          <a class="brand" href="#">
            <Logo />
            Just in Case
          </a>
          {!inSession && !welcome && (
            <nav aria-label="Main">
              {TABS.map(({ view: target, icon, label }) => (
                <a key={target} href={`#${target}`} aria-current={tab === target ? 'page' : undefined}>
                  <Icon name={icon} />
                  {label}
                </a>
              ))}
            </nav>
          )}
        </div>
      </header>
      <main>
        {!saved && (
          <p class="notice" role="alert">
            This browser is not letting the app save. You can keep going, but it may be gone next time.
          </p>
        )}
        {!inSession && <p class="fine desktop">Made for your phone. Open this page there to use it for real.</p>}
        {body}
      </main>
      <footer>Everything stays on this device.</footer>
    </div>
  );
}
