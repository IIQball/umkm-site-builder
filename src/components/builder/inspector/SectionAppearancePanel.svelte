<script lang="ts">
  import { PaintBucket } from 'lucide-svelte';
  import type { TemplateSection } from '@/schemas';

  export let section: TemplateSection;
  export let onStyleChange: (key: string, value: string) => void;

  const bgTokenOptions = [
    { value: 'transparent', label: 'Transparan' },
    { value: 'var(--theme-bg, #ffffff)', label: 'Background Kanvas (Canvas)' },
    { value: 'var(--theme-surface, #f8fafc)', label: 'Surface / Card Background' },
    { value: 'var(--theme-primary, #2563eb)', label: 'Primary Brand (Warna Utama)' },
    { value: 'var(--theme-secondary, #2563eb)', label: 'Secondary / Accent' },
  ];
  $: currentBg = section.styles?.backgroundColor || 'transparent';
  $: currentBgStr = String(currentBg || '');
  $: isCustomBg = !bgTokenOptions.some((b) => b.value === currentBgStr) && currentBgStr !== 'transparent';
  $: hexPickerBg = /^#[0-9a-fA-F]{6}$/.test(currentBgStr) ? currentBgStr : '#ffffff';
</script>

<div class="space-y-4">
  <!-- Token or Manual Background Color -->
  <div class="space-y-3">
    <div class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-base-content/70 border-b border-base-200 pb-1.5">
      <PaintBucket size={13} class="text-primary" />
      <span>Warna Background (Token / Manual)</span>
    </div>

    <div class="space-y-2">
      <label for="style-bg-token" class="block font-semibold text-xs text-base-content/80">
        Background Section
      </label>
      <div class="flex items-center gap-2">
        <input
          type="color"
          value={hexPickerBg}
          on:input={(e) => onStyleChange('backgroundColor', e.currentTarget.value)}
          title="Pilih warna background manual"
          class="w-9 h-9 rounded-lg border border-base-300 bg-transparent cursor-pointer shrink-0"
        />
        <select
          id="style-bg-token"
          value={isCustomBg ? '__custom__' : currentBg}
          on:change={(e) => {
            if (e.currentTarget.value !== '__custom__') onStyleChange('backgroundColor', e.currentTarget.value);
          }}
          class="flex-1 px-2.5 py-2 bg-base-200/50 border border-base-300 rounded-lg text-xs text-base-content focus:outline-none focus:border-primary"
        >
          {#each bgTokenOptions as bg}
            <option value={bg.value}>{bg.label}</option>
          {/each}
          {#if isCustomBg}
            <option value="__custom__">Kustom ({currentBg})</option>
          {/if}
        </select>
      </div>
      {#if isCustomBg}
        <input
          type="text"
          value={currentBg}
          on:input={(e) => onStyleChange('backgroundColor', e.currentTarget.value)}
          placeholder="#ffffff"
          class="w-full px-2.5 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs font-mono text-base-content focus:outline-none focus:border-primary"
        />
      {/if}
    </div>
  </div>
</div>

