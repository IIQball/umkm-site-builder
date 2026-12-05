import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db', () => ({
  db: { query: { users: { findFirst: vi.fn() } } },
  users: {}, sessions: {}, accounts: {}, verifications: {}, designers: {}, wallets: {}, notifications: {},
}));
import { db } from '@/db';
import { auth, getAuth, getAuthenticatedUser } from '@/lib/auth';

const realAuth = (
  globalThis as {
    __PINOKA_REAL_AUTH__?: {
      auth: typeof auth;
      getAuth: typeof getAuth;
      getAuthenticatedUser: typeof getAuthenticatedUser;
    };
  }
).__PINOKA_REAL_AUTH__;

const targetAuth = realAuth?.auth ?? auth;
const targetGetAuth = realAuth?.getAuth ?? getAuth;
const targetGetAuthenticatedUser = realAuth?.getAuthenticatedUser ?? getAuthenticatedUser;

describe('current account status', () => {
  it('disables Better Auth session cookie caching globally', async () => {
    expect((await targetGetAuth()).options.session?.cookieCache?.enabled).toBe(false);
  });
  it('rejects a suspended account even if its cached session exists', async () => {
    vi.spyOn(targetAuth.api, 'getSession').mockResolvedValue({ user: { id: 'user-1' } } as never);
    (db.query.users.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'user-1', status: 'suspended' });
    expect(await targetGetAuthenticatedUser(new Request('https://example.test'))).toBeNull();
    vi.restoreAllMocks();
  });
});
