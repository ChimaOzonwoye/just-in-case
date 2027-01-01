import { flushSync } from 'preact/compat';

export type Move = 'forward' | 'back' | 'fade';

const still = matchMedia('(prefers-reduced-motion: reduce)');
let current: ViewTransition | undefined;

// The direction is written on the page so the styles can slide the right way.
// Browsers without view transitions, and people who ask for less motion, get
// the new screen straight away.
export function animate(move: Move, draw: () => void) {
  if (!document.startViewTransition || still.matches || document.visibilityState === 'hidden') return draw();
  document.documentElement.dataset.move = move;
  const transition = document.startViewTransition(() => flushSync(draw));
  current = transition;
  // A newer move cancels this one, which is expected.
  transition.ready.catch(() => {});
  transition.finished.finally(() => {
    if (current === transition) delete document.documentElement.dataset.move;
  });
}
