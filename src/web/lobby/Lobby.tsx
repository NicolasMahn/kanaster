import { Share2 } from 'lucide-react';
import { useState } from 'react';
import { TABLES, teamOf } from '../../game/tables';
import type { PlayerMessage, RoomView } from '../../shared/protocol';
import { teamTone } from '../table/presentation';
import { BotLevelPicker } from '../ui/BotLevelPicker';
import { Button } from '../ui/Button';
import styles from './lobby.module.css';

interface Props {
  room: RoomView;
  isWaiting: boolean;
  send: (message: PlayerMessage) => void;
  onLeave: () => void;
}

export function Lobby({ room, isWaiting, send, onLeave }: Props) {
  const [hasCopied, setCopied] = useState(false);
  const empty = room.seats.filter((seat) => !seat).length;
  const { teams } = TABLES[room.players];
  const ownTeam = teamOf(room.players, room.seat);

  const invite = async () => {
    const url = window.location.href;
    // Not every browser can share, whatever the types say.
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (navigator.share) {
      // Closing the share dialog is not an error worth showing.
      await navigator.share({ title: 'Kanaster', url }).catch(() => undefined);
    } else {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    }
  };

  return (
    <main className={styles.page}>
      <p className={styles.code} aria-label={`Tischcode ${room.code}`}>
        {room.code}
      </p>
      <Button onClick={() => void invite()}>
        <Share2 size={18} />
        {hasCopied ? 'Link kopiert' : 'Link verschicken'}
      </Button>

      <ul className={styles.teams}>
        {Array.from({ length: teams }, (_, team) => (
          <li key={team} className={styles.team} style={teamTone(team, ownTeam, teams)}>
            {room.seats.map((occupant, seat) =>
              teamOf(room.players, seat) !== team ? null : occupant ? (
                <span key={seat} className={styles.taken} data-me={seat === room.seat}>
                  {occupant.name}
                  {seat === room.seat && ' (du)'}
                </span>
              ) : (
                <button
                  key={seat}
                  type="button"
                  className={styles.free}
                  onClick={() => send({ type: 'sit', seat })}
                >
                  Hier sitzen
                </button>
              ),
            )}
          </li>
        ))}
      </ul>

      {empty > 0 && (
        <BotLevelPicker
          level={room.botLevel}
          onChange={(level) => send({ type: 'botLevel', level })}
        />
      )}
      <Button tone="primary" disabled={isWaiting} onClick={() => send({ type: 'start' })}>
        {empty === 0 ? 'Karten geben' : `Mit ${empty} ${empty === 1 ? 'Bot' : 'Bots'} starten`}
      </Button>
      <button type="button" className={styles.back} onClick={onLeave}>
        Tisch verlassen
      </button>
    </main>
  );
}
