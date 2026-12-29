import { useEffect, useState, type CSSProperties } from 'react';
import type { PlayerView } from '../../game/types';
import type { PlayerMessage, Reaction, RoomView } from '../../shared/protocol';
import type { Reactions } from '../connection';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { ReactionPicker, SentReaction } from './Reactions';
import { RoundScores, teamName } from './Scores';
import styles from './sheets.module.css';

interface Props {
  room: RoomView;
  game: PlayerView;
  isWaiting: boolean;
  reactions: Reactions;
  send: (message: PlayerMessage) => void;
  react: ((reaction: Reaction) => void) | null;
  onLeave: () => void;
}

/** The result covers the table. Everybody wants to see the cards that ended the round first. */
const LAST_LOOK_MS = 2000;

export function RoundOver({ room, game, isWaiting, reactions, send, react, onLeave }: Props) {
  const [isShown, setIsShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsShown(true), LAST_LOOK_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!isShown) return null;

  const { winner } = game;
  const isReady = room.ready.includes(room.seat);
  const missing = room.seats.flatMap((seat, index) =>
    seat?.kind === 'human' && seat.connected && !room.ready.includes(index) ? [seat.name] : [],
  );
  return (
    <Sheet
      label="Ergebnis der Runde"
      beside={<TableTalk room={room} players={game.players} reactions={reactions} />}
    >
      <div className={styles.result}>
        <p className={styles.headline}>
          {winner === null
            ? headline(room, game)
            : winner === game.team
              ? 'Gewonnen!'
              : winnerText(room, game, winner)}
        </p>
        <RoundScores view={game} seats={room.seats} />
        <div className={styles.next}>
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
            <Button tone="primary" disabled={isWaiting} onClick={() => send({ type: 'start' })}>
              Noch ein Spiel
            </Button>
          )}
          <ReactionPicker own={reactions.get(room.seat)?.reaction} react={react} />
        </div>
        {winner !== null && <Button onClick={onLeave}>Tisch verlassen</Button>}
      </div>
    </Sheet>
  );
}

interface TableTalkProps {
  room: RoomView;
  players: number;
  reactions: Reactions;
}

/** The sheet covers the seats, so the reactions of the others stand next to it, with names. */
function TableTalk({ room, players, reactions }: TableTalkProps) {
  return (
    <ul
      className={styles.talk}
      style={{ '--others': players - 1 } as CSSProperties}
      aria-live="polite"
    >
      {[...reactions]
        .filter(([seat]) => seat !== room.seat)
        .map(([seat, { reaction }]) => {
          const name = room.seats[seat]?.name ?? '';
          return (
            <li key={seat}>
              <SentReaction name={name} reaction={reaction} />
              <span>{name}</span>
            </li>
          );
        })}
    </ul>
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
