import type { Seat } from '../game/tables';
import {
  CLOSE_NOT_UNDERSTOOD,
  CLOSE_UNKNOWN,
  REACTIONS,
  type ClientMessage,
  type PlayerMessage,
  type Reaction,
  type RoomView,
  type ServerMessage,
} from '../shared/protocol';

/** The reaction each seat is showing at the moment. */
export type Reactions = ReadonlyMap<Seat, { reaction: Reaction }>;

export interface ConnectionState {
  status: 'connecting' | 'open' | 'unknown';
  room: RoomView | null;
  /** The server's answer to the last move, if it refused it. */
  refusal: Extract<ServerMessage, { type: 'refused' }>['reason'] | null;
  /** The server has not answered everything the player asked for. */
  isWaiting: boolean;
  reactions: Reactions;
}

/** Runs the screen update for a new table state. The table uses it to animate the cards. */
export type Present = (before: RoomView | null, after: RoomView, update: () => void) => void;

const RETRY_MS = [300, 1000, 2000, 4000];
/** Opening takes several round trips, so it gets more time than an answer. */
const CONNECT_MS = 10_000;
const ANSWER_MS = 5000;
/** After this much silence the page asks whether the server is still there. */
const QUIET_MS = 8000;
const REACTION_MS = 3000;
const NO_REACTIONS: Reactions = new Map();

/**
 * Keeps one seat connected to the server and reconnects on its own.
 *
 * A phone that loses its signal often holds a connection that looks open but is dead. So silence
 * counts as a lost connection, and whatever the server has not answered is sent again.
 */
export class RoomConnection {
  readonly #url: string;
  readonly #token: string;
  readonly #present: Present;
  readonly #listeners = new Set<() => void>();
  #state: ConnectionState = {
    status: 'connecting',
    room: null,
    refusal: null,
    isWaiting: false,
    reactions: NO_REACTIONS,
  };
  #socket: WebSocket | null = null;
  /** Oldest first, the order in which the server answers. */
  readonly #unanswered: PlayerMessage[] = [];
  #retries = 0;
  #retryTimer: number | undefined;
  #silenceTimer: number | undefined;

  constructor(code: string, token: string, present: Present) {
    const { protocol, host } = window.location;
    this.#url = `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/api/rooms/${code}/live`;
    this.#token = token;
    this.#present = present;
  }

  /** Connects for as long as somebody listens. */
  readonly subscribe = (listener: () => void): (() => void) => {
    if (this.#listeners.size === 0) this.#open();
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
      if (this.#listeners.size === 0) this.#close();
    };
  };

  readonly current = (): ConnectionState => this.#state;

  /** Without a connection the message waits for the next one. */
  readonly send = (message: PlayerMessage): void => {
    this.#unanswered.push(message);
    this.#update({ isWaiting: true, refusal: null });
    if (this.#state.status !== 'open') return;
    this.#transmit(message);
    this.#expectAnswer(ANSWER_MS);
  };

  readonly react = (reaction: Reaction): void => {
    if (this.#state.status === 'open') this.#transmit({ type: 'react', reaction });
  };

  #open(): void {
    document.addEventListener('visibilitychange', this.#onVisible);
    window.addEventListener('online', this.#reconnect);
    this.#connect();
  }

  #close(): void {
    document.removeEventListener('visibilitychange', this.#onVisible);
    window.removeEventListener('online', this.#reconnect);
    this.#drop();
  }

  readonly #onVisible = () => {
    if (document.visibilityState === 'visible') this.#reconnect();
  };

  readonly #reconnect = () => {
    if (this.#state.status === 'unknown') return;
    this.#drop();
    this.#connect();
  };

  #drop(): void {
    window.clearTimeout(this.#retryTimer);
    window.clearTimeout(this.#silenceTimer);
    const socket = this.#socket;
    this.#socket = null;
    socket?.close();
  }

  #connect(): void {
    this.#update({ status: 'connecting', reactions: NO_REACTIONS });
    const socket = new WebSocket(this.#url);
    this.#socket = socket;
    this.#expectAnswer(CONNECT_MS);
    socket.onopen = () => {
      if (this.#socket === socket) this.#transmit({ type: 'hello', token: this.#token });
    };
    socket.onmessage = ({ data }: MessageEvent<string>) => {
      if (this.#socket === socket) this.#receive(JSON.parse(data) as ServerMessage);
    };
    socket.onclose = ({ code }) => {
      if (this.#socket !== socket) return;
      this.#drop();
      if (code === CLOSE_UNKNOWN) {
        this.#update({ status: 'unknown' });
        return;
      }
      // The server is newer than this page.
      if (code === CLOSE_NOT_UNDERSTOOD) {
        window.location.reload();
        return;
      }
      this.#update({ status: 'connecting' });
      const delay = RETRY_MS[Math.min(this.#retries++, RETRY_MS.length - 1)];
      this.#retryTimer = window.setTimeout(() => this.#connect(), delay);
    };
  }

  #transmit(message: ClientMessage): void {
    this.#socket?.send(JSON.stringify(message));
  }

  #receive(message: ServerMessage): void {
    // Says nothing about whether the player's own moves arrived.
    if (message.type === 'reaction') return this.#showReaction(message.seat, message.reaction);
    this.#retries = 0;
    if (message.type === 'room') {
      const isBack = this.#state.status !== 'open';
      this.#present(this.#state.room, message.room, () =>
        this.#update({ status: 'open', room: message.room, refusal: null }),
      );
      if (isBack) this.#unanswered.forEach((waiting) => this.#transmit(waiting));
    } else if (message.type !== 'pong') {
      this.#unanswered.shift();
      this.#update({
        refusal: message.type === 'refused' ? message.reason : null,
        isWaiting: this.#unanswered.length > 0,
      });
    }
    this.#keepListening();
  }

  #showReaction(seat: Seat, reaction: Reaction): void {
    // A newer server may know reactions that this page cannot draw.
    if (!REACTIONS.includes(reaction)) return;
    const shown = { reaction };
    this.#update({ reactions: new Map(this.#state.reactions).set(seat, shown) });
    window.setTimeout(() => {
      if (this.#state.reactions.get(seat) !== shown) return;
      const reactions = new Map(this.#state.reactions);
      reactions.delete(seat);
      this.#update({ reactions });
    }, REACTION_MS);
  }

  #keepListening(): void {
    if (this.#unanswered.length > 0) return this.#expectAnswer(ANSWER_MS);
    window.clearTimeout(this.#silenceTimer);
    this.#silenceTimer = window.setTimeout(() => {
      this.#transmit({ type: 'ping' });
      this.#expectAnswer(ANSWER_MS);
    }, QUIET_MS);
  }

  #expectAnswer(withinMs: number): void {
    window.clearTimeout(this.#silenceTimer);
    this.#silenceTimer = window.setTimeout(this.#reconnect, withinMs);
  }

  #update(change: Partial<ConnectionState>): void {
    this.#state = { ...this.#state, ...change };
    for (const listener of this.#listeners) listener();
  }
}
