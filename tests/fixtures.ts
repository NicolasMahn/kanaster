import { chooseAction } from '../src/game/bot';
import { play, startGame } from '../src/game/engine';
import type { PlayerCount } from '../src/game/tables';
import { seeded } from '../src/game/tests/testing';
import type { Game } from '../src/game/types';
import { viewFor } from '../src/game/view';
import { newRoomState } from '../src/server/room';
import { RoomStore } from '../src/server/store';

const NAMES = ['Nicolas', 'Erna', 'Ben', 'Otto', 'Cleo', 'Hildegard-Sophie'];

/** Plays a bot game until it looks like the test needs it, from the point of view of seat 0. */
export function gameUntil(
  players: PlayerCount,
  seed: number,
  isReached: (game: Game) => boolean,
): Game {
  let game = startGame(players, seeded(seed));
  while (!isReached(game)) {
    const { status } = game.round;
    if (status.phase === 'over') throw new Error(`Seed ${seed} never gets there.`);
    game = play(
      game,
      status.turn,
      chooseAction(viewFor(game, status.turn), 'hard', () => 0),
    );
  }
  return game;
}

/** Saves a table the way the server does. Seat 0 is a person with the table's code as token. */
export function saveTable(
  directory: string,
  code: string,
  players: PlayerCount,
  game: Game | null,
) {
  new RoomStore(directory).save({
    ...newRoomState(code, players),
    game,
    seats: Array.from({ length: players }, (_, seat) =>
      seat === 0
        ? { kind: 'human', name: NAMES[0] ?? '', token: code, standIn: false }
        : { kind: 'bot', name: NAMES[seat] ?? 'Bot' },
    ),
  });
}
