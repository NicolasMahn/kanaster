import type { Card } from '../../game/cards';
import { CardFace } from '../table/CardFace';
import styles from './CardFan.module.css';

const FAN: Card[] = [
  { id: 1, rank: 'A', suit: 'spades' },
  { id: 2, rank: 'A', suit: 'hearts' },
  { id: 3, rank: 'joker' },
  { id: 4, rank: 'A', suit: 'clubs' },
  { id: 5, rank: 'A', suit: 'diamonds' },
];

export function CardFan() {
  return (
    <div className={styles.fan} aria-hidden="true">
      {FAN.map((card) => (
        <div key={card.id} className={styles.card}>
          <CardFace card={card} />
        </div>
      ))}
    </div>
  );
}
