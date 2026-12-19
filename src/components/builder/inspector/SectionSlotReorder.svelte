<script lang="ts">
  import { Layers, Trash2, Plus } from 'lucide-svelte';
  import { Button } from '@/components/ui';
  import type { TemplateSection } from '@/schemas';
  import { editorStore } from '../stores/editorStore';
  import { canDeleteNode } from '../layer/addNode.helpers';
  import {
    DEFAULT_SLOTS_BY_SECTION,
    SLOT_LABELS,
    getDefaultHeroSlots,
    getHeroSlotLabel,
    getEffectiveHeroElementOrder,
    getDefaultFeaturesSlots,
    getAllowedFeaturesSlots,
    getFeaturesSlotLabel,
    getEffectiveFeaturesElementOrder,
    getDefaultCatalogSlots,
    getAllowedCatalogSlots,
    getCatalogSlotLabel,
    getEffectiveCatalogElementOrder,
    getDefaultTestimonialsSlots,
    getTestimonialsSlotLabel,
    getEffectiveTestimonialsElementOrder,
    getDefaultFaqSlots,
    getAllowedFaqSlots,
    getFaqSlotLabel,
    getEffectiveFaqElementOrder,
    getDefaultMapsSlots,
    getAllowedMapsSlots,
    getMapsSlotLabel,
    getEffectiveMapsElementOrder,
    getDefaultFooterSlots,
    getAllowedFooterSlots,
    getFooterSlotLabel,
    getEffectiveFooterElementOrder,
    getAddedSlotDefaultProps,
  } from './sectionSlot.helpers';
  import type { ProductItem, TestimonialItem, FAQItem } from '@/types';
  import HeaderSlotControls from './header/HeaderSlotControls.svelte';

  export let section: TemplateSection;

  $: isHeader = section.type === 'header_announcement';
  $: preset =
    section.layoutPreset ||
    (section.props?.layoutPreset as string) ||
    (section.styles?.layoutPreset as string) ||
    (section.type === 'hero'
      ? 'split_left_text'
      : section.type === 'features'
        ? 'grid_3_cards'
        : section.type === 'product_catalog'
          ? 'grid_standard'
          : section.type === 'testimonials'
            ? 'masonry_grid'
            : section.type === 'faq'
              ? 'accordion_single_col'
              : section.type === 'google_maps'
                ? 'fullwidth_map'
                : section.type === 'footer'
                  ? 'multi_column'
                  : 'default_split');

  $: products = (Array.isArray(section.props?.products)
    ? (section.props.products as ProductItem[])
    : undefined);

  $: testimonials = (Array.isArray(section.props?.testimonials)
    ? (section.props.testimonials as TestimonialItem[])
    : undefined);

  $: faqs = (Array.isArray(section.props?.faqs)
    ? (section.props.faqs as FAQItem[])
    : undefined);

  $: defaultStandardSlots =
    section.type === 'hero'
      ? getDefaultHeroSlots(preset)
      : section.type === 'features'
        ? getDefaultFeaturesSlots(preset)
        : section.type === 'product_catalog'
          ? getDefaultCatalogSlots(preset, products)
          : section.type === 'testimonials'
            ? getDefaultTestimonialsSlots(preset, testimonials)
            : section.type === 'faq'
              ? getDefaultFaqSlots(preset, faqs)
              : section.type === 'google_maps'
                ? getDefaultMapsSlots(preset, section.props?.branchMode as string)
                : section.type === 'footer'
                  ? getDefaultFooterSlots(preset)
                  : DEFAULT_SLOTS_BY_SECTION[section.type] || [];

  $: standardElementOrder =
    section.type === 'hero'
      ? getEffectiveHeroElementOrder(
          preset,
          section.props?.elementOrder,
          section.props?.heroPreset as string
        )
      : section.type === 'features'
        ? getEffectiveFeaturesElementOrder(
          preset,
          section.props?.elementOrder,
          section.props?.featuresPreset as string
        )
      : section.type === 'product_catalog'
        ? getEffectiveCatalogElementOrder(
            preset,
            section.props?.elementOrder,
            products,
            section.props?.catalogPreset as string
          )
        : section.type === 'testimonials'
          ? getEffectiveTestimonialsElementOrder(
              preset,
              section.props?.elementOrder,
              testimonials,
              section.props?.testimonialsPreset as string
            )
          : section.type === 'faq'
            ? getEffectiveFaqElementOrder(
                preset,
                section.props?.elementOrder,
                faqs,
                section.props?.faqPreset as string
              )
          : section.type === 'google_maps'
            ? getEffectiveMapsElementOrder(
                preset,
                section.props?.elementOrder,
                section.props?.branchMode as string
              )
          : section.type === 'footer'
            ? getEffectiveFooterElementOrder(
                preset,
                section.props?.elementOrder as string[] | undefined
              )
          : (Array.isArray(section.props?.elementOrder) && section.props.elementOrder.length > 0
              ? (section.props.elementOrder as string[])
              : defaultStandardSlots
            ).filter((s) => defaultStandardSlots.includes(s));

  $: allowedStandardSlots =
    section.type === 'features'
      ? getAllowedFeaturesSlots(preset)
      : section.type === 'product_catalog'
        ? getAllowedCatalogSlots(preset, products)
        : section.type === 'faq'
          ? getAllowedFaqSlots(preset, faqs)
          : section.type === 'google_maps'
            ? getAllowedMapsSlots(preset, section.props?.branchMode as string)
            : section.type === 'footer'
              ? getAllowedFooterSlots(preset)
              : defaultStandardSlots;

  $: missingStandardSlots = allowedStandardSlots.filter((s) => !standardElementOrder.includes(s));

  const getSlotLabel = (slot: string): string => {
    if (section.type === 'hero') return getHeroSlotLabel(slot, preset);
    if (section.type === 'features') return getFeaturesSlotLabel(slot, preset);
    if (section.type === 'product_catalog') return getCatalogSlotLabel(slot, preset, products);
    if (section.type === 'testimonials') return getTestimonialsSlotLabel(slot, preset, testimonials);
    if (section.type === 'faq') return getFaqSlotLabel(slot, preset, faqs);
    if (section.type === 'google_maps') return getMapsSlotLabel(slot, preset);
    if (section.type === 'footer') return getFooterSlotLabel(slot, preset);
    return SLOT_LABELS[slot] || slot;
  };

  const handleDeleteSlot = (slot: string) => {
    const newOrder = standardElementOrder.filter((s) => s !== slot);
    editorStore.updateSectionProps(section.id, {
      elementOrder: newOrder,
      ...(section.type === 'hero' ? { heroPreset: preset, layoutPreset: preset } : {}),
      ...(section.type === 'features' ? { featuresPreset: preset, layoutPreset: preset } : {}),
      ...(section.type === 'product_catalog' ? { catalogPreset: preset, layoutPreset: preset } : {}),
      ...(section.type === 'testimonials' ? { testimonialsPreset: preset, layoutPreset: preset } : {}),
      ...(section.type === 'faq' ? { faqPreset: preset, layoutPreset: preset } : {}),
      ...(section.type === 'google_maps' ? { layoutPreset: preset } : {}),
      ...(section.type === 'footer' ? { layoutPreset: preset } : {}),
    });
    editorStore.deleteNode(section.id, slot);
  };

  const handleAddSlot = (slot: string) => {
    if (standardElementOrder.includes(slot)) return;
    const newOrder = [...standardElementOrder, slot];
    const defaultProps = getAddedSlotDefaultProps(slot, section.type);
    editorStore.updateSectionProps(section.id, {
      elementOrder: newOrder,
      ...(section.type === 'hero' ? { heroPreset: preset, layoutPreset: preset } : {}),
      ...(section.type === 'features' ? { featuresPreset: preset, layoutPreset: preset } : {}),
      ...(section.type === 'product_catalog' ? { catalogPreset: preset, layoutPreset: preset } : {}),
      ...(section.type === 'testimonials' ? { testimonialsPreset: preset, layoutPreset: preset } : {}),
      ...(section.type === 'faq' ? { faqPreset: preset, layoutPreset: preset } : {}),
      ...(section.type === 'google_maps' ? { layoutPreset: preset } : {}),
      ...(section.type === 'footer' ? { layoutPreset: preset } : {}),
      ...defaultProps,
    });
  };
</script>

{#if isHeader}
  <HeaderSlotControls {section} {preset} />
{:else if standardElementOrder.length > 0}
  <div class="space-y-3">
    <div class="flex items-center justify-between border-b border-base-200 pb-1.5">
      <div class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-base-content/70">
        <Layers size={13} class="text-[var(--theme-primary, var(--color-primary))]" />
        <span>Elemen Section</span>
      </div>
      <span class="badge badge-ghost badge-xs font-mono font-semibold">
        {standardElementOrder.length} Elemen
      </span>
    </div>

    <div class="space-y-1.5">
      {#each standardElementOrder as slot (slot)}
        <div class="flex items-center justify-between p-2 rounded-lg bg-base-200/50 border border-base-300 text-xs">
          <span class="font-medium text-base-content">{getSlotLabel(slot)}</span>
          {#if canDeleteNode(section, slot, standardElementOrder.length)}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            on:click={() => handleDeleteSlot(slot)}
            class="!w-6 !h-6 !min-h-0 !p-0 text-base-content/40 hover:text-error hover:bg-error/10"
            title="Hapus Elemen"
            aria-label="Hapus Elemen"
          >
            <Trash2 size={12} />
          </Button>
          {/if}
        </div>
      {/each}

      {#if missingStandardSlots.length > 0}
        <div class="flex flex-wrap gap-1 pt-1">
          {#each missingStandardSlots as slot}
            <Button
              type="button"
              variant="ghost"
              size="xs"
              on:click={() => handleAddSlot(slot)}
              class="!h-auto !min-h-0 !py-1 !px-2 border border-dashed border-primary/40 text-primary hover:bg-primary/10 gap-1 font-semibold"
            >
              <Plus size={10} />
              <span>Tambah {getSlotLabel(slot)}</span>
            </Button>
          {/each}
        </div>
      {/if}
    </div>
  </div>
{/if}
