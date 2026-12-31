import { table } from '../src/game/tests/testing';
import type { Game } from '../src/game/types';
import { gameUntil, saveTable } from './fixtures';

/** Each browser gets its own tables, because the tests play on them. The code starts with it. */
export const BROWSERS = { chromium: 'C', webkit: 'W' } as const;

export const TABLES = {
  opening: 'BBBB',
  pile: 'DDDD',
  blocked: 'FFFF',
  joker: 'GGGG',
  roundOver: 'HHHH',
  choices: 'QQQQ',
  hands: 'JJJJ',
  lostAnswer: 'KKKK',
  lostMove: 'LLLL',
  silence: 'MMMM',
  closed: 'CCCC',
  leaving: 'NNNN',
  lastCard: 'SSSS',
  reactions: 'RRRR',
  lostReaction: 'PPPP',
  everybody: 'TTTT',
} as const;

const weakSignal = () => table({ hands: ['K K 4 7 9'], pile: '8' });

const roundOver = () => gameUntil(4, 1, (game) => game.round.status.phase === 'over');

const GAMES: Record<keyof typeof TABLES, () => Game> = {
  opening: () => table({ hands: ['K K K 2 4 7 9'], pile: '8' }),
  pile: () => table({ hands: ['8 8 A A A 4 5'], pile: 'Q J 8' }),
  blocked: () => table({ hands: ['Q 2 5 6 7'], pile: '2 9 Q', melds: [['Q Q Q']] }),
  joker: () => table({ hands: ['2 5 6 7'], melds: [['Q Q Q', 'K K K']] }),
  hands: () =>
    table({
      hands: ['4 5 6', '4 5 6', '9 10', '7 9 J Q'],
      melds: [[], ['K K K 2', '8 8 8 8 8 8 8']],
    }),
  lostAnswer: weakSignal,
  lostMove: weakSignal,
  silence: weakSignal,
  closed: weakSignal,
  leaving: weakSignal,
  lastCard: () => table({ hands: ['K'], melds: [['8 8 8 8 8 8 8', 'K K K']] }),
  reactions: weakSignal,
  lostReaction: weakSignal,
  roundOver,
  everybody: () =>
    table({ players: 6, hands: ['4 5', ...Array<string>(5).fill('4 4 5 5 6 6 7 7 8 8')] }),
  choices: roundOver,
};

export function prepareTables(directory: string): void {
  for (const prefix of Object.values(BROWSERS)) {
    for (const [name, code] of Object.entries(TABLES)) {
      const game = GAMES[name as keyof typeof TABLES]();
      saveTable(directory, prefix + code, game.players, game);
    }
  }
}
