<script lang="ts">
  import type { TemplateSection } from '@/schemas';
  import { makeHandlePropChange } from '../content.helpers';
  import {
    SHOWCASE_IMAGE_FEATURE_PRESETS,
    ITEM_IMAGE_FEATURE_PRESETS,
  } from '../../sections/features/features.helpers';
  import { getEffectiveFeaturesElementOrder } from '../../sections/features/featuresLayout.helpers';
  import ImageUploadDropzone from '../ImageUploadDropzone.svelte';
  import HeroCtaLinkSelect from '../hero/HeroCtaLinkSelect.svelte';
  import FeaturesComparisonContent from './FeaturesComparisonContent.svelte';
  import FeaturesRepeaterContent from './FeaturesRepeaterContent.svelte';
  import { MAX_TITLE_WORDS, MAX_DESCRIPTION_WORDS, countWords, clampWords } from '@/lib/utils/text';

  export let section: TemplateSection;
  export let onUpdate: (section: TemplateSection) => void;

  $: handlePropChange = makeHandlePropChange(section, onUpdate);

  $: layoutPreset = (section.layoutPreset || section.props?.layoutPreset || 'grid_3_cards') as string;
  $: elementOrder = getEffectiveFeaturesElementOrder(
    layoutPreset,
    section.props?.elementOrder,
    section.props?.featuresPreset as string
  );
  $: isComparison = layoutPreset === 'before_after_comparison';
  $: hasShowcaseImage = SHOWCASE_IMAGE_FEATURE_PRESETS.includes(layoutPreset) || elementOrder.includes('image');
  $: hasItemImages = ITEM_IMAGE_FEATURE_PRESETS.includes(layoutPreset);

  $: badgeText = (section.props?.badgeText as string) ?? '';
  $: title = (section.props?.title as string) ?? '';
  $: subtitle = (section.props?.subtitle as string) ?? '';
  $: ctaText = (section.props?.ctaText as string) ?? '';
  $: ctaLink = (section.props?.ctaLink as string) ?? '';
  $: mainImageUrl = (section.props?.mainImageUrl as string) ?? '';
</script>

<div class="space-y-4 text-left">
  <!-- Badge Section -->
  {#if elementOrder.includes('badge')}
    <div>
      <label for="feature-badge" class="block font-semibold text-xs text-base-content/80 mb-1">Badge / Tagline</label>
      <input
        id="feature-badge"
        type="text"
        value={badgeText}
        on:input={(e) => handlePropChange('badgeText', e.currentTarget.value)}
        class="px-3 py-2 min-h-[38px] bg-base-100 border border-base-300 rounded-xl text-xs text-base-content placeholder:text-base-content/40 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all w-full"
        placeholder="Keunggulan Layanan Kami"
      />
    </div>
  {/if}

  <!-- Judul Section -->
  {#if elementOrder.includes('title')}
    <div>
      <div class="flex items-center justify-between mb-1">
        <label for="feature-title" class="block font-semibold text-xs text-base-content/80">Judul Section (Heading Utama)</label>
        <span class="text-2xs font-mono text-base-content/50">{countWords(title)}/{MAX_TITLE_WORDS} kata</span>
      </div>
      <input
        id="feature-title"
        type="text"
        value={title}
        on:input={(e) => handlePropChange('title', clampWords(e.currentTarget.value, MAX_TITLE_WORDS))}
        class="px-3 py-2 min-h-[38px] bg-base-100 border border-base-300 rounded-xl text-xs text-base-content placeholder:text-base-content/40 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all w-full"
        placeholder="Kenapa Memilih Produk UMKM Kami?"
      />
    </div>
  {/if}

  <!-- Subtitle Section -->
  {#if elementOrder.includes('subtitle')}
    <div>
      <div class="flex items-center justify-between mb-1">
        <label for="feature-subtitle" class="block font-semibold text-xs text-base-content/80">Subjudul (Subtitle)</label>
        <span class="text-2xs font-mono text-base-content/50">{countWords(subtitle)}/{MAX_DESCRIPTION_WORDS} kata</span>
      </div>
      <textarea
        id="feature-subtitle"
        value={subtitle}
        on:input={(e) => handlePropChange('subtitle', clampWords(e.currentTarget.value, MAX_DESCRIPTION_WORDS))}
        rows="3"
        class="px-3 py-2.5 min-h-[88px] bg-base-100 border border-base-300 rounded-xl text-xs text-base-content placeholder:text-base-content/40 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all resize-y leading-relaxed w-full resize-y leading-relaxed"
        placeholder="Penjelasan ringkas keunggulan produk/layanan"></textarea>
    </div>
  {/if}

  <!-- CTA Buttons (Jika didukung layout) -->
  {#if elementOrder.includes('cta')}
    <div class="space-y-3 pt-2 border-t border-base-200">
      <div>
        <label for="feature-cta-text" class="block font-semibold text-xs text-base-content/80 mb-1">Teks Tombol CTA</label>
        <input
          id="feature-cta-text"
          type="text"
          value={ctaText}
          on:input={(e) => handlePropChange('ctaText', e.currentTarget.value)}
          class="px-3 py-2 min-h-[38px] bg-base-100 border border-base-300 rounded-xl text-xs text-base-content placeholder:text-base-content/40 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all w-full"
          placeholder="Hubungi Kami Langsung"
        />
      </div>
      <HeroCtaLinkSelect
        id="feature-cta-link"
        label="Link CTA"
        value={ctaLink || '#produk'}
        onChange={(val) => handlePropChange('ctaLink', val)}
      />
    </div>
  {/if}

  <!-- Showcase Image (Only for presets that have a section showcase image) -->
  {#if hasShowcaseImage}
    <div class="pt-2 border-t border-base-200">
      <ImageUploadDropzone
        imageUrl={mainImageUrl}
        onImageChange={(url) => handlePropChange('mainImageUrl', url)}
        label="Gambar Utama / Ilustrasi Showcase"
        placeholderTitle="Tarik & Lepas Gambar ke Sini"
        placeholderSubtitle="pilih berkas gambar manual"
      />
    </div>
  {/if}

  {#if isComparison}
    <FeaturesComparisonContent {section} {onUpdate} />
  {:else}
    <FeaturesRepeaterContent {section} {onUpdate} {hasItemImages} />
  {/if}
</div>
