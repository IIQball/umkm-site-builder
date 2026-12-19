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
  import ImageUpload from '@/components/ui/ImageUpload.svelte';
  import HeroCtaLinkSelect from '@/components/builder/inspector/hero/HeroCtaLinkSelect.svelte';
  import {
    supportsHeroBadge,
    supportsHeroCta,
    supportsHeroImage,
  } from '@/components/builder/sections/hero/heroLayout.helpers';
  import { HERO_IMAGE_PRESETS, MAX_TITLE_WORDS, MAX_DESCRIPTION_WORDS, countWords, clampWords } from './contentCustomization.helpers';
  import type { StoreContentCustomization } from '../../onboarding.types';

  export let customization: StoreContentCustomization;
  export let layoutPreset: string = 'split_left_text';
  export let onUpdate: (() => void) | undefined = undefined;

  $: isVideo = layoutPreset === 'video_background_loop';
  $: hasBadge = supportsHeroBadge(layoutPreset);
  $: hasCta = supportsHeroCta(layoutPreset);
  $: hasImage = supportsHeroImage(layoutPreset) && !isVideo;

  function handleHeroUpload(urls: string[]) {
    customization.hero.imageUrl = urls[0] || '';
    onUpdate?.();
  }
</script>

<div class="space-y-4 text-left">
  <!-- Badge Teks -->
  {#if hasBadge}
    <div>
      <label for="hero-badge-input" class="block text-xs font-bold text-main font-heading mb-1.5">
        Teks Badge Promosi
      </label>
      <input
        id="hero-badge-input"
        type="text"
        bind:value={customization.hero.badgeText}
        on:input={() => onUpdate?.()}
        placeholder="Contoh: Koleksi Resmi 2026 / Promo Terbatas"
        class="w-full bg-card text-main border border-light rounded-xl px-3 py-2 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all font-semibold"
      />
    </div>
  {/if}

  <!-- Judul Hero (Selalu Ada) -->
  <div>
    <div class="flex items-center justify-between mb-1.5">
      <label for="hero-title-input" class="block text-xs font-bold text-main font-heading">
        Judul Utama Banner Hero
      </label>
      <span class="text-2xs font-mono text-muted">{countWords(customization.hero.title)}/{MAX_TITLE_WORDS} kata</span>
    </div>
    <input
      id="hero-title-input"
      type="text"
      value={customization.hero.title}
      on:input={(e) => {
        customization.hero.title = clampWords(e.currentTarget.value, MAX_TITLE_WORDS);
        onUpdate?.();
      }}
      placeholder="Nama toko atau slogan utama"
      class="w-full bg-card text-main border border-light rounded-xl px-3 py-2 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all font-semibold"
    />
  </div>

  <!-- Subjudul / Deskripsi Hero (Selalu Ada) -->
  <div>
    <div class="flex items-center justify-between mb-1.5">
      <label for="hero-subtitle-input" class="block text-xs font-bold text-main font-heading">
        Deskripsi & Penjelasan Singkat
      </label>
      <span class="text-2xs font-mono text-muted">{countWords(customization.hero.subtitle)}/{MAX_DESCRIPTION_WORDS} kata</span>
    </div>
    <textarea
      id="hero-subtitle-input"
      value={customization.hero.subtitle}
      on:input={(e) => {
        customization.hero.subtitle = clampWords(e.currentTarget.value);
        onUpdate?.();
      }}
      rows="4"
      placeholder="Jelaskan produk atau keunggulan toko Anda..."
      class="w-full bg-card text-main border border-light rounded-xl p-3 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all resize-y min-h-[96px] leading-relaxed"
    ></textarea>
  </div>

  <!-- Teks & Link Tombol CTA -->
  {#if hasCta}
    <div class="space-y-3">
      <div>
        <label for="hero-cta-input" class="block text-xs font-bold text-main font-heading mb-1.5">
          Teks Tombol Aksi (CTA)
        </label>
        <input
          id="hero-cta-input"
          type="text"
          bind:value={customization.hero.ctaText}
          on:input={() => onUpdate?.()}
          placeholder="Contoh: Pesan Sekarang / Hubungi Penjual"
          class="w-full bg-card text-main border border-light rounded-xl px-3 py-2 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
        />
      </div>
      <HeroCtaLinkSelect
        id="hero-cta-link-store"
        label="Tujuan Tautan Tombol (Link)"
        value={String(customization.hero.ctaLink || '#produk')}
        onChange={(val) => {
          customization.hero.ctaLink = val;
          onUpdate?.();
        }}
      />
    </div>
  {/if}

  <!-- Video Background (Jika Layout Video) -->
  {#if isVideo}
    <div class="space-y-2 pt-2 border-t border-light">
      <label for="hero-video-input" class="block text-xs font-bold text-main font-heading mb-1.5">
        URL Video Latar Belakang (Loop)
      </label>
      <input
        id="hero-video-input"
        type="text"
        bind:value={customization.hero.imageUrl}
        on:input={() => onUpdate?.()}
        placeholder="https://cdn.example.com/video-loop.mp4"
        class="w-full bg-card text-main border border-light rounded-xl px-3 py-2 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
      />
      <p class="text-xs text-secondary font-sans leading-relaxed">
        Maksimal 1 video latar belakang loop ringan untuk menjaga performa loading toko.
      </p>
    </div>
  {/if}

  <!-- Gambar Banner Hero -->
  {#if hasImage}
    <div class="space-y-2 pt-2 border-t border-light">
      <div class="flex items-center justify-between">
        <span class="block text-xs font-bold text-main font-heading">
          Gambar Banner Hero (Maks. 1 Gambar)
        </span>
        {#if customization.hero.imageUrl}
          <span class="text-xs font-bold text-success bg-success/10 px-2 py-0.5 rounded-full">
            Gambar Terpasang
          </span>
        {/if}
      </div>

      <!-- Presets -->
      <div class="grid grid-cols-2 gap-2 mb-2">
        {#each HERO_IMAGE_PRESETS as preset}
          <button
            type="button"
            on:click={() => {
              customization.hero.imageUrl = preset.url;
              onUpdate?.();
            }}
            class="flex items-center gap-2 p-1.5 rounded-lg border text-left transition-all cursor-pointer {customization.hero.imageUrl === preset.url
              ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
              : 'border-light bg-card hover:bg-nested/40'}"
          >
            <img
              src={preset.url}
              alt={preset.name}
              class="w-9 h-7 rounded object-cover shrink-0"
            />
            <span class="text-xs font-semibold text-main truncate font-sans">{preset.name}</span>
          </button>
        {/each}
      </div>

      <!-- Direct Component Upload -->
      <div class="pt-1">
        <p class="text-xs text-secondary mb-1.5 font-sans">
          Atau unggah foto banner sendiri (PNG, JPG, atau WebP, maks. 5MB):
        </p>
        <ImageUpload
          folder="stores"
          maxFiles={1}
          maxSizeMB={5}
          existingUrls={customization.hero.imageUrl ? [customization.hero.imageUrl] : []}
          onUpload={handleHeroUpload}
        />
      </div>
    </div>
  {/if}
</div>
