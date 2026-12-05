import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db', () => {
  const consume = vi.fn();
  return {
    verifications: { identifier: 'identifier', value: 'value', expiresAt: 'expiresAt', id: 'id' },
    users: { id: 'id' },
    designers: {},
    wallets: {},
    db: {
      delete: () => ({ where: () => ({ returning: consume }) }),
      update: vi.fn(),
      insert: vi.fn(),
      __consume: consume,
    },
  };
});
vi.mock('@/lib/auth', () => ({ auth: { api: { signUpEmail: vi.fn() } } }));

import { db } from '@/db';
import { auth } from '@/lib/auth';
import { POST } from '@/pages/api/auth/register';

const mockConsume = (db as unknown as { __consume: ReturnType<typeof vi.fn> }).__consume;
const mockSignUp = auth.api.signUpEmail as unknown as ReturnType<typeof vi.fn>;
const mockUpdate = db.update as ReturnType<typeof vi.fn>;

const payload = { email: 'test@example.com', name: 'Test User', password: 'password123', role: 'tenant', proof: 'proof' };
function request(data: object) {
  return { request: new Request('https://example.test/api/auth/register', { method: 'POST', body: JSON.stringify(data), headers: { 'content-type': 'application/json' } }) } as Parameters<typeof POST>[0];
}
beforeEach(() => {
  vi.clearAllMocks();
  mockUpdate.mockReturnValue({ set: () => ({ where: vi.fn().mockResolvedValue(undefined) }) });
});
describe('signup proof enforcement', () => {
  it('refuses privileged public roles before consuming a proof', async () => {
    const response = await POST(request({ ...payload, role: 'superadmin' }));
    expect(response.status).toBe(400);
    expect(mockConsume).not.toHaveBeenCalled();
    expect(mockSignUp).not.toHaveBeenCalled();
  });
  it('refuses signup when the email-bound proof was already consumed', async () => {
    mockConsume.mockResolvedValue([]);
    const response = await POST(request(payload));
    expect(response.status).toBe(403);
    expect(mockSignUp).not.toHaveBeenCalled();
  });
  it('creates a tenant only after consuming a proof', async () => {
    mockConsume.mockResolvedValue([{ id: 'proof-id' }]);
    mockSignUp.mockResolvedValue({ user: { id: 'user-id' } });
    const response = await POST(request(payload));
    expect(response.status).toBe(200);
    expect(mockSignUp).toHaveBeenCalledOnce();
  });
});
