import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession: vi.fn() }, handler: vi.fn() },
  getAuthenticatedUser: vi.fn(),
}));
vi.mock('@/db', () => ({
  db: { select: vi.fn(), update: vi.fn(), delete: vi.fn() },
  notifications: {},
}));

import { auth, getAuthenticatedUser } from '@/lib/auth';
import { db } from '@/db';
import { ALL } from '@/pages/api/auth/[...all]';
import { GET } from '@/pages/api/notifications/index';
import { POST as readAll } from '@/pages/api/notifications/read-all';
import { POST as readOne } from '@/pages/api/notifications/[id]/read';
import { DELETE } from '@/pages/api/notifications/[id]/index';

const mockGetUser = getAuthenticatedUser as ReturnType<typeof vi.fn>;
const mockGetSession = auth.api.getSession as unknown as ReturnType<typeof vi.fn>;
const mockHandler = auth.handler as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue(null);
  mockGetSession.mockResolvedValue({ user: { id: 'suspended' } });
  mockHandler.mockResolvedValue(new Response('auth'));
});

describe('stale suspended sessions', () => {
  it('rejects each notification handler', async () => {
    const context = { request: new Request('https://example.test/api/notifications'), params: { id: '1' } } as never;
    for (const handler of [GET, readAll, readOne, DELETE]) expect((await handler(context)).status).toBe(401);
    expect(db.select).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
    expect(db.delete).not.toHaveBeenCalled();
  });
  it('blocks authenticated auth routes but keeps sign-out available', async () => {
    const context = (path: string) => ({ url: new URL(`https://example.test/api/auth/${path}`), request: new Request(`https://example.test/api/auth/${path}`) }) as never;
    expect((await ALL(context('update-user'))).status).toBe(403);
    expect((await ALL(context('sign-out'))).status).toBe(200);
    expect(mockHandler).toHaveBeenCalledTimes(1);
  });
  it('permits only the GET reset callback with a token for inactive cookies', async () => {
    const context = (path: string, method = 'GET') => ({ url: new URL(`https://example.test/api/auth/${path}`), request: new Request(`https://example.test/api/auth/${path}`, { method }) }) as never;
    expect((await ALL(context('reset-password/token'))).status).toBe(200);
    expect((await ALL(context('reset-password/token', 'POST'))).status).toBe(403);
    expect((await ALL(context('reset-password/token/extra'))).status).toBe(403);
  });
});
