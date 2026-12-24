import { IconArrowLeft } from '@tabler/icons-react';
import { type FormEvent, useState } from 'react';
import { gameById } from '../../games.js';
import { Button, Chip, CutPanel, TextField, useFormReady } from '../../kit/index.js';
import { hub } from '../../net/hub.js';
import { navigate } from '../../router.js';
import { avatarSrc, frameSrc } from '../harbour/portrait.js';
import screen from '../Screen.module.css';
import { focusPosition } from '../sea/summary.js';
import styles from './InviteLogin.module.css';
import { LoginForm } from './Login.js';
import { type Invite, useInvite } from './useInvite.js';
import { WakingNote } from './WakingNote.js';

/** Who invites to what. */
function Inviter({ code, invite }: { code: string; invite: Invite }) {
  if (typeof invite === 'string') {
    return (
      <div className={styles.what}>
        <h1 className={styles.game}>{invite === 'gone' ? 'Phòng đã đóng' : 'Bạn được mời'}</h1>
        <div className={styles.facts}>
          <Chip tone={invite === 'gone' ? undefined : 'accent'}>Phòng {code}</Chip>
        </div>
      </div>
    );
  }
  const { host, gameId, seated, seats, status } = invite;
  return (
    <div className={styles.what}>
      <p className={styles.host}>
        <span className={styles.portrait} aria-hidden="true">
          <img src={avatarSrc(host.avatar ?? '')} alt="" draggable={false} />
          <img src={frameSrc(host.frame ?? '')} alt="" draggable={false} />
        </span>
        <span>
          <strong>{host.name}</strong> mời bạn chơi
        </span>
      </p>
      <h1 className={styles.game}>{gameById(gameId)?.manifest.name ?? gameId}</h1>
      <div className={styles.facts}>
        <Chip tone="accent">Phòng {code}</Chip>
        <Chip>
          {seated}/{seats} người
        </Chip>
        {status === 'playing' && <Chip>Đang chơi</Chip>}
      </div>
    </div>
  );
}

/** A Room's link opened by someone who is not logged in: who invites them, and a name to go in with. */
export function InviteLogin({ code }: { code: string }) {
  const invite = useInvite(code);
  const [account, setAccount] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { ready, form } = useFormReady(account);
  const room = typeof invite === 'string' ? undefined : invite;
  const game = room && gameById(room.gameId);
  const gone = invite === 'gone';
  const watch = room && (room.status === 'playing' || room.seated >= room.seats);

  /** With the Room gone there is only the Bến to go to. */
  const enter = () => {
    if (gone) navigate('/', { replace: true });
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get('name') ?? '');
    setBusy(true);
    setError('');
    try {
      await hub.guest(name);
      enter();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Máy chủ gặp lỗi');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.wrap}>
      {game && (
        <div className={styles.backdrop} aria-hidden="true">
          <img
            src={game.art.lobby}
            alt=""
            style={{ objectPosition: focusPosition(game.manifest) }}
          />
        </div>
      )}
      <Inviter code={code} invite={invite} />
      <CutPanel>
        {account ? (
          <>
            <Button
              variant="ghost"
              sound="close"
              className={styles.back}
              onClick={() => setAccount(false)}
            >
              <IconArrowLeft stroke={2} aria-hidden />
              Chỉ nhập tên
            </Button>
            <LoginForm loginOnly onDone={enter} />
          </>
        ) : (
          <form {...form} className={styles.form} onSubmit={submit}>
            <TextField
              label="Tên của bạn"
              name="name"
              autoComplete="nickname"
              maxLength={20}
              pattern=".*\S.*"
              required
            />
            {error && (
              <p className={screen.error} role="alert">
                {error}
              </p>
            )}
            <WakingNote waiting={busy || invite === 'asking'} />
            <Button
              variant="primary"
              type="submit"
              className={styles.enter}
              disabled={busy || !ready}
            >
              {gone ? 'Vào Bến' : watch ? 'Vào xem' : 'Vào chơi'}
            </Button>
            <Button variant="ghost" onClick={() => setAccount(true)}>
              Tôi có tài khoản
            </Button>
          </form>
        )}
      </CutPanel>
    </main>
  );
}
