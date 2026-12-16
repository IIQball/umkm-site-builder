<!--
  =============================================================================
  CATATAN ARSIP / STATUS FITUR (TA FOKUS: TEMPLATE BUILDER):
  File ini sengaja disembunyikan sementara dari alur Onboarding/Pengaturan Toko
  untuk keperluan fokus topik Tugas Akhir (TA) mahasiswa: "Modul Template Builder (Section-Based)".
  Pemilihan template dan modifikasi tata letak dipusatkan pada modul Template Builder.

  JANGAN DIHAPUS. File ini tetap dipertahankan sebagai komponen picker template
  bawaan (legacy/fallback) atau untuk re-integrasi masa depan.
  =============================================================================
-->
<script lang="ts">
  import { onDestroy } from "svelte";
  import { Check, ExternalLink, Layout, Clock } from "lucide-svelte";
  import type { TemplateItem } from "../onboarding.types";
  import { createTemplateSwitchGuard, getTemplateGalleryHref } from "../onboarding.helpers";
  import { getOptimizedCloudinaryUrl } from "@/lib/cloudinary";

  export let templates: TemplateItem[] = [];
  export let selectedTemplateId: string = "";
  export let storeId: string = "";
  export let tenantId: string = "";

  let cooldownSeconds = 0;

  const switchGuard = createTemplateSwitchGuard((seconds) => {
    cooldownSeconds = seconds;
  });

  function selectTemplate(templateId: string) {
    switchGuard.attemptSwitch(selectedTemplateId, templateId, (nextId) => {
      selectedTemplateId = nextId;
    });
  }

  onDestroy(() => {
    switchGuard.destroy();
  });
</script>

<div class="p-4 sm:p-5 rounded-2xl bg-nested border border-light space-y-3">
  <div class="flex items-center justify-between gap-2 flex-wrap">
    <div>
      <h3 class="text-xs sm:text-sm font-bold text-main font-heading">
        Pilihan Template Toko ({templates.length})
      </h3>
      <p class="text-2xs text-secondary mt-0.5 font-sans">
        Menampilkan maksimal 3 template pilihan. Ingin pakai desain lain? Cek Galeri Template.
      </p>
    </div>

    <a
      href={getTemplateGalleryHref(storeId, tenantId)}
      class="inline-flex items-center gap-1 text-2xs font-semibold text-primary hover:underline shrink-0"
    >
      <span>Galeri Template</span>
      <ExternalLink size={11} />
    </a>
  </div>

  {#if cooldownSeconds > 0}
    <div
      role="status"
      class="p-2.5 rounded-xl bg-warning/10 border border-warning/30 text-2xs text-main flex items-center gap-2"
    >
      <Clock size={13} class="text-warning shrink-0" />
      <span>
        Terlalu sering mengganti template. Mohon tunggu
        <strong class="font-bold">{cooldownSeconds} detik</strong> sebelum memilih lagi.
      </span>
    </div>
  {/if}

  <div class="space-y-2.5 max-h-[280px] overflow-y-auto pr-1 scrollbar-thin">
    {#each templates as tpl (tpl.id)}
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        on:click={() => selectTemplate(tpl.id)}
        class="flex items-center gap-3 p-2.5 rounded-xl border transition-all duration-150 {cooldownSeconds > 0 && selectedTemplateId !== tpl.id
          ? 'opacity-60 cursor-not-allowed'
          : 'cursor-pointer'} {selectedTemplateId ===
        tpl.id
          ? 'bg-primary/5 border-primary ring-1 ring-primary/20 shadow-2xs'
          : 'bg-card border-light hover:border-primary/40 hover:bg-nested/40'}"
      >
        <div
          class="w-12 h-12 rounded-lg overflow-hidden bg-nested border border-light shrink-0 relative"
        >
          {#if tpl.thumbnailUrl}
            <img
              src={getOptimizedCloudinaryUrl(tpl.thumbnailUrl, 160)}
              alt={tpl.name}
              class="w-full h-full object-cover"
              loading="lazy"
            />
          {:else}
            <div
              class="w-full h-full flex items-center justify-center text-muted"
            >
              <Layout size={16} />
            </div>
          {/if}
        </div>

        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-1.5 flex-wrap">
            <p class="text-xs font-bold text-main truncate font-heading">
              {tpl.name}
            </p>
            {#if tpl.categoryName}
              <span
                class="text-xs font-semibold px-1.5 py-0.2 rounded bg-nested text-muted border border-light"
              >
                {tpl.categoryName}
              </span>
            {/if}
          </div>
          <p class="text-2xs text-secondary line-clamp-1 mt-0.5 font-sans">
            {tpl.description || "Template toko online responsif dan optimal."}
          </p>
        </div>

        <div class="shrink-0">
          {#if selectedTemplateId === tpl.id}
            <span
              class="w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center shadow-xs"
            >
              <Check size={12} strokeWidth={3} />
            </span>
          {:else}
            <span
              class="w-4 h-4 rounded-full border border-light flex items-center justify-center"
            ></span>
          {/if}
        </div>
      </div>
    {/each}
  </div>
</div>
