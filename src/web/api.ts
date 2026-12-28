import type { PlayerCount } from '../game/tables';
import type { RoomInvitation } from '../shared/protocol';

async function request<T>(path: string, body?: unknown): Promise<T | null> {
  try {
    const response = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : null,
    });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

export const openTable = (name: string, players: PlayerCount) =>
  request<{ code: string; token: string }>('/api/rooms', { name, players });

export const joinTable = (code: string, name: string) =>
  request<{ token: string }>(`/api/rooms/${code}/players`, { name });

export const invitationTo = (code: string) => request<RoomInvitation>(`/api/rooms/${code}`);
