import assert from 'node:assert/strict';
import { chooseAction } from '../bot';
import { createCards } from '../cards';
import { play, RuleError, scoresOf, startGame, startNextRound, winnerOf } from '../engine';
import { meldFault } from '../melds';
import { BOT_LEVELS, type BotLevel } from '../levels';
import { arrange, suggestTake } from '../suggest';
import { TABLES, WINNING_SCORE, type PlayerCount, type Seat } from '../tables';
import { ownPosition, type Action, type Game } from '../types';
import { viewFor } from '../view';
import { seeded } from './testing';

const GAMES = 40;
const MOVES_LIMIT = 20_000;

function assertSound(game: Game, context: string) {
  const { round, players } = game;
  const cards = [
    ...round.stock,
    ...round.pile,
    ...round.hands.flat(),
    ...round.teams.flatMap((team) => [...team.redThrees, ...team.melds.flatMap((m) => m.cards)]),
  ];
  const deck = createCards(TABLES[players].decks).length;
  assert.equal(new Set(cards.map((card) => card.id)).size, deck, `${context}: a card got lost`);
  assert.equal(cards.length, deck, `${context}: a card exists twice`);
  for (const meld of round.teams.flatMap((team) => team.melds)) {
    assert.equal(meldFault(meld), null, `${context}: a broken meld is on the table`);
  }
  if (round.status.phase !== 'over') {
    assert.ok(
      round.hands.every((hand) => hand.length > 0),
      `${context}: an empty hand plays on`,
    );
  }
}

/** Every level sits at the table, so all of them have to stay within the rules. */
function levelOf(seat: Seat): BotLevel {
  return BOT_LEVELS[seat % BOT_LEVELS.length] ?? 'normal';
}

/**
 * How often one level beats the other, as a share of all games. Each deal is played twice with the
 * sides swapped, so good cards do not decide it.
 */
export function winShare(level: BotLevel, against: BotLevel, deals: number): number {
  let won = 0;
  for (let seed = 1; seed <= deals; seed++) {
    for (const side of [0, 1]) {
      const random = seeded(seed * 7919);
      const whims = seeded(seed);
      let game = startGame(4, random);
      while (winnerOf(game) === null) {
        const { status } = game.round;
        if (status.phase === 'over') {
          game = startNextRound(game, random);
        } else {
          const player = status.turn % 2 === side ? level : against;
          game = play(game, status.turn, chooseAction(viewFor(game, status.turn), player, whims));
        }
      }
      if (winnerOf(game) === side) won += 1;
    }
  }
  return won / (deals * 2);
}

/** Plays whole games between bots and checks the table after every single move. */
export function simulateGames(players: PlayerCount): void {
  const { rounds, wentOut } = playGames(players, (game, seat, random) =>
    play(game, seat, chooseAction(viewFor(game, seat), levelOf(seat), random)),
  );
  assert.ok(wentOut > rounds / 2, `only ${wentOut} of ${rounds} rounds ended by going out`);
}

/**
 * Every other player makes odd but legal moves, as people do. The bots must cope with what that
 * leaves on the table.
 */
export function simulateClumsyGames(players: PlayerCount): void {
  playGames(players, (game, seat, random) =>
    seat % 2 === 0
      ? play(game, seat, chooseAction(viewFor(game, seat), levelOf(seat), random))
      : playClumsily(game, seat, random),
  );
}

function playGames(
  players: PlayerCount,
  move: (game: Game, seat: Seat, random: () => number) => Game,
): { rounds: number; wentOut: number } {
  let wentOut = 0;
  let rounds = 0;
  for (let seed = 1; seed <= GAMES; seed++) {
    const random = seeded(seed * 1000 + players);
    let game = startGame(players, random);
    for (let count = 0; winnerOf(game) === null; count++) {
      const context = `seed ${seed}, move ${count}`;
      assert.ok(count < MOVES_LIMIT, `${context}: the game does not end`);
      const { status } = game.round;
      game =
        status.phase === 'over' ? startNextRound(game, random) : move(game, status.turn, random);
      assertSound(game, context);
    }
    assert.ok(Math.max(...scoresOf(game)) >= WINNING_SCORE);
    rounds += game.results.length;
    wentOut += game.results.filter((result) => result.wentOut !== null).length;
  }
  return { rounds, wentOut };
}

function playClumsily(game: Game, seat: Seat, random: () => number): Game {
  const view = viewFor(game, seat);
  const position = ownPosition(view);
  const toIds = (cards: readonly { id: number }[]) => cards.map((card) => card.id);
  const toMoves = (melds: ReturnType<typeof arrange>) =>
    melds.map(({ kind, cards }) => ({ kind, cards: toIds(cards) }));

  const attempts: Action[] = [];
  if (view.status.phase === 'draw') {
    const take = suggestTake(position, view.pile);
    if (take && random() < 0.7) {
      attempts.push({ type: 'takePile', use: toIds(take.use), extra: toMoves(take.extra) });
    }
    attempts.push({ type: 'draw' }, { type: 'endRound' });
  } else {
    for (let attempt = 0; attempt < 6; attempt++) {
      const share = random();
      const melds = arrange(
        view.hand.filter(() => random() < share),
        position.melds,
      );
      if (melds.length > 0) attempts.push({ type: 'lay', melds: toMoves(melds) });
    }
    const offset = Math.floor(random() * view.hand.length);
    const card = view.hand[offset];
    if (card) attempts.push({ type: 'discard', card: card.id });
  }
  for (const action of attempts) {
    try {
      return play(game, seat, action);
    } catch (error) {
      if (!(error instanceof RuleError)) throw error;
    }
  }
  throw new Error('A player has no legal move left.');
}
