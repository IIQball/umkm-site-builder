import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from '@/pages/api/admin/users/[userId]/grant-login';
import { db } from '@/db/index';
import { getAuthenticatedUser } from '@/lib/auth';
import type { APIContext } from 'astro';

const selectQueue: unknown[][] = [];

vi.mock('@/lib/db/transaction', async () => {
  const { db: transactionDb } = await import('@/db/index');
  return { withTransaction: (fn: (tx: typeof transactionDb) => unknown) => fn(transactionDb) };
});

vi.mock('@/db/index', () => ({
  db: {
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          limit: vi.fn(() => {
            const result = Promise.resolve(selectQueue.shift() ?? []);
            return Object.assign(result, { for: () => result });
          }),
        })),
      })),
    })),
    delete: vi.fn(() => ({
      where: vi.fn().mockResolvedValue([]),
    })),
    update: vi.fn(() => ({
      set: vi.fn(() => ({
        where: vi.fn().mockResolvedValue([]),
      })),
    })),
    insert: vi.fn(() => ({
      values: vi.fn().mockResolvedValue([]),
    })),
  },
  users: {
    id: 'mock_id',
    email: 'mock_email',
    deletedAt: 'mock_deletedAt',
  },
  tenantInvitations: {
    email: 'mock_inv_email',
    acceptedAt: 'mock_inv_acceptedAt',
    expiresAt: 'mock_inv_expiresAt',
  },
  adminWhitelist: {
    id: 'mock_wl_id',
    email: 'mock_wl_email',
  },
  verifications: {
    identifier: 'mock_ver_identifier',
    value: 'mock_ver_value',
  },
  activityLogs: {},
}));

vi.mock('@/lib/auth', () => ({
  getAuthenticatedUser: vi.fn(),
  isAuthorizedAdmin: vi.fn((u) => Boolean(u && (u.role === 'admin' || u.role === 'superadmin'))),
}));

describe('POST /api/admin/users/[userId]/grant-login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectQueue.length = 0;
    (getAuthenticatedUser as unknown as { mockResolvedValue: (val: unknown) => void }).mockResolvedValue({
      id: 'admin_1',
      role: 'admin',
    });
  });

  const mockContext = (userId: string, body: Record<string, unknown>) =>
    ({
      params: { userId },
      request: {
        json: vi.fn().mockResolvedValue(body),
      },
    }) as unknown as APIContext;

  it('adds email to an active phone-only tenant and creates verification invitation', async () => {
    selectQueue.push(
      [
        {
          id: 'tenant_1',
          name: 'Pak Budi',
          phone: '081234567890',
          email: null,
          emailVerified: false,
          role: 'tenant',
          status: 'active',
          registeredBy: 'admin_1',
          deletedAt: null,
        },
      ],
      [], // existingEmailUser
      [], // whitelisted
      [] // activeInvitation
    );

    const res = await POST(mockContext('tenant_1', { email: 'keluarga.budi@example.com' }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.email).toBe('keluarga.budi@example.com');
    expect(db.update).toHaveBeenCalled();
    expect(db.insert).toHaveBeenCalledTimes(2); // tenantInvitations + activityLogs
  });

  it('rejects when admin tries to grant login for another admin tenant', async () => {
    selectQueue.push([
      {
        id: 'tenant_1',
        name: 'Pak Budi',
        email: null,
        emailVerified: false,
        role: 'tenant',
        status: 'active',
        registeredBy: 'other_admin',
        deletedAt: null,
      },
    ]);

    const res = await POST(mockContext('tenant_1', { email: 'keluarga@example.com' }));
    expect(res.status).toBe(403);
  });

  it('rejects with 409 if tenant already has a verified login email', async () => {
    selectQueue.push([
      {
        id: 'tenant_1',
        name: 'Pak Budi',
        email: 'budi@example.com',
        emailVerified: true,
        role: 'tenant',
        status: 'active',
        registeredBy: 'admin_1',
        deletedAt: null,
      },
    ]);

    const res = await POST(mockContext('tenant_1', { email: 'baru@example.com' }));
    expect(res.status).toBe(409);
  });

  it('rejects with 400 when email is invalid', async () => {
    const res = await POST(mockContext('tenant_1', { email: 'not-an-email' }));
    expect(res.status).toBe(400);
  });
});
