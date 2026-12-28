import styles from './ConnectionNotice.module.css';

interface Props {
  isConnected?: boolean;
  /** Something the player did has not reached the server yet. */
  isWaiting?: boolean;
}

/** Shows up only after a second, because most interruptions are over by then. */
export function ConnectionNotice({ isConnected = false, isWaiting = false }: Props) {
  return (
    <p className={styles.notice} role="status">
      {isConnected
        ? 'Langsame Verbindung …'
        : isWaiting
          ? 'Keine Verbindung, dein Zug ist vorgemerkt'
          : 'Keine Verbindung, ich versuche es weiter …'}
    </p>
  );
}
