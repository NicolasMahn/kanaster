import { Lock } from 'lucide-react';
import type { PlayerView, TableEvent } from '../../game/types';
import type { SeatView } from '../../shared/protocol';
import { CardBack, CardFace } from './CardFace';
import styles from './Center.module.css';
import { cardName, meldLabel, rankLabel } from './presentation';
import { SuitIcon } from './SuitIcon';

interface Props {
  view: PlayerView;
  seats: (SeatView | null)[];
  /** Null while the player cannot use the stock or the pile. */
  onStock: (() => void) | null;
  onPile: (() => void) | null;
}

const EVENTS_SHOWN = 4;

export function Center({ view, seats, onStock, onPile }: Props) {
  const { stock, pile } = view;
  const { top, blocker } = pile;
  return (
    <section className={styles.center}>
      <button
        type="button"
        className={styles.stock}
        disabled={!onStock}
        onClick={onStock ?? undefined}
        aria-label={`Karte ziehen, noch ${stock}`}
        data-place="stock"
      >
        {stock > 0 ? <CardBack /> : <span className={styles.empty} />}
        <span className={styles.count}>{stock}</span>
      </button>

      <button
        type="button"
        className={styles.pile}
        disabled={!onPile}
        onClick={onPile ?? undefined}
        aria-label={
          top
            ? `Stapel mit ${pile.size} Karten, oben ${cardName(top)}${blocker ? ', blockiert' : ''}`
            : 'Stapel, leer'
        }
        data-place="pile"
      >
        {/* As on a real table, the card that blocks the pile lies across it. */}
        {blocker && blocker !== top && blocker.id !== top?.id && (
          <span className={styles.across}>
            <CardFace card={blocker} />
          </span>
        )}
        {top ? (
          <span key={top.id} className={styles.top} data-card={top.id}>
            <CardFace card={top} />
          </span>
        ) : (
          <span className={styles.empty} />
        )}
        <span className={styles.count}>
          {blocker && <Lock size={12} strokeWidth={3} />}
          {pile.size}
        </span>
      </button>

      <ol className={styles.events} aria-live="polite">
        {view.events.slice(-EVENTS_SHOWN).map((event, index, shown) => (
          <li key={view.events.length + index} data-latest={index === shown.length - 1}>
            <EventText event={event} me={view.seat} seats={seats} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function EventText({
  event,
  me,
  seats,
}: {
  event: TableEvent;
  me: number;
  seats: (SeatView | null)[];
}) {
  if (event.type === 'stockRanOut') return 'Keine Karten mehr';
  const isMe = event.seat === me;
  const who = isMe ? 'Du' : (seats[event.seat]?.name ?? '');
  switch (event.type) {
    case 'drew':
      return `${who} ${isMe ? 'ziehst' : 'zieht'}${event.redThrees > 0 ? ' eine rote Drei' : ''}`;
    case 'tookPile':
      return `${who} ${isMe ? 'nimmst' : 'nimmt'} den Stapel (${event.cards})`;
    case 'laid':
      return `${who} ${isMe ? 'legst' : 'legt'} ${event.melds
        .map(({ kind, cards }) => `${cards}× ${meldLabel(kind)}`)
        .join(', ')}`;
    case 'discarded':
      return (
        <>
          {who} {isMe ? 'wirfst' : 'wirft'}{' '}
          <span className={styles.card}>
            {rankLabel(event.card.rank)}
            {event.card.suit && <SuitIcon suit={event.card.suit} />}
          </span>{' '}
          ab
        </>
      );
    case 'wentOut':
      return `${who} ${isMe ? 'machst' : 'macht'} aus!`;
  }
}
