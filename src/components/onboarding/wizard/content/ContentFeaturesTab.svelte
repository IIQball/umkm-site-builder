<!--
  =============================================================================
  CATATAN ARSIP / STATUS FITUR (TA FOKUS: TEMPLATE BUILDER):
  File ini sengaja disembunyikan sementara dari alur Onboarding untuk keperluan
  fokus topik Tugas Akhir (TA) mahasiswa: "Modul Template Builder (Section-Based)".
  Pada skenario ini, kustomisasi konten & gaya (warna, tipografi, teks seksi) diserahkan
  sepenuhnya kepada modul Template Builder & Designer Studio, bukan di onboarding.

  JANGAN DIHAPUS. File ini tetap dipertahankan sebagai modul kustomisasi konten
  bawaan (legacy/fallback) atau untuk re-integrasi masa depan.
  =============================================================================
-->
<script lang="ts">
  import { Plus, Trash2 } from 'lucide-svelte';
  import { Button } from '@/components/ui';
  import SearchableIconDropdown from '@/components/builder/inspector/SearchableIconDropdown.svelte';
  import { FEATURE_ICON_OPTIONS } from '@/components/builder/sections/features/featureIcons';
  import {
    ITEM_IMAGE_FEATURE_PRESETS,
    SHOWCASE_IMAGE_FEATURE_PRESETS,
  } from '@/components/builder/sections/features/features.helpers';
  import { MAX_TITLE_WORDS, MAX_DESCRIPTION_WORDS, countWords, clampWords } from './contentCustomization.helpers';
  import type { StoreContentCustomization } from '../../onboarding.types';

  export let customization: StoreContentCustomization;
  export let layoutPreset: string = 'grid_3_cards';
  export let onUpdate: (() => void) | undefined = undefined;

  $: hasImages =
    ITEM_IMAGE_FEATURE_PRESETS.includes(layoutPreset) ||
    SHOWCASE_IMAGE_FEATURE_PRESETS.includes(layoutPreset);
  $: maxFeatures = hasImages ? 4 : 6;
  $: canAdd = customization.features.items.length < maxFeatures;

  function addItem() {
    if (!canAdd) return;
    customization.features.items = [
      ...customization.features.items,
      {
        icon: 'Sparkles',
        title: `Keunggulan Baru #${customization.features.items.length + 1}`,
        description: 'Tuliskan manfaat atau nilai lebih belanja di toko Anda.',
      },
    ];
    onUpdate?.();
  }

  function removeItem(index: number) {
    if (customization.features.items.length <= 1) return;
    customization.features.items = customization.features.items.filter((_, i) => i !== index);
    onUpdate?.();
  }
</script>

<div class="space-y-4 text-left">
  <!-- Section Heading & Subheading -->
  <div class="space-y-3 pb-3 border-b border-light">
    <div>
      <div class="flex items-center justify-between mb-1.5">
        <label for="features-heading-input" class="block text-xs font-bold text-main font-heading">
          Judul Seksi Keunggulan
        </label>
        <span class="text-2xs font-mono text-muted">{countWords(customization.features.heading)}/{MAX_TITLE_WORDS} kata</span>
      </div>
      <input
        id="features-heading-input"
        type="text"
        value={customization.features.heading}
        on:input={(e) => {
          customization.features.heading = clampWords(e.currentTarget.value, MAX_TITLE_WORDS);
          onUpdate?.();
        }}
        placeholder="Contoh: Mengapa Memilih Kami?"
        class="w-full bg-card text-main border border-light rounded-xl px-3 py-2 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all font-semibold"
      />
    </div>

    <div>
      <div class="flex items-center justify-between mb-1.5">
        <label for="features-subheading-input" class="block text-xs font-bold text-main font-heading">
          Subjudul Penjelas
        </label>
        <span class="text-2xs font-mono text-muted">{countWords(customization.features.subheading)}/{MAX_DESCRIPTION_WORDS} kata</span>
      </div>
      <textarea
        id="features-subheading-input"
        value={customization.features.subheading}
        on:input={(e) => {
          customization.features.subheading = clampWords(e.currentTarget.value);
          onUpdate?.();
        }}
        rows="4"
        placeholder="Penjelasan singkat nilai tambah toko Anda..."
        class="w-full bg-card text-main border border-light rounded-xl p-3 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all resize-y min-h-[96px] leading-relaxed"
      ></textarea>
    </div>
  </div>

  <!-- Repeater Header -->
  <div class="flex items-center justify-between">
    <span class="text-xs font-bold text-main font-heading">
      Daftar Butir Keunggulan ({customization.features.items.length}/{maxFeatures})
    </span>
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={!canAdd}
      on:click={addItem}
      class="text-primary font-bold text-xs !px-2.5 !py-1 !h-auto gap-1 disabled:opacity-40"
    >
      <Plus size={14} />
      <span>Tambah Poin</span>
    </Button>
  </div>

  <!-- Items List: Spacious, Clean, No Horizontal Overflow -->
  <div class="space-y-3">
    {#each customization.features.items as item, idx}
      <div class="p-3.5 bg-card rounded-xl border border-light space-y-3 shadow-2xs">
        <div class="flex items-center justify-between gap-2 border-b border-light/60 pb-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
              {idx + 1}
            </span>
            <span class="text-xs font-bold text-main truncate font-heading">
              {item.title || `Poin #${idx + 1}`}
            </span>
          </div>

          {#if customization.features.items.length > 1}
            <button
              type="button"
              on:click={() => removeItem(idx)}
              class="text-secondary hover:text-error p-1 rounded-lg hover:bg-error/10 transition-colors shrink-0 cursor-pointer"
              title="Hapus butir keunggulan"
            >
              <Trash2 size={14} />
            </button>
          {/if}
        </div>

        <!-- Inputs: Formatted cleanly without cramped inline overflow -->
        <div class="space-y-2.5">
          <div class="space-y-2.5">
            <div>
              <SearchableIconDropdown
                label="Pilihan Ikon"
                value={item.icon}
                selectedIcon={item.icon}
                options={FEATURE_ICON_OPTIONS}
                onSelect={(val) => {
                  const next = [...customization.features.items];
                  next[idx] = { ...next[idx], icon: val };
                  customization.features.items = next;
                  onUpdate?.();
                }}
              />
            </div>

            <div>
              <label for={`feat-title-${idx}`} class="block text-xs font-semibold text-secondary mb-1">
                Judul Keunggulan
              </label>
              <input
                id={`feat-title-${idx}`}
                type="text"
                bind:value={item.title}
                on:input={() => onUpdate?.()}
                placeholder="Contoh: Kualitas Terjamin 100%"
                class="w-full bg-nested text-main border border-light rounded-lg px-2.5 py-1.5 text-xs font-sans font-semibold focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1">
              <label for={`feat-desc-${idx}`} class="block text-xs font-semibold text-secondary">
                Deskripsi Manfaat
              </label>
              <span class="text-2xs font-mono text-muted">{countWords(item.description)}/{MAX_DESCRIPTION_WORDS} kata</span>
            </div>
            <textarea
              id={`feat-desc-${idx}`}
              value={item.description}
              on:input={(e) => {
                const next = [...customization.features.items];
                next[idx] = { ...next[idx], description: clampWords(e.currentTarget.value) };
                customization.features.items = next;
                onUpdate?.();
              }}
              rows="4"
              placeholder="Jelaskan secara singkat manfaat belanja ini bagi pelanggan..."
              class="w-full bg-nested text-main border border-light rounded-lg p-2.5 text-xs font-sans focus:outline-none focus:border-primary resize-y min-h-[96px] leading-relaxed"
            ></textarea>
          </div>
        </div>
      </div>
    {/each}
  </div>
</div>
