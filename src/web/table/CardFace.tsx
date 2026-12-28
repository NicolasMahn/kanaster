import { isWild, type Card } from '../../game/cards';
import { rankLabel, suitTone } from './presentation';
import { StarIcon, SuitIcon } from './SuitIcon';
import styles from './CardFace.module.css';

interface Props {
  card: Card;
  /** Leaves the lower half free for something else. */
  isPlain?: boolean;
}

/** The front of a card. Its size comes from `--card`, the width set by whoever shows it. */
export function CardFace({ card, isPlain = false }: Props) {
  return (
    <span
      className={styles.card}
      data-wild={isWild(card)}
      style={{ color: card.suit ? suitTone(card.suit) : undefined }}
    >
      <span className={styles.corner}>
        {card.suit ? (
          <>
            {rankLabel(card.rank)}
            <SuitIcon suit={card.suit} />
          </>
        ) : (
          <StarIcon />
        )}
      </span>
      {!isPlain && (
        <span className={styles.center}>
          {card.suit ? <SuitIcon suit={card.suit} /> : <StarIcon />}
        </span>
      )}
    </span>
  );
}

export function CardBack() {
  return <span className={styles.back} />;
}
