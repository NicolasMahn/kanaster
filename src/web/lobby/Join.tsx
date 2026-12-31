import { useEffect, useState } from 'react';
import type { RoomInvitation } from '../../shared/protocol';
import { invitationTo, joinTable } from '../api';
import { rememberedName } from '../memory';
import { Button } from '../ui/Button';
import { ConnectionNotice } from '../ui/ConnectionNotice';
import { CardFan } from './CardFan';
import styles from './lobby.module.css';

interface Props {
  code: string;
  onSeated: (token: string, name: string) => void;
  onHome: () => void;
}

export function Join({ code, onSeated, onHome }: Props) {
  const [name, setName] = useState(rememberedName);
  const [invitation, setInvitation] = useState<RoomInvitation | 'loading' | 'missing'>('loading');
  const [isBusy, setBusy] = useState(false);
  const [hasFailed, setFailed] = useState(false);
  const [token] = useState(() => crypto.randomUUID());

  useEffect(() => {
    const page = new AbortController();
    invitationTo(code, page.signal).then(
      (found) => !page.signal.aborted && setInvitation(found ?? 'missing'),
      () => {},
    );
    return () => page.abort();
  }, [code]);

  if (invitation === 'loading') return <ConnectionNotice />;

  const join = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const seat = await joinTable(code, name.trim(), token);
      if (seat) {
        onSeated(seat.token, name.trim());
        return;
      }
      setInvitation((await invitationTo(code)) ?? 'missing');
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };

  if (invitation === 'missing' || !invitation.canJoin) {
    return (
      <main className={styles.page}>
        <CardFan />
        <p className={styles.lead}>
          {invitation === 'missing' ? `Tisch ${code} gibt es nicht mehr.` : 'Der Tisch ist voll.'}
        </p>
        <Button tone="primary" onClick={onHome}>
          Eigenen Tisch eröffnen
        </Button>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <CardFan />
      <p className={styles.lead}>
        {invitation.names.length > 0
          ? `${new Intl.ListFormat('de').format(invitation.names)} ${invitation.names.length > 1 ? 'warten' : 'wartet'} auf dich.`
          : 'An diesem Tisch ist noch Platz.'}
      </p>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void join();
        }}
      >
        <input
          className={styles.input}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Dein Name"
          aria-label="Dein Name"
          maxLength={16}
          autoComplete="given-name"
        />
        <Button tone="primary" type="submit" disabled={isBusy || name.trim() === ''}>
          Mitspielen
        </Button>
        {hasFailed && (
          <p className={styles.problem} role="alert">
            Das hat nicht geklappt. Versuch es gleich noch einmal.
          </p>
        )}
      </form>
    </main>
  );
}
