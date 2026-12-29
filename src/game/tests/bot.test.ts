import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { chooseAction } from '../bot';
import { play, startGame } from '../engine';
import type { BotLevel } from '../levels';
import type { PlayerCount, Seat } from '../tables';
import type { Game, Random } from '../types';
import { viewFor } from '../view';
import { ids, seeded, table } from './testing';

/** The same table for `seat`, but every card it cannot see lies somewhere else. */
function withOtherHiddenCards(game: Game, seat: Seat, random: Random): Game {
  const { round } = game;
  const hidden = [
    ...round.stock,
    ...round.hands.flatMap((hand, other) => (other === seat ? [] : hand)),
  ]
    .map((card) => ({ card, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ card }) => card);
  return {
    ...game,
    round: {
      ...round,
      hands: round.hands.map((hand, other) =>
        other === seat ? hand : hidden.splice(0, hand.length),
      ),
      stock: hidden,
    },
  };
}

for (const players of [3, 4, 6] satisfies PlayerCount[]) {
  test(`with ${players} players, no hidden card shows in what a player or bot sees`, () => {
    const random = seeded(players);
    let game = startGame(players, random);
    while (game.round.status.phase !== 'over') {
      const { turn } = game.round.status;
      const view = viewFor(game, turn);
      assert.deepEqual(viewFor(withOtherHiddenCards(game, turn, random), turn), view);
      game = play(game, turn, chooseAction(view, 'hard', random));
    }
  });
}

describe('discarding', () => {
  /** Every card seat 0 throws away in 100 tries. Whims must not lead to any other. */
  const discards = (game: Game, level: BotLevel) => {
    game.round.status = { phase: 'play', turn: 0 };
    const random = seeded(1);
    const cards = new Set<number>();
    for (let attempt = 0; attempt < 100; attempt++) {
      const action = chooseAction(viewFor(game, 0), level, random);
      assert.ok(action.type === 'discard');
      cards.add(action.card);
    }
    return [...cards];
  };

  for (const level of ['normal', 'hard'] as const) {
    test(`${level} bots keep back what the opponents collect`, () => {
      const game = table({
        hands: ['K 5'],
        pile: '9 8 7 6 9 8 7 6',
        melds: [[], ['K K K']],
      });
      assert.deepEqual(discards(game, level), ids(game, 0, '5'));
    });
  }

  test('hard bots prefer a rank the next player has just thrown away', () => {
    const game = table({ hands: ['K 5'], pile: '9 8 7 6 9 8 7 5' });
    const card = game.round.pile.at(-1);
    assert.ok(card);
    game.round.events = [{ type: 'discarded', seat: 1, card }];
    assert.deepEqual(discards(game, 'hard'), ids(game, 0, '5'));
  });
});

test('bots leave a canasta pure when their natural cards complete it', () => {
  const game = table({ hands: ['K K 2 2 4 5 6 7'], melds: [['K K K K K']] });
  game.round.status = { phase: 'play', turn: 0 };
  const action = chooseAction(viewFor(game, 0), 'hard', seeded(1));
  assert.ok(action.type === 'lay');
  assert.deepEqual(
    action.melds.flatMap((meld) => meld.cards),
    ids(game, 0, 'K K'),
  );
});
