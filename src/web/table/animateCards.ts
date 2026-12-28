import { flushSync } from 'react-dom';
import type { PlayerView } from '../../game/types';
import type { Present } from '../connection';

const DURATION_MS = 300;
const STAGGER_MS = 25;
const MAX_ANIMATED = 14;

/**
 * Lets cards travel to where they went. It measures them before the update, lets React redraw, and
 * plays each moved card from its old place to its new one.
 *
 * Elements take part through `data-card` (a card's id) and `data-place` (`stock`, `pile`,
 * `seat-2`), which is where cards come from that were not visible before.
 */
export const animateCards: Present = (before, after, update) => {
  const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!before?.game || !after.game || document.hidden || isStill) {
    update();
    return;
  }
  const cards = measure('data-card');
  const places = measure('data-place');
  flushSync(update);

  const origin = places.get(originOfNewCards(before.game, after.game));
  let moved = 0;
  for (const element of document.querySelectorAll<HTMLElement>('[data-card]')) {
    const from = cards.get(element.dataset.card ?? '') ?? origin;
    const to = element.getBoundingClientRect();
    if (!from || to.width === 0 || moved >= MAX_ANIMATED) continue;
    const x = from.left - to.left;
    const y = from.top - to.top;
    // Cards that only shift a little inside the hand need no journey.
    if (Math.hypot(x, y) < to.width) continue;
    element.animate(
      [
        {
          transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})`,
          transformOrigin: 'top left',
          zIndex: 5,
        },
        { transform: 'none', transformOrigin: 'top left', zIndex: 5 },
      ],
      {
        duration: DURATION_MS,
        delay: STAGGER_MS * moved++,
        easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)',
        fill: 'backwards',
      },
    );
  }
};

function measure(attribute: 'data-card' | 'data-place'): Map<string, DOMRect> {
  const elements = document.querySelectorAll<HTMLElement>(`[${attribute}]`);
  return new Map(
    [...elements].map((element) => [
      element.getAttribute(attribute) ?? '',
      element.getBoundingClientRect(),
    ]),
  );
}

function originOfNewCards(before: PlayerView, after: PlayerView): string {
  const last = after.events.at(-1);
  if (before.pile.size > 1 && after.pile.size === 0) return 'pile';
  if (last?.type === 'discarded' && last.seat !== after.seat) return `seat-${last.seat}`;
  return 'stock';
}
