import { describe, it, expect } from 'vitest';
import {
  validateStoreInfo,
  DEFAULT_WA_CHECKOUT_TEMPLATE,
  evaluateTemplateSwitch,
  TEMPLATE_SWITCH_LIMIT,
  TEMPLATE_SWITCH_WINDOW_MS,
  TEMPLATE_SWITCH_COOLDOWN_MS,
  selectOnboardingTemplates,
  getTemplateGalleryHref,
} from '../../src/components/onboarding/onboarding.helpers';

describe('onboarding helpers', () => {
  const validData = {
    storeName: 'Warung Bu Joko',
    categoryId: 'cat_culinary',
    waNumber: '6281234567890',
    googleMapsUrl: 'https://maps.google.com/?q=banyuwangi',
    address: 'Jl. Ahmad Yani No. 12',
    regionData: {
      province: 'Jawa Timur',
      city: 'Banyuwangi',
      district: 'Banyuwangi',
      subDistrict: 'Kepatihan',
      hamlet: 'Kampung Mandar',
      street: 'Jl. Ahmad Yani RT 01 RW 02',
    },
  };

  it('validates correct store information', () => {
    const res = validateStoreInfo(validData);
    expect(res.isValid).toBe(true);
    expect(Object.keys(res.errors).length).toBe(0);
  });

  it('rejects short store name', () => {
    const res = validateStoreInfo({ ...validData, storeName: 'Ko' });
    expect(res.isValid).toBe(false);
    expect(res.errors.storeName).toBeDefined();
  });

  it('rejects missing category', () => {
    const res = validateStoreInfo({ ...validData, categoryId: '' });
    expect(res.isValid).toBe(false);
    expect(res.errors.categoryId).toBeDefined();
  });

  it('rejects invalid WhatsApp numbers', () => {
    const res = validateStoreInfo({ ...validData, waNumber: '0812345678' });
    expect(res.isValid).toBe(false);
    expect(res.errors.waNumber).toBeDefined();
  });

  it('rejects invalid Google Maps URL', () => {
    const res = validateStoreInfo({ ...validData, googleMapsUrl: 'bukan-url' });
    expect(res.isValid).toBe(false);
    expect(res.errors.googleMapsUrl).toBeDefined();
  });

  it('accepts optional WhatsApp number and region/address when empty', () => {
    const res = validateStoreInfo({
      ...validData,
      waNumber: '',
      address: '',
      regionData: {
        ...validData.regionData,
        district: '',
        subDistrict: '',
        hamlet: '',
        street: '',
      },
    });
    expect(res.isValid).toBe(true);
    expect(Object.keys(res.errors).length).toBe(0);
  });

  it('rejects empty Google Maps URL', () => {
    const res = validateStoreInfo({ ...validData, googleMapsUrl: '' });
    expect(res.isValid).toBe(false);
    expect(res.errors.googleMapsUrl).toBeDefined();
  });

  it('provides default wa checkout template', () => {
    expect(DEFAULT_WA_CHECKOUT_TEMPLATE).toContain('Halo');
  });

  describe('evaluateTemplateSwitch', () => {
    it('allows template switches up to the rolling limit and blocks rapid spam', () => {
      let state = { timestamps: [] as number[], blockedUntil: 0 };
      const t0 = 1_000_000;

      for (let i = 0; i < TEMPLATE_SWITCH_LIMIT; i++) {
        const res = evaluateTemplateSwitch(state, t0 + i * 200);
        expect(res.allowed).toBe(true);
        expect(res.retryAfterSeconds).toBe(0);
        state = res.nextState;
      }

      const spamTime = t0 + TEMPLATE_SWITCH_LIMIT * 200;
      const blocked = evaluateTemplateSwitch(state, spamTime);
      expect(blocked.allowed).toBe(false);
      expect(blocked.retryAfterSeconds).toBe(Math.ceil(TEMPLATE_SWITCH_COOLDOWN_MS / 1000));

      const stillBlocked = evaluateTemplateSwitch(blocked.nextState, spamTime + 2000);
      expect(stillBlocked.allowed).toBe(false);
      expect(stillBlocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);

      const afterCooldown = evaluateTemplateSwitch(
        blocked.nextState,
        spamTime + TEMPLATE_SWITCH_COOLDOWN_MS
      );
      expect(afterCooldown.allowed).toBe(true);
    });

    it('expires older switch timestamps outside the rolling window', () => {
      const t0 = 2_000_000;
      const state = {
        timestamps: [t0, t0 + 100, t0 + 200, t0 + 300, t0 + 400],
        blockedUntil: 0,
      };
      const res = evaluateTemplateSwitch(state, t0 + TEMPLATE_SWITCH_WINDOW_MS + 500);
      expect(res.allowed).toBe(true);
      expect(res.nextState.timestamps.length).toBe(1);
    });
  });

  describe('selectOnboardingTemplates', () => {
    const free: Array<{ id: string; price: number; isOwned?: boolean }> = [
      { id: 'free-1', price: 0 },
      { id: 'free-2', price: 0 },
      { id: 'free-3', price: 0 },
      { id: 'free-4', price: 0 },
    ];

    it('returns up to 3 free templates when tenant has not purchased any', () => {
      const selected = selectOnboardingTemplates({ ownedTemplates: [], freeTemplates: free });
      expect(selected.map((t) => t.id)).toEqual(['free-1', 'free-2', 'free-3']);
      expect(selected.every((t) => t.isOwned === false)).toBe(true);
    });

    it('places purchased paid templates first and fills up to 3 with free templates', () => {
      const owned: Array<{ id: string; price: number; isOwned?: boolean }> = [
        { id: 'claimed-free', price: 0 },
        { id: 'paid-1', price: 50000 },
      ];
      const selected = selectOnboardingTemplates({ ownedTemplates: owned, freeTemplates: free });
      expect(selected.map((t) => t.id)).toEqual(['paid-1', 'claimed-free', 'free-1']);
      expect(selected[0].isOwned).toBe(true);
      expect(selected[2].isOwned).toBe(false);
    });

    it('caps total templates strictly at 3 even when owning more', () => {
      const owned = [
        { id: 'paid-1', price: 50000 },
        { id: 'paid-2', price: 75000 },
        { id: 'paid-3', price: 90000 },
        { id: 'paid-4', price: 100000 },
      ];
      const selected = selectOnboardingTemplates({ ownedTemplates: owned, freeTemplates: free });
      expect(selected.length).toBe(3);
      expect(selected.map((t) => t.id)).toEqual(['paid-1', 'paid-2', 'paid-3']);
    });
  });

  describe('getTemplateGalleryHref', () => {
    it('builds gallery href with storeId, tenantId, or default path', () => {
      expect(getTemplateGalleryHref('store-1', 'tenant-1')).toBe('/dashboard/templates?storeId=store-1');
      expect(getTemplateGalleryHref('', 'tenant-1')).toBe('/dashboard/templates?tenantId=tenant-1');
      expect(getTemplateGalleryHref('', '')).toBe('/dashboard/templates');
    });
  });
});
