import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon, Logo } from './art';
import { History } from './History';
import { GetAndroid } from './GetAndroid';
import { AndroidSetup } from './AndroidSetup';
import { bridge, readStatus } from './phone';
import { animate, type Move } from './motion';
import { Result, Running, wasAway } from './Session';
import { Setup } from './Setup';
import { Start, Welcome } from './Start';
import { ACTIVITIES, clear, isSetUp, load, save, type Session, type State } from './state';

export interface Screen {
  state: State;
  update: (change: Partial<State>) => void;
}

const TABS = [
  { view: '', icon: 'start', label: 'Start' },
  { view: 'history', icon: 'history', label: 'History' },
];

const SCENES = ['study', 'work', 'people'];
const sceneOf = (activity: string) => SCENES[ACTIVITIES.indexOf(activity)] ?? 'other';

// The scene colors from the styles, for the top bar and for below the tabs.
const pair = (top: string, tabs: string): [string, string][] => [[top, top], [top, tabs]];
const BARS: Record<string, [string, string][]> = {
  study: pair('#0f3a33', '#08201c'),
  work: pair('#1a3159', '#0e1b31'),
  people: pair('#5f2232', '#34131c'),
  other: pair('#3d2656', '#22152f'),
};

// Views live in the address, so the phone's own back button moves between them
// instead of closing the app.
const currentView = () => location.hash.slice(1);

interface Shown {
  state: State;
  view: string;
  saved: boolean;
  finished?: Session;
  // They came back to the phone and have not said why yet.
  asking: boolean;
}

function screenOf({ state, view, finished }: Shown) {
  if (state.active) return 'running';
  if (finished) return 'result';
  if (!bridge && view === 'android') return 'android';
  if (!state.welcomed || view === 'how') return 'welcome';
  if (view === 'history') return 'history';
  return view === 'setup' && state.people?.length ? 'setup' : 'start';
}

export function App() {
  const [shown, setShown] = useState<Shown>(() => {
    const state = load();
    return { state, view: currentView(), saved: true, asking: !!state.active && wasAway(state.active) };
  });
  // Always the newest, even while the screen is still moving.
  const now = useRef(shown);

  function go(change: Partial<Shown>, move?: Move) {
    now.current = { ...now.current, ...change };
    const draw = () => setShown(now.current);
    if (move) animate(move, draw);
    else draw();
  }

  function update(change: Partial<State>, more: Partial<Shown> = {}, move?: Move) {
    const state = { ...now.current.state, ...change };
    go({ ...more, state, saved: save(state) }, move);
  }

  // A locked phone pauses the page before it can redraw, so this reads the
  // latest state directly. It always listens, since people lock their phone
  // right after they start, while the screen is still moving.
  useLayoutEffect(() => {
    const watch = () => {
      const { active } = now.current.state;
      if (!active) return;
      if (document.visibilityState === 'hidden') {
        if (active.leftAt === undefined) update({ active: { ...active, leftAt: Date.now() } });
      } else if (wasAway(active)) {
        go({ asking: true });
      } else if (active.leftAt !== undefined) {
        update({ active: { ...active, leftAt: undefined } });
      }
    };
    document.addEventListener('visibilitychange', watch);
    return () => document.removeEventListener('visibilitychange', watch);
  }, []);

  // The phone must never stay silenced by a session the page no longer has.
  useEffect(() => {
    if (bridge && !now.current.state.active && readStatus().active) bridge.stop();
  }, []);

  useEffect(() => {
    // Some browsers slide the page themselves on a back swipe.
    let moved = false;
    const pop = (event: PopStateEvent) => {
      moved = event.hasUAVisualTransition;
    };
    const show = () => {
      const from = screenOf(now.current);
      const view = currentView();
      const to = screenOf({ ...now.current, view });
      const deeper = (screen: string) => ['setup', 'welcome', 'android'].includes(screen);
      go({ view }, moved || from === to ? undefined : deeper(to) ? 'forward' : deeper(from) ? 'back' : 'fade');
      moved = false;
    };
    // Another open copy may have saved something newer.
    const sync = () => go({ state: load() });
    addEventListener('popstate', pop);
    addEventListener('hashchange', show);
    addEventListener('storage', sync);
    return () => {
      removeEventListener('popstate', pop);
      removeEventListener('hashchange', show);
      removeEventListener('storage', sync);
    };
  }, []);

  const { state, saved, finished } = shown;
  const on = screenOf(shown);
  const screen = { state, update };
  const inSession = on === 'running' || on === 'result';
  const welcome = on === 'welcome';

  // Replaces the address rather than adding to it, so going back later does not
  // reopen a screen that is finished with.
  function home() {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    return { view: '' };
  }

  function leave() {
    const { activity, people = [] } = now.current.state;
    bridge?.start(JSON.stringify(people), activity);
    update({ active: { activity, people, start: Date.now(), trips: [] } }, home(), 'forward');
  }

  function forget() {
    bridge?.forget();
    go({ state: clear(), ...home() }, 'back');
  }

  let body;
  if (on === 'running')
    body = (
      <Running
        state={state}
        asking={shown.asking}
        onTrip={(active) => update({ active }, { asking: false }, 'back')}
        onFinished={(session) => {
          bridge?.stop();
          update(
            { active: undefined, sessions: [...now.current.state.sessions, session] },
            { finished: session, asking: false },
            'forward',
          );
        }}
      />
    );
  else if (on === 'result')
    body = (
      <Result
        session={finished!}
        state={state}
        onDone={() => go({ finished: undefined }, 'back')}
        onHistory={() => {
          history.pushState(null, '', '#history');
          go({ finished: undefined, view: 'history' }, 'forward');
        }}
      />
    );
  else if (on === 'android') body = <GetAndroid />;
  else if (welcome) body = <Welcome onDone={() => update({ welcomed: true }, home(), 'forward')} />;
  else if (on === 'history')
    body = <History {...screen} onDelete={forget} />;
  else if (on === 'setup') body = bridge ? <AndroidSetup {...screen} onLeave={leave} /> : <Setup {...screen} onLeave={leave} />;
  else
    body = (
      <Start
        {...screen}
        onLeave={() => {
          if (state.people?.length && !isSetUp(state)) location.hash = 'setup';
          else leave();
        }}
      />
    );

  const scene = inSession || on === 'start' || on === 'setup'
    ? sceneOf(finished?.activity ?? state.active?.activity ?? state.activity)
    : 'study';

  // Behind the phone's own bars, the app draws the same colors as the page.
  const nav = !inSession && !welcome;
  useEffect(() => bridge?.tint(...BARS[scene][nav ? 1 : 0]), [scene, nav]);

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
                <a key={target} href={`#${target}`} aria-current={(on === 'history') === (target === 'history') ? 'page' : undefined}>
                  <span>
                    <Icon name={icon} />
                  </span>
                  {label}
                </a>
              ))}
            </nav>
          )}
          {!inSession && !welcome && (
            <a class="round" href="#how" aria-label="How it works">
              <Icon name="help" />
            </a>
          )}
        </div>
      </header>
      <main>
        {!saved && (
          <p class="notice" role="alert">
            Your browser isn’t saving this. Leave private browsing to keep your history.
          </p>
        )}
        {body}
        {!inSession && !bridge && on !== 'android' && (
          <aside class="desktop">
            <div class="scan">
              <img src="./open-on-phone.svg" alt="" width="112" height="112" />
              <p>
                <strong>Any phone</strong>
                Point your camera here to open Just in Case on it.
              </p>
            </div>
            <div class="scan">
              <img src="./get-android.svg" alt="" width="112" height="112" />
              <p>
                <strong>Android app</strong>
                Scan to install it, or <a href="#android">download it here</a>.
              </p>
            </div>
          </aside>
        )}
      </main>
    </div>
  );
}
