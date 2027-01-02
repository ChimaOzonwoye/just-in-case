import type { Session } from './state';

const ICONS = {
  Studying: 'M12 6.5C9.8 5 7 4.7 3.5 5v13c3.5-.3 6.3 0 8.5 1.5 2.2-1.5 5-1.8 8.5-1.5V5C17 4.7 14.2 5 12 6.5zM12 6.5v13',
  Work: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  'Family and friends': 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3.3 2.5-5 6-5s6 1.7 6 5M16 5.3a3 3 0 0 1 0 5.4M18 14.5c2 .7 3 2.2 3 4.5',
  other: 'M12 3.5l2.3 6.2 6.2 2.3-6.2 2.3L12 20.5l-2.3-6.2L3.5 12l6.2-2.3z',
  start: 'M7 3h10v18H7zM11 18h2',
  history: 'M5 20v-7M12 20V5M19 20v-10',
  help: 'M9.2 9.3a2.9 2.9 0 1 1 4.3 2.6c-1 .6-1.5 1.1-1.5 2.3M12 17.4v.1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  add: 'M12 5v14M5 12h14',
  at: 'M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM15.5 8.5v4.7a2.5 2.5 0 0 0 5 0V12A8.5 8.5 0 1 0 17 18.9',
  quiet: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
  call: 'M6 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5.5a2 2 0 0 1 2-2z',
  back: 'M15 5l-7 7 7 7',
};

export function Icon({ name }: { name: string }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name as keyof typeof ICONS] ?? ICONS.other} />
    </svg>
  );
}

export const Avatar = ({ person }: { person: string }) => (
  <span class="avatar" aria-hidden="true">
    {person ? person[0].toUpperCase() : <Icon name="quiet" />}
  </span>
);

export const Avatars = ({ people }: { people: string[] }) => (
  <span class="avatars">
    {people.length ? people.slice(0, 3).map((person) => <Avatar key={person} person={person} />) : <Avatar person="" />}
  </span>
);

// The number comes from the range kept for fiction, so it reaches no one.
export function IncomingCall() {
  return (
    <div class="calls" role="img" aria-label="A group chat stays quiet while a call from Maya Johnson rings.">
      <div class="waiting">
        <Icon name="quiet" />
        <span>
          <strong>Group chat</strong>
          14 new messages
        </span>
        <em>Can wait</em>
      </div>
      <div class="ringing">
        <Avatar person="Maya Johnson" />
        <span>
          <strong>Maya Johnson</strong>
          (212) 555-0142
        </span>
        <em>
          <Icon name="call" />
          Ringing
        </em>
      </div>
    </div>
  );
}

const Letters = () => (
  <>
    <path stroke-width="36" d="M170 164V298A50 50 0 0 1 70 298M405.5 197A92 92 0 1 0 405.5 315" />
    <circle cx="420" cy="256" r="24" />
  </>
);

// Drawn in the page rather than loaded as an image, which some browsers recolor.
export const Logo = () => (
  <svg class="logo" viewBox="0 0 512 512" aria-hidden="true">
    <Letters />
  </svg>
);

// The same phone is drawn on both screens, so starting a session turns it over.
export function PhoneUp({ people, ready }: { people?: string[]; ready: boolean }) {
  const [name, note] =
    people === undefined
      ? ['Who matters?', 'Pick below']
      : people.length
        ? [people.length > 1 ? `${people.length} people` : people[0], ready ? 'can reach you' : 'one step left']
        : ['All quiet', 'no one gets through'];
  return (
    <div class="phone up" aria-hidden="true">
      <i class="speaker" />
      <span class="caller" key={people?.join()} data-ready={ready}>
        {people === undefined ? (
          <span class="avatar">
            <Icon name="call" />
          </span>
        ) : (
          <Avatars people={people} />
        )}
      </span>
      <strong>{name}</strong>
      <span>{note}</span>
      <i class="muted" />
      <i class="muted" />
    </div>
  );
}

export function PhoneDown() {
  return (
    <svg class="phone" viewBox="0 0 120 240" aria-hidden="true">
      <rect class="body" x="1" y="1" width="118" height="238" rx="20" />
      <rect class="camera" x="14" y="14" width="40" height="52" rx="14" />
      <circle class="lens" cx="34" cy="30" r="8" />
      <circle class="lens" cx="34" cy="50" r="8" />
      <g class="mark" transform="translate(28 110) scale(0.125)">
        <g class="no" stroke-width="36">
          <path d="M105 48V-90L215 48V-90" />
          <circle cx="345" cy="-21" r="69" />
        </g>
        <Letters />
      </g>
    </svg>
  );
}

// One circle per session, filled when someone did need them.
export const Dots = ({ sessions }: { sessions: Session[] }) => (
  <div class="dots" aria-hidden="true">
    {sessions.slice(-60).map((session) => (
      <i key={session.start} data-needed={session.needed} />
    ))}
  </div>
);
