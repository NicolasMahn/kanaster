import { Bot, WifiOff } from 'lucide-react';
import type { CSSProperties } from 'react';
import { TABLES, teamOf } from '../../game/tables';
import type { PlayerView } from '../../game/types';
import type { SeatView } from '../../shared/protocol';
import type { Reactions } from '../connection';
import { CardBack } from './CardFace';
import { teamTone } from './presentation';
import { SentReaction } from './Reactions';
import styles from './Seats.module.css';

interface Props {
  view: PlayerView;
  seats: (SeatView | null)[];
  reactions: Reactions;
}

/** The other players in playing order, starting with whoever comes after you. */
export function Seats({ view, seats, reactions }: Props) {
  const { players, seat: me, status } = view;
  const others = Array.from({ length: players - 1 }, (_, offset) => (me + 1 + offset) % players);
  const { teams } = TABLES[players];
  return (
    <ul className={styles.seats} style={{ '--others': others.length } as CSSProperties}>
      {others.map((seat) => {
        const occupant = seats[seat];
        if (!occupant) return null;
        const shown = reactions.get(seat);
        const isActive = status.phase !== 'over' && status.turn === seat;
        const isBot = occupant.kind === 'bot' || occupant.standIn;
        const isAway = !occupant.connected && !occupant.standIn;
        return (
          <li
            key={seat}
            className={styles.seat}
            data-active={isActive}
            data-away={isAway}
            style={teamTone(teamOf(players, seat), view.team, teams)}
          >
            <HeldCards
              count={view.handSizes[seat] ?? 0}
              widest={players === 6 ? WIDEST_ANGLE_OF_FIVE : WIDEST_ANGLE}
              place={`seat-${seat}`}
            />
            <span className={styles.name}>
              {isAway ? (
                <WifiOff size={14} aria-label="nicht verbunden" />
              ) : (
                isBot && <Bot size={14} aria-label="Bot" />
              )}
              <span>{occupant.name}</span>
            </span>
            <span className={styles.reaction} aria-live="polite">
              {shown && <SentReaction name={occupant.name} reaction={shown.reaction} />}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const WIDEST_ANGLE = 32;
/** Five neighbours have less room each. */
const WIDEST_ANGLE_OF_FIVE = 20;
/** Keeps two cards apart enough to be told from one. A full fan moves the cards closer together. */
const ANGLE_PER_CARD = 8;

/** A hand as the others at the table see it: one back for every card, and how many they are. */
function HeldCards({ count, widest, place }: { count: number; widest: number; place: string }) {
  const reach = Math.min(widest, (count - 1) * ANGLE_PER_CARD);
  return (
    <span className={styles.held} data-place={place}>
      {Array.from({ length: count }, (_, index) => {
        const angle = count > 1 ? reach * ((2 * index) / (count - 1) - 1) : 0;
        return (
          <span
            key={index}
            className={styles.back}
            style={{ '--angle': `${angle}deg` } as CSSProperties}
          >
            <CardBack />
          </span>
        );
      })}
      <span key={`count-${count}`} className={styles.count} aria-label={`${count} Karten`}>
        {count}
      </span>
    </span>
  );
}
