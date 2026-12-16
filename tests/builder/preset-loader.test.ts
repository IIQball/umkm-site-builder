import { describe, expect, it } from 'vitest';
import {
  resolveCanonicalPreset,
  makePresetKey,
  resolveSectionPresetName,
  preloadSectionPresets,
} from '@/components/builder/sections/presetLoader';

describe('presetLoader', () => {
  it('resolves aliases and falls back safely for unknown or empty DB presets', () => {
    expect(resolveCanonicalPreset('hero', 'video_background_loop')).toBe('full_banner_overlay');
    expect(resolveCanonicalPreset('hero', 'split_right_text')).toBe('split_left_text');
    expect(resolveCanonicalPreset('hero', 'legacy_unknown_preset')).toBe('split_left_text');
    expect(resolveCanonicalPreset('hero', '')).toBe('split_left_text');
    expect(resolveCanonicalPreset('header_announcement', 'centered_stacked')).toBe('centered_stacked');
    expect(resolveCanonicalPreset('product_catalog', 'compact_mini_cards')).toBe('grid_standard');
    expect(resolveCanonicalPreset('footer', undefined)).toBe('multi_column');
  });

  it('derives preset key from layoutPreset, props, or styles fallback', () => {
    expect(makePresetKey('faq', 'non_existent')).toBe('faq:accordion_single_col');
    expect(
      resolveSectionPresetName({
        type: 'google_maps',
        layoutPreset: '',
        props: { layoutPreset: 'compact_boxed' },
      })
    ).toBe('compact_boxed');
  });

  it('preloads active section preset components and skips centered_stacked inline header', async () => {
    const map = await preloadSectionPresets([
      { type: 'header_announcement', layoutPreset: 'default_split' },
      { type: 'header_announcement', layoutPreset: 'centered_stacked' },
      { type: 'hero', layoutPreset: 'unknown_db_preset' },
      { type: 'footer', layoutPreset: 'multi_column' },
    ]);

    expect(map['header_announcement:default_split']).toBeDefined();
    expect(map['header_announcement:centered_stacked']).toBeUndefined();
    expect(map['hero:split_left_text']).toBeDefined();
    expect(map['footer:multi_column']).toBeDefined();
  }, 30000);
});
