import { pointsOf, type Card } from '../../game/cards';
import {
  discardingFault,
  layingFault,
  takingFault,
  type MoveFault,
  type Position,
} from '../../game/legality';
import type { Meld, MeldKind } from '../../game/melds';
import { arrange, suggestTake, type Take } from '../../game/suggest';
import { ownPosition, type Action, type MeldMove, type PlayerView } from '../../game/types';

/** A move the player could make with the selected cards, or the rule that stands against it. */
export interface Option {
  action: Action;
  fault: MoveFault | null;
  melds: Meld[];
}

export function isMyTurn(view: PlayerView): boolean {
  return view.status.phase !== 'over' && view.status.turn === view.seat;
}

/** The pile taken with the selected cards. */
export function takeOption(view: PlayerView, selected: readonly Card[]): Option {
  const position = ownPosition(view);
  const { top } = view.pile;
  const [first, ...extra] = top ? arrange(selected, position.melds, top) : [];
  const use = first?.cards.filter((card) => card !== top) ?? [];
  return option(position, view, { use, extra });
}

/** The cards that would take the pile, for a player who has not chosen any. */
export function suggestedTake(view: PlayerView): Card[] | null {
  const take = suggestTake(ownPosition(view), view.pile);
  return take && [...take.use, ...take.extra.flatMap((meld) => meld.cards)];
}

export function layOption(view: PlayerView, selected: readonly Card[]): Option {
  const position = ownPosition(view);
  return laying(position, arrange(selected, position.melds));
}

/** All selected cards on one meld, which is how a player says where a joker goes. */
export function layOnOption(
  view: PlayerView,
  kind: MeldKind,
  selected: readonly Card[],
): Option | null {
  if (selected.length === 0) return null;
  return laying(ownPosition(view), [{ kind, cards: selected }]);
}

export function discardFault(view: PlayerView): MoveFault | null {
  return discardingFault(ownPosition(view));
}

export function pointsOfMelds(melds: readonly Meld[]): number {
  return pointsOf(melds.flatMap((meld) => meld.cards));
}

function option(position: Position, view: PlayerView, { use, extra }: Take): Option {
  const { top } = view.pile;
  return {
    action: { type: 'takePile', use: use.map((card) => card.id), extra: extra.map(toMove) },
    fault: takingFault(position, view.pile, use, extra),
    melds: top ? [...arrange(use, [], top).slice(0, 1), ...extra] : [],
  };
}

function laying(position: Position, melds: Meld[]): Option {
  return {
    action: { type: 'lay', melds: melds.map(toMove) },
    fault: layingFault(position, melds),
    melds,
  };
}

function toMove({ kind, cards }: Meld): MeldMove {
  return { kind, cards: cards.map((card) => card.id) };
}
