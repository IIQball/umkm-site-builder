import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/pages/api/stores/onboard';

const mocks = vi.hoisted(() => ({ canOnboardMerchant: vi.fn(), insertValues: vi.fn() }));

vi.mock('@/db', () => ({ db: { insert: () => ({ values: mocks.insertValues }) } }));
vi.mock('@/lib/auth', () => ({
  getAuthenticatedUser: async () => ({ id: 'admin-1', role: 'admin', status: 'active' }),
}));
vi.mock('@/services/stores', () => ({
  canOnboardMerchant: mocks.canOnboardMerchant,
  hasExistingStore: async () => false,
  isSubdomainTaken: async () => false,
}));
vi.mock('@/services/finance', () => ({ getMaxStoreBranches: async () => 5 }));
vi.mock('@/lib/stores/coordinates', () => ({ resolveStoreCoordinates: async () => ({ lat: 0, lng: 0 }) }));
vi.mock('@/services/audit.service', () => ({ logActivity: vi.fn() }));

function onboardMerchant() {
  const request = new Request('https://example.test/api/stores/onboard', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      tenantId: 'merchant-1',
      name: 'Kopi Budi',
      subdomain: 'kopi-budi',
      categoryId: 'coffee',
      waNumber: '6281234567890',
      address: 'Jalan Kopi 12',
      googleMapsUrl: 'https://maps.google.com/?q=Kopi+Budi',
    }),
  });
  return POST({ request } as Parameters<typeof POST>[0]);
}

describe('admin-assisted store onboarding', () => {
  beforeEach(() => vi.resetAllMocks());

  it('publishes a store for an authorized merchant without merchant contact verification', async () => {
    mocks.canOnboardMerchant.mockResolvedValue(true);

    expect((await onboardMerchant()).status).toBe(201);
    expect(mocks.insertValues).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'merchant-1', registeredBy: 'admin-1', status: 'active',
    }));
  });

  it('rejects onboarding a merchant outside the admin’s assignment', async () => {
    mocks.canOnboardMerchant.mockResolvedValue(false);

    expect((await onboardMerchant()).status).toBe(403);
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });
});
