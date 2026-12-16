import { describe, it, expect } from 'vitest';
import { StoreSettingsInput, OnboardStoreInput } from '../../src/lib/stores/schemas';

describe('StoreSettingsInput schema', () => {
  it('accepts valid store settings data', () => {
    const valid = {
      name: 'Kopi Budi',
      waNumber: '6281234567890',
      googleMapsUrl: 'https://maps.google.com/?q=123',
    };
    const result = StoreSettingsInput.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it('accepts valid store settings without googleMapsUrl', () => {
    const valid = {
      name: 'Kopi Budi',
      waNumber: '6281234567890',
    };
    const result = StoreSettingsInput.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it('rejects names shorter than 3 characters', () => {
    const invalid = {
      name: 'Ko',
      waNumber: '6281234567890',
    };
    const result = StoreSettingsInput.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('rejects invalid WhatsApp numbers', () => {
    const invalid = [
      '081234567890', // Must start with 628
      '+6281234567890', // No +
      '62812', // Too short
      '6281234567890123', // Too long
      '628abcdefghij' // Not numeric
    ];
    
    for (const waNumber of invalid) {
      const result = StoreSettingsInput.safeParse({
        name: 'Kopi Budi',
        waNumber,
      });
      expect(result.success, `Expected ${waNumber} to be invalid`).toBe(false);
    }
  });

  it('accepts full store settings with optional operational and template fields', () => {
    const fullData = {
      name: 'Kopi Budi Banyuwangi',
      waNumber: '6281234567890',
      googleMapsUrl: 'https://maps.google.com/?q=123',
      address: 'Jl. Merdeka No. 45',
      categoryId: 'cat_123',
      regionData: { district: 'Rogojampi', subDistrict: 'Gitik' },
      templateId: 'tpl_123',
      isOpen: true,
      waCheckoutTemplate: 'Halo, saya mau beli produk.',
      storeId: 'store_123',
    };
    const result = StoreSettingsInput.safeParse(fullData);
    expect(result.success).toBe(true);
  });

  it('accepts optional waNumber and address in StoreSettingsInput and OnboardStoreInput while keeping googleMapsUrl required on onboard', () => {
    const onboardNoOptional = OnboardStoreInput.safeParse({
      subdomain: 'warung-budi',
      name: 'Warung Budi',
      categoryId: 'cat_culinary',
      googleMapsUrl: 'https://maps.google.com/?q=-8.21,114.37',
    });
    expect(onboardNoOptional.success).toBe(true);
    if (onboardNoOptional.success) {
      expect(onboardNoOptional.data.waNumber).toBe('');
      expect(onboardNoOptional.data.address).toBe('');
    }

    const onboardNoMaps = OnboardStoreInput.safeParse({
      subdomain: 'warung-budi',
      name: 'Warung Budi',
      categoryId: 'cat_culinary',
      waNumber: '',
      address: '',
    });
    expect(onboardNoMaps.success).toBe(false);

    const settingsEmptyWa = StoreSettingsInput.safeParse({
      name: 'Kopi Budi',
      waNumber: '',
    });
    expect(settingsEmptyWa.success).toBe(true);
  });
});
