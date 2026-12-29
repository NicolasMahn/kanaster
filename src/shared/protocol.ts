import type { BotLevel } from '../game/levels';
import type { PlayerCount, Seat } from '../game/tables';
import type { Action, PlayerView, RuleFault } from '../game/types';

export const ROOM_CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{5}$/;

/** What players can call across the table. */
export const REACTIONS = [
  'haha',
  'grrr',
  'mine',
  'thanks',
  'canasta',
  'blocked',
  'bye',
  'sleeping',
  'ohNo',
  'hey',
  'buried',
  'strong',
] as const;
export type Reaction = (typeof REACTIONS)[number];

/** A connection says `hello` first. Everything after that comes from the player it named. */
export type ClientMessage =
  | { type: 'hello'; token: string }
  | { type: 'ping' }
  /** Never answered and never sent again, because a late reaction makes no sense. */
  | { type: 'react'; reaction: Reaction }
  | PlayerMessage;

/**
 * What a player asks for. The server answers each one with `done` or `refused`, in order. Without
 * an answer it is sent again, so carrying it out twice must do no harm.
 */
export type PlayerMessage =
  | { type: 'sit'; seat: Seat }
  | { type: 'start' }
  /**
   * `at` is the number of moves the player had seen (`RoomView.moves`). The server skips a move
   * that no longer fits. Pages from before this existed do not send it.
   */
  | { type: 'play'; action: Action; at?: number | undefined }
  | { type: 'ready' }
  | { type: 'standIn'; seat: Seat }
  | { type: 'botLevel'; level: BotLevel }
  | { type: 'leave' };

export type RoomFault =
  'roomFull' | 'seatTaken' | 'gameRunning' | 'gameNotRunning' | 'playerIsHere';

export type ServerMessage =
  | { type: 'room'; room: RoomView }
  | { type: 'done' }
  | { type: 'refused'; reason: RuleFault | RoomFault }
  /** Only for those who are connected right now. It is not part of the table's state. */
  | { type: 'reaction'; seat: Seat; reaction: Reaction }
  | { type: 'pong' };

export interface SeatView {
  name: string;
  kind: 'human' | 'bot';
  /** Bots are always here. */
  connected: boolean;
  /** A bot plays for this absent human until they are back. */
  standIn: boolean;
}

export interface RoomView {
  code: string;
  players: PlayerCount;
  seat: Seat;
  seats: (SeatView | null)[];
  botLevel: BotLevel;
  /** Counts every move ever made at this table. */
  moves: number;
  game: PlayerView | null;
  /** Players who want to go on after a round. */
  ready: Seat[];
}

/** What somebody with the link sees before they join. */
export interface RoomInvitation {
  players: PlayerCount;
  names: string[];
  canJoin: boolean;
}

/** The server closes a connection with this code when the table or the player is unknown. */
export const CLOSE_UNKNOWN = 4404;
/** And with this one when it cannot read a message. */
export const CLOSE_NOT_UNDERSTOOD = 1008;
