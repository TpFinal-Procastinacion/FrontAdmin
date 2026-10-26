import { describe, expect, it } from 'vitest';
import { createAdminsHarness, adminsRealConfig } from './admins-harness';
import { parseAccounts, parseTarget } from '../../src/admins/adapters';
describe.skipIf(!adminsRealConfig)('006: CRUD descartable real (habilitación explícita)', () => {
  it('crea, lee, modifica, restablece y elimina únicamente una cuenta de la corrida', async () => {
    const harness = createAdminsHarness(adminsRealConfig!);
    try {
      const before = parseAccounts((await harness.listAccounts()).data);
      const account = await harness.createAccount();
      expect(parseTarget((await harness.readAccount(account)).data, account).rol).toBe('Admin');
      const email = `${account.username}.changed@example.test`;
      expect(parseTarget((await harness.updateAccount(account, { email, is_active: false })).data, account)).toMatchObject({ email, isActive: false });
      const reset = await harness.updateAccount(account, { password: crypto.randomUUID() }); expect(reset.status).toBe(200);
      await harness.removeAccount(account); expect(harness.registeredUsernames()).toEqual([]);
      const after = parseAccounts((await harness.listAccounts()).data);
      for (const original of before) expect(after.some(entry => entry.username === original.username)).toBe(true);
    } finally { await harness.cleanup(); }
  });
});
