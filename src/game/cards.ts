export const SUITS = ['clubs', 'diamonds', 'spades', 'hearts'] as const;
export type Suit = (typeof SUITS)[number];

/** Ranks that can be collected. Jokers, twos and threes have their own rules. */
export const MELD_RANKS = ['4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;
export type MeldRank = (typeof MELD_RANKS)[number];

export type SuitedRank = '2' | '3' | MeldRank;

/** `id` tells apart the identical cards of the two or three decks in play. */
export type Card = Readonly<
  { id: number; rank: 'joker'; suit?: undefined } | { id: number; rank: SuitedRank; suit: Suit }
>;

const SUITED_RANKS: readonly SuitedRank[] = ['2', '3', ...MELD_RANKS];

export function createCards(decks: number): Card[] {
  const cards: Card[] = [];
  for (let deck = 0; deck < decks; deck++) {
    for (const suit of SUITS) {
      for (const rank of SUITED_RANKS) cards.push({ id: cards.length, rank, suit });
    }
    cards.push({ id: cards.length, rank: 'joker' }, { id: cards.length + 1, rank: 'joker' });
  }
  return cards;
}

export function isWild(card: Card): boolean {
  return card.rank === 'joker' || card.rank === '2';
}

export function isRedThree(card: Card): boolean {
  return card.rank === '3' && (card.suit === 'hearts' || card.suit === 'diamonds');
}

export function isBlackThree(card: Card): boolean {
  return card.rank === '3' && !isRedThree(card);
}

/** A three or a joker in the pile blocks it until somebody takes the pile. */
export function blocksPile(card: Card): boolean {
  return isWild(card) || card.rank === '3';
}

const POINTS: Record<Card['rank'], number> = {
  joker: 50,
  '2': 20,
  A: 20,
  K: 10,
  Q: 10,
  J: 10,
  '10': 10,
  '9': 10,
  '8': 10,
  '7': 5,
  '6': 5,
  '5': 5,
  '4': 5,
  '3': 5,
};

export function pointsOf(cards: readonly Card[]): number {
  return cards.reduce((sum, card) => sum + POINTS[card.rank], 0);
}
