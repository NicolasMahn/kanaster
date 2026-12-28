import { blocksPile, isRedThree, isWild, pointsOf, type Card } from './cards';
import { canastaOf, isMeldRank, meldFault, withAdded, type Meld, type MeldFault } from './melds';

/** What a player knows about their own side. Enough to judge any of their moves. */
export interface Position {
  hand: readonly Card[];
  melds: readonly Meld[];
  openingMinimum: number;
}

export interface Pile {
  size: number;
  top: Card | null;
  /** The card that blocks the pile, or null while it is open. */
  blocker: Card | null;
  /** Red threes in the pile. Whoever takes it lays them out, so they do not reach the hand. */
  redThrees: number;
}

export type MoveFault =
  | MeldFault
  | 'openingTooLow'
  | 'needsCanasta'
  | 'blackThreesOnlyGoingOut'
  | 'pileEmpty'
  | 'pileTopCannotBeTaken'
  | 'pileBlocked'
  | 'pileNeedsMatch';

export function pileOf(cards: readonly Card[]): Pile {
  return {
    size: cards.length,
    top: cards.at(-1) ?? null,
    blocker: cards.findLast(blocksPile) ?? null,
    redThrees: cards.filter(isRedThree).length,
  };
}

export function layingFault(position: Position, added: readonly Meld[]): MoveFault | null {
  return faultAfterLaying(position, added, position.hand.length - countCards(added));
}

/**
 * Taking the pile: `use` are the hand cards that join its top card, `extra` further melds from the
 * hand. Only the top card counts towards the opening minimum, so the rest of the pile stays out.
 */
export function takingFault(
  position: Position,
  pile: Pile,
  use: readonly Card[],
  extra: readonly Meld[],
): MoveFault | null {
  const { top } = pile;
  if (!top) return 'pileEmpty';
  if (!isMeldRank(top.rank)) return 'pileTopCannotBeTaken';

  const naturals = use.filter((card) => card.rank === top.rank).length;
  const wilds = use.filter(isWild).length;
  if (naturals + wilds < use.length) return 'cardsDontMatch';

  const hasPair = naturals >= 2;
  const hasMeld = position.melds.some((meld) => meld.kind === top.rank);
  if (pile.blocker && !hasPair) return 'pileBlocked';
  if (!hasPair && !hasMeld && !(naturals === 1 && wilds >= 1)) return 'pileNeedsMatch';

  const gained = pile.size - 1 - pile.redThrees;
  const handAfter = position.hand.length - use.length - countCards(extra) + gained;
  return faultAfterLaying(
    position,
    [{ kind: top.rank, cards: [...use, top] }, ...extra],
    handAfter,
  );
}

/** Discarding the last card means going out, and that takes a canasta. */
export function discardingFault({ hand, melds }: Position): MoveFault | null {
  return hand.length === 1 && !melds.some(canastaOf) ? 'needsCanasta' : null;
}

function faultAfterLaying(
  position: Position,
  added: readonly Meld[],
  handAfter: number,
): MoveFault | null {
  const melds = withAdded(position.melds, added);
  for (const { kind } of added) {
    const meld = melds.find((candidate) => candidate.kind === kind);
    const fault = meld && meldFault(meld);
    if (fault) return fault;
  }
  const opens = position.melds.length === 0;
  if (opens && pointsOf(added.flatMap((meld) => meld.cards)) < position.openingMinimum) {
    return 'openingTooLow';
  }
  // One card must go on the pile and one must stay, unless the player may go out.
  if (handAfter < 2 && !melds.some(canastaOf)) return 'needsCanasta';
  if (handAfter > 1 && added.some((meld) => meld.kind === '3')) return 'blackThreesOnlyGoingOut';
  return null;
}

function countCards(melds: readonly Meld[]): number {
  return melds.reduce((sum, meld) => sum + meld.cards.length, 0);
}
