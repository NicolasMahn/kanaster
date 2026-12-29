import type { CSSProperties } from 'react';
import type { Card, Suit } from '../../game/cards';
import type { CanastaKind, MeldKind } from '../../game/melds';
import type { Team } from '../../game/tables';

/** The own team is always brass. Sets `--team` for everything inside the element. */
export function teamTone(team: Team, ownTeam: Team, teams: number): CSSProperties {
  const tones = ['var(--brass)', 'var(--sky)', 'var(--coral)'];
  const distance = (team - ownTeam + teams) % teams;
  return { '--team': tones[distance] } as CSSProperties;
}

/** As on a real table, where the colour of the top card tells how much a canasta is worth. */
const CANASTA_TONES: Record<CanastaKind, { background: string; color: string; name: string }> = {
  pure: { background: 'var(--red)', color: 'var(--paper)', name: 'reiner Kanaster' },
  mixed: { background: 'var(--ink)', color: 'var(--paper)', name: 'gemischter Kanaster' },
  joker: { background: 'var(--brass)', color: 'var(--brass-ink)', name: 'Joker-Kanaster' },
};

export function canastaTone(kind: CanastaKind) {
  return CANASTA_TONES[kind];
}

const SUIT_NAMES: Record<Suit, string> = {
  clubs: 'Kreuz',
  diamonds: 'Karo',
  spades: 'Pik',
  hearts: 'Herz',
};

const COURT: Partial<Record<Card['rank'], { short: string; name: string }>> = {
  J: { short: 'B', name: 'Bube' },
  Q: { short: 'D', name: 'Dame' },
  K: { short: 'K', name: 'König' },
  A: { short: 'A', name: 'Ass' },
};

export function rankLabel(rank: Card['rank']): string {
  return rank === 'joker' ? '★' : (COURT[rank]?.short ?? rank);
}

export function meldLabel(kind: MeldKind): string {
  return kind === 'wild' ? '★' : rankLabel(kind);
}

export function meldName(kind: MeldKind): string {
  return kind === 'wild' ? 'Joker' : (COURT[kind]?.name ?? kind);
}

export function cardName(card: Card): string {
  if (card.rank === 'joker') return 'Joker';
  return `${SUIT_NAMES[card.suit]} ${COURT[card.rank]?.name ?? card.rank}`;
}

export function isRed(card: Card): boolean {
  return card.suit === 'hearts' || card.suit === 'diamonds';
}

export function suitTone(suit: Suit): string {
  return suit === 'hearts' || suit === 'diamonds' ? 'var(--red)' : 'var(--ink)';
}

const HAND_ORDER: Card['rank'][] = [
  ...(['joker', '2', 'A', 'K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3'] as const),
];

export function sortedHand(hand: readonly Card[]): Card[] {
  return hand.toSorted(
    (a, b) =>
      HAND_ORDER.indexOf(a.rank) - HAND_ORDER.indexOf(b.rank) ||
      (a.suit ?? '').localeCompare(b.suit ?? '') ||
      a.id - b.id,
  );
}
