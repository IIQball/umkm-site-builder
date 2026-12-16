import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import type { APIContext } from 'astro';
import { GET, POST, PATCH, DELETE } from '../../../src/pages/api/categories/index';
import { db } from '../../../src/db';
import { getAuthenticatedUser } from '../../../src/lib/auth';

vi.mock('../../../src/db', () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    query: {
      storeCategories: {
        findFirst: vi.fn(),
      },
    },
  },
}));

vi.mock('../../../src/lib/auth', () => ({
  getAuthenticatedUser: vi.fn().mockResolvedValue({ id: 'u1', role: 'tenant', status: 'active' }),
  canManageStore: (
    user: { id?: string; role?: string; status?: string } | null,
    store: { userId?: string; registeredBy?: string | null } | null
  ) => {
    if (!user || user.status !== 'active') return false;
    if (user.role === 'superadmin') return true;
    if (user.role === 'tenant') return store?.userId === user.id;
    if (user.role === 'admin') return store?.registeredBy === user.id;
    return false;
  },
}));

describe('Categories API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (db.update as unknown as Mock).mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue({}),
      }),
    });
  });

  it('GET returns categories for store', async () => {
    const mockCategories = [{ id: '1', name: 'Test' }];
    (db.select as unknown as Mock).mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(mockCategories),
      }),
    });

    const request = new Request('http://localhost/api/categories?storeId=store-1');
    const context = { request, url: new URL(request.url), params: {} } as unknown as APIContext;
    const response = (await GET(context)) as Response;
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.data).toEqual(mockCategories);
  });

  it('POST creates a category', async () => {
    (db.select as unknown as Mock).mockImplementation((opts) => {
      if (opts && opts.count) {
        return {
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([{ count: 0 }]),
          }),
        };
      }
      return {
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ id: 's1', userId: 'u1' }]),
          }),
        }),
      };
    });
    // No existing slug conflict
    (db.query.storeCategories.findFirst as unknown as Mock).mockResolvedValue(null);
    (db.insert as unknown as Mock).mockReturnValue({
      values: vi.fn().mockResolvedValue({}),
    });

    const request = new Request('http://localhost/api/categories', {
      method: 'POST',
      body: JSON.stringify({ storeId: 's1', name: 'New', slug: 'new' }),
    });
    const context = { request, url: new URL(request.url), params: {} } as unknown as APIContext;
    const response = (await POST(context)) as Response;

    expect(response.status).toBe(201);
  });

  it('POST rejects if category quota exceeded', async () => {
    (db.select as unknown as Mock).mockImplementation((opts) => {
      if (opts && opts.count) {
        return {
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([{ count: 2 }]), // User already has 2 categories
          }),
        };
      }
      return {
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ id: 's1', userId: 'u1', maxCategories: 2 }]), // Limit is 2
          }),
        }),
      };
    });

    const request = new Request('http://localhost/api/categories', {
      method: 'POST',
      body: JSON.stringify({ storeId: 's1', name: 'New', slug: 'new' }),
    });
    const context = { request, url: new URL(request.url), params: {} } as unknown as APIContext;
    const response = (await POST(context)) as Response;
    const data = await response.json();

    expect(response.status).toBe(402);
    expect(data.message).toContain('Maksimal 2 kategori');
  });

  it('PATCH updates a category', async () => {
    (db.select as unknown as Mock).mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([{ id: 's1', userId: 'u1' }]),
        }),
      }),
    });
    // findFirst for current category
    (db.query.storeCategories.findFirst as unknown as Mock)
      .mockResolvedValueOnce({ id: '1', storeId: 's1', slug: 'old' }) // current cat
      .mockResolvedValueOnce(null); // no slug conflict

    (db.update as unknown as Mock).mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue({}),
      }),
    });

    const request = new Request('http://localhost/api/categories', {
      method: 'PATCH',
      body: JSON.stringify({ id: '1', name: 'Updated', slug: 'up' }),
    });
    const context = { request, url: new URL(request.url), params: {} } as unknown as APIContext;
    const response = (await PATCH(context)) as Response;

    expect(response.status).toBe(200);
  });

  it('DELETE soft deletes a category', async () => {
    (db.select as unknown as Mock).mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([{ id: 's1', userId: 'u1' }]),
        }),
      }),
    });
    // findFirst returns the category to delete
    (db.query.storeCategories.findFirst as unknown as Mock).mockResolvedValue({
      id: '1',
      storeId: 's1',
      slug: 'test-slug',
    });

    (db.update as unknown as Mock).mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue({}),
      }),
    });

    const request = new Request('http://localhost/api/categories?id=1', {
      method: 'DELETE',
    });
    const context = { request, url: new URL(request.url), params: {} } as unknown as APIContext;
    const response = (await DELETE(context)) as Response;

    expect(response.status).toBe(200);
  });

  it('POST allows registering admin and rejects non-registering admin with 403', async () => {
    (getAuthenticatedUser as unknown as Mock).mockResolvedValueOnce({
      id: 'admin-1',
      role: 'admin',
      status: 'active',
    });
    (db.select as unknown as Mock).mockImplementation((opts) => {
      if (opts && opts.count) {
        return {
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([{ count: 0 }]),
          }),
        };
      }
      return {
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ id: 's1', userId: 'u1', registeredBy: 'admin-1', maxCategories: 5 }]),
          }),
        }),
      };
    });
    (db.query.storeCategories.findFirst as unknown as Mock).mockResolvedValue(null);
    (db.insert as unknown as Mock).mockReturnValue({
      values: vi.fn().mockResolvedValue({}),
    });

    const allowedReq = new Request('http://localhost/api/categories', {
      method: 'POST',
      body: JSON.stringify({ storeId: 's1', name: 'Minuman', slug: 'minuman' }),
    });
    const allowedRes = (await POST({ request: allowedReq, url: new URL(allowedReq.url), params: {} } as unknown as APIContext)) as Response;
    expect(allowedRes.status).toBe(201);

    (getAuthenticatedUser as unknown as Mock).mockResolvedValueOnce({
      id: 'admin-2',
      role: 'admin',
      status: 'active',
    });
    const forbiddenReq = new Request('http://localhost/api/categories', {
      method: 'POST',
      body: JSON.stringify({ storeId: 's1', name: 'Makanan', slug: 'makanan' }),
    });
    const forbiddenRes = (await POST({ request: forbiddenReq, url: new URL(forbiddenReq.url), params: {} } as unknown as APIContext)) as Response;
    expect(forbiddenRes.status).toBe(403);
  });
});
