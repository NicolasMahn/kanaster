import { WINNING_SCORE } from '../../game/tables';
import styles from './sheets.module.css';

export function Rules() {
  return (
    <div className={styles.rules}>
      <p>
        Sammelt gleiche Karten. Sieben gleiche sind ein <b>Kanaster</b>. Wer zuerst {WINNING_SCORE}{' '}
        Punkte hat, gewinnt.
      </p>
      <h2>Dein Zug</h2>
      <p>
        Zieh eine Karte oder nimm den ganzen Stapel. Leg aus, was du willst. Wirf zum Schluss eine
        Karte ab.
      </p>
      <h2>Joker</h2>
      <p>
        Joker und Zweien ersetzen jede Karte. In einer Reihe liegen mindestens zwei echte Karten und
        höchstens drei Joker. Joker allein dürfen auch eine Reihe bilden.
      </p>
      <h2>Den Stapel nehmen</h2>
      <p>
        Du brauchst zwei Karten, die zur obersten passen, oder eine passende und einen Joker. Passt
        die oberste zu einer Reihe, die schon bei euch liegt, reicht das auch.
      </p>
      <p>
        Eine schwarze Drei oder ein Joker <b>blockiert</b> den Stapel, bis ihn jemand nimmt. Dann
        zählen nur noch zwei passende echte Karten.
      </p>
      <h2>Die erste Auslage</h2>
      <p>
        Sie muss am Anfang 50 Punkte wert sein, ab 1500 Punkten 90 und ab 3000 Punkten 120. Wer im
        Minus steht, braucht 15. Vom Stapel zählt dafür nur die oberste Karte, der Rest muss aus der
        Hand kommen.
      </p>
      <h2>Ausmachen</h2>
      <p>
        Wenn ihr einen Kanaster habt, darfst du deine letzte Karte ablegen oder auslegen. Schwarze
        Dreien kannst du nur dabei auslegen.
      </p>
      <h2>Punkte</h2>
      <dl className={styles.points}>
        <dt>Joker-Kanaster</dt>
        <dd>1000</dd>
        <dt>Reiner Kanaster, ohne Joker</dt>
        <dd>500</dd>
        <dt>Gemischter Kanaster</dt>
        <dd>300</dd>
        <dt>Rote Drei</dt>
        <dd>100</dd>
        <dt>Alle roten Dreien, je</dt>
        <dd>200</dd>
        <dt>Ausmachen</dt>
        <dd>100</dd>
        <dt>Ausmachen aus der Hand, ohne vorher auszulegen</dt>
        <dd>200</dd>
        <dt>Joker</dt>
        <dd>50</dd>
        <dt>Zwei und Ass</dt>
        <dd>20</dd>
        <dt>Acht bis König</dt>
        <dd>10</dd>
        <dt>Vier bis Sieben, schwarze Drei</dt>
        <dd>5</dd>
      </dl>
      <p>
        Karten auf der Hand zählen am Ende minus. Rote Dreien auch, wenn ihr nichts ausgelegt habt.
      </p>
    </div>
  );
}
