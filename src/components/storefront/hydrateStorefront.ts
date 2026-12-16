import { hydrate } from 'svelte';
import StorefrontDynamicPage from './StorefrontDynamicPage.svelte';
import { preloadSectionPresets } from '@/components/builder/sections/presetLoader';
import type { TemplateConfig } from '@/schemas';
import type { ProductItem } from '@/types';

interface StorefrontHydrationPayload {
  config: TemplateConfig;
  store: Record<string, unknown>;
  products: ProductItem[];
  categories: Array<{ id: string; name: string; slug: string }>;
  isOpen: boolean;
  viewModeOverride?: 'desktop' | 'tablet' | 'mobile';
  isLiveStorefront: boolean;
}

async function bootStorefrontHydration(): Promise<void> {
  const target = document.getElementById('storefront-hydration-root');
  const payloadEl = document.getElementById('storefront-hydration-payload');
  if (!target || !payloadEl?.textContent) return;

  let payload: StorefrontHydrationPayload;
  try {
    payload = JSON.parse(payloadEl.textContent) as StorefrontHydrationPayload;
  } catch (err) {
    console.error('[storefront.hydrate] Invalid hydration payload:', err);
    return;
  }

  try {
    const preloadedPresets = await preloadSectionPresets(payload.config?.sections || []);
    hydrate(StorefrontDynamicPage, {
      target,
      props: {
        ...payload,
        preloadedPresets,
      },
    });
  } catch (err) {
    console.error('[storefront.hydrate] Failed to hydrate storefront:', err);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void bootStorefrontHydration();
  }, { once: true });
} else {
  void bootStorefrontHydration();
}
