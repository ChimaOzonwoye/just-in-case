const ICONS = {
  Studying: 'M12 6.5C9.8 5 7 4.7 3.5 5v13c3.5-.3 6.3 0 8.5 1.5 2.2-1.5 5-1.8 8.5-1.5V5C17 4.7 14.2 5 12 6.5zM12 6.5v13',
  Work: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  'Family and friends': 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3.3 2.5-5 6-5s6 1.7 6 5M16 5.3a3 3 0 0 1 0 5.4M18 14.5c2 .7 3 2.2 3 4.5',
  other: 'M12 3.5l2.3 6.2 6.2 2.3-6.2 2.3L12 20.5l-2.3-6.2L3.5 12l6.2-2.3z',
  start: 'M7 3h10v18H7zM11 18h2',
  history: 'M5 20v-7M12 20V5M19 20v-10',
  people: 'M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c0-3.9 2.8-6 7-6s7 2.1 7 6',
  arrow: 'M9 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
};

export function Icon({ name }: { name: string }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name as keyof typeof ICONS] ?? ICONS.other} />
    </svg>
  );
}

export function Message({ person }: { person: string }) {
  return (
    <div class="message" aria-hidden="true">
      <span class="initial">{person[0]}</span>
      <span class="sender">
        <strong>{person}</strong>
        New message
      </span>
      <span class="time">now</span>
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

export function FaceDownPhone() {
  return (
    <div class="table" aria-hidden="true">
      <svg class="phone" viewBox="0 0 120 240">
        <rect class="body" x="2" y="2" width="116" height="236" rx="22" />
        <rect class="camera" x="14" y="14" width="40" height="52" rx="14" />
        <circle class="lens" cx="34" cy="30" r="8" />
        <circle class="lens" cx="34" cy="50" r="8" />
        <g class="mark" transform="translate(28 104) scale(0.125)">
          <Letters />
        </g>
      </svg>
    </div>
  );
}
