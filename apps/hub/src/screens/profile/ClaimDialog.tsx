import { type FormEvent, useId, useState } from 'react';
import { Button, Dialog, TextField, toast, useFormReady } from '../../kit/index.js';
import { hub } from '../../net/hub.js';
import screen from '../Screen.module.css';
import styles from './ClaimDialog.module.css';

export interface ClaimDialogProps {
  open: boolean;
  onClose(): void;
}

/** A guest picks a username and password, which keeps the account and all it has. */
export function ClaimDialog({ open, onClose }: ClaimDialogProps) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { ready, form } = useFormReady(open);
  const id = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const { user } = await hub.request('account:claim', {
        username: String(data.get('username') ?? ''),
        password: String(data.get('password') ?? ''),
      });
      toast(`Đã giữ tài khoản @${user.username}`, 'success');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Máy chủ gặp lỗi');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Giữ tài khoản"
      actions={
        <>
          <Button variant="ghost" sound="close" onClick={onClose}>
            Để sau
          </Button>
          <Button variant="primary" type="submit" form={id} disabled={busy || !ready}>
            Giữ
          </Button>
        </>
      }
    >
      <form {...form} id={id} className={styles.form} onSubmit={submit}>
        <TextField
          label="Tên đăng nhập"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          required
        />
        <TextField
          label="Mật khẩu"
          name="password"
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
