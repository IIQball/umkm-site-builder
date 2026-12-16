import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from '@/pages/api/admin/users/register';
import { db } from '@/db/index';
import { auth, getAuthenticatedUser } from '@/lib/auth';
import type { APIContext } from 'astro';

vi.mock('@/db/index', () => ({
  db: {
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          limit: vi.fn().mockResolvedValue([]),
        })),
      })),
    })),
    delete: vi.fn(() => ({
      where: vi.fn().mockResolvedValue([{}]),
    })),
    insert: vi.fn(() => ({
      values: vi.fn().mockResolvedValue([{}]),
    })),
    update: vi.fn(() => ({
      set: vi.fn(() => ({
        where: vi.fn().mockResolvedValue([{}]),
      })),
    })),
  },
  users: {
    id: 'mock_id',
    email: 'mock_email',
    phone: 'mock_phone',
    deletedAt: 'mock_deletedAt',
  },
  sessions: {
    userId: 'mock_userId',
  },
  tenantInvitations: {
    id: 'mock_id',
    email: 'mock_inv_email',
  },
  activityLogs: {
    id: 'mock_id',
  },
  adminWhitelist: {
    email: 'mock_wl_email',
  },
  designers: {},
  wallets: {},
}));

vi.mock('@/lib/auth', () => ({
  getAuthenticatedUser: vi.fn().mockResolvedValue({ id: 'admin1', role: 'admin' }),
  isAuthorizedAdmin: vi.fn().mockReturnValue(true),
  auth: {
    api: {
      signUpEmail: vi.fn().mockResolvedValue({ user: { id: 'new_user_123' } }),
    },
  },
}));

describe('POST /api/admin/users/register', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getAuthenticatedUser as unknown as { mockResolvedValue: (val: unknown) => void }).mockResolvedValue({
      id: 'admin1',
      role: 'admin',
    });
  });

  const mockContext = (body: Record<string, unknown>) =>
    ({
      request: {
        json: vi.fn().mockResolvedValue(body),
      },
    }) as unknown as APIContext;

  it('registers a tenant immediately active via phone number without calling signUpEmail', async () => {
    const payload = {
      role: 'tenant',
      name: 'Budi Santoso',
      phone: '081234567890',
    };

    const response = (await POST(mockContext(payload))) as Response;
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('active');
    expect(json.data.phone).toBe('081234567890');
    expect(auth.api.signUpEmail).not.toHaveBeenCalled();
    expect(db.insert).toHaveBeenCalledTimes(2); // users + activityLogs
  });

  it.each([undefined, '  '])('registers an active assisted tenant without a phone (%s)', async (phone) => {
    const response = await POST(mockContext({ role: 'tenant', name: 'Budi Santoso', phone })) as Response;
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.data).toMatchObject({ status: 'active', phone: null });
    expect(db.select).not.toHaveBeenCalled();
    expect(auth.api.signUpEmail).not.toHaveBeenCalled();
  });

  it('returns 400 when tenant phone contains symbols or invalid length', async () => {
    const response = (await POST(
      mockContext({
        role: 'tenant',
        name: 'Budi Santoso',
        phone: '0812-3456-abc',
      })
    )) as Response;
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
  });

  it('returns 400 if tenant phone number already exists', async () => {
    (db.select as unknown as { mockImplementationOnce: (fn: unknown) => void }).mockImplementationOnce(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          limit: vi.fn().mockResolvedValue([{ id: 'existing_tenant' }]),
        })),
      })),
    }));

    const response = (await POST(
      mockContext({
        role: 'tenant',
        name: 'Budi Santoso',
        phone: '081234567890',
      })
    )) as Response;
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.message).toBe('Nomor HP sudah terdaftar di sistem');
  });

  it('forbids regular admin from registering designer or admin roles', async () => {
    const response = (await POST(
      mockContext({
        role: 'admin',
        name: 'New Admin',
        email: 'admin@test.com',
      })
    )) as Response;
    expect(response.status).toBe(403);
  });

  it('allows superadmin to register admin via email invitation flow and deletes created session', async () => {
    (getAuthenticatedUser as unknown as { mockResolvedValueOnce: (val: unknown) => void }).mockResolvedValueOnce({
      id: 'super1',
      role: 'superadmin',
    });

    const payload = {
      role: 'admin',
      name: 'Admin User',
      email: 'admin@test.com',
    };

    const response = (await POST(mockContext(payload))) as Response;
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.id).toBe('new_user_123');
    expect(auth.api.signUpEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          name: 'Admin User',
          email: 'admin@test.com',
        }),
        headers: expect.any(Headers),
      })
    );
    expect(db.delete).toHaveBeenCalled();
  });
});
