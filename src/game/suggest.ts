import { isBlackThree, isWild, pointsOf, type Card } from './cards';
import { layingFault, takingFault, type Pile, type Position } from './legality';
import { isMeldRank, MAX_WILDS, type Meld, type MeldKind } from './melds';

export interface Take {
  use: Card[];
  extra: Meld[];
}

/** A meld that is still being put together. */
interface Draft {
  kind: MeldKind;
  cards: Card[];
}

/** The cheapest way to take the pile now, or null if the hand does not allow it. */
export function suggestTake(position: Position, pile: Pile): Take | null {
  const { top } = pile;
  if (!top || !isMeldRank(top.rank)) return null;

  const matching = position.hand.filter((card) => card.rank === top.rank);
  const wild = cheapestFirst(position.hand.filter(isWild))[0];
  if (matching.length < 2) return wild ? takeWith([...matching, wild], position, pile) : null;
  // All matching cards may leave too few in the hand.
  return takeWith(matching, position, pile) ?? takeWith(matching.slice(0, 2), position, pile);
}

function takeWith(use: Card[], position: Position, pile: Pile): Take | null {
  const { top } = pile;
  if (!top || !isMeldRank(top.rank)) return null;

  const start: Meld = { kind: top.rank, cards: [...use, top] };
  const isOpen = position.melds.length > 0;
  const melds = isOpen ? [start] : raiseTo(position.openingMinimum, start, position.hand);
  const [first, ...extra] = melds;
  if (!first) return null;

  const take = { use: first.cards.filter((card) => card !== top), extra };
  return takingFault(position, pile, take.use, take.extra) ? null : take;
}

/** The cheapest melds that open the round for a team, or null if the hand is too weak. */
export function suggestOpening(position: Position): Meld[] | null {
  const melds = raiseTo(position.openingMinimum, null, position.hand);
  return melds.length === 0 || layingFault(position, melds) ? null : melds;
}

/**
 * Adds melds until they are worth `target`: complete sets first, then pairs that need a wild card,
 * then spare wild cards. It stops early, so the wild cards stay in the hand when they can.
 */
function raiseTo(target: number, start: Meld | null, hand: readonly Card[]): Meld[] {
  const melds: Draft[] = start ? [{ ...start, cards: [...start.cards] }] : [];
  const used = new Set(start?.cards);
  const wilds = cheapestFirst(hand.filter((card) => isWild(card) && !used.has(card)));
  const isEnough = () => pointsOf(melds.flatMap((meld) => meld.cards)) >= target;

  const sets = groupByKind(hand.filter((card) => !isWild(card) && !used.has(card)))
    .filter(({ kind }) => kind !== '3' && kind !== start?.kind)
    .sort((a, b) => pointsOf(b.cards) - pointsOf(a.cards));

  for (const set of sets.filter(({ cards }) => cards.length >= 3)) {
    if (isEnough()) return melds;
    melds.push(set);
  }
  for (const pair of sets.filter(({ cards }) => cards.length === 2)) {
    const wild = wilds[0];
    if (isEnough() || !wild) break;
    wilds.shift();
    melds.push({ kind: pair.kind, cards: [...pair.cards, wild] });
  }
  while (!isEnough()) {
    const host = melds.find((meld) => meld.cards.filter(isWild).length < MAX_WILDS);
    if (!host || wilds.length === 0) break;
    host.cards.push(...wilds.splice(-1));
  }
  if (melds.length === 0 && wilds.length >= 3) melds.push({ kind: 'wild', cards: wilds });
  return melds;
}

/**
 * Sorts selected cards into melds. Natural cards go by rank. Wild cards first complete the melds
 * that are too small without them, the rest joins the largest ones with room. `top` is the pile's top card
 * when the player is about to take it. Laid melds do not help with that, so its group has to be
 * complete on its own.
 */
export function arrange(
  selected: readonly Card[],
  melds: readonly Meld[],
  top: Card | null = null,
): Meld[] {
  const naturals = selected.filter((card) => !isWild(card));
  const wilds = cheapestFirst(selected.filter(isWild));
  const groups = groupByKind(top ? [top, ...naturals] : naturals);
  if (groups.length === 0) return wilds.length > 0 ? [{ kind: 'wild', cards: wilds }] : [];

  const withLaid = ({ kind, cards }: Draft) => [
    ...cards,
    ...(melds.find((meld) => meld.kind === kind)?.cards ?? []),
  ];
  const sizeOf = (group: Draft) => withLaid(group).length;
  const wildsIn = (group: Draft) => withLaid(group).filter(isWild).length;

  for (const group of groups) {
    if (group.kind === '3') continue;
    const size = () => (group.kind === top?.rank ? group.cards.length : sizeOf(group));
    while (size() < 3 && wilds.length > 0) group.cards.push(...wilds.splice(0, 1));
  }
  const hosts = groups.filter((group) => group.kind !== '3').sort((a, b) => sizeOf(b) - sizeOf(a));
  for (const host of hosts) {
    const room = Math.max(0, MAX_WILDS - wildsIn(host));
    host.cards.push(...wilds.splice(0, room));
  }
  if (wilds.length > 0) {
    if (hosts[0]) hosts[0].cards.push(...wilds);
    else groups.push({ kind: 'wild', cards: wilds });
  }
  return groups;
}

function groupByKind(cards: readonly Card[]): Draft[] {
  const groups = new Map<MeldKind, Card[]>();
  for (const card of cards) {
    const kind = isMeldRank(card.rank) ? card.rank : isBlackThree(card) ? '3' : null;
    if (kind) groups.set(kind, [...(groups.get(kind) ?? []), card]);
  }
  return [...groups].map(([kind, grouped]) => ({ kind, cards: grouped }));
}

/** Twos before jokers. */
function cheapestFirst(wilds: readonly Card[]): Card[] {
  return [...wilds].sort((a, b) => pointsOf([a]) - pointsOf([b]));
}
