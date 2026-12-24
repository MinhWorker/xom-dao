import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { freshDb, TEST_DATABASE_URL } from '../testing/pg.js';
import { AccountsService } from './accounts.service.js';
import { type AccountsStore, MemoryAccountsStore, PgAccountsStore } from './accounts.store.js';

const newService = () => new AccountsService(new MemoryAccountsStore());
const minh = { username: 'Minh99', password: 'secret1', name: 'Gà Bông', avatar: 'scout' };

describe('AccountsService', () => {
  it('registers, then logs in with any letter case of the username', async () => {
    const accounts = newService();
    const { token, user } = await accounts.register(minh);
    expect(user).toMatchObject({ username: 'minh99', name: 'Gà Bông', avatar: 'scout' });
    expect(await accounts.authenticate(token)).toEqual(user);
    const again = await accounts.login({ username: 'MINH99', password: 'secret1' });
    expect(again.user.id).toBe(user.id);
    expect(again.token).not.toBe(token);
  });

  it('keeps usernames unique but lets display names repeat', async () => {
    const accounts = newService();
    await accounts.register(minh);
    await expect(accounts.register({ ...minh, username: 'minh99' })).rejects.toThrow(
      'đã có người dùng',
    );
    await expect(accounts.register({ ...minh, username: 'lan' })).resolves.toBeTruthy();
  });

  it('rejects usernames with special characters and short passwords', async () => {
    const accounts = newService();
    await expect(accounts.register({ ...minh, username: 'minh_99' })).rejects.toThrow(
      'chữ không dấu và số',
    );
    await expect(accounts.register({ ...minh, username: 'mình' })).rejects.toThrow(
      'chữ không dấu và số',
    );
    await expect(accounts.register({ ...minh, password: '123' })).rejects.toThrow('ít nhất 6');
  });

  it('starts with free avatar and frame choices only', async () => {
    const accounts = newService();
    await expect(accounts.register({ ...minh, avatar: 'fox' })).rejects.toThrow(
      'Ảnh đại diện này chưa có',
    );
    await expect(accounts.register({ ...minh, frame: 'jade' })).rejects.toThrow(
      'Khung này chưa có',
    );
    await expect(accounts.register(minh)).resolves.toMatchObject({
      user: { avatar: 'scout', frame: 'gold' },
    });
  });

  it('refuses a wrong password or unknown user with the same message', async () => {
    const accounts = newService();
    await accounts.register(minh);
    await expect(accounts.login({ username: 'minh99', password: 'nope123' })).rejects.toThrow(
      'Sai tên đăng nhập hoặc mật khẩu',
    );
    await expect(accounts.login({ username: 'ghost', password: 'secret1' })).rejects.toThrow(
      'Sai tên đăng nhập hoặc mật khẩu',
    );
  });

  it('forgets a token on logout', async () => {
    const accounts = newService();
    const { token } = await accounts.register(minh);
    await accounts.logout(token);
    expect(await accounts.authenticate(token)).toBeNull();
    expect(await accounts.authenticate(undefined)).toBeNull();
  });

  it('changes the display name and avatar', async () => {
    const accounts = newService();
    const { user } = await accounts.register(minh);
    const updated = await accounts.updateProfile(user.id, {
      name: '  Mèo Lười ',
      avatar: 'odango',
    });
    expect(updated).toMatchObject({ username: 'minh99', name: 'Mèo Lười', avatar: 'odango' });
    await expect(accounts.updateProfile(user.id, { name: ' ', avatar: 'odango' })).rejects.toThrow(
      'Bạn cần nhập tên',
    );
  });

  it('keeps the frame apart from the avatar', async () => {
    const accounts = newService();
    const { user } = await accounts.register(minh);
    expect(user.frame).toBe('gold');
    const framed = await accounts.updateProfile(user.id, {
      name: 'Minh',
      avatar: 'fox',
      frame: 'jade',
    });
    expect(framed).toMatchObject({ avatar: 'fox', frame: 'jade' });
    // A page that doesn't know frames yet sends none: the frame stays.
    const kept = await accounts.updateProfile(user.id, { name: 'Minh', avatar: 'cat' });
    expect(kept).toMatchObject({ avatar: 'cat', frame: 'jade' });
    await expect(
      accounts.updateProfile(user.id, { name: 'Minh', avatar: 'cat', frame: 'plastic' }),
    ).rejects.toThrow();
  });
});

function guests(connect: () => Promise<{ store: AccountsStore; drop?: () => Promise<void> }>) {
  let accounts: AccountsService;
  let drop: (() => Promise<void>) | undefined;
  beforeAll(async () => {
    const opened = await connect();
    drop = opened.drop;
    accounts = new AccountsService(opened.store);
  });
  afterAll(() => drop?.());

  it('lets a guest claim the account once and log in with it anywhere', async () => {
    const { token, user } = await accounts.guest('Lan');
    expect(user).toMatchObject({ name: 'Lan', guest: true });
    const claimed = await accounts.claim(user.id, { username: 'Lan01', password: 'secret1' });
    expect(claimed).toMatchObject({ id: user.id, username: 'lan01', name: 'Lan' });
    expect(claimed.guest).toBeUndefined();
    expect(await accounts.authenticate(token)).toEqual(claimed);
    const again = await accounts.login({ username: 'lan01', password: 'secret1' });
    expect(again.user).toEqual(claimed);
    await expect(
      accounts.claim(user.id, { username: 'lan02', password: 'secret2' }),
    ).rejects.toThrow('đã có mật khẩu');
  });

  it('refuses a taken username or a short password and leaves the guest as it was', async () => {
    const taken = await accounts.guest('Hoa');
    await accounts.claim(taken.user.id, { username: 'hoa', password: 'secret1' });
    const { token, user } = await accounts.guest('Mai');
    await expect(accounts.claim(user.id, { username: 'HOA', password: 'secret1' })).rejects.toThrow(
      'đã có người dùng',
    );
    await expect(accounts.claim(user.id, { username: 'mai', password: '123' })).rejects.toThrow(
      'ít nhất 6',
    );
    expect(await accounts.authenticate(token)).toEqual(user);
  });
}

describe('guests in memory', () => guests(async () => ({ store: new MemoryAccountsStore() })));

describe.skipIf(!TEST_DATABASE_URL)('guests in Postgres', () =>
  guests(async () => {
    const { db, drop } = await freshDb();
    return { store: new PgAccountsStore(db), drop };
  }),
);
