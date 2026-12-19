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
  import { Info } from 'lucide-svelte';
  import { FOOTER_PRESET_SLOTS } from '@/components/builder/sections/footer/footerLayout.helpers';
  import { MAX_DESCRIPTION_WORDS, countWords, clampWords } from './contentCustomization.helpers';
  import type { StoreContentCustomization } from '../../onboarding.types';

  export let customization: StoreContentCustomization;
  export let layoutPreset: string = 'multi_column';
  export let onUpdate: (() => void) | undefined = undefined;

  $: slots = FOOTER_PRESET_SLOTS[layoutPreset] || [];
  $: hasStoreHours = slots.includes('footer_contact') || slots.includes('footer_status_badge') || layoutPreset === 'multi_column';
  $: hasContactFields = slots.includes('footer_contact') || slots.includes('footer_cta') || slots.includes('footer_map') || layoutPreset === 'multi_column' || layoutPreset === 'split_map_footer';
</script>

<div class="space-y-4 text-left">
  <!-- Tagline Toko -->
  <div>
    <div class="flex items-center justify-between mb-1.5">
      <label for="footer-tagline-input" class="block text-xs font-bold text-main font-heading">
        Tagline / Slogan Footer
      </label>
      <span class="text-2xs font-mono text-muted">{countWords(customization.footer.tagline)}/{MAX_DESCRIPTION_WORDS} kata</span>
    </div>
    <textarea
      id="footer-tagline-input"
      value={customization.footer.tagline}
      on:input={(e) => {
        customization.footer.tagline = clampWords(e.currentTarget.value);
        onUpdate?.();
      }}
      rows="4"
      placeholder="Slogan atau deskripsi singkat toko di bagian footer..."
      class="w-full bg-card text-main border border-light rounded-xl p-3 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all resize-y min-h-[96px] leading-relaxed"
    ></textarea>
  </div>

  <!-- Alamat & WhatsApp Footer (Opsional) -->
  {#if hasContactFields}
    <div>
      <label for="footer-address-input" class="block text-xs font-bold text-main font-heading mb-1.5">
        Alamat Footer (Opsional)
      </label>
      <textarea
        id="footer-address-input"
        bind:value={customization.footer.address}
        on:input={() => onUpdate?.()}
        rows="2"
        placeholder="Kosongkan untuk memakai alamat profil toko, atau isi alamat khusus footer..."
        class="w-full bg-card text-main border border-light rounded-xl p-3 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all resize-y leading-relaxed"
      ></textarea>
    </div>

    <div>
      <label for="footer-wa-input" class="block text-xs font-bold text-main font-heading mb-1.5">
        Nomor WhatsApp Footer (Opsional)
      </label>
      <input
        id="footer-wa-input"
        type="tel"
        bind:value={customization.footer.whatsappNumber}
        on:input={() => onUpdate?.()}
        placeholder="Contoh: 081234567890"
        class="w-full bg-card text-main border border-light rounded-xl px-3 py-2 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
      />
    </div>
  {/if}

  <!-- Jam Operasional -->
  {#if hasStoreHours}
    <div>
      <label for="footer-hours-input" class="block text-xs font-bold text-main font-heading mb-1.5">
        Jam Operasional Toko
      </label>
      <input
        id="footer-hours-input"
        type="text"
        bind:value={customization.footer.storeHours}
        on:input={() => onUpdate?.()}
        placeholder="Contoh: Buka Setiap Hari (08.00 - 21.00 WIB)"
        class="w-full bg-card text-main border border-light rounded-xl px-3 py-2 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all font-semibold"
      />
    </div>
  {/if}

  <!-- Hak Cipta -->
  <div>
    <label for="footer-copyright-input" class="block text-xs font-bold text-main font-heading mb-1.5">
      Teks Hak Cipta (Copyright)
    </label>
    <input
      id="footer-copyright-input"
      type="text"
      bind:value={customization.footer.copyrightText}
      on:input={() => onUpdate?.()}
      placeholder="Contoh: © 2026 Toko Anda. Hak Cipta Dilindungi."
      class="w-full bg-card text-main border border-light rounded-xl px-3 py-2 text-xs sm:text-sm font-sans focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
    />
  </div>

  <!-- Info Note Otomatis Data Toko -->
  <div class="p-3 rounded-xl bg-nested/80 border border-light text-2xs text-secondary flex items-start gap-2">
    <Info size={14} class="shrink-0 text-primary mt-0.5" />
    <span class="leading-relaxed">
      Nama toko, alamat, dan nomor WhatsApp pada footer otomatis diambil dari profil toko Anda di Langkah 2.
    </span>
  </div>
</div>
