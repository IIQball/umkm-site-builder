import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  verification: vi.fn(),
  user: vi.fn(),
  invitation: vi.fn(),
  reset: vi.fn(),
  requestPasswordReset: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  audit: vi.fn(),
  txError: false,
}));

vi.mock('@/db/index', () => ({
  db: {
    query: {
      verifications: { findFirst: mocks.verification },
      users: { findFirst: mocks.user },
      tenantInvitations: { findFirst: mocks.invitation },
    },
    update: mocks.update,
    delete: mocks.delete,
  },
  users: { id: 'id', status: 'status', email: 'email', emailVerified: 'email_verified' },
  sessions: { userId: 'user_id' },
  tenantInvitations: { id: 'id', email: 'email', expiresAt: 'expires' },
  verifications: { identifier: 'identifier', expiresAt: 'expires' },
}));

vi.mock('@/lib/auth', () => ({
  auth: {
    api: {
      resetPassword: mocks.reset,
      requestPasswordReset: mocks.requestPasswordReset,
    },
  },
}));

vi.mock('@/lib/db/transaction', () => ({
  withTransaction: async (cb: (tx: unknown) => unknown) => {
    if (mocks.txError) throw new Error('Transaction failed');
    return cb({
      update: mocks.update,
      delete: mocks.delete,
    });
  },
}));

vi.mock('@/services/audit.service', () => ({ logActivity: mocks.audit }));

import { POST } from '../../src/pages/api/auth/reset-password';

describe('password reset identity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.txError = false;
    mocks.verification.mockResolvedValue({ value: 'token-owner' });
    mocks.user.mockResolvedValue({ id: 'token-owner', email: 'owner@example.test', role: 'tenant', status: 'suspended' });
    mocks.reset.mockResolvedValue({});
    mocks.requestPasswordReset.mockResolvedValue({});
    mocks.delete.mockReturnValue({ where: vi.fn().mockResolvedValue([]) });
  });

  it('ignores supplied uid and does not activate suspended user', async () => {
    const request = new Request('https://example.test/api/auth/reset-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'token', password: 'password123', uid: 'other-user' }),
    });

    const response = await POST({ request } as Parameters<typeof POST>[0]);
    expect(response.status).toBe(200);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ userId: 'token-owner' }));
  });

  it('fails when pending tenant invitation is missing', async () => {
    mocks.user.mockResolvedValue({
      id: 'token-owner',
      email: 'owner@example.test',
      role: 'tenant',
      status: 'pending',
    });
    mocks.invitation.mockResolvedValue(undefined);

    const request = new Request('https://example.test/api/auth/reset-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'token', password: 'password123' }),
    });

    const response = await POST({ request } as Parameters<typeof POST>[0]);
    expect(response.status).toBe(400);
    expect(mocks.reset).not.toHaveBeenCalled();
  });

  it('updates user status when valid', async () => {
    mocks.user.mockResolvedValue({
      id: 'token-owner',
      email: 'owner@example.test',
      role: 'tenant',
      status: 'pending',
      registeredBy: 'admin',
    });
    mocks.invitation.mockResolvedValue({
      id: 'invitation',
      email: 'owner@example.test',
      invitedBy: 'admin',
      acceptedAt: null,
    });

    const returning = vi.fn().mockResolvedValue([{ id: 'token-owner' }]);
    const set = vi.fn(() => ({ where: vi.fn(() => ({ returning })) }));
    mocks.update.mockReturnValue({ set });

    const request = new Request('https://example.test/api/auth/reset-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'token', password: 'password123' }),
    });

    const response = await POST({ request } as Parameters<typeof POST>[0]);

    if (response.status !== 200) {
      console.error('RESPONSE ERROR BODY:', await response.json());
    }
    expect(response.status).toBe(200);
    expect(mocks.reset).toHaveBeenCalled();
    expect(set).toHaveBeenCalledWith(expect.objectContaining({ status: 'active', emailVerified: true }));
  });

  it('ensures activation, session deletion, and invitation deletion happen atomically when invitation present', async () => {
    const email = 'owner@example.test';
    mocks.user.mockResolvedValue({
      id: 'token-owner',
      email,
      role: 'tenant',
      status: 'active',
      emailVerified: false,
      registeredBy: 'admin',
    });
    mocks.invitation.mockResolvedValue({ id: 'invitation', email, invitedBy: 'superadmin', acceptedAt: null });

    const returning = vi.fn().mockResolvedValue([{ id: 'token-owner' }]);
    const updateReturn = { set: vi.fn(() => ({ where: vi.fn(() => ({ returning })) })) };
    mocks.update.mockReturnValue(updateReturn);
    const deleteWhere = vi.fn().mockResolvedValue([]);
    mocks.delete.mockReturnValue({ where: deleteWhere });

    const request = new Request('https://example.test/api/auth/reset-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'token', password: 'password123' }),
    });

    const response = await POST({ request } as Parameters<typeof POST>[0]);

    if (response.status !== 200) {
      console.error('RESPONSE ERROR BODY:', await response.json());
    }
    expect(response.status).toBe(200);
    expect(mocks.reset).toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(deleteWhere).toHaveBeenCalledTimes(2);
  });

  it('handles verified merchant activation failure when withTransaction errors and sends fresh activation email', async () => {
    const email = 'owner@example.test';
    mocks.user.mockResolvedValue({
      id: 'token-owner',
      email,
      role: 'tenant',
      status: 'pending',
      registeredBy: 'admin',
    });
    mocks.invitation.mockResolvedValue({
      id: 'invitation',
      email,
      invitedBy: 'admin',
      acceptedAt: null,
    });
    mocks.txError = true;

    const request = new Request('https://example.test/api/auth/reset-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'token', password: 'password123' }),
    });

    const response = await POST({ request } as Parameters<typeof POST>[0]);
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.message.toLowerCase()).toContain('tautan aktivasi baru telah dikirimkan');
    expect(mocks.requestPasswordReset).toHaveBeenCalledWith(expect.objectContaining({
      body: { email },
    }));
  });

  it('tells merchant to ask admin if resend password reset errors', async () => {
    const email = 'owner@example.test';
    mocks.user.mockResolvedValue({
      id: 'token-owner',
      email,
      role: 'tenant',
      status: 'pending',
      registeredBy: 'admin',
    });
    mocks.invitation.mockResolvedValue({
      id: 'invitation',
      email,
      invitedBy: 'admin',
      acceptedAt: null,
    });
    mocks.txError = true;
    mocks.requestPasswordReset.mockRejectedValue(new Error('SMTP failure'));

    const request = new Request('https://example.test/api/auth/reset-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'token', password: 'password123' }),
    });

    const response = await POST({ request } as Parameters<typeof POST>[0]);
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.message).toContain('minta admin Anda untuk mengirim ulang undangan');
  });
});
