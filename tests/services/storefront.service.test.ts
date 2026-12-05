import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db/client', () => ({
  db: {
    query: {
      stores: { findFirst: vi.fn() },
      products: { findMany: vi.fn() },
      storeCategories: { findMany: vi.fn() },
    },
  },
}));

vi.mock('@/lib/stores/coordinates', () => ({
  resolveGoogleMapsUrl: vi.fn(),
}));

import { db } from '@/lib/db/client';
import { resolveGoogleMapsUrl } from '@/lib/stores/coordinates';
import { loadStorefrontBySubdomain } from '@/services/stores/storefront.service';

const mockFindFirstStore = db.query.stores.findFirst as ReturnType<typeof vi.fn>;
const mockFindManyProducts = db.query.products.findMany as ReturnType<typeof vi.fn>;
const mockFindManyCategories = db.query.storeCategories.findMany as ReturnType<typeof vi.fn>;
const mockResolveGoogleMapsUrl = resolveGoogleMapsUrl as ReturnType<typeof vi.fn>;

describe('loadStorefrontBySubdomain', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveGoogleMapsUrl.mockResolvedValue('https://maps.google.com/?q=-8.2,114.3');
    mockFindManyProducts.mockResolvedValue([]);
    mockFindManyCategories.mockResolvedValue([]);
  });

  it('rejects invalid subdomain input without querying DB', async () => {
    const result = await loadStorefrontBySubdomain('../admin<script>');
    expect(result).toBeNull();
    expect(mockFindFirstStore).not.toHaveBeenCalled();
  });

  it('returns null when store does not exist or is inactive', async () => {
    mockFindFirstStore.mockResolvedValueOnce(null);
    expect(await loadStorefrontBySubdomain('missing-store')).toBeNull();

    mockFindFirstStore.mockResolvedValueOnce({ id: 's1', status: 'suspended' });
    expect(await loadStorefrontBySubdomain('suspended-store')).toBeNull();
  });

  it('loads active store data and filters public fields cleanly', async () => {
    mockFindFirstStore.mockResolvedValue({
      id: 'store-1',
      name: 'Kopi Osing',
      subdomain: 'kopi-osing',
      templateId: 'tpl-1',
      waNumber: '6281234567890',
      address: 'Banyuwangi',
      googleMapsUrl: 'https://maps.google.com/?q=-8.2,114.3',
      googleMapsEmbedUrl: null,
      latitude: -8.2,
      longitude: 114.3,
      status: 'active',
      customization: { isOpen: true },
      registeredBy: 'admin-1',
      registrar: { name: 'Admin Budi' },
      category: { id: 'cat-1', name: 'Kuliner', slug: 'kuliner' },
      template: { config: { theme: {}, sections: [] } },
    });

    const data = await loadStorefrontBySubdomain('Kopi-Osing', 'Mozilla/5.0 Mobile', '?1');

    expect(data).not.toBeNull();
    expect(data?.safeStore.subdomain).toBe('kopi-osing');
    expect(data?.safeStore.managedByAdmin).toEqual({ name: 'Admin Budi' });
    expect(data?.initialViewMode).toBe('mobile');
    expect(data?.title).toBe('Kopi Osing — Kuliner');
  });
});
