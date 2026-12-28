import { isBlackThree, isWild, MELD_RANKS, type Card, type MeldRank } from './cards';

/** `wild` is the meld that becomes a joker canasta; `3` are black threes laid when going out. */
export type MeldKind = MeldRank | 'wild' | '3';

export interface Meld {
  readonly kind: MeldKind;
  readonly cards: readonly Card[];
}

export type MeldFault =
  'cardsDontMatch' | 'meldTooSmall' | 'tooFewNaturals' | 'tooManyWilds' | 'blackThreesOnly';

export const CANASTA_SIZE = 7;
export const MAX_WILDS = 3;
const MIN_MELD = 3;
const MIN_NATURALS = 2;

export type CanastaKind = 'pure' | 'mixed' | 'joker';

export const CANASTA_BONUS: Record<CanastaKind, number> = { pure: 500, mixed: 300, joker: 1000 };

export function canastaOf(meld: Meld): CanastaKind | null {
  if (meld.cards.length < CANASTA_SIZE) return null;
  if (meld.kind === 'wild') return 'joker';
  return meld.cards.some(isWild) ? 'mixed' : 'pure';
}

export function meldFault({ kind, cards }: Meld): MeldFault | null {
  if (kind === '3') {
    if (!cards.every(isBlackThree)) return 'blackThreesOnly';
    return cards.length < MIN_MELD ? 'meldTooSmall' : null;
  }
  const wilds = cards.filter(isWild).length;
  const naturals = cards.length - wilds;
  if (kind === 'wild') {
    if (naturals > 0) return 'cardsDontMatch';
    return cards.length < MIN_MELD ? 'meldTooSmall' : null;
  }
  if (cards.some((card) => !isWild(card) && card.rank !== kind)) return 'cardsDontMatch';
  if (naturals < MIN_NATURALS) return cards.length < MIN_MELD ? 'meldTooSmall' : 'tooFewNaturals';
  if (cards.length < MIN_MELD) return 'meldTooSmall';
  return wilds > MAX_WILDS ? 'tooManyWilds' : null;
}

/** The melds after `added` cards joined them, by kind. The input stays untouched. */
export function withAdded(melds: readonly Meld[], added: readonly Meld[]): Meld[] {
  const result = new Map(melds.map((meld) => [meld.kind, meld]));
  for (const { kind, cards } of added) {
    result.set(kind, { kind, cards: [...(result.get(kind)?.cards ?? []), ...cards] });
  }
  return [...result.values()];
}

export function isMeldRank(rank: Card['rank']): rank is MeldRank {
  return (MELD_RANKS as readonly string[]).includes(rank);
}
