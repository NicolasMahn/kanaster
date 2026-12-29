import type { CSSProperties } from 'react';
import { TABLES, teamOf, type Team } from '../../game/tables';
import type { PlayerView } from '../../game/types';
import type { SeatView } from '../../shared/protocol';
import { teamTone } from './presentation';
import styles from './sheets.module.css';

interface Props {
  view: PlayerView;
  seats: (SeatView | null)[];
}

const signed = (points: number) => points.toString().replace('-', '−');

export function teamName(view: PlayerView, seats: (SeatView | null)[], team: Team): string {
  return seats
    .flatMap((seat, index) => (seat && teamOf(view.players, index) === team ? [seat.name] : []))
    .join(' & ');
}

/** The result of the last round in detail. */
export function RoundScores({ view, seats }: Props) {
  const result = view.results.at(-1);
  if (!result) return null;
  const rows: [string, number[]][] = [
    ['Karten', result.teams.map((team) => team.cards)],
    ['Kanaster', result.teams.map((team) => team.canastaBonus)],
    ['Rote Dreien', result.teams.map((team) => team.redThrees)],
    ['Ausgemacht', result.teams.map((team) => team.goingOut)],
    ['Auf der Hand', result.teams.map((team) => team.leftInHand)],
  ];
  return (
    <table className={styles.scores}>
      <TeamHead view={view} seats={seats} />
      <tbody>
        {rows
          .filter(([, points]) => points.some((value) => value !== 0))
          .map(([label, points]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {points.map((value, team) => (
                <td key={team}>{signed(value)}</td>
              ))}
            </tr>
          ))}
        <tr className={styles.sum}>
          <th scope="row">Runde</th>
          {result.teams.map((team, index) => (
            <td key={index}>{signed(team.total)}</td>
          ))}
        </tr>
      </tbody>
      <TotalFoot view={view} />
    </table>
  );
}

/** One line per finished round. */
export function GameScores({ view, seats }: Props) {
  return (
    <table className={styles.scores}>
      <TeamHead view={view} seats={seats} />
      <tbody>
        {view.results.map((result, round) => (
          <tr key={round}>
            <th scope="row">Runde {round + 1}</th>
            {result.teams.map((team, index) => (
              <td key={index}>{signed(team.total)}</td>
            ))}
          </tr>
        ))}
      </tbody>
      <TotalFoot view={view} />
    </table>
  );
}

function TeamHead({ view, seats }: Props) {
  return (
    <thead>
      <tr>
        <td />
        {view.teams.map((_, team) => (
          <th key={team} scope="col" style={toneOf(view, team)}>
            {teamName(view, seats, team)}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function TotalFoot({ view }: { view: PlayerView }) {
  return (
    <tfoot>
      <tr>
        <th scope="row">Gesamt</th>
        {view.teams.map(({ score }, team) => (
          <td key={team} style={toneOf(view, team)}>
            {signed(score)}
          </td>
        ))}
      </tr>
    </tfoot>
  );
}

function toneOf(view: PlayerView, team: Team): CSSProperties {
  return teamTone(team, view.team, TABLES[view.players].teams);
}
