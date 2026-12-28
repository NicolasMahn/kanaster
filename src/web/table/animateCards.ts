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

  const { game: earlier } = before;
  const { game: later } = after;
  let moved = 0;
  for (const element of document.querySelectorAll<HTMLElement>('[data-card]')) {
    const from =
      cards.get(element.dataset.card ?? '') ?? places.get(originOf(element, earlier, later));
    const to = element.getBoundingClientRect();
    if (!from || to.width === 0 || moved >= MAX_ANIMATED) continue;
    const x = from.left + from.width / 2 - (to.left + to.width / 2);
    const y = from.top + from.height / 2 - (to.top + to.height / 2);
    // A fanned hand is as tall as a card but much wider, so only the height tells the size.
    const scale = from.height / to.height;
    // Cards that only shift a little inside the hand need no journey.
    if (Math.hypot(x, y) < to.width) continue;
    element.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(${scale})`, zIndex: 5 },
        { transform: 'none', zIndex: 5 },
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

/** Where a card was that nobody could see before. */
function originOf(element: HTMLElement, before: PlayerView, after: PlayerView): string {
  const isInHand = element.closest('[data-hand]') !== null;
  if (isInHand) return before.pile.size > 0 && after.pile.size === 0 ? 'pile' : 'stock';
  const last = after.events.findLast((event) => event.type !== 'stockRanOut');
  return last ? `seat-${last.seat}` : 'stock';
}
