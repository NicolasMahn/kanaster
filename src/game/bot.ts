import { isBlackThree, isWild, pointsOf, type Card } from './cards';
import { layingFault, type Position } from './legality';
import { canastaOf, CANASTA_SIZE, isMeldRank, MAX_WILDS, type Meld } from './melds';
import { arrange, suggestOpening, suggestTake, type Take } from './suggest';
import { teamOf } from './tables';
import { ownPosition, type Action, type MeldMove, type PlayerView } from './types';

/** Picks a bot's next move from what a human in its seat would see. */
export function chooseAction(view: PlayerView): Action {
  if (view.status.phase === 'draw') return chooseDraw(view);
  const melds = chooseMelds(view);
  if (melds.length > 0) return { type: 'lay', melds: melds.map(toMove) };
  return { type: 'discard', card: chooseDiscard(view).id };
}

function chooseDraw(view: PlayerView): Action {
  const take = suggestTake(ownPosition(view), view.pile);
  if (take && (view.stock === 0 || isWorthTaking(take, view.pile.size))) {
    return {
      type: 'takePile',
      use: take.use.map((card) => card.id),
      extra: take.extra.map(toMove),
    };
  }
  return view.stock > 0 ? { type: 'draw' } : { type: 'endRound' };
}

/** A wild card spent on the pile should bring in about three cards. */
function isWorthTaking(take: Take, pileSize: number): boolean {
  const wilds = [...take.use, ...take.extra.flatMap((meld) => meld.cards)].filter(isWild).length;
  return pileSize > wilds * 3;
}

function chooseMelds(view: PlayerView): Meld[] {
  const position = ownPosition(view);
  const everything = goOut(position);
  if (everything) return everything;
  if (position.melds.length === 0) return suggestOpening(position) ?? [];

  const accepted: Meld[] = [];
  const candidates = [...naturalMelds(position), ...wildCards(position, isUrgent(view))];
  for (const candidate of candidates) {
    if (!layingFault(position, [...accepted, candidate])) accepted.push(candidate);
  }
  return accepted;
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

function chooseDiscard(view: PlayerView): Card {
  const cost = (card: Card) => valueToKeep(card, view.hand) + riskOfGiving(card, view);
  const [cheapest] = view.hand.toSorted(
    (a, b) => cost(a) - cost(b) || pointsOf([b]) - pointsOf([a]),
  );
  if (!cheapest) throw new Error('A bot was asked to discard from an empty hand.');
  return cheapest;
}

function valueToKeep(card: Card, hand: readonly Card[]): number {
  if (isWild(card)) return card.rank === 'joker' ? 90 : 60;
  if (isBlackThree(card)) return 5;
  return (hand.filter((other) => other.rank === card.rank).length - 1) * 12;
}

function riskOfGiving(card: Card, view: PlayerView): number {
  if (!isMeldRank(card.rank)) return 0;
  const wanted = view.teams.some(
    ({ melds }, team) => team !== view.team && melds.some((meld) => meld.kind === card.rank),
  );
  if (view.pile.blocker) return view.pile.size;
  return view.pile.size * (wanted ? 8 : 2);
}

function toMove({ kind, cards }: Meld): MeldMove {
  return { kind, cards: cards.map((card) => card.id) };
}
