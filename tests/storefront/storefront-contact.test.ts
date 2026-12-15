import { describe, it, expect } from 'vitest';
import { normalizeWhatsAppNumber, getEffectiveWhatsAppNumber, isValidWhatsAppNumber, generateWhatsAppLink } from '@/lib/whatsapp';
import { OnboardStoreInput, StoreSettingsInput } from '@/lib/stores/schemas';

describe('Storefront Contact & WhatsApp Safety & Recipient Regression Coverage', () => {
  it('validates and normalizes Indonesian WhatsApp numbers correctly', () => {
    expect(normalizeWhatsAppNumber('081234567890')).toBe('6281234567890');
    expect(normalizeWhatsAppNumber('6281234567890')).toBe('6281234567890');
    expect(normalizeWhatsAppNumber('+6281234567890')).toBe('6281234567890');
    expect(normalizeWhatsAppNumber('81234567890')).toBe('6281234567890');
    expect(normalizeWhatsAppNumber('')).toBe('');
    expect(normalizeWhatsAppNumber(null)).toBe('');
  });

  it('correctly identifies valid vs invalid merchant WhatsApp numbers', () => {
    expect(isValidWhatsAppNumber('6281234567890')).toBe(true);
    expect(isValidWhatsAppNumber('081234567890')).toBe(true);
    expect(isValidWhatsAppNumber('')).toBe(false);
    expect(isValidWhatsAppNumber(null)).toBe(false);
    expect(isValidWhatsAppNumber('12345')).toBe(false);
    expect(isValidWhatsAppNumber('62081234567890')).toBe(true);
  });

  it('generates demo fallback link for demo/preview mode but returns # for invalid/blank merchant number when safety enforced', () => {
    const validLink = generateWhatsAppLink('6281234567890', 'Halo');
    expect(validLink).toContain('wa.me/6281234567890');

    const invalidLink = generateWhatsAppLink('', 'Halo');
    expect(invalidLink).toBe('#');
  });

  it('defaults blank on onboarding when omitted/blank', () => {
    const onboardResult = OnboardStoreInput.safeParse({
      subdomain: 'toko-aman',
      name: 'Toko Aman Sejahtera',
      categoryId: 'cat_1',
      waNumber: '',
      googleMapsUrl: 'https://maps.google.com/?q=-8.2,114.3',
    });
    expect(onboardResult.success).toBe(true);
    if (onboardResult.success) {
      expect(onboardResult.data.waNumber).toBe('');
    }
  });

  it('preserves existing or allows explicit clearing in store settings', () => {
    const settingsResult = StoreSettingsInput.safeParse({
      name: 'Toko Aman Sejahtera',
      waNumber: '',
    });
    expect(settingsResult.success).toBe(true);
    if (settingsResult.success) {
      expect(settingsResult.data.waNumber).toBe('');
    }

    const omittedResult = StoreSettingsInput.safeParse({
      name: 'Toko Aman Sejahtera',
    });
    expect(omittedResult.success).toBe(true);
    if (omittedResult.success) {
      expect(omittedResult.data.waNumber).toBeUndefined();
    }
  });
});
