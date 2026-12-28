import { Bot, WifiOff } from 'lucide-react';
import { TABLES, teamOf } from '../../game/tables';
import type { PlayerView } from '../../game/types';
import type { SeatView } from '../../shared/protocol';
import { teamTone } from './presentation';
import styles from './Seats.module.css';

interface Props {
  view: PlayerView;
  seats: (SeatView | null)[];
}

/** The other players in playing order, starting with whoever comes after you. */
export function Seats({ view, seats }: Props) {
  const { players, seat: me, status } = view;
  const others = Array.from({ length: players - 1 }, (_, offset) => (me + 1 + offset) % players);
  const { teams } = TABLES[players];
  return (
    <ul className={styles.seats}>
      {others.map((seat) => {
        const occupant = seats[seat];
        if (!occupant) return null;
        const isActive = status.phase !== 'over' && status.turn === seat;
        const isBot = occupant.kind === 'bot' || occupant.standIn;
        const isAway = !occupant.connected && !occupant.standIn;
        const cards = view.handSizes[seat] ?? 0;
        return (
          <li
            key={seat}
            className={styles.seat}
            data-active={isActive}
            data-away={isAway}
            style={teamTone(teamOf(players, seat), view.team, teams)}
          >
            <span className={styles.avatar} data-place={`seat-${seat}`}>
              {isAway ? (
                <WifiOff size={18} aria-label="nicht verbunden" />
              ) : isBot ? (
                <Bot size={20} aria-label="Bot" />
              ) : (
                occupant.name.slice(0, 1).toUpperCase()
              )}
              <span key={cards} className={styles.count} aria-label={`${cards} Karten`}>
                {cards}
              </span>
            </span>
            <span className={styles.name}>{occupant.name}</span>
          </li>
        );
      })}
    </ul>
  );
}
