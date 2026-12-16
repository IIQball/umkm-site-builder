import { getContext, type ComponentType } from 'svelte';
import { writable, type Readable } from 'svelte/store';
import type { TemplateSection } from '@/schemas';

export const PRESET_REGISTRY_CTX = Symbol('pinoka-section-presets');

export type PresetComponentMap = Record<string, ComponentType>;
type PresetModuleLoader = () => Promise<{ default: unknown }>;

const DEFAULT_PRESETS: Record<string, string> = {
  header_announcement: 'default_split',
  hero: 'split_left_text',
  features: 'grid_3_cards',
  product_catalog: 'grid_standard',
  testimonials: 'masonry_grid',
  faq: 'accordion_single_col',
  google_maps: 'fullwidth_map',
  footer: 'multi_column',
};

const PRESET_ALIASES: Record<string, Record<string, string>> = {
  header_announcement: {
    compact_inline: 'default_split',
    transparent_glass_header: 'default_split',
    top_contact_bar: 'default_split',
  },
  hero: {
    video_background_loop: 'full_banner_overlay',
    split_right_text: 'split_left_text',
  },
  product_catalog: {
    compact_mini_cards: 'grid_standard',
  },
};

// Keep each loader as a static literal import() so Vite/Rollup emits isolated per-preset chunks.
const PRESET_LOADERS: Record<string, Record<string, PresetModuleLoader>> = {
  header_announcement: {
    default_split: () => import('./header/HeaderDefaultSplit.svelte'),
    floating_pill_island: () => import('./header/HeaderPillIsland.svelte'),
    delivery_order_cta: () => import('./header/HeaderDeliveryOrder.svelte'),
    store_badge_highlight: () => import('./header/HeaderStoreBadge.svelte'),
    promo_countdown_banner: () => import('./header/HeaderPromoCountdown.svelte'),
    split_nav_centered_logo: () => import('./header/HeaderSplitNavCenteredLogo.svelte'),
    command_search_bar: () => import('./header/HeaderCommandSearch.svelte'),
    mega_menu_dropdown: () => import('./header/HeaderMegaMenu.svelte'),
  },
  hero: {
    split_left_text: () => import('./hero/HeroSplitLayout.svelte'),
    full_banner_overlay: () => import('./hero/HeroFullBanner.svelte'),
    centered_minimal: () => import('./hero/HeroCenteredMinimal.svelte'),
    social_proof_community: () => import('./hero/HeroSocialProof.svelte'),
    dual_product_showcase: () => import('./hero/HeroDualProduct.svelte'),
    badge_ticker_split: () => import('./hero/HeroBadgeTicker.svelte'),
    bento_masonry_hero: () => import('./hero/HeroBentoGrid.svelte'),
    split_stat_counter: () => import('./hero/HeroStatCounter.svelte'),
    sticky_whatsapp_pill_float: () => import('./hero/HeroChatSimulation.svelte'),
    sticker_badge_playful: () => import('./hero/HeroStickerPlayful.svelte'),
    dual_contrast_split: () => import('./hero/HeroDualContrast.svelte'),
    brand_story_founder: () => import('./hero/HeroFounderStory.svelte'),
    gradient_mesh_glow: () => import('./hero/HeroGradientMesh.svelte'),
    interactive_terminal_code: () => import('./hero/HeroTerminalCode.svelte'),
    floating_cards_showcase: () => import('./hero/HeroFloatingCards.svelte'),
  },
  features: {
    grid_3_cards: () => import('./features/FeaturesGrid3Cards.svelte'),
    horizontal_list: () => import('./features/FeaturesHorizontalList.svelte'),
    banner_inline_bar: () => import('./features/FeaturesBannerInlineBar.svelte'),
    bento_grid_asymmetric: () => import('./features/FeaturesBentoGrid.svelte'),
    alternating_zigzag_rows: () => import('./features/FeaturesAlternatingZigzag.svelte'),
    interactive_tabs: () => import('./features/FeaturesInteractiveTabs.svelte'),
    vertical_accordion_showcase: () => import('./features/FeaturesVerticalAccordion.svelte'),
    sticky_scroll_highlight: () => import('./features/FeaturesStickyScroll.svelte'),
    dense_icon_matrix: () => import('./features/FeaturesDenseMatrix.svelte'),
    before_after_comparison: () => import('./features/FeaturesComparison.svelte'),
  },
  product_catalog: {
    grid_standard: () => import('./catalog/CatalogGridStandard.svelte'),
    carousel_scroll: () => import('./catalog/CatalogCarouselScroll.svelte'),
    list_compact: () => import('./catalog/CatalogListCompact.svelte'),
    masonry_catalog: () => import('./catalog/CatalogMasonry.svelte'),
    bento_product_spotlight: () => import('./catalog/CatalogBentoSpotlight.svelte'),
    split_category_sidebar: () => import('./catalog/CatalogSidebarFilter.svelte'),
    price_table_view: () => import('./catalog/CatalogPriceTable.svelte'),
    lookbook_gallery: () => import('./catalog/CatalogLookbook.svelte'),
    flash_sale_countdown: () => import('./catalog/CatalogFlashSale.svelte'),
  },
  testimonials: {
    masonry_grid: () => import('./testimonials/TestimonialsMasonryGrid.svelte'),
    single_spotlight: () => import('./testimonials/TestimonialsSpotlight.svelte'),
    chat_bubble_flow: () => import('./testimonials/TestimonialsChatBubble.svelte'),
    infinite_marquee_scroll: () => import('./testimonials/TestimonialsMarquee.svelte'),
    social_post_cards: () => import('./testimonials/TestimonialsSocialCards.svelte'),
    side_by_side_3_cards: () => import('./testimonials/TestimonialsSideBySide.svelte'),
    split_rating_stats: () => import('./testimonials/TestimonialsSplitStats.svelte'),
    carousel_slider: () => import('./testimonials/TestimonialsCarouselSlider.svelte'),
  },
  faq: {
    accordion_single_col: () => import('./faq/FaqAccordionSingle.svelte'),
    split_faq_sidebar: () => import('./faq/FaqSplitSidebar.svelte'),
    grid_2_col_cards: () => import('./faq/FaqGridCards.svelte'),
    accordion_two_col: () => import('./faq/FaqAccordionTwoCol.svelte'),
    chat_style_faq: () => import('./faq/FaqChatStyle.svelte'),
    search_filtered_faq: () => import('./faq/FaqSearchFiltered.svelte'),
    categorized_tabs_faq: () => import('./faq/FaqCategorizedTabs.svelte'),
    compact_numbered_list: () => import('./faq/FaqNumberedList.svelte'),
    floating_help_center: () => import('./faq/FaqHelpCenter.svelte'),
    horizontal_faq_cards: () => import('./faq/FaqHorizontalCards.svelte'),
  },
  google_maps: {
    fullwidth_map: () => import('./maps/MapsFullwidth.svelte'),
    split_map_info: () => import('./maps/MapsSplitInfo.svelte'),
    compact_boxed: () => import('./maps/MapsCompactBoxed.svelte'),
    floating_address_card: () => import('./maps/MapsFloatingCard.svelte'),
    two_column_directions: () => import('./maps/MapsTwoColumnDirections.svelte'),
    store_hours_highlight: () => import('./maps/MapsStoreHours.svelte'),
    interactive_route_finder: () => import('./maps/MapsRouteFinder.svelte'),
    minimal_framed_map: () => import('./maps/MapsMinimalFramed.svelte'),
    multi_branch_tabs: () => import('./maps/MapsMultiBranch.svelte'),
    card_overlay_bottom: () => import('./maps/MapsCardOverlay.svelte'),
  },
  footer: {
    multi_column: () => import('./footer/FooterMultiColumn.svelte'),
    centered_simple: () => import('./footer/FooterCenteredSimple.svelte'),
    cta_focused: () => import('./footer/FooterCtaFocused.svelte'),
    minimal_single_row: () => import('./footer/FooterMinimalSingleRow.svelte'),
    giant_wordmark: () => import('./footer/FooterGiantWordmark.svelte'),
    newsletter_centric: () => import('./footer/FooterNewsletterCentric.svelte'),
    live_status_badge: () => import('./footer/FooterLiveStatusBadge.svelte'),
    split_map_footer: () => import('./footer/FooterSplitMap.svelte'),
    social_links_grid: () => import('./footer/FooterSocialLinksGrid.svelte'),
    boxed_card_footer: () => import('./footer/FooterBoxedCard.svelte'),
  },
};

export function resolveCanonicalPreset(sectionType: string, rawPreset?: string | null): string {
  const fallback = DEFAULT_PRESETS[sectionType] || '';
  const trimmed = (rawPreset || '').trim();
  if (!trimmed) return fallback;
  if (sectionType === 'header_announcement' && trimmed === 'centered_stacked') return trimmed;
  const aliased = PRESET_ALIASES[sectionType]?.[trimmed] ?? trimmed;
  const loaders = PRESET_LOADERS[sectionType];
  if (!loaders) return aliased;
  return loaders[aliased] ? aliased : fallback;
}

export function makePresetKey(sectionType: string, rawPreset?: string | null): string {
  return `${sectionType}:${resolveCanonicalPreset(sectionType, rawPreset)}`;
}

export function getPreloadedPreset(
  preloaded: PresetComponentMap | undefined,
  sectionType: string,
  rawPreset?: string | null
): ComponentType | null {
  if (!preloaded) return null;
  return preloaded[makePresetKey(sectionType, rawPreset)] ?? null;
}

export async function loadSectionPreset(
  sectionType: string,
  rawPreset?: string | null
): Promise<ComponentType | null> {
  const canonical = resolveCanonicalPreset(sectionType, rawPreset);
  if (sectionType === 'header_announcement' && canonical === 'centered_stacked') return null;
  const loaders = PRESET_LOADERS[sectionType];
  const loader = loaders?.[canonical] ?? loaders?.[DEFAULT_PRESETS[sectionType] || ''];
  if (!loader) return null;
  const mod = await loader();
  return (mod.default as ComponentType) ?? null;
}

export function resolveSectionPresetName(section: Pick<TemplateSection, 'type' | 'layoutPreset' | 'props' | 'styles'>): string {
  const propsPreset = typeof section.props?.layoutPreset === 'string' ? section.props.layoutPreset : undefined;
  const stylesPreset = typeof section.styles?.layoutPreset === 'string' ? section.styles.layoutPreset : undefined;
  return resolveCanonicalPreset(section.type, section.layoutPreset || propsPreset || stylesPreset);
}

export async function preloadSectionPresets(
  sections: Array<Pick<TemplateSection, 'type' | 'layoutPreset' | 'props' | 'styles'>>,
  target: PresetComponentMap = {}
): Promise<PresetComponentMap> {
  const tasks = new Map<string, Promise<void>>();
  for (const section of sections || []) {
    if (!section?.type) continue;
    const presetName = resolveSectionPresetName(section);
    const key = `${section.type}:${presetName}`;
    if (target[key] || tasks.has(key)) continue;
    tasks.set(
      key,
      loadSectionPreset(section.type, presetName).then((comp) => {
        if (comp) target[key] = comp;
      })
    );
  }
  await Promise.all(tasks.values());
  return target;
}

export interface SectionPresetStore extends Readable<ComponentType | null> {
  sync(rawPreset?: string | null): void;
}

export function createSectionPresetStore(
  sectionType: string,
  initialPreset?: string | null
): SectionPresetStore {
  const preloaded = getContext<PresetComponentMap | undefined>(PRESET_REGISTRY_CTX);
  let activeKey = makePresetKey(sectionType, initialPreset);
  const store = writable<ComponentType | null>(getPreloadedPreset(preloaded, sectionType, initialPreset));

  const sync = (rawPreset?: string | null) => {
    const nextKey = makePresetKey(sectionType, rawPreset);
    activeKey = nextKey;

    if (sectionType === 'header_announcement' && resolveCanonicalPreset(sectionType, rawPreset) === 'centered_stacked') {
      store.set(null);
      return;
    }

    const cached = getPreloadedPreset(preloaded, sectionType, rawPreset);
    if (cached) {
      store.set(cached);
      return;
    }

    if (typeof window === 'undefined') return;

    loadSectionPreset(sectionType, rawPreset)
      .then((comp) => {
        if (comp && preloaded) {
          preloaded[nextKey] = comp;
        }
        if (activeKey === nextKey) {
          store.set(comp);
        }
      })
      .catch((err) => {
        console.error('[presetLoader] Failed to load section preset:', nextKey, err);
      });
  };

  if (!getPreloadedPreset(preloaded, sectionType, initialPreset) && typeof window !== 'undefined') {
    sync(initialPreset);
  }

  return {
    subscribe: store.subscribe,
    sync,
  };
}
