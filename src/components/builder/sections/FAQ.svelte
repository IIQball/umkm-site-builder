<script lang="ts">
  import type { FAQProps, SectionStyles, FAQItem } from '@/types';
  import './faq/faq.css';
  import { DEFAULT_FAQS } from './faq/faq.helpers';
  import { getEffectiveFaqElementOrder } from './faq/faqLayout.helpers';
  import FaqHeader from './faq/FaqHeader.svelte';
  import { createSectionPresetStore } from './presetLoader';

  export let props: FAQProps = {};
  export let styles: SectionStyles = {};
  export let sectionId: string = '';
  export let isActive: boolean = false;
  export let layoutPreset: string = 'accordion_single_col';
  export let isLiveStorefront: boolean = false;

  $: activePreset = layoutPreset || (props?.layoutPreset as string) || (styles?.layoutPreset as string) || 'accordion_single_col';

  // Dual-mode data: Live Tenant DB vs Designer Manual props vs Fallback Mock data
  $: faqs = (Array.isArray(props?.faqs) && props.faqs.length > 0
    ? props.faqs
    : DEFAULT_FAQS) as (FAQItem & { category?: string; iconName?: string })[];

  $: title = (props?.title as string) || (props?.heading as string) || 'Pertanyaan yang Sering Diajukan';
  $: subtitle = (props?.subtitle as string) || (props?.subheading as string) || 'Temukan solusi cepat dan informasi penting seputar layanan serta produk kami.';
  $: badgeText = (props?.badgeText as string) || 'Pusat Bantuan Konsumen';
  $: waNumber = (props?.whatsappNumber as string) || (props?.waNumber as string) || '';

  $: nodeStyles = (props?.nodeStyles as Record<string, Record<string, string>>) || {};
  $: csIcon = (props?.csIcon as string) || 'HelpCircle';
  $: csTitle = (props?.csTitle as string) || 'Butuh Bantuan Langsung?';
  $: csDesc = (props?.csDesc as string) || 'Tim customer service kami siap membalas pesan dan membantu konsultasi produk Anda.';
  $: csButtonText = (props?.csButtonText as string) || 'Chat WhatsApp CS Toko';

  $: effectiveOrder = getEffectiveFaqElementOrder(
    activePreset,
    props?.elementOrder,
    faqs,
    (props?.faqPreset as string) || (props?.layoutPreset as string) || layoutPreset
  );

  const getSlotOrder = (slot: string) => {
    const idx = effectiveOrder.indexOf(slot);
    return idx === -1 ? 99 : idx;
  };

  $: visibleFaqs = faqs.filter(
    (_, idx) =>
      !effectiveOrder.length ||
      effectiveOrder.includes('faq_list') ||
      effectiveOrder.includes('faq_items') ||
      effectiveOrder.includes(`item_${idx}`) ||
      effectiveOrder.includes(`faq_item_${idx}`)
  );

  $: hasHeader =
    activePreset !== 'split_faq_sidebar' &&
    (!effectiveOrder.length ||
      effectiveOrder.includes('badge') ||
      effectiveOrder.includes('faq_badge') ||
      effectiveOrder.includes('title') ||
      effectiveOrder.includes('faq_title') ||
      effectiveOrder.includes('subtitle') ||
      effectiveOrder.includes('faq_subtitle'));

  $: headerMinOrder = Math.min(
    getSlotOrder('badge'),
    getSlotOrder('title'),
    getSlotOrder('subtitle')
  );
  $: listOrder = Math.min(
    getSlotOrder('faq_list'),
    ...faqs.map((_, i) => getSlotOrder(`faq_item_${i}`))
  );

  const presetStore = createSectionPresetStore('faq', layoutPreset || (props?.layoutPreset as string) || (styles?.layoutPreset as string) || 'accordion_single_col');
  $: presetStore.sync(activePreset);

  $: faqPresetProps = (() => {
    const base = { sectionId, faqs: visibleFaqs, nodeStyles };
    switch (activePreset) {
      case 'split_faq_sidebar':
        return {
          ...base,
          waNumber,
          title,
          subtitle,
          isActive,
          csIcon,
          csTitle,
          csDesc,
          csButtonText,
          elementOrder: effectiveOrder,
          isLiveStorefront,
        };
      case 'accordion_two_col':
      case 'accordion_single_col':
        return { ...base, isLiveStorefront };
      case 'search_filtered_faq':
      case 'categorized_tabs_faq':
        return { ...base, elementOrder: effectiveOrder };
      default:
        return base;
    }
  })();
</script>

<div
  data-node="faq_container"
  class="faq-card w-full box-border py-12"
  style="container-type: inline-size; container-name: faqcard;"
>
  <div
    class="builder-safe-container w-full flex flex-col"
    style="max-width: var(--active-max-width, var(--theme-max-width, 1200px)); margin: 0 auto; padding-left: var(--active-safe-zone, 32px); padding-right: var(--active-safe-zone, 32px);"
  >
    <!-- Header Section (hidden inside sidebar split preset since it renders its own heading) -->
    {#if hasHeader}
      <div style="order: {headerMinOrder};" class="w-full">
        <FaqHeader
          {sectionId}
          {title}
          {subtitle}
          {badgeText}
          align="center"
          elementOrder={effectiveOrder}
          {nodeStyles}
          {isActive}
        />
      </div>
    {/if}

    <div style="order: {listOrder};" class="w-full">
      {#if $presetStore}
        <svelte:component this={$presetStore} {...faqPresetProps} />
      {/if}
    </div>
  </div>
</div>
