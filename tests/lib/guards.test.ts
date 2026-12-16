import { describe, it, expect } from 'vitest';
import { canManageStore, canAdminManageTenant } from '../../src/lib/auth/guards';
import type { AuthenticatedUser } from '../../src/types';

function makeUser(overrides: Partial<AuthenticatedUser>): AuthenticatedUser {
  return {
    id: 'user-1',
    name: 'Test User',
    email: 'test@example.com',
    role: 'tenant',
    status: 'active',
    createdAt: new Date(),
    ...overrides,
  } as AuthenticatedUser;
}

describe('auth store and tenant ownership guards', () => {
  it('allows tenant owner only for their own store', () => {
    const owner = makeUser({ id: 'tenant-1', role: 'tenant' });
    const otherTenant = makeUser({ id: 'tenant-2', role: 'tenant' });
    const store = { userId: 'tenant-1', registeredBy: null };

    expect(canManageStore(owner, store)).toBe(true);
    expect(canManageStore(otherTenant, store)).toBe(false);
  });

  it('allows admin only when they registered the store or tenant account', () => {
    const admin1 = makeUser({ id: 'admin-1', role: 'admin' });
    const admin2 = makeUser({ id: 'admin-2', role: 'admin' });

    expect(canManageStore(admin1, { userId: 'tenant-1', registeredBy: 'admin-1' })).toBe(true);
    expect(
      canManageStore(admin1, {
        userId: 'tenant-1',
        registeredBy: null,
        ownerRegisteredBy: 'admin-1',
      })
    ).toBe(true);

    expect(
      canManageStore(admin2, {
        userId: 'tenant-1',
        registeredBy: 'admin-1',
        ownerRegisteredBy: 'admin-1',
      })
    ).toBe(false);
    expect(
      canManageStore(admin1, {
        userId: 'tenant-self',
        registeredBy: null,
        ownerRegisteredBy: null,
      })
    ).toBe(false);
  });

  it('enforces canAdminManageTenant strictly by registeredBy', () => {
    const admin1 = makeUser({ id: 'admin-1', role: 'admin' });
    const admin2 = makeUser({ id: 'admin-2', role: 'admin' });
    const superadmin = makeUser({ id: 'sa-1', role: 'superadmin' });

    expect(canAdminManageTenant(admin1, { id: 'tenant-1', registeredBy: 'admin-1' })).toBe(true);
    expect(canAdminManageTenant(admin2, { id: 'tenant-1', registeredBy: 'admin-1' })).toBe(false);
    expect(canAdminManageTenant(admin1, { id: 'tenant-self', registeredBy: null })).toBe(false);
    expect(canAdminManageTenant(superadmin, { id: 'tenant-self', registeredBy: null })).toBe(true);
  });

  it('rejects null or suspended users', () => {
    const suspendedAdmin = makeUser({ id: 'admin-1', role: 'admin', status: 'suspended' });
    expect(canManageStore(null, { userId: 'tenant-1', registeredBy: 'admin-1' })).toBe(false);
    expect(canManageStore(suspendedAdmin, { userId: 'tenant-1', registeredBy: 'admin-1' })).toBe(false);
  });
});
