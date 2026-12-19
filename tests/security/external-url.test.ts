import { describe, it, expect } from 'vitest';
import { validateSafeExternalUrl } from '@/lib/utils/text';

describe('validateSafeExternalUrl', () => {
  it('allows empty, hash anchors, and relative paths', () => {
    expect(validateSafeExternalUrl('')).toEqual({ ok: true, normalized: '' });
    expect(validateSafeExternalUrl('#produk')).toEqual({ ok: true, normalized: '#produk' });
    expect(validateSafeExternalUrl('/katalog')).toEqual({ ok: true, normalized: '/katalog' });
  });

  it('auto-prefixes https:// for valid domains and preserves https:// URLs', () => {
    const res = validateSafeExternalUrl('shopee.co.id/tokoku');
    expect(res.ok).toBe(true);
    expect(res.normalized).toBe('https://shopee.co.id/tokoku');
    expect(validateSafeExternalUrl('https://www.facebook.com/toko').ok).toBe(true);
  });

  it('rejects http:// and dangerous schemes', () => {
    expect(validateSafeExternalUrl('http://example.com').ok).toBe(false);
    expect(validateSafeExternalUrl('javascript:alert(1)').ok).toBe(false);
    expect(validateSafeExternalUrl('data:text/html,<script>alert(1)</script>').ok).toBe(false);
    expect(validateSafeExternalUrl('vbscript:msgbox(1)').ok).toBe(false);
    expect(validateSafeExternalUrl('file:///etc/passwd').ok).toBe(false);
  });

  it('rejects homograph non-ASCII lookalikes, punycode, credential spoofing, IPs, and impersonation', () => {
    // Cyrillic 'а' (U+0430) in fаcebook.com
    expect(validateSafeExternalUrl('https://f\u0430cebook.com').ok).toBe(false);
    expect(validateSafeExternalUrl('https://xn--80ak6aa92e.com').ok).toBe(false);
    expect(validateSafeExternalUrl('https://facebook.com@evil.example').ok).toBe(false);
    expect(validateSafeExternalUrl('https://192.168.1.1/login').ok).toBe(false);
    expect(validateSafeExternalUrl('https://sh0pee-promo.example').ok).toBe(false);
  });
});
