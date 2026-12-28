import type { PlayerCount } from '../game/tables';
import type { RoomInvitation } from '../shared/protocol';

const ANSWER_MS = 10_000;
const RETRY_MS = 2000;

/** Null means the server said no. Without an answer it throws. */
async function request<T>(path: string, body?: unknown): Promise<T | null> {
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : null,
    signal: AbortSignal.timeout(ANSWER_MS),
  });
  if (response.status >= 500) throw new Error(`The server answered with ${response.status}.`);
  return response.ok ? ((await response.json()) as T) : null;
}

export const openTable = (name: string, players: PlayerCount) =>
  request<{ code: string; token: string }>('/api/rooms', { name, players });

/** The caller picks the token, so asking again after a lost answer does not take a second seat. */
export const joinTable = (code: string, name: string, token: string) =>
  request<{ token: string }>(`/api/rooms/${code}/players`, { name, token });

/** Asks until there is an answer. Only the server knows whether a table exists. */
export async function invitationTo(
  code: string,
  signal?: AbortSignal,
): Promise<RoomInvitation | null> {
  for (;;) {
    try {
      return await request<RoomInvitation>(`/api/rooms/${code}`);
    } catch (error) {
      if (signal?.aborted) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
}
