import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import WebSocket from 'ws';
import { chooseAction } from '../../game/bot';
import {
  CLOSE_NOT_UNDERSTOOD,
  CLOSE_UNKNOWN,
  type ClientMessage,
  type RoomView,
  type ServerMessage,
} from '../../shared/protocol';
import { buildApp } from '../app';

let directory: string;
let app: FastifyInstance;
let address: string;

async function start({ botDelayMs = 0, graceMs = 0 } = {}) {
  const webDirectory = join(directory, 'web');
  mkdirSync(webDirectory, { recursive: true });
  writeFileSync(join(webDirectory, 'index.html'), 'the page');
  writeFileSync(join(webDirectory, 'icon.svg'), 'the icon');
  app = await buildApp({
    dataDirectory: join(directory, 'rooms'),
    webDirectory,
    botDelayMs,
    graceMs,
  });
  address = await app.listen({ host: '127.0.0.1', port: 0 });
}

beforeEach(async () => {
  directory = mkdtempSync(join(tmpdir(), 'kanaster-'));
  await start();
});
afterEach(async () => {
  await app.close();
  rmSync(directory, { recursive: true });
});

// The caller names the shape it expects.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
async function post<T>(path: string, body: unknown): Promise<{ status: number; body: T }> {
  const response = await fetch(address + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: (text ? JSON.parse(text) : null) as T };
}

/** A player as the browser would be: it only knows what the server sent. */
class Client {
  readonly socket: WebSocket;
  room: RoomView | null = null;
  refusals: string[] = [];
  answers = 0;
  reactions: [seat: number, reaction: string][] = [];
  onRoom: (room: RoomView) => void = () => {};
  #waiting: { until: () => boolean; resolve: () => void }[] = [];

  constructor(code: string, token: string) {
    this.socket = new WebSocket(`${address.replace('http', 'ws')}/api/rooms/${code}/live`);
    this.socket.on('open', () => this.send({ type: 'hello', token }));
    this.socket.on('message', (data: Buffer) => {
      const message = JSON.parse(data.toString()) as ServerMessage;
      if (message.type === 'room') this.room = message.room;
      else if (message.type === 'refused') this.refusals.push(message.reason);
      else if (message.type === 'reaction') this.reactions.push([message.seat, message.reaction]);
      this.answers += message.type === 'done' ? 1 : 0;
      if (this.room && message.type === 'room') this.onRoom(this.room);
      this.#waiting = this.#waiting.filter(({ until, resolve }) => {
        if (!until()) return true;
        resolve();
        return false;
      });
    });
  }

  send(message: ClientMessage) {
    this.socket.send(JSON.stringify(message));
  }

  when(until: (client: Client) => boolean): Promise<void> {
    if (until(this)) return Promise.resolve();
    return new Promise((resolve) => this.#waiting.push({ until: () => until(this), resolve }));
  }

  /** Lets the bot logic decide, so a test can play whole games over the network. */
  playAlone() {
    this.onRoom = ({ game, seat, ready, moves }) => {
      if (!game || game.winner !== null) return;
      if (game.status.phase === 'over') {
        if (!ready.includes(seat)) this.send({ type: 'ready' });
      } else if (game.status.turn === seat) {
        this.send({ type: 'play', action: chooseAction(game, 'normal', Math.random), at: moves });
      }
    };
    if (this.room) this.onRoom(this.room);
  }

  close(): Promise<void> {
    return new Promise((resolve) => {
      this.socket.once('close', () => resolve());
      this.socket.close();
    });
  }
}

async function open(players: number, ...names: string[]) {
  const [host = 'Anna', ...guests] = names;
  const { body } = await post<{ code: string; token: string }>('/api/rooms', {
    name: host,
    players,
  });
  const tokens = [body.token];
  for (const name of guests) {
    const joined = await post<{ token: string }>(`/api/rooms/${body.code}/players`, { name });
    tokens.push(joined.body.token);
  }
  const clients = tokens.map((token) => new Client(body.code, token));
  await Promise.all(clients.map((client) => client.when(({ room }) => room !== null)));
  return { code: body.code, tokens, clients };
}

const [first, second] = [0, 1];

test('two people and two bots play a whole game over the network', async () => {
  const { clients } = await open(4, 'Anna', 'Ben');
  clients[first]?.send({ type: 'start' });
  for (const client of clients) client.playAlone();
  await Promise.all(clients.map((client) => client.when(({ room }) => room?.game?.winner != null)));
  assert.deepEqual(
    clients.flatMap((client) => client.refusals),
    [],
  );
});

test('a player never receives the cards of another player', async () => {
  const { clients } = await open(3, 'Anna', 'Ben');
  clients[first]?.send({ type: 'start' });
  await Promise.all(clients.map((client) => client.when(({ room }) => room?.game != null)));
  const [anna, ben] = clients.map((client) => client.room?.game);
  assert.ok(anna && ben);
  const visible = JSON.stringify({ ...anna, hand: [] });
  for (const card of ben.hand.filter(({ id }) => id !== anna.pile.top?.id)) {
    assert.ok(!visible.includes(`"id":${card.id},`), `card ${card.id} leaked`);
  }
});

test('a running game survives a restart of the server', async () => {
  const { code, tokens, clients } = await open(4, 'Anna');
  clients[first]?.send({ type: 'start' });
  await clients[first]?.when(({ room }) => room?.game?.status.phase === 'draw');
  await clients[first]?.when(({ room }) => {
    const status = room?.game?.status;
    return status?.phase === 'draw' && status.turn === room?.seat;
  });
  const before = clients[first]?.room?.game;
  await app.close();
  await start();
  const back = new Client(code, tokens[first] ?? '');
  await back.when(({ room }) => room?.game != null);
  assert.deepEqual(back.room?.game, before);
});

test('a bot stands in for someone who is gone and steps back when they return', async () => {
  const { code, tokens, clients } = await open(3, 'Anna', 'Ben');
  const [anna, ben] = clients;
  assert.ok(anna && ben);
  anna.send({ type: 'start' });
  await anna.when(({ room }) => room?.game != null);

  anna.send({ type: 'standIn', seat: second });
  await waitFor(() => anna.refusals.includes('playerIsHere'));
  await ben.close();
  await anna.when(({ room }) => room?.seats[second]?.connected === false);
  anna.send({ type: 'standIn', seat: second });
  await anna.when(({ room }) => room?.seats[second]?.standIn === true);

  new Client(code, tokens[second] ?? '');
  await anna.when(({ room }) => room?.seats[second]?.connected === true);
  assert.equal(anna.room?.seats[second]?.standIn, false);
});

test('whoever leaves a running game is replaced by a bot, and a newcomer can take over', async () => {
  const { code, clients } = await open(3, 'Anna', 'Ben', 'Cleo');
  const [anna, ben] = clients;
  assert.ok(anna && ben);
  assert.equal((await post(`/api/rooms/${code}/players`, { name: 'Dora' })).status, 409);
  anna.send({ type: 'start' });
  ben.send({ type: 'leave' });
  await anna.when(({ room }) => room?.seats[second]?.kind === 'bot');
  assert.equal((await post(`/api/rooms/${code}/players`, { name: 'Dora' })).status, 201);
  await anna.when(({ room }) => room?.seats[second]?.name === 'Dora');
});

test('moves against the rules are answered with the reason', async () => {
  const { clients } = await open(3, 'Anna', 'Ben', 'Cleo');
  clients[first]?.send({ type: 'start' });
  await Promise.all(clients.map((client) => client.when(({ room }) => room?.game != null)));
  const waiting = clients.find(({ room }) => {
    const status = room?.game?.status;
    return status?.phase === 'draw' && status.turn !== room?.seat;
  });
  assert.ok(waiting);
  waiting.send({ type: 'play', action: { type: 'draw' } });
  await waitFor(() => waiting.refusals.length > 0);
  assert.deepEqual(waiting.refusals, ['notYourTurn']);
});

test('a late second tap on ready does not count for the next round', async () => {
  const { clients } = await open(3, 'Anna');
  const [anna] = clients;
  assert.ok(anna);
  anna.send({ type: 'start' });
  await anna.when(({ room }) => room?.game != null);
  anna.send({ type: 'ready' });
  anna.send({ type: 'play', action: { type: 'endRound' } });
  await waitFor(() => anna.refusals.length > 0);
  assert.deepEqual(anna.room?.ready, []);
});

test('sitting down and starting twice does no harm', async () => {
  const { clients } = await open(3, 'Anna', 'Ben');
  const [anna] = clients;
  assert.ok(anna);
  anna.send({ type: 'sit', seat: 2 });
  anna.send({ type: 'sit', seat: 2 });
  anna.send({ type: 'start' });
  await anna.when(({ room }) => room?.game != null);
  const hand = anna.room?.game?.hand;
  const answers = anna.answers;
  anna.send({ type: 'start' });
  await waitFor(() => anna.answers > answers || anna.refusals.length > 0);
  assert.deepEqual(anna.refusals, []);
  assert.deepEqual(anna.room?.game?.hand, hand);
});

test('a move that arrives twice counts once', async () => {
  const { clients } = await open(3, 'Anna', 'Ben', 'Cleo');
  clients[first]?.send({ type: 'start' });
  await Promise.all(clients.map((client) => client.when(({ room }) => room?.game != null)));
  const player = clients.find(({ room }) => {
    const status = room?.game?.status;
    return status?.phase === 'draw' && status.turn === room?.seat;
  });
  assert.ok(player?.room?.game);
  const { moves, game } = player.room;
  const answers = player.answers;
  const draw = { type: 'play', action: { type: 'draw' }, at: moves } as const;
  player.send(draw);
  player.send(draw);
  await waitFor(() => player.answers + player.refusals.length === answers + 2);
  assert.deepEqual(player.refusals, []);
  assert.equal(player.room.moves, moves + 1);
  assert.ok(player.room.game.stock < game.stock);
});

test('nobody notices a player whose connection comes back at once', async () => {
  await app.close();
  await start({ graceMs: 200 });
  const { code, tokens, clients } = await open(3, 'Anna', 'Ben');
  const [anna, ben] = clients;
  assert.ok(anna && ben);
  const seen: (boolean | undefined)[] = [];
  anna.onRoom = (room) => seen.push(room.seats[second]?.connected);

  await ben.close();
  const back = new Client(code, tokens[second] ?? '');
  await back.when(({ room }) => room !== null);
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.ok(seen.length > 0 && !seen.includes(false));

  await back.close();
  await anna.when(({ room }) => room?.seats[second]?.connected === false);
});

test('a second interruption gets its full time', async () => {
  await app.close();
  await start({ graceMs: 400 });
  const { code, tokens, clients } = await open(3, 'Anna', 'Ben');
  const [anna, ben] = clients;
  assert.ok(anna && ben);
  await ben.close();
  const back = new Client(code, tokens[second] ?? '');
  await back.when(({ room }) => room !== null);
  await new Promise((resolve) => setTimeout(resolve, 250));
  await back.close();
  const since = Date.now();
  await anna.when(({ room }) => room?.seats[second]?.connected === false);
  assert.ok(Date.now() - since > 300, 'the timer of the first interruption counted');
});

test('a reaction reaches everybody at the table, and nobody at another one', async () => {
  const { clients } = await open(3, 'Anna', 'Ben', 'Cleo');
  const elsewhere = await open(3, 'Dora', 'Emil');
  clients[first]?.send({ type: 'start' });
  await Promise.all(clients.map((client) => client.when(({ room }) => room?.game != null)));
  const sender = clients.find(({ room }) => {
    const status = room?.game?.status;
    return status?.phase === 'draw' && status.turn !== room?.seat;
  });
  assert.ok(sender?.room);
  const before = structuredClone(clients.map(({ room }) => room));
  const { seat } = sender.room;

  // Whoever claims to sit elsewhere is still shown at their own seat.
  const forged = { type: 'react', reaction: 'haha', seat: (seat + 1) % 3, code: elsewhere.code };
  sender.send(forged as ClientMessage);
  await Promise.all(clients.map((client) => client.when(({ reactions }) => reactions.length > 0)));
  for (const client of clients) assert.deepEqual(client.reactions, [[seat, 'haha']]);
  assert.deepEqual(
    clients.map(({ room }) => room),
    before,
  );

  // The first thing the other table ever sees is its own reaction.
  elsewhere.clients[second]?.send({ type: 'react', reaction: 'canasta' });
  for (const client of elsewhere.clients) {
    await client.when(({ reactions }) => reactions.length > 0);
    assert.deepEqual(client.reactions, [[second, 'canasta']]);
  }
});

test('reactions in quick succession are dropped, for each player separately', async () => {
  const { code, tokens, clients } = await open(3, 'Anna', 'Ben');
  const [anna, ben] = clients;
  assert.ok(anna && ben);
  for (let count = 0; count < 20; count++) anna.send({ type: 'react', reaction: 'grrr' });
  await ben.when(({ reactions }) => reactions.length > 0);
  const secondTab = new Client(code, tokens[first] ?? '');
  await secondTab.when(({ room }) => room !== null);
  secondTab.send({ type: 'react', reaction: 'grrr' });
  // The answer shows that everything before it has been dealt with.
  for (const flooding of [anna, secondTab]) {
    const { answers } = flooding;
    flooding.send({ type: 'botLevel', level: 'hard' });
    await flooding.when((client) => client.answers > answers);
  }
  ben.send({ type: 'react', reaction: 'hey' });
  await anna.when(({ reactions }) => reactions.length > 1);
  assert.deepEqual(anna.reactions, [
    [first, 'grrr'],
    [second, 'hey'],
  ]);

  await new Promise((resolve) => setTimeout(resolve, 2100));
  secondTab.send({ type: 'react', reaction: 'strong' });
  await ben.when(({ reactions }) => reactions.length > 2);
});

test('whoever comes back does not get the reactions they missed', async () => {
  const { code, tokens, clients } = await open(3, 'Anna', 'Ben');
  const [anna, ben] = clients;
  assert.ok(anna && ben);
  await ben.close();
  await anna.when(({ room }) => room?.seats[second]?.connected === false);
  anna.send({ type: 'react', reaction: 'ohNo' });
  await anna.when(({ reactions }) => reactions.length > 0);

  const back = new Client(code, tokens[second] ?? '');
  await back.when(({ room }) => room !== null);
  back.send({ type: 'react', reaction: 'strong' });
  await back.when(({ reactions }) => reactions.length > 0);
  assert.deepEqual(back.reactions, [[second, 'strong']]);
});

test('after a reconnect only the new connection reacts, until it is gone', async () => {
  const { code, tokens, clients } = await open(6, 'Anna', 'Ben', 'Cleo', 'Dora', 'Emil', 'Fritz');
  const [old, ben] = clients;
  assert.ok(old && ben);
  const current = new Client(code, tokens[first] ?? '');
  await current.when(({ room }) => room !== null);

  // The late reaction must neither show up nor use up the pause of the new connection.
  const { answers } = old;
  old.send({ type: 'react', reaction: 'ohNo' });
  old.send({ type: 'botLevel', level: 'hard' });
  await old.when((client) => client.answers > answers);
  current.send({ type: 'react', reaction: 'canasta' });
  await ben.when(({ reactions }) => reactions.length > 0);
  assert.deepEqual(ben.reactions, [[first, 'canasta']]);

  // With a second tab closed, the first one works again.
  await current.close();
  await new Promise((resolve) => setTimeout(resolve, 2100));
  old.send({ type: 'react', reaction: 'strong' });
  await ben.when(({ reactions }) => reactions.length > 1);
  assert.deepEqual(ben.reactions.at(-1), [first, 'strong']);
});

test('only the reactions on offer are passed on', async () => {
  const { clients } = await open(3, 'Anna', 'Ben');
  const [anna, ben] = clients;
  assert.ok(anna && ben);
  const closed = new Promise<number>((resolve) => anna.socket.once('close', resolve));
  anna.send({ type: 'react', reaction: 'hallo' } as unknown as ClientMessage);
  assert.equal(await closed, CLOSE_NOT_UNDERSTOOD);
  assert.deepEqual(ben.reactions, []);
});

test('asking twice for a seat gives the same one', async () => {
  const { code, clients } = await open(4, 'Anna');
  const body = { name: 'Ben', token: randomUUID() };
  for (const attempt of [first, second]) {
    const answer = await post<{ token: string }>(`/api/rooms/${code}/players`, body);
    assert.deepEqual(answer, { status: 201, body: { token: body.token } }, `attempt ${attempt}`);
  }
  await clients[first]?.when(({ room }) => room?.seats[second]?.name === 'Ben');
  assert.equal(clients[first]?.room?.seats.filter(Boolean).length, 2);
});

test('the level of the bots is shared by the table and survives a restart', async () => {
  const { code, tokens, clients } = await open(4, 'Anna', 'Ben');
  clients[first]?.send({ type: 'botLevel', level: 'hard' });
  await clients[second]?.when(({ room }) => room?.botLevel === 'hard');
  await app.close();
  await start();
  const back = new Client(code, tokens[first] ?? '');
  await back.when(({ room }) => room?.botLevel === 'hard');
});

test('a table saved by an older version can still be played', async () => {
  const { code, tokens } = await open(3, 'Anna');
  await app.close();
  const file = join(directory, 'rooms', `${code}.json`);
  const saved = JSON.parse(readFileSync(file, 'utf8')) as {
    room: { botLevel?: string; moves?: number };
  };
  delete saved.room.botLevel;
  delete saved.room.moves;
  writeFileSync(file, JSON.stringify(saved));
  await start();
  const back = new Client(code, tokens[first] ?? '');
  await back.when(({ room }) => room?.botLevel === 'normal' && room.moves === 0);
});

test('strangers and nonsense are turned away', async () => {
  const { code } = await open(3, 'Anna');
  const stranger = new Client(code, 'guess');
  const closed = await new Promise<number>((resolve) => stranger.socket.once('close', resolve));
  assert.equal(closed, CLOSE_UNKNOWN);
  assert.equal((await fetch(`${address}/api/rooms/BBBBB`)).status, 404);
  assert.equal((await post('/api/rooms', { name: '', players: 4 })).status, 400);
  assert.equal((await post('/api/rooms', { name: 'Anna', players: 5 })).status, 400);
});

test('the page answers at the root and at every table, and files stay files', async () => {
  const read = async (path: string) => (await fetch(address + path)).text();
  assert.equal(await read('/'), 'the page');
  assert.equal(await read('/BCDFG'), 'the page');
  assert.equal(await read('/bcdfg'), 'the page');
  assert.equal(await read('/icon.svg'), 'the icon');
  const elsewhere = await fetch(`${address}/admin`, { redirect: 'manual' });
  assert.equal(elsewhere.headers.get('location'), '/');
  assert.equal((await fetch(`${address}/api/nothing`)).status, 404);
});

test('the table closes when the last person leaves', async () => {
  const { code, clients } = await open(3, 'Anna');
  clients[first]?.send({ type: 'leave' });
  await waitFor(async () => (await fetch(`${address}/api/rooms/${code}`)).status === 404);
});

async function waitFor(condition: () => boolean | Promise<boolean>): Promise<void> {
  while (!(await condition())) await new Promise((resolve) => setTimeout(resolve, 10));
}
