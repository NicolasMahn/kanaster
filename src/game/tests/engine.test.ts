import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { chooseAction } from '../bot';
import {
  play,
  positionOf,
  RuleError,
  scoresOf,
  startGame,
  startNextRound,
  winnerOf,
} from '../engine';
import { arrange, suggestOpening, suggestTake } from '../suggest';
import { layingFault, pileOf, takingFault } from '../legality';
import { TABLES, type PlayerCount } from '../tables';
import { ids, seeded, table } from './testing';
import type { Action, Game, RuleFault } from '../types';
import { viewFor } from '../view';

function refuses(game: Game, action: Action, fault: RuleFault) {
  assert.throws(
    () => play(game, 0, action),
    (error) => error instanceof RuleError && error.fault === fault,
    `expected the rules to answer ${fault}`,
  );
}

const take = (game: Game, use: string, extra: [string, string][] = []): Action => {
  const all = ids(game, 0, [use, ...extra.map(([, cards]) => cards)].join(' '));
  const pick = (codes: string) => all.splice(0, codes.split(' ').filter(Boolean).length);
  return {
    type: 'takePile',
    use: pick(use),
    extra: extra.map(([kind, cards]) => ({ kind: kind as '4', cards: pick(cards) })),
  };
};
const lay = (game: Game, kind: string, codes: string): Action => ({
  type: 'lay',
  melds: [{ kind: kind as '4', cards: ids(game, 0, codes) }],
});

describe('dealing', () => {
  for (const players of [3, 4, 6] as PlayerCount[]) {
    test(`${players} players each get a full hand without red threes`, () => {
      const { round } = startGame(players, seeded(7));
      assert.deepEqual(
        round.hands.map((hand) => hand.length),
        Array(players).fill(TABLES[players].handSize),
      );
      const red = round.hands.flat().filter((card) => card.rank === '3' && card.suit === 'hearts');
      assert.equal(red.length, 0);
    });
  }
});

describe('taking the open pile', () => {
  const opened = [['Q Q Q']];

  test('one matching card and a joker are enough', () => {
    const game = table({ hands: ['K * 5 6 7'], pile: '8 9 K', melds: opened });
    const after = play(game, 0, take(game, 'K *'));
    assert.equal(after.round.pile.length, 0);
    assert.equal(after.round.hands[0]?.length, 5);
    assert.equal(after.round.teams[0]?.melds.at(-1)?.cards.length, 3);
  });

  test('a two counts as a joker', () => {
    const game = table({ hands: ['K 2 5 6 7'], pile: 'K', melds: opened });
    assert.doesNotThrow(() => play(game, 0, take(game, 'K 2')));
  });

  test('a meld of the team does not replace the cards from the hand', () => {
    const game = table({ hands: ['Q * 5 6 7'], pile: '8 Q', melds: opened });
    refuses(game, take(game, ''), 'pileNeedsMatch');
    refuses(game, take(game, 'Q'), 'pileNeedsMatch');
    refuses(game, take(game, '*'), 'pileNeedsMatch');
    const after = play(game, 0, take(game, 'Q *'));
    assert.equal(after.round.teams[0]?.melds[0]?.cards.length, 6);
  });

  test('a selected joker goes to the pile before it joins a larger meld', () => {
    const game = table({ hands: ['Q * K 5 6'], pile: '8 Q', melds: [['Q Q Q', 'K K K K']] });
    const { hand, melds } = positionOf(game, 0);
    const [first] = arrange(hand.slice(0, 3), melds, game.round.pile.at(-1));
    assert.deepEqual(
      first?.cards.map((card) => card.rank),
      ['Q', 'Q', 'joker'],
    );
  });

  test('two of three matching cards are suggested when the third has to stay', () => {
    const game = table({ hands: ['K K K'], pile: 'J K', melds: [['A A A']] });
    const take = suggestTake(positionOf(game, 0), pileOf(game.round.pile));
    assert.equal(take?.use.length, 2);
  });

  test('the cards of a suggestion take the pile when they are selected', () => {
    const game = table({ hands: ['8 8 4 4 4 2 2 2 2 5 6'], pile: 'J 8' });
    const position = { ...positionOf(game, 0), openingMinimum: 120 };
    const pile = pileOf(game.round.pile);
    const take = suggestTake(position, pile);
    assert.ok(take);
    const selected = [...take.use, ...take.extra.flatMap((meld) => meld.cards)];
    const [first, ...extra] = arrange(selected, [], pile.top);
    const use = first?.cards.filter((card) => card !== pile.top) ?? [];
    assert.equal(takingFault(position, pile, use, extra), null);
  });

  test('one matching card without a joker is not enough', () => {
    const game = table({ hands: ['K 5 6 7'], pile: 'K', melds: opened });
    refuses(game, take(game, 'K'), 'pileNeedsMatch');
  });
});

describe('the blocked pile', () => {
  for (const [name, blocker] of [
    ['joker', '*'],
    ['two', '2'],
    ['black three', '3s'],
  ]) {
    test(`a ${name} keeps it blocked under later cards`, () => {
      const pile = `8 ${blocker} 9 10 K`;
      const game = table({ hands: ['K 2 5 6 7'], pile, melds: [['Q Q Q', 'K K K']] });
      refuses(game, take(game, 'K 2'), 'pileBlocked');
      refuses(game, take(game, ''), 'pileBlocked');
    });

    test(`two matching cards take it despite a ${name}`, () => {
      const pile = `8 ${blocker} 9 10 K`;
      const game = table({ hands: ['K K 5 6 7'], pile, melds: [['Q Q Q']] });
      const after = play(game, 0, take(game, 'K K'));
      assert.equal(after.round.pile.length, 0);
    });

    test(`nobody takes it with a ${name} on top`, () => {
      const game = table({ hands: ['2 2 5 6 7'], pile: `8 ${blocker}`, melds: [['Q Q Q']] });
      refuses(game, take(game, '2 2'), 'pileTopCannotBeTaken');
    });
  }
});

describe('opening a round', () => {
  test('melds below 50 points are refused, 50 points are enough', () => {
    const low = play(table({ hands: ['K K K 5 6 7'] }), 0, { type: 'draw' });
    refuses(low, lay(low, 'K', 'K K K'), 'openingTooLow');
    const enough = play(table({ hands: ['K K K 2 6 7'] }), 0, { type: 'draw' });
    assert.doesNotThrow(() => play(enough, 0, lay(enough, 'K', 'K K K 2')));
  });

  test('only the top card of the pile counts, not what lies under it', () => {
    const game = table({ hands: ['8 8 5 6 7'], pile: 'A A A 8' });
    refuses(game, take(game, '8 8'), 'openingTooLow');
  });

  test('one matching card and a joker open it if the points suffice', () => {
    const game = table({ hands: ['8 * 5 6 7'], pile: 'A 8' });
    assert.doesNotThrow(() => play(game, 0, take(game, '8 *')));
  });

  test('further melds from the hand make up missing points', () => {
    const game = table({ hands: ['8 8 Q Q Q 5 6'], pile: 'A 8' });
    const after = play(game, 0, take(game, '8 8', [['Q', 'Q Q Q']]));
    assert.equal(after.round.teams[0]?.melds.length, 2);
  });

  test('the minimum rises with the score', () => {
    const game = table({ hands: ['A A A 5 6 7'] });
    game.results.push({
      wentOut: 0,
      teams: [1500, 0].map((total) => ({
        cards: total,
        canastas: [],
        canastaBonus: 0,
        redThrees: 0,
        goingOut: 0,
        leftInHand: 0,
        total,
      })),
    });
    const drawn = play(game, 0, { type: 'draw' });
    refuses(drawn, lay(drawn, 'A', 'A A A'), 'openingTooLow');
  });
});

describe('melds', () => {
  const drawn = (hand: string, melds = ['Q Q Q']) =>
    play(table({ hands: [hand], melds: [melds] }), 0, { type: 'draw' });

  test('need two natural cards', () => {
    const game = drawn('K 2 2 5 6 7');
    refuses(game, lay(game, 'K', 'K 2 2'), 'tooFewNaturals');
  });

  test('hold at most three jokers', () => {
    const game = drawn('2 2 5 6 7', ['Q Q * *']);
    refuses(game, lay(game, 'Q', '2 2'), 'tooManyWilds');
  });

  test('of jokers alone are suggested when nothing else opens', () => {
    const position = positionOf(table({ hands: ['2 2 2 5 6'] }), 0);
    const melds = suggestOpening(position);
    assert.ok(melds && layingFault(position, melds) === null);
  });

  test('of jokers alone are allowed', () => {
    const game = drawn('2 2 * 5 6 7');
    assert.doesNotThrow(() => play(game, 0, lay(game, 'wild', '2 2 *')));
  });

  test('of black threes wait until the player goes out', () => {
    const early = drawn('3 3 3 5 6 7', ['Q Q Q Q Q Q Q']);
    refuses(early, lay(early, '3', '3 3 3'), 'blackThreesOnlyGoingOut');
    const last = drawn('3 3 3', ['Q Q Q Q Q Q Q']);
    assert.doesNotThrow(() => play(last, 0, lay(last, '3', '3 3 3')));
  });
});

describe('going out', () => {
  test('needs a canasta', () => {
    const game = play(table({ hands: ['K K'], melds: [['K K K']] }), 0, { type: 'draw' });
    refuses(game, lay(game, 'K', 'K K'), 'needsCanasta');
  });

  test('laying the last card ends the round and scores it', () => {
    const game = table({
      hands: ['Q', 'A 4', '5 6', '7'],
      pile: '8 Q',
      melds: [['Q Q Q Q Q Q'], ['J J J']],
    });
    const drawn = play(game, 0, { type: 'draw' });
    const drawnCard = drawn.round.hands[0]?.at(-1)?.id ?? -1;
    const laid = play(drawn, 0, lay(drawn, 'Q', 'Q'));
    const over = play(laid, 0, { type: 'discard', card: drawnCard });

    assert.equal(over.round.status.phase, 'over');
    // Seven queens 70, pure canasta 500, going out 100, partner still holds 5 and 6.
    assert.deepEqual(scoresOf(over), [70 + 500 + 100 - 10, 30 - 25 - 5]);
  });

  test('canastas are worth 500 pure, 300 mixed and 1000 of jokers', () => {
    const bonus = (meld: string) => {
      const game = table({ hands: ['8', '4', '5', '6'], melds: [[meld]] });
      const drawn = play(game, 0, { type: 'draw' });
      const [first, second] = drawn.round.hands[0] ?? [];
      assert.ok(first && second);
      drawn.round.hands[0] = [first];
      return play(drawn, 0, { type: 'discard', card: first.id }).results[0]?.teams[0]?.canastaBonus;
    };
    assert.equal(bonus('K K K K K K K'), 500);
    assert.equal(bonus('K K K K K K 2'), 300);
    assert.equal(bonus('2 2 2 2 2 2 *'), 1000);
  });

  test('red threes count against a team that laid nothing', () => {
    const game = table({ hands: ['8 9', '4', '5', '6'], melds: [['K K K K K K K']], stock: 0 });
    game.round.teams[1]?.redThrees.push({ id: 900, rank: '3', suit: 'hearts' });
    const over = play(game, 0, { type: 'endRound' });
    assert.equal(over.results[0]?.teams[1]?.redThrees, -100);
  });
});

test('taking red threes with the pile never strands a player with one card', () => {
  const game = table({ hands: ['K K 5'], pile: '8', melds: [['Q Q Q']] });
  game.round.pile = [
    { id: 900, rank: '3', suit: 'hearts' },
    { id: 901, rank: 'K', suit: 'hearts' },
  ];
  refuses(game, take(game, 'K K'), 'needsCanasta');
});

test('a player cannot use a card twice or one they do not hold', () => {
  const game = table({ hands: ['K 5 6 7'], pile: 'K', melds: [['Q Q Q']] });
  const [king = -1] = ids(game, 0, 'K');
  refuses(game, { type: 'takePile', use: [king, king], extra: [] }, 'cardNotInHand');
  refuses(game, { type: 'takePile', use: [9999], extra: [] }, 'cardNotInHand');
});

test('moves out of turn or out of order are refused', () => {
  const game = table();
  assert.throws(() => play(game, 1, { type: 'draw' }), { message: 'notYourTurn' });
  refuses(game, { type: 'discard', card: ids(game, 0, '4')[0] ?? -1 }, 'drawFirst');
  refuses(play(game, 0, { type: 'draw' }), { type: 'draw' }, 'alreadyDrew');
});

test('a tie above 5000 points is played off', () => {
  const game = table({ stock: 0 });
  const result = (total: number) => ({
    cards: total,
    canastas: [],
    canastaBonus: 0,
    redThrees: 0,
    goingOut: 0,
    leftInHand: 0,
    total,
  });
  game.round.status = { phase: 'over' };
  game.results = [{ wentOut: null, teams: [result(5200), result(5200)] }];
  assert.equal(winnerOf(game), null);
  assert.equal(startNextRound(game, seeded(3)).round.number, 2);
  game.results.push({ wentOut: null, teams: [result(10), result(5)] });
  assert.equal(winnerOf(game), 0);
});

test('a move never changes the game it started from', () => {
  const frozen = <T>(value: T): T => {
    if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
      Object.freeze(value);
      Object.values(value).forEach(frozen);
    }
    return value;
  };
  const random = seeded(11);
  let game = frozen(startGame(4, random));
  while (game.round.status.phase !== 'over') {
    const { turn } = game.round.status;
    game = frozen(play(game, turn, chooseAction(viewFor(game, turn), 'normal', random)));
  }
  assert.equal(game.results.length, 1);
});
