import { describe, it, expect, vi, beforeEach } from 'vitest';

const limitMock = vi.fn();

vi.mock('@/lib/db/client', () => ({
  db: {
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          limit: limitMock,
        })),
      })),
    })),
  },
}));

import { resolvePayerEmail } from '@/services/finance/transactionOrders.helpers';

describe('resolvePayerEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the tenant email when present', async () => {
    const email = await resolvePayerEmail('tenant@umkm.id', 'admin_1');
    expect(email).toBe('tenant@umkm.id');
    expect(limitMock).not.toHaveBeenCalled();
  });

  it('falls back to assisting admin email when tenant has no email', async () => {
    limitMock.mockResolvedValueOnce([{ email: 'admin.pendamping@pinoka.id' }]);
    const email = await resolvePayerEmail(null, 'admin_1');
    expect(email).toBe('admin.pendamping@pinoka.id');
  });

  it('falls back to platform noreply email when neither tenant nor admin email exists', async () => {
    limitMock.mockResolvedValueOnce([]);
    const email = await resolvePayerEmail(null, 'admin_1');
    expect(email).toBe('noreply@pinoka.id');
  });
});
