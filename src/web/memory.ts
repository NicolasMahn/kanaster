/** What this browser remembers: the player's name and their seat at each table. */
const NAME = 'kanaster:name';
const LAST_TABLE = 'kanaster:last';
const tokenKey = (code: string) => `kanaster:table:${code}`;

export function rememberedName(): string {
  return localStorage.getItem(NAME) ?? '';
}

export function rememberSeat(code: string, token: string, name: string): void {
  localStorage.setItem(NAME, name);
  localStorage.setItem(LAST_TABLE, code);
  localStorage.setItem(tokenKey(code), token);
}

export function rememberedToken(code: string): string | null {
  return localStorage.getItem(tokenKey(code));
}

export function lastTable(): string | null {
  return localStorage.getItem(LAST_TABLE);
}

export function forgetSeat(code: string): void {
  localStorage.removeItem(tokenKey(code));
  if (lastTable() === code) localStorage.removeItem(LAST_TABLE);
}
