import { describe, expect, it } from 'vitest';
import { attachInternalSignupRole, resolveTrustedSignupRole } from '@/lib/auth/internal-role';

describe('internal signup role propagation', () => {
  it('resolves trusted designer and admin roles attached by server endpoints', () => {
    const designerHeaders = attachInternalSignupRole(new Headers(), 'designer');
    expect(resolveTrustedSignupRole(designerHeaders)).toBe('designer');

    const adminHeaders = attachInternalSignupRole(new Headers(), 'admin');
    expect(resolveTrustedSignupRole(adminHeaders)).toBe('admin');

    const tenantHeaders = attachInternalSignupRole(new Headers(), 'tenant');
    expect(resolveTrustedSignupRole(tenantHeaders)).toBe('tenant');
  });

  it('rejects untrusted spoofed headers and defaults to tenant', () => {
    const spoofed = new Headers({
      'x-internal-signup-role': 'admin',
      'x-internal-signup-secret': 'forged-secret',
    });
    expect(resolveTrustedSignupRole(spoofed)).toBe('tenant');
    expect(resolveTrustedSignupRole(new Headers())).toBe('tenant');
    expect(resolveTrustedSignupRole(undefined)).toBe('tenant');
  });

  it('ignores unsupported or superadmin roles', () => {
    const blocked = attachInternalSignupRole(new Headers(), 'superadmin');
    expect(resolveTrustedSignupRole(blocked)).toBe('tenant');
  });
});
