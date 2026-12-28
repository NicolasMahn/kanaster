import { positionOf, scoresOf, winnerOf } from './engine';
import { pileOf } from './legality';
import { teamOf, type Seat } from './tables';
import type { Game, PlayerView } from './types';

export function viewFor(game: Game, seat: Seat): PlayerView {
  const { round, players } = game;
  const scores = scoresOf(game);
  const { hand, openingMinimum } = positionOf(game, seat);
  return {
    players,
    seat,
    team: teamOf(players, seat),
    round: round.number,
    status: round.status,
    hand: [...hand],
    handSizes: round.hands.map((cards) => cards.length),
    teams: round.teams.map(({ melds, redThrees }, team) => ({
      melds,
      redThrees,
      score: scores[team] ?? 0,
    })),
    openingMinimum,
    stock: round.stock.length,
    pile: pileOf(round.pile),
    events: round.events,
    results: game.results,
    winner: winnerOf(game),
  };
}
