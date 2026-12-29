import { createCards, isRedThree, type Card, type Suit } from '../cards';
import { startGame } from '../engine';
import { TABLES, type PlayerCount } from '../tables';
import type { Game } from '../types';

/** Repeatable random numbers (mulberry32), so a failing game can be played again. */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const SUITS: Record<string, Suit> = { c: 'clubs', d: 'diamonds', s: 'spades', h: 'hearts' };

/**
 * A game in the middle of a round, with the cards a test needs. Cards are written like `K`, `10`,
 * `3s` or `*` for a joker. Seat 0 is to draw. The other cards form the stock.
 */
export function table(
  setup: {
    players?: PlayerCount;
    hands?: string[];
    pile?: string;
    melds?: string[][];
    stock?: number;
  } = {},
): Game {
  const players = setup.players ?? 4;
  const game = startGame(players, seeded(1));
  const deck = createCards(TABLES[players].decks);

  const take = (code: string): Card => {
    const suit = SUITS[code.at(-1) ?? ''];
    const rank = code === '*' ? 'joker' : suit ? code.slice(0, -1) : code;
    const index = deck.findIndex(
      (card) => card.rank === rank && (!suit || card.suit === suit) && (suit || !isRedThree(card)),
    );
    const [card] = index < 0 ? [] : deck.splice(index, 1);
    if (!card) throw new Error(`No ${code} left in the deck.`);
    return card;
  };
  const cards = (codes = '') => codes.split(' ').filter(Boolean).map(take);

  const { round } = game;
  round.hands = Array.from({ length: players }, (_, seat) => cards(setup.hands?.[seat] ?? '4 5'));
  round.pile = cards(setup.pile ?? '9');
  round.teams = round.teams.map((_, team) => ({
    redThrees: [],
    melds: (setup.melds?.[team] ?? []).map((codes) => {
      const meld = cards(codes);
      const natural = meld.find((card) => card.rank !== '2' && card.rank !== 'joker');
      return {
        kind: (natural?.rank ?? 'wild') as Game['round']['teams'][0]['melds'][0]['kind'],
        cards: meld,
      };
    }),
  }));
  round.stock = deck.filter((card) => !isRedThree(card)).slice(0, setup.stock ?? 40);
  round.status = { phase: 'draw', turn: 0 };
  round.turnCount = 20;
  round.firstLaid = round.hands.map((_, seat) =>
    round.teams[seat % TABLES[players].teams]?.melds.length ? 1 : null,
  );
  return game;
}

/** Ids of cards in a player's hand, by the same short codes. */
export function ids(game: Game, seat: number, codes: string): number[] {
  const hand = [...(game.round.hands[seat] ?? [])];
  return codes
    .split(' ')
    .filter(Boolean)
    .map((code) => {
      const index = hand.findIndex((card) => (code === '*' ? 'joker' : code) === card.rank);
      const [card] = index < 0 ? [] : hand.splice(index, 1);
      if (!card) throw new Error(`No ${code} in the hand of seat ${seat}.`);
      return card.id;
    });
}
