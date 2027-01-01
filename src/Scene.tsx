import type { Situation } from './rules';

const DRAWINGS: Record<Situation['scene'], string> = {
  work: 'M30 20h60v40H30zM18 70h84M50 30h20M50 40h28',
  study: 'M60 28c-10-8-24-9-38-7v42c14-2 28-1 38 7 10-8 24-9 38-7V21c-14-2-28-1-38 7zM60 28v42',
  people: 'M14 62h92M60 62v14M44 76h32M30 62a12 12 0 0 1 24 0M66 62a12 12 0 0 1 24 0M42 40c-4-5 4-8 0-14M78 40c-4-5 4-8 0-14',
  sleep: 'M74 18a30 30 0 1 0 18 44 26 26 0 0 1-18-44zM92 20h12L92 34h12',
  other: 'M60 18a28 28 0 1 0 .1 0M60 30v17l11 8',
};

export function Drawing({ scene }: { scene: Situation['scene'] }) {
  return (
    <svg class="drawing" viewBox="0 0 120 90" aria-hidden="true">
      <path d={DRAWINGS[scene]} />
    </svg>
  );
}

export function Message({ person }: { person: string }) {
  return (
    <div class="message" aria-hidden="true">
      <span class="initial">{[...person][0].toUpperCase()}</span>
      <span class="sender">
        <strong>{person}</strong>
        New message
      </span>
      <span class="time">now</span>
    </div>
  );
}
