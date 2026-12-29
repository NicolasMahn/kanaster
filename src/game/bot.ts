import { isBlackThree, isWild, pointsOf, type Card } from './cards';
import { layingFault, type Position } from './legality';
import type { BotLevel } from './levels';
import { canastaOf, CANASTA_SIZE, isMeldRank, MAX_WILDS, withAdded, type Meld } from './melds';
import { arrange, suggestOpening, suggestTake, type Take } from './suggest';
import { teamOf } from './tables';
import { ownPosition, type Action, type MeldMove, type PlayerView, type Random } from './types';

/** What sets the levels apart. They all see the same and play by the same rules. */
interface Habits {
  /** A pile with fewer cards is left alone, and each wild card it costs must bring in this many. */
  smallestPile: number;
  cardsPerWild: number;
  /** What a second card of a rank is worth in the hand. Pairs take the pile. */
  pairValue: number;
  /** The danger of a discard per card in the pile: of a rank the opponents collect, or another. */
  riskOfWanted: number;
  riskOfOther: number;
  /** Below zero, black threes go first, to block the pile as early as possible. */
  blackThreeValue: number;
  /** How far a whim can move the value of a card, so nobody discards like clockwork. */
  whim: number;
}

/**
 * Found by letting variants play thousands of games against each other. Counting cards, sparing
 * jokers for pure canastas, holding cards back and waiting to go out did not win more often.
 */
const HABITS: Record<BotLevel, Habits> = {
  easy: {
    smallestPile: 4,
    cardsPerWild: 8,
    pairValue: 0,
    riskOfWanted: 0,
    riskOfOther: 0,
    blackThreeValue: 5,
    whim: 6,
  },
  normal: {
    smallestPile: 3,
    cardsPerWild: 3,
    pairValue: 4,
    riskOfWanted: 2,
    riskOfOther: 0,
    blackThreeValue: 5,
    whim: 9,
  },
  hard: {
    smallestPile: 1,
    cardsPerWild: 3,
    pairValue: 12,
    riskOfWanted: 8,
    riskOfOther: 2,
    blackThreeValue: -10,
    whim: 1,
  },
};

/** Picks a bot's next move from what a human in its seat would see. */
export function chooseAction(view: PlayerView, level: BotLevel, random: Random): Action {
  const habits = HABITS[level];
  if (view.status.phase === 'draw') return chooseDraw(view, habits);
  const melds = chooseMelds(view);
  if (melds.length > 0) return { type: 'lay', melds: melds.map(toMove) };
  return { type: 'discard', card: chooseDiscard(view, habits, random).id };
}

function chooseDraw(view: PlayerView, habits: Habits): Action {
  const take = suggestTake(ownPosition(view), view.pile);
  if (take && (view.stock === 0 || isWorthTaking(take, view.pile.size, habits))) {
    return {
      type: 'takePile',
      use: take.use.map((card) => card.id),
      extra: take.extra.map(toMove),
    };
  }
  return view.stock > 0 ? { type: 'draw' } : { type: 'endRound' };
}

function isWorthTaking(take: Take, pileSize: number, habits: Habits): boolean {
  const wilds = [...take.use, ...take.extra.flatMap((meld) => meld.cards)].filter(isWild).length;
  return pileSize >= habits.smallestPile && pileSize > wilds * habits.cardsPerWild;
}

function chooseMelds(view: PlayerView): Meld[] {
  const position = ownPosition(view);
  const everything = goOut(position);
  if (everything) return everything;
  if (position.melds.length === 0) return suggestOpening(position) ?? [];

  const naturals = acceptable(position, [], naturalMelds(position));
  const melds = withAdded(position.melds, naturals);
  return acceptable(position, naturals, wildCards({ ...position, melds }, isUrgent(view)));
}

/** Adds the candidates that the rules allow on top of what is already accepted. */
function acceptable(position: Position, accepted: Meld[], candidates: Meld[]): Meld[] {
  return candidates.reduce(
    (melds, candidate) =>
      layingFault(position, [...melds, candidate]) ? melds : [...melds, candidate],
    accepted,
  );
}

/** All cards at once, keeping one to discard if that is what it takes. */
function goOut({ hand, melds, openingMinimum }: Position): Meld[] | null {
  const position = { hand, melds, openingMinimum };
  for (const kept of [undefined, ...hand]) {
    const laid = arrange(
      hand.filter((card) => card !== kept),
      melds,
    );
    if (laid.length > 0 && !layingFault(position, laid)) return laid;
  }
  return null;
}

function naturalMelds({ hand, melds }: Position): Meld[] {
  return arrange(
    hand.filter((card) => isMeldRank(card.rank)),
    melds,
  ).filter(
    ({ kind, cards }) => cards.length >= 3 || melds.some((existing) => existing.kind === kind),
  );
}

/** Wild cards finish canastas. When the round is about to end, they go wherever they fit. */
function wildCards({ hand, melds }: Position, urgent: boolean): Meld[] {
  const wilds = hand.filter(isWild);
  const added: Meld[] = [];
  const byProgress = melds
    .filter((meld) => meld.kind !== 'wild' && meld.kind !== '3' && !canastaOf(meld))
    .sort((a, b) => b.cards.length - a.cards.length);
  for (const meld of byProgress) {
    const missing = CANASTA_SIZE - meld.cards.length;
    const room = MAX_WILDS - meld.cards.filter(isWild).length;
    const finishes = missing <= Math.min(room, wilds.length);
    if (finishes || urgent) {
      const cards = wilds.splice(0, Math.min(missing, room));
      if (cards.length > 0) added.push({ kind: meld.kind, cards });
    }
  }
  return added;
}

function isUrgent(view: PlayerView): boolean {
  const opponentIsClose = view.handSizes.some(
    (size, seat) => teamOf(view.players, seat) !== view.team && size <= 3,
  );
  return opponentIsClose || view.stock <= view.players * 2;
}

function chooseDiscard(view: PlayerView, habits: Habits, random: Random): Card {
  const costs = new Map(
    view.hand.map((card) => [
      card,
      valueToKeep(card, view.hand, habits) +
        riskOfGiving(card, view, habits) +
        random() * habits.whim,
    ]),
  );
  const cost = (card: Card) => costs.get(card) ?? 0;
  const [cheapest] = view.hand.toSorted(
    (a, b) => cost(a) - cost(b) || pointsOf([b]) - pointsOf([a]),
  );
  if (!cheapest) throw new Error('A bot was asked to discard from an empty hand.');
  return cheapest;
}

function valueToKeep(card: Card, hand: readonly Card[], habits: Habits): number {
  if (isWild(card)) return card.rank === 'joker' ? 90 : 60;
  if (isBlackThree(card)) return habits.blackThreeValue;
  return (hand.filter((other) => other.rank === card.rank).length - 1) * habits.pairValue;
}

function riskOfGiving(card: Card, view: PlayerView, habits: Habits): number {
  const { riskOfWanted, riskOfOther } = habits;
  if (!isMeldRank(card.rank) || riskOfWanted === 0) return 0;
  const wanted = view.teams.some(
    ({ melds }, team) => team !== view.team && melds.some((meld) => meld.kind === card.rank),
  );
  if (view.pile.blocker) return view.pile.size;
  if (wanted) return view.pile.size * riskOfWanted;
  return nextPlayerDiscarded(card, view) ? 0 : view.pile.size * riskOfOther;
}

/** Whoever has just thrown a rank away hardly holds a pair of it. */
function nextPlayerDiscarded({ rank }: Card, view: PlayerView): boolean {
  const next = (view.seat + 1) % view.players;
  return view.events.some(
    (event) => event.type === 'discarded' && event.seat === next && event.card.rank === rank,
  );
}

function toMove({ kind, cards }: Meld): MeldMove {
  return { kind, cards: cards.map((card) => card.id) };
}
