import { blocksPile, createCards, isRedThree, type Card } from './cards';
import { discardingFault, layingFault, pileOf, takingFault, type Position } from './legality';
import { withAdded, type Meld, type MeldKind } from './melds';
import { scoreTeam } from './scoring';
import { suggestTake } from './suggest';
import {
  openingMinimum,
  seatsOf,
  TABLES,
  teamOf,
  WINNING_SCORE,
  type PlayerCount,
  type Seat,
  type Team,
} from './tables';
import type { Action, Game, MeldMove, Round, RuleFault, TableEvent } from './types';

export class RuleError extends Error {
  constructor(readonly fault: RuleFault) {
    super(fault);
    this.name = 'RuleError';
  }
}

/** Returns a number in [0, 1), like Math.random. */
export type Random = () => number;

const EVENTS_KEPT = 12;

export function startGame(players: PlayerCount, random: Random): Game {
  const dealer = Math.floor(random() * players);
  return { players, dealer, round: deal(players, dealer, 1, random), results: [] };
}

export function startNextRound(game: Game, random: Random): Game {
  if (game.round.status.phase !== 'over' || winnerOf(game) !== null) {
    throw new Error('The next round starts only after a finished round without a winner.');
  }
  const dealer = (game.dealer + 1) % game.players;
  return { ...game, dealer, round: deal(game.players, dealer, game.round.number + 1, random) };
}

export function scoresOf(game: Game): number[] {
  return Array.from({ length: TABLES[game.players].teams }, (_, team) =>
    game.results.reduce((sum, result) => sum + must(result.teams[team]).total, 0),
  );
}

/** The leading team once it has the winning score. A tie at the top needs another round. */
export function winnerOf(game: Game): Team | null {
  const scores = scoresOf(game);
  const best = Math.max(...scores);
  if (best < WINNING_SCORE || scores.filter((score) => score === best).length > 1) return null;
  return scores.indexOf(best);
}

export function positionOf(game: Game, seat: Seat): Position {
  const team = teamOf(game.players, seat);
  return {
    hand: must(game.round.hands[seat]),
    melds: must(game.round.teams[team]).melds,
    openingMinimum: openingMinimum(must(scoresOf(game)[team])),
  };
}

/** Plays one move and returns the game after it. Throws a RuleError if the rules forbid it. */
export function play(before: Game, seat: Seat, action: Action): Game {
  const game = copyOf(before);
  const { status } = game.round;
  if (status.phase === 'over') throw new RuleError('roundIsOver');
  if (status.turn !== seat) throw new RuleError('notYourTurn');

  const drawing =
    action.type === 'draw' || action.type === 'takePile' || action.type === 'endRound';
  if (drawing && status.phase === 'play') throw new RuleError('alreadyDrew');
  if (!drawing && status.phase === 'draw') throw new RuleError('drawFirst');

  switch (action.type) {
    case 'draw':
      draw(game, seat);
      break;
    case 'takePile':
      takePile(game, seat, action.use, action.extra);
      break;
    case 'endRound':
      if (game.round.stock.length > 0) throw new RuleError('stockNotEmpty');
      finishRound(game, null);
      break;
    case 'lay':
      lay(game, seat, action.melds);
      break;
    case 'discard':
      discard(game, seat, action.card);
      break;
  }
  return game;
}

/** Copies every list a move can change. Cards and melds are never modified, only replaced. */
function copyOf(game: Game): Game {
  const { round } = game;
  return {
    ...game,
    results: [...game.results],
    round: {
      ...round,
      stock: [...round.stock],
      pile: [...round.pile],
      hands: round.hands.map((hand) => [...hand]),
      teams: round.teams.map(({ melds, redThrees }) => ({ melds, redThrees: [...redThrees] })),
      firstLaid: [...round.firstLaid],
    },
  };
}

function draw(game: Game, seat: Seat): void {
  const { round } = game;
  if (round.stock.length === 0) throw new RuleError('stockEmpty');
  const { card, redThrees } = drawInto(round, seat, teamOf(game.players, seat));
  record(round, { type: 'drew', seat, redThrees });
  // A red three as the very last card has no replacement, which ends the round.
  if (card) round.status = { phase: 'play', turn: seat };
  else finishRound(game, null);
}

function takePile(game: Game, seat: Seat, use: number[], extra: MeldMove[]): void {
  const { round } = game;
  const [used, ...melds] = pickFromHand(round, seat, [use, ...extra.map((meld) => meld.cards)]);
  const extraMelds = extra.map(({ kind }, index) => ({ kind, cards: must(melds[index]) }));

  const fault = takingFault(positionOf(game, seat), pileOf(round.pile), must(used), extraMelds);
  if (fault) throw new RuleError(fault);

  const size = round.pile.length;
  const top = must(round.pile.pop());
  const rest = round.pile.splice(0);
  const team = must(round.teams[teamOf(game.players, seat)]);
  record(round, { type: 'tookPile', seat, cards: size });
  putDown(game, seat, [{ kind: top.rank as MeldKind, cards: [...must(used), top] }, ...extraMelds]);
  must(round.hands[seat]).push(...rest.filter((card) => !isRedThree(card)));
  team.redThrees.push(...rest.filter(isRedThree));

  round.status = { phase: 'play', turn: seat };
  if (must(round.hands[seat]).length === 0) finishRound(game, seat);
}

function lay(game: Game, seat: Seat, moves: MeldMove[]): void {
  if (moves.every((move) => move.cards.length === 0)) throw new RuleError('nothingToLay');
  const picked = pickFromHand(
    game.round,
    seat,
    moves.map((move) => move.cards),
  );
  const melds = moves.map(({ kind }, index) => ({ kind, cards: must(picked[index]) }));

  const fault = layingFault(positionOf(game, seat), melds);
  if (fault) throw new RuleError(fault);

  putDown(game, seat, melds);
  if (must(game.round.hands[seat]).length === 0) finishRound(game, seat);
}

function discard(game: Game, seat: Seat, cardId: number): void {
  const { round } = game;
  const card = must(must(pickFromHand(round, seat, [[cardId]])[0])[0]);
  const fault = discardingFault(positionOf(game, seat));
  if (fault) throw new RuleError(fault);

  removeFromHand(round, seat, [card]);
  round.pile.push(card);
  record(round, { type: 'discarded', seat, card });
  if (must(round.hands[seat]).length === 0) {
    finishRound(game, seat);
    return;
  }

  const next = (seat + 1) % game.players;
  round.turnCount += 1;
  round.status = { phase: 'draw', turn: next };
  const canGoOn =
    round.stock.length > 0 || suggestTake(positionOf(game, next), pileOf(round.pile)) !== null;
  if (!canGoOn) finishRound(game, null);
}

function putDown(game: Game, seat: Seat, melds: Meld[]): void {
  const { round } = game;
  const team = must(round.teams[teamOf(game.players, seat)]);
  removeFromHand(
    round,
    seat,
    melds.flatMap((meld) => meld.cards),
  );
  team.melds = withAdded(team.melds, melds);
  round.firstLaid[seat] ??= round.turnCount;
  record(round, {
    type: 'laid',
    seat,
    melds: melds.map(({ kind, cards }) => ({ kind, cards: cards.length })),
  });
}

function finishRound(game: Game, wentOut: Seat | null): void {
  const { round, players } = game;
  record(round, wentOut === null ? { type: 'stockRanOut' } : { type: 'wentOut', seat: wentOut });

  const concealed = wentOut !== null && round.firstLaid[wentOut] === round.turnCount;
  const teams = round.teams.map(({ melds, redThrees }, team) =>
    scoreTeam({
      melds,
      redThrees: redThrees.length,
      hands: round.hands.filter((_, seat) => teamOf(players, seat) === team),
      wentOut:
        wentOut === null || teamOf(players, wentOut) !== team
          ? 'no'
          : concealed
            ? 'concealed'
            : 'yes',
      redThreesInPlay: TABLES[players].decks * 2,
    }),
  );
  round.status = { phase: 'over' };
  game.results.push({ wentOut, teams });
}

function deal(players: PlayerCount, dealer: Seat, number: number, random: Random): Round {
  const { decks, handSize, teams } = TABLES[players];
  const round: Round = {
    number,
    status: { phase: 'draw', turn: (dealer + 1) % players },
    stock: shuffle(createCards(decks), random),
    pile: [],
    hands: seatsOf(players).map(() => []),
    teams: Array.from({ length: teams }, () => ({ melds: [], redThrees: [] })),
    turnCount: 0,
    firstLaid: seatsOf(players).map(() => null),
    events: [],
  };
  for (let card = 0; card < handSize; card++) {
    for (const seat of seatsOf(players)) drawInto(round, seat, teamOf(players, seat));
  }
  // A joker or three turned up at the start blocks the pile and is covered by the next card.
  do round.pile.push(must(round.stock.pop()));
  while (blocksPile(must(round.pile.at(-1))));
  return round;
}

/** Draws one card. Red threes go on the table at once and are replaced. */
function drawInto(
  round: Round,
  seat: Seat,
  team: Team,
): { card: Card | undefined; redThrees: number } {
  let redThrees = 0;
  let card = round.stock.pop();
  while (card && isRedThree(card)) {
    must(round.teams[team]).redThrees.push(card);
    redThrees += 1;
    card = round.stock.pop();
  }
  if (card) must(round.hands[seat]).push(card);
  return { card, redThrees };
}

function shuffle(cards: Card[], random: Random): Card[] {
  for (let last = cards.length - 1; last > 0; last--) {
    const other = Math.floor(random() * (last + 1));
    [cards[last], cards[other]] = [must(cards[other]), must(cards[last])];
  }
  return cards;
}

/** Looks up cards by id, group by group. A card may be named only once across all groups. */
function pickFromHand(round: Round, seat: Seat, groups: number[][]): Card[][] {
  const hand = new Map(must(round.hands[seat]).map((card) => [card.id, card]));
  return groups.map((ids) =>
    ids.map((id) => {
      const card = hand.get(id);
      if (!card) throw new RuleError('cardNotInHand');
      hand.delete(id);
      return card;
    }),
  );
}

function removeFromHand(round: Round, seat: Seat, cards: Card[]): void {
  const removed = new Set(cards.map((card) => card.id));
  round.hands[seat] = must(round.hands[seat]).filter((card) => !removed.has(card.id));
}

function record(round: Round, event: TableEvent): void {
  round.events = [...round.events, event].slice(-EVENTS_KEPT);
}

function must<T>(value: T | undefined): T {
  if (value === undefined)
    throw new Error('Broken game state: a value that must exist is missing.');
  return value;
}
