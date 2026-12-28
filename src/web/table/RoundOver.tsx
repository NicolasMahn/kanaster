import type { PlayerView } from '../../game/types';
import type { PlayerMessage, RoomView } from '../../shared/protocol';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { RoundScores, teamName } from './Scores';
import styles from './sheets.module.css';

interface Props {
  room: RoomView;
  game: PlayerView;
  isWaiting: boolean;
  send: (message: PlayerMessage) => void;
  onLeave: () => void;
}

export function RoundOver({ room, game, isWaiting, send, onLeave }: Props) {
  const { winner } = game;
  const isReady = room.ready.includes(room.seat);
  const missing = room.seats.flatMap((seat, index) =>
    seat?.kind === 'human' && seat.connected && !room.ready.includes(index) ? [seat.name] : [],
  );
  return (
    <Sheet label="Ergebnis der Runde">
      <div className={styles.result}>
        <p className={styles.headline}>
          {winner === null
            ? headline(room, game)
            : winner === game.team
              ? 'Gewonnen!'
              : winnerText(room, game, winner)}
        </p>
        <RoundScores view={game} seats={room.seats} />
        {winner === null ? (
          <Button
            tone="primary"
            disabled={isReady || isWaiting}
            onClick={() => send({ type: 'ready' })}
          >
            {isReady
              ? `Warten auf ${new Intl.ListFormat('de').format(missing)} …`
              : 'Nächste Runde'}
          </Button>
        ) : (
          <>
            <Button tone="primary" disabled={isWaiting} onClick={() => send({ type: 'start' })}>
              Noch ein Spiel
            </Button>
            <Button onClick={onLeave}>Tisch verlassen</Button>
          </>
        )}
      </div>
    </Sheet>
  );
}

function headline(room: RoomView, game: PlayerView): string {
  const wentOut = game.results.at(-1)?.wentOut ?? null;
  if (wentOut === null) return 'Keine Karten mehr';
  if (wentOut === game.seat) return 'Du hast ausgemacht';
  return `${room.seats[wentOut]?.name ?? ''} hat ausgemacht`;
}

function winnerText(room: RoomView, game: PlayerView, winner: number): string {
  const name = teamName(game, room.seats, winner);
  return `${name} ${name.includes('&') ? 'gewinnen' : 'gewinnt'}`;
}
