import { type FormEvent, useId, useState } from 'react';
import { Button, Dialog, TextField, toast, useFormReady } from '../../kit/index.js';
import { hub } from '../../net/hub.js';
import screen from '../Screen.module.css';
import styles from './PasswordDialog.module.css';

export interface PasswordDialogProps {
  open: boolean;
  /** Whose password it is, so the browser's password manager updates the right one. */
  username: string;
  onClose(): void;
}

/** Changes the player's password, which logs out their other devices. */
export function PasswordDialog({ open, username, onClose }: PasswordDialogProps) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { ready, form } = useFormReady(open);
  const id = useId();

  function close() {
    form.ref.current?.reset();
    setError('');
    onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = String(data.get('next') ?? '');
    if (next !== data.get('again')) {
      setError('Hai mật khẩu mới không giống nhau');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await hub.request('account:password', { current: String(data.get('current') ?? ''), next });
      toast('Đã đổi mật khẩu và đăng xuất các máy khác', 'success');
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Máy chủ gặp lỗi');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Đổi mật khẩu"
      actions={
        <>
          <Button variant="ghost" sound="close" onClick={close}>
            Để sau
          </Button>
          <Button variant="primary" type="submit" form={id} disabled={busy || !ready}>
            Đổi
          </Button>
        </>
      }
    >
      <form {...form} id={id} className={styles.form} onSubmit={submit}>
        <input name="username" autoComplete="username" value={username} readOnly hidden />
        <TextField
          className={styles.current}
          label="Mật khẩu hiện tại"
          name="current"
          type="password"
          autoComplete="current-password"
          required
        />
        <TextField
          label="Mật khẩu mới"
          name="next"
          type="password"
          autoComplete="new-password"
          required
        />
        <TextField
          label="Nhập lại"
          name="again"
          type="password"
          autoComplete="new-password"
          required
        />
        {error && (
          <div className={screen.error} role="alert">
            {error}
          </div>
        )}
      </form>
    </Dialog>
  );
}
