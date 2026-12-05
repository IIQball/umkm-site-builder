import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db/client', () => {
  const mockDb = {
    query: {
      verifications: { findFirst: vi.fn() },
      users: { findFirst: vi.fn() },
      tenantInvitations: { findFirst: vi.fn() },
    },
    insert: vi.fn(),
    update: vi.fn(),
  };
  return { db: mockDb, getDb: () => mockDb };
});
vi.mock('@/db/index', async () => {
  const { db } = await import('@/lib/db/client');
  return {
    db,
    users: { id: 'id', status: 'status' },
    sessions: {},
    tenantInvitations: { email: 'email', expiresAt: 'expires' },
    verifications: { identifier: 'identifier', expiresAt: 'expires' },
  };
});
vi.mock('@/lib/auth', () => ({ auth: { api: { resetPassword: vi.fn() } } }));

import { db } from '@/db/index';
import { db as clientDb } from '@/lib/db/client';
import { auth } from '@/lib/auth';

let POST: typeof import('@/pages/api/auth/reset-password').POST;
beforeAll(async () => {
  ({ POST } = await import('@/pages/api/auth/reset-password'));
});

const mockVerification = clientDb.query.verifications.findFirst as ReturnType<typeof vi.fn>;
const mockUser = clientDb.query.users.findFirst as ReturnType<typeof vi.fn>;
const mockInvitation = clientDb.query.tenantInvitations.findFirst as ReturnType<typeof vi.fn>;
const mockReset = auth.api.resetPassword as unknown as ReturnType<typeof vi.fn>;
const insertValues = vi.fn().mockResolvedValue(undefined);

describe('password reset identity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (clientDb.insert as ReturnType<typeof vi.fn>).mockReturnValue({ values: insertValues });
    mockVerification.mockResolvedValue({ value: 'token-owner' });
    mockUser.mockResolvedValue({ id: 'token-owner', email: 'owner@example.test', role: 'tenant', status: 'suspended' });
    mockReset.mockResolvedValue({});
  });
  it('ignores the supplied uid and does not activate a suspended user', async () => {
    const request = new Request('https://example.test/api/auth/reset-password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: 'token', password: 'password123', uid: 'other-user' }) });
    const response = await POST({ request } as Parameters<typeof POST>[0]);
    expect(response.status).toBe(200);
    expect(db.update).not.toHaveBeenCalled();
    expect(insertValues).toHaveBeenCalledWith(expect.objectContaining({ userId: 'token-owner' }));
  });
  it('rejects pending accounts without a valid invitation before changing the password', async () => {
    mockUser.mockResolvedValue({ id: 'token-owner', email: 'owner@example.test', status: 'pending', registeredBy: 'admin' });
    mockInvitation.mockResolvedValue(undefined);
    const request = new Request('https://example.test/api/auth/reset-password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: 'token', password: 'password123' }) });
    const response = await POST({ request } as Parameters<typeof POST>[0]);
    expect(response.status).toBe(400);
    expect(mockReset).not.toHaveBeenCalled();
  });
});
