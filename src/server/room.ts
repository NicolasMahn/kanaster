import { randomInt, randomUUID } from 'node:crypto';
import { chooseAction } from '../game/bot';
import { play, startGame, startNextRound, winnerOf } from '../game/engine';
import type { BotLevel } from '../game/levels';
import { seatsOf, type PlayerCount, type Seat } from '../game/tables';
import type { Action, Game } from '../game/types';
import { viewFor } from '../game/view';
import type {
  PlayerMessage,
  Reaction,
  RoomFault,
  RoomInvitation,
  RoomView,
  SeatView,
  ServerMessage,
} from '../shared/protocol';

type Occupant =
  { kind: 'human'; name: string; token: string; standIn: boolean } | { kind: 'bot'; name: string };

/** Everything about a table that must survive a restart. */
export interface RoomState {
  code: string;
  players: PlayerCount;
  seats: (Occupant | null)[];
  botLevel: BotLevel;
  /** Counts every move ever made here, so a repeated message can be told from a new one. */
  moves: number;
  game: Game | null;
  ready: Seat[];
  updatedAt: string;
}

export class RoomError extends Error {
  constructor(readonly fault: RoomFault) {
    super(fault);
    this.name = 'RoomError';
  }
}

export type Send = (message: ServerMessage) => void;

export interface RoomOptions {
  botDelayMs: number;
  /** Somebody whose connection drops counts as present for this long. */
  graceMs: number;
  onChange: (state: RoomState) => void;
  /** The last human left. */
  onEmpty: (code: string) => void;
}

const BOT_NAMES = ['Erna', 'Kurt', 'Hilde', 'Otto', 'Frieda', 'Emil', 'Lotte'];

/** Shorter than the page shows a reaction, so only a hurried player ever notices. */
const REACTION_PAUSE_MS = 2000;

const random = () => randomInt(2 ** 32) / 2 ** 32;

/** Bots take a different time for every move, as people do. On average it is the full delay. */
const hesitation = () => 0.5 + random();

export function newRoomState(code: string, players: PlayerCount): RoomState {
  return {
    code,
    players,
    seats: seatsOf(players).map(() => null),
    botLevel: 'normal',
    moves: 0,
    game: null,
    ready: [],
    updatedAt: new Date().toISOString(),
  };
}

/** One table: who sits there, the game they play, and the connections that watch it. */
export class Room {
  readonly #state: RoomState;
  readonly #options: RoomOptions;
  readonly #connections = new Map<string, Set<Send>>();
  /** By token, so opening a second tab does not help to flood the table. */
  readonly #reactedAt = new Map<string, number>();
  #botTimer: NodeJS.Timeout | null = null;
  #isClosed = false;

  constructor(state: RoomState, options: RoomOptions) {
    this.#state = state;
    this.#options = options;
  }

  get updatedAt(): string {
    return this.#state.updatedAt;
  }

  get isWatched(): boolean {
    return this.#connections.size > 0;
  }

  get invitation(): RoomInvitation {
    const { players, seats } = this.#state;
    return {
      players,
      names: seats.flatMap((occupant) => (occupant?.kind === 'human' ? [occupant.name] : [])),
      canJoin: this.#freeSeat() !== null,
    };
  }

  /** Seats a new human and returns the secret token that lets them come back. */
  join(name: string, token: string = randomUUID()): string {
    if (this.#seatOf(token) !== null) return token;
    const seat = this.#freeSeat();
    if (seat === null) throw new RoomError('roomFull');
    this.#state.seats[seat] = { kind: 'human', name, token, standIn: false };
    this.#changed();
    return token;
  }

  /** Returns a function that ends the connection, or null for an unknown token. */
  connect(token: string, send: Send): (() => void) | null {
    const seat = this.#seatOf(token);
    const occupant = seat === null ? null : this.#state.seats[seat];
    if (occupant?.kind !== 'human') return null;

    occupant.standIn = false;
    // A new set for every return, so a timer from an earlier interruption does not count for it.
    const current = this.#connections.get(token);
    const sends = current?.size ? current : new Set<Send>();
    this.#connections.set(token, sends.add(send));
    this.#changed();
    return () => {
      sends.delete(send);
      if (sends.size === 0) {
        setTimeout(() => this.#missIfGone(token, sends), this.#options.graceMs);
      }
    };
  }

  #missIfGone(token: string, sends: Set<Send>): void {
    if (this.#isClosed || this.#connections.get(token) !== sends) return;
    this.#connections.delete(token);
    this.#continueIfReady();
    this.#changed();
  }

  /** Carries out what a player asked for. Throws a RoomError or RuleError if it is not allowed. */
  handle(token: string, message: PlayerMessage): void {
    const seat = this.#seatOf(token);
    if (seat === null) return;
    switch (message.type) {
      case 'sit':
        if (message.seat === seat) return;
        this.#sit(seat, message.seat);
        break;
      case 'start':
        // Two people may tap at once, or the page asks again because the answer got lost.
        if (this.#isPlaying()) return;
        this.#start();
        break;
      case 'play':
        if (message.at !== undefined && message.at !== this.#state.moves) return;
        this.#play(seat, message.action);
        break;
      case 'ready':
        // A second tap may arrive after the next round has started. It must not count for that one.
        if (!this.#awaitsNextRound() || this.#state.ready.includes(seat)) return;
        this.#state.ready.push(seat);
        this.#continueIfReady();
        break;
      case 'standIn':
        this.#standIn(message.seat);
        break;
      case 'botLevel':
        this.#state.botLevel = message.level;
        break;
      case 'leave':
        this.#leave(seat, token);
        break;
    }
    this.#changed();
  }

  /**
   * Shows a reaction to everybody who is connected. Too many in a row are dropped, and so is what
   * a player's older connection still delivers after they have reconnected.
   */
  react(token: string, from: Send, reaction: Reaction): void {
    const seat = this.#seatOf(token);
    const newest = [...(this.#connections.get(token) ?? [])].at(-1);
    if (seat === null || from !== newest) return;
    const now = performance.now();
    if (now - (this.#reactedAt.get(token) ?? -Infinity) < REACTION_PAUSE_MS) return;
    this.#reactedAt.set(token, now);
    for (const sends of this.#connections.values()) {
      for (const send of sends) send({ type: 'reaction', seat, reaction });
    }
  }

  /** Ends the table's activity. Connections that end later no longer change it. */
  close(): void {
    this.#isClosed = true;
    if (this.#botTimer) clearTimeout(this.#botTimer);
    this.#botTimer = null;
  }

  #sit(from: Seat, to: Seat): void {
    const { game, seats } = this.#state;
    if (game) throw new RoomError('gameRunning');
    if (seats[to] !== null) throw new RoomError('seatTaken');
    seats[to] = seats[from] ?? null;
    seats[from] = null;
  }

  #start(): void {
    const { players, seats } = this.#state;
    const taken = new Set(seats.map((occupant) => occupant?.name));
    const names = BOT_NAMES.filter((name) => !taken.has(name));
    this.#state.seats = seats.map(
      (occupant) => occupant ?? { kind: 'bot', name: names.shift() ?? 'Bot' },
    );
    this.#state.game = startGame(players, random);
    this.#state.ready = [];
  }

  #play(seat: Seat, action: Action): void {
    if (!this.#state.game) throw new RoomError('gameNotRunning');
    this.#state.game = play(this.#state.game, seat, action);
    this.#state.moves += 1;
  }

  /** The next round starts once every human who is here wants it. */
  #continueIfReady(): void {
    const { game, ready, seats } = this.#state;
    if (game?.round.status.phase !== 'over' || winnerOf(game) !== null || ready.length === 0)
      return;
    const isMissing = seats.some(
      (occupant, seat) =>
        occupant?.kind === 'human' && this.#isConnected(occupant) && !ready.includes(seat),
    );
    if (isMissing) return;
    this.#state.game = startNextRound(game, random);
    this.#state.ready = [];
  }

  #isPlaying(): boolean {
    const { game } = this.#state;
    return game !== null && winnerOf(game) === null;
  }

  #awaitsNextRound(): boolean {
    const { game } = this.#state;
    return game?.round.status.phase === 'over' && winnerOf(game) === null;
  }

  #standIn(seat: Seat): void {
    const occupant = this.#state.seats[seat];
    if (occupant?.kind !== 'human' || this.#isConnected(occupant)) {
      throw new RoomError('playerIsHere');
    }
    occupant.standIn = true;
  }

  #leave(seat: Seat, token: string): void {
    const { game, seats } = this.#state;
    const occupant = seats[seat];
    seats[seat] = game && occupant ? { kind: 'bot', name: occupant.name } : null;
    this.#state.ready = this.#state.ready.filter((other) => other !== seat);
    this.#connections.delete(token);
    this.#reactedAt.delete(token);
    this.#continueIfReady();
  }

  /** Before the game any empty seat, afterwards the seat of a bot. */
  #freeSeat(): Seat | null {
    const { game, seats } = this.#state;
    const free = seats.findIndex((occupant) => (game ? occupant?.kind === 'bot' : !occupant));
    return free < 0 ? null : free;
  }

  #seatOf(token: string): Seat | null {
    const seat = this.#state.seats.findIndex(
      (occupant) => occupant?.kind === 'human' && occupant.token === token,
    );
    return seat < 0 ? null : seat;
  }

  #isConnected(occupant: Occupant): boolean {
    return occupant.kind === 'bot' || this.#connections.has(occupant.token);
  }

  #changed(): void {
    if (this.#isClosed) return;
    if (!this.#state.seats.some((occupant) => occupant?.kind === 'human')) {
      this.close();
      this.#options.onEmpty(this.#state.code);
      return;
    }
    this.#state.updatedAt = new Date().toISOString();
    this.#options.onChange(this.#state);
    this.#broadcast();
    this.#scheduleBot();
  }

  #broadcast(): void {
    for (const [token, sends] of this.#connections) {
      const seat = this.#seatOf(token);
      if (seat === null) continue;
      const room = this.#viewFor(seat);
      for (const send of sends) send({ type: 'room', room });
    }
  }

  #viewFor(seat: Seat): RoomView {
    const { code, players, botLevel, moves, game, ready, seats } = this.#state;
    return {
      code,
      players,
      seat,
      botLevel,
      moves,
      ready,
      game: game && viewFor(game, seat),
      seats: seats.map(
        (occupant): SeatView | null =>
          occupant && {
            name: occupant.name,
            kind: occupant.kind,
            connected: this.#isConnected(occupant),
            standIn: occupant.kind === 'human' && occupant.standIn,
          },
      ),
    };
  }

  /** Bots play only while somebody watches, so an abandoned table costs nothing. */
  #scheduleBot(): void {
    if (this.#botTimer || !this.isWatched || this.#botToMove() === null) return;
    this.#botTimer = setTimeout(() => {
      this.#botTimer = null;
      // A mistake at one table must not take the others down with it.
      try {
        this.#moveBot();
      } catch (error) {
        console.error(`The bot at table ${this.#state.code} failed:`, error);
      }
    }, this.#options.botDelayMs * hesitation());
  }

  #moveBot(): void {
    const seat = this.#botToMove();
    if (seat === null || !this.#state.game || !this.isWatched) return;
    this.#play(seat, chooseAction(viewFor(this.#state.game, seat), this.#state.botLevel, random));
    this.#changed();
  }

  #botToMove(): Seat | null {
    const status = this.#state.game?.round.status;
    if (!status || status.phase === 'over') return null;
    const occupant = this.#state.seats[status.turn];
    const isBot = occupant?.kind === 'bot' || (occupant?.kind === 'human' && occupant.standIn);
    return isBot ? status.turn : null;
  }
}
