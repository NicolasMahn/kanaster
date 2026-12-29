export type PlayerCount = 3 | 4 | 6;
export type Seat = number;
export type Team = number;

interface TableRules {
  decks: number;
  handSize: number;
  teams: number;
}

/** Three play alone, four as two pairs, six as three pairs. */
export const TABLES: Record<PlayerCount, TableRules> = {
  3: { decks: 2, handSize: 13, teams: 3 },
  4: { decks: 2, handSize: 11, teams: 2 },
  6: { decks: 3, handSize: 13, teams: 3 },
};

export const WINNING_SCORE = 5000;

/** Partners sit opposite each other, so the teams alternate around the table. */
export function teamOf(players: PlayerCount, seat: Seat): Team {
  return seat % TABLES[players].teams;
}

export function seatsOf(players: PlayerCount): Seat[] {
  return Array.from({ length: players }, (_, seat) => seat);
}

/** Points a team's first melds of a round must be worth. */
export function openingMinimum(score: number): number {
  if (score < 0) return 15;
  if (score < 1500) return 50;
  if (score < 3000) return 90;
  return 120;
}
