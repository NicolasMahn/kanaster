import type { Card } from './cards';
import type { MoveFault, Pile, Position } from './legality';
import type { Meld, MeldKind } from './melds';
import type { TeamResult } from './scoring';
import type { PlayerCount, Seat, Team } from './tables';

/** Returns a number in [0, 1), like Math.random. */
export type Random = () => number;

export interface RoundResult {
  /** Who went out, or null when the stock ran out first. */
  wentOut: Seat | null;
  teams: TeamResult[];
}

export type RoundStatus =
  { phase: 'draw'; turn: Seat } | { phase: 'play'; turn: Seat } | { phase: 'over' };

/** What everybody at the table saw happen. */
export type TableEvent =
  | { type: 'drew'; seat: Seat; redThrees: number }
  | { type: 'tookPile'; seat: Seat; cards: number }
  | { type: 'laid'; seat: Seat; melds: { kind: MeldKind; cards: number }[] }
  | { type: 'discarded'; seat: Seat; card: Card }
  | { type: 'wentOut'; seat: Seat }
  | { type: 'stockRanOut' };

export interface Round {
  number: number;
  status: RoundStatus;
  stock: Card[];
  pile: Card[];
  hands: Card[][];
  teams: { melds: Meld[]; redThrees: Card[] }[];
  turnCount: number;
  /** The turn in which each player first laid cards down. Going out in that turn is concealed. */
  firstLaid: (number | null)[];
  events: TableEvent[];
}

export interface Game {
  players: PlayerCount;
  dealer: Seat;
  round: Round;
  /** Results of all finished rounds, including the current one once it is over. */
  results: RoundResult[];
}

export interface MeldMove {
  kind: MeldKind;
  cards: number[];
}

export type Action =
  | { type: 'draw' }
  | { type: 'takePile'; use: number[]; extra: MeldMove[] }
  | { type: 'lay'; melds: MeldMove[] }
  | { type: 'discard'; card: number }
  | { type: 'endRound' };

export type RuleFault =
  | MoveFault
  | 'notYourTurn'
  | 'roundIsOver'
  | 'drawFirst'
  | 'alreadyDrew'
  | 'stockEmpty'
  | 'stockNotEmpty'
  | 'cardNotInHand'
  | 'nothingToLay';

/** The game as one player sees it. It is all that leaves the server, and all a bot gets to know. */
export interface PlayerView {
  players: PlayerCount;
  seat: Seat;
  team: Team;
  round: number;
  status: RoundStatus;
  hand: Card[];
  handSizes: number[];
  teams: { melds: Meld[]; redThrees: Card[]; score: number }[];
  openingMinimum: number;
  stock: number;
  pile: Pile;
  events: TableEvent[];
  results: RoundResult[];
  winner: Team | null;
}

export function ownPosition(view: PlayerView): Position {
  return {
    hand: view.hand,
    melds: view.teams[view.team]?.melds ?? [],
    openingMinimum: view.openingMinimum,
  };
}
