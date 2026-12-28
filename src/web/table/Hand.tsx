import type { CSSProperties } from 'react';
import type { Card } from '../../game/cards';
import { CardFace } from './CardFace';
import styles from './Hand.module.css';
import { cardName, sortedHand } from './presentation';

interface Props {
  hand: readonly Card[];
  selected: ReadonlySet<number>;
  onToggle: (card: Card) => void;
}

/** The hand spreads out while there is room and wraps into rows when there is not. */
export function Hand({ hand, selected, onToggle }: Props) {
  return (
    <div className={styles.hand} data-hand>
      <div
        className={styles.cards}
        style={{ '--gaps': Math.max(hand.length - 1, 1) } as CSSProperties}
      >
        {sortedHand(hand).map((card) => (
          <button
            key={card.id}
            type="button"
            className={styles.slot}
            aria-pressed={selected.has(card.id)}
            aria-label={cardName(card)}
            onClick={() => onToggle(card)}
          >
            <span className={styles.lift}>
              <span className={styles.travel} data-card={card.id}>
                <CardFace card={card} />
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
