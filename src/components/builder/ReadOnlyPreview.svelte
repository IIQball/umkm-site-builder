<script lang="ts">
  import {
    Monitor,
    Tablet,
    Smartphone,
    Clock,
    CheckCircle2,
    XCircle,
    FileEdit,
    Sun,
    Moon,
    ArrowLeft,
  } from 'lucide-svelte';
  import SectionRenderer from './registry/SectionRenderer.svelte';
  import { onMount, setContext } from 'svelte';
  import { PRESET_REGISTRY_CTX, type PresetComponentMap } from './sections/presetLoader';
  import { editorStore } from './stores/editorStore';

  const presetCache: PresetComponentMap = {};
  setContext(PRESET_REGISTRY_CTX, presetCache);
  import type { EditorTemplate } from './stores/editorStore.types';
  import type { TemplateTheme } from '@/schemas';
  import { Badge, Button } from '@/components/ui';
  import { buildCanvasCssVars } from './canvas/canvasCss.helpers';
  import { loadDynamicGoogleFonts } from './canvas/fontLoader.helpers';
  import { mergeStoreCustomization } from '@/lib/templates/mergeCustomization';
  import { clone } from '@/lib/templates/migration';
  import { getStoredTheme, applyTheme } from '@/lib/utils/theme';

  export let template: EditorTemplate;
  export let isOwner: boolean = false;
  export let storeId: string | null = null;
  export let isEmbed: boolean = false;
  export let initialViewMode: 'desktop' | 'tablet' | 'mobile' = 'desktop';

  let viewMode: 'desktop' | 'tablet' | 'mobile' = initialViewMode;
  let isDark = false;
  let baseTemplateConfig = template?.config ? clone(template.config) : null;

  let containerWidth = 0;
  let canvasHeight = 0;

  $: targetWidth = viewMode === 'desktop' ? 1200 : viewMode === 'tablet' ? 768 : 375;
  $: paddingHorizontal = 48;
  $: availableWidth = Math.max(0, containerWidth - paddingHorizontal);
  $: scaleRatio = (availableWidth > 0 && availableWidth < targetWidth)
    ? Number(Math.max(0.1, availableWidth / targetWidth).toFixed(4))
    : 1;

  $: sections = template?.config?.sections || [];
  $: theme = (template?.config?.theme || {}) as TemplateTheme;

  $: canvasCssVars = buildCanvasCssVars(theme, isDark, viewMode);
  $: {
    loadDynamicGoogleFonts(theme?.typography?.headingFont, theme?.typography?.bodyFont);
  }

  $: if (viewMode) {
    editorStore.setViewMode(viewMode);
  }

  onMount(() => {
    if (template) {
      editorStore.init(template);
      editorStore.selectSection(null);
      if (!baseTemplateConfig && template.config) {
        baseTemplateConfig = clone(template.config);
      }
    }
    editorStore.setViewMode(viewMode);
    isDark = getStoredTheme() === 'dark';
    applyTheme(isDark ? 'dark' : 'light');

    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PREVIEW_READY',
          config: template?.config,
        },
        '*'
      );
    }

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'UPDATE_PREVIEW' && event.data.customization) {
        if (!baseTemplateConfig && template?.config) {
          baseTemplateConfig = clone(template.config);
        }
        if (baseTemplateConfig) {
          const merged = mergeStoreCustomization(baseTemplateConfig, event.data.customization, event.data.storeData);
          template = { ...template, config: merged };
          editorStore.init(template);
          editorStore.setViewMode(viewMode);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  });

  const toggleTheme = () => {
    isDark = !isDark;
    const themeName = isDark ? 'dark' : 'light';
    applyTheme(themeName);
    editorStore.setEditorTheme(themeName);
    editorStore.setPreviewTheme(themeName);
  };
</script>

<div class="min-h-screen bg-canvas flex flex-col font-sans text-main transition-colors">
  <!-- Top Admin Status & Navigation Banner -->
  {#if !isEmbed}
    <header class="sticky top-0 z-50 border-b shadow-sm bg-card border-light">
    <!-- Status Specific Color Alert Bar (hanya untuk desainer pemilik template) -->
    {#if isOwner}
      {#if template.status === 'pending'}
        <div class="bg-warning/10 border-b border-warning/20 px-6 py-2.5 flex items-center justify-between text-warning">
          <div class="flex items-center gap-2.5 text-xs font-medium">
            <Clock size={16} class="text-warning animate-pulse flex-shrink-0" />
            <span>
              <strong>Template Sedang Ditinjau Admin:</strong> Template ini telah diajukan dan sedang menunggu proses validasi serta persetujuan dari tim kurasi admin sebelum diterbitkan ke katalog UMKM.
            </span>
          </div>
          <Badge variant="amber" size="sm" dot pulse>
            Menunggu Review
          </Badge>
        </div>
      {:else if template.status === 'approved'}
        <div class="bg-success/10 border-b border-success/20 px-6 py-2.5 flex items-center justify-between text-success">
          <div class="flex items-center gap-2.5 text-xs font-medium">
            <CheckCircle2 size={16} class="text-success flex-shrink-0" />
            <span>
              <strong>Template Disetujui dan Live:</strong> Template ini telah lolos kurasi admin dan dapat dibeli oleh pemilik UMKM di katalog marketplace.
            </span>
          </div>
          <Badge variant="emerald" size="sm" dot>
            Disetujui
          </Badge>
        </div>
      {:else if template.status === 'rejected'}
        <div class="bg-error/10 border-b border-error/20 px-6 py-2.5 flex items-center justify-between text-error">
          <div class="flex items-center gap-2.5 text-xs font-medium">
            <XCircle size={16} class="text-error flex-shrink-0" />
            <span>
              <strong>Pengajuan Ditolak:</strong> {template.rejectionReason || 'Desain atau konfigurasi template memerlukan penyesuaian. Silakan perbaiki di editor dan ajukan kembali.'}
            </span>
          </div>
          <Badge variant="rose" size="sm" dot>
            Ditolak
          </Badge>
        </div>
      {:else}
        <div class="bg-info/10 border-b border-info/20 px-6 py-2.5 flex items-center justify-between text-info">
          <div class="flex items-center gap-2.5 text-xs font-medium">
            <FileEdit size={16} class="text-info flex-shrink-0" />
            <span>
              <strong>Preview Mode (Draft):</strong> Template masih dalam tahap pembuatan dan belum diajukan ke admin.
            </span>
          </div>
          <Badge variant="slate" size="sm" dot>
            Draft
          </Badge>
        </div>
      {/if}
    {/if}

    <!-- Toolbar: Title, Viewport Switcher, Theme Toggle -->
    <div class="px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
      <!-- Left: Template Name & Back Button -->
      <div class="flex items-center gap-3 min-w-0">
        <a
          href="/templates"
          class="inline-flex items-center justify-center p-2 rounded-xl bg-nested hover:bg-nested/80 text-secondary hover:text-main transition-colors cursor-pointer"
          title="Kembali ke Daftar Template"
        >
          <ArrowLeft size={16} />
        </a>
        <div class="min-w-0">
          <h1 class="text-xs sm:text-sm font-bold text-main truncate">{template.name || 'Untitled Template'}</h1>
          <p class="text-xs text-muted truncate">{template.description || 'Preview read-only tampilan website'}</p>
        </div>
      </div>

      <!-- Center: Viewport Switcher -->
      <div class="flex items-center bg-nested p-1 rounded-lg border border-light gap-1">
        <Button
          type="button"
          size="xs"
          variant={viewMode === 'desktop' ? 'secondary' : 'ghost'}
          on:click={() => (viewMode = 'desktop')}
          class="!px-3 !py-1 !h-auto !min-h-0 text-xs font-medium {viewMode === 'desktop' ? 'bg-card text-main font-semibold shadow-sm' : 'text-secondary hover:text-main'}"
          title="Tampilan Desktop (100%)"
        >
          <Monitor size={14} />
          <span class="hidden sm:inline">Desktop</span>
        </Button>

        <Button
          type="button"
          size="xs"
          variant={viewMode === 'tablet' ? 'secondary' : 'ghost'}
          on:click={() => (viewMode = 'tablet')}
          class="!px-3 !py-1 !h-auto !min-h-0 text-xs font-medium {viewMode === 'tablet' ? 'bg-card text-main font-semibold shadow-sm' : 'text-secondary hover:text-main'}"
          title="Tampilan Tablet (768px)"
        >
          <Tablet size={14} />
          <span class="hidden sm:inline">Tablet</span>
        </Button>

        <Button
          type="button"
          size="xs"
          variant={viewMode === 'mobile' ? 'secondary' : 'ghost'}
          on:click={() => (viewMode = 'mobile')}
          class="!px-3 !py-1 !h-auto !min-h-0 text-xs font-medium {viewMode === 'mobile' ? 'bg-card text-main font-semibold shadow-sm' : 'text-secondary hover:text-main'}"
          title="Tampilan Mobile (375px)"
        >
          <Smartphone size={14} />
          <span class="hidden sm:inline">Mobile</span>
        </Button>
      </div>

      <!-- Right: Theme Toggle -->
      <div class="flex items-center gap-2">
        <Button
          type="button"
          size="xs"
          variant="ghost"
          on:click={toggleTheme}
          class="!p-1.5 !h-8 !w-8 !min-h-0 !min-w-0 rounded-lg bg-nested hover:bg-nested/80 text-secondary hover:text-main"
          title="Ganti Tema (Terang / Gelap)"
        >
          {#if isDark}
            <Sun size={14} class="text-warning" />
          {:else}
            <Moon size={14} class="text-secondary" />
          {/if}
        </Button>
      </div>
    </div>
  </header>
  {/if}

  <!-- Read-Only Canvas Area -->
  <main
    bind:clientWidth={containerWidth}
    class="flex-1 overflow-y-auto p-4 sm:p-6 flex justify-center items-start bg-canvas min-w-0"
  >
    <div
      class="canvas-scale-container relative flex-shrink-0 transition-all duration-300 ease-out"
      style="width: {targetWidth * scaleRatio}px; height: {canvasHeight > 0 ? `${canvasHeight * scaleRatio}px` : 'auto'}; min-height: {canvasHeight > 0 ? `${canvasHeight * scaleRatio}px` : '100%'};"
    >
      <div
        bind:clientHeight={canvasHeight}
        data-theme={isDark ? 'dark' : 'light'}
        style="{canvasCssVars}; width: {targetWidth}px; transform: scale({scaleRatio}); transform-origin: top left; position: {scaleRatio < 1 ? 'absolute' : 'relative'}; top: 0; left: 0;"
        class={`storefront-root transition-transform duration-300 ease-out shadow-2xl my-0 flex flex-col box-border overflow-x-hidden ${
          isDark ? 'theme-dark dark bg-canvas text-main' : 'theme-light bg-card text-main'
        } ${
          viewMode === 'desktop'
            ? 'min-h-[800px] border border-light'
            : viewMode === 'tablet'
            ? 'min-h-[800px] border border-light'
            : 'min-h-[667px] border border-light'
        }`}
      >
        {#if sections.length === 0}
          <div class="p-16 text-center text-muted">
            <p class="text-sm">Belum ada section yang dikonfigurasi.</p>
          </div>
        {:else}
          <div class="flex flex-col w-full min-w-0 transition-all">
            {#each sections as section (section.id)}
              <SectionRenderer {section} isActive={false} {storeId} isLiveStorefront={true} />
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </main>
</div>
