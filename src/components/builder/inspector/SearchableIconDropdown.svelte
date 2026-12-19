<script lang="ts">
  import { Search, ChevronDown, Check } from 'lucide-svelte';
  import { Button } from '@/components/ui';
  import { resolveFeatureIcon } from '../sections/features/featureIcons';

  export let value: string = '';
  export let selectedIcon: string = '';
  export let options: Array<{ value: string; label: string }> = [];
  export let onSelect: (val: string) => void = () => {};
  export let label: string = 'Pilih Ikon';

  let isOpen = false;
  let openUpward = false;
  let triggerWrapperEl: HTMLDivElement | null = null;
  let searchQuery = '';

  function toggleDropdown() {
    if (!isOpen && triggerWrapperEl && typeof window !== 'undefined') {
      const rect = triggerWrapperEl.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      openUpward = spaceBelow < 270 && rect.top > 270;
    }
    isOpen = !isOpen;
  }

  $: effectiveValue = selectedIcon || value;
  $: selectedOpt = options.find((o) => o.value === effectiveValue) || options[0];
  $: iconPreview = selectedOpt ? selectedOpt.value : effectiveValue;

  $: filteredOptions = searchQuery.trim()
    ? options.filter(
        (o) =>
          o.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          o.value.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : options;

  function handleSelect(val: string) {
    onSelect(val);
    isOpen = false;
    searchQuery = '';
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      isOpen = false;
      searchQuery = '';
    }
  }
</script>

<svelte:window on:keydown={handleKeydown} />

<div bind:this={triggerWrapperEl} class={`relative w-full ${isOpen ? 'z-[70]' : ''}`}>
  {#if label}
    <span class="block font-medium text-[11px] text-base-content/70 mb-1">{label}</span>
  {/if}

  <!-- Trigger Button with Icon Preview -->
  <Button
    type="button"
    variant="outline"
    size="sm"
    on:click={toggleDropdown}
    class="!w-full !flex !items-center !justify-between !px-2.5 !py-2 !h-auto !min-h-0 rounded-lg border-light bg-card text-main text-xs hover:border-primary/50 font-normal"
  >
    <div class="flex items-center gap-2 min-w-0">
      <div class="w-5 h-5 rounded flex items-center justify-center bg-primary/10 text-primary flex-shrink-0">
        <svelte:component this={resolveFeatureIcon(iconPreview)} size={13} />
      </div>
      <span class="truncate font-medium text-main">{selectedOpt?.label || value || 'Pilih ikon...'}</span>
    </div>
    <ChevronDown size={14} class={`text-secondary shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
  </Button>

  {#if isOpen}
    <!-- Backdrop to close -->
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
    <div class="fixed inset-0 z-[60] bg-transparent" on:click={() => (isOpen = false)}></div>

    <!-- Dropdown Panel with Search (Auto-flips upward when near bottom edge) -->
    <div
      class={`absolute left-0 z-[70] w-full min-w-[240px] p-2 rounded-xl bg-card border border-light shadow-2xl space-y-1.5 animate-fade-in-up ${
        openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
      }`}
      style="background-color: var(--color-card-base, #ffffff); opacity: 1;"
    >
      <!-- Search Input for >5 options -->
      <div class="relative flex items-center">
        <Search size={13} class="absolute left-2.5 text-muted pointer-events-none" />
        <input
          type="text"
          bind:value={searchQuery}
          placeholder="Cari ikon..."
          class="w-full rounded-lg bg-nested border border-light text-main placeholder:text-muted pl-8 pr-2.5 py-1.5 text-xs focus:outline-none focus:border-primary"
          style="background-color: var(--color-nested-base, #f1f5f9);"
        />
      </div>

      <!-- Icon Options List -->
      <div class="max-h-52 overflow-y-auto space-y-0.5 pr-0.5 scrollbar-thin">
        {#if filteredOptions.length === 0}
          <div class="text-xs text-center py-3 text-muted">
            Tidak ada ikon yang cocok
          </div>
        {:else}
          {#each filteredOptions as opt}
            {@const isSelected = opt.value === effectiveValue}
            <Button
              type="button"
              variant={isSelected ? 'primary' : 'ghost'}
              size="xs"
              on:click={() => handleSelect(opt.value)}
              class={`!w-full !flex !items-center !justify-between !px-2.5 !py-2 !h-auto !min-h-0 rounded-lg text-xs text-left ${
                isSelected
                  ? 'font-semibold'
                  : 'text-main hover:bg-nested'
              }`}
            >
              <div class="flex items-center gap-2 min-w-0">
                <div class={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-white/20 text-white' : 'bg-nested text-primary'}`}>
                  <svelte:component this={resolveFeatureIcon(opt.value)} size={13} />
                </div>
                <span class="truncate">{opt.label}</span>
              </div>
              {#if isSelected}
                <Check size={13} class="flex-shrink-0 ml-1" />
              {/if}
            </Button>
          {/each}
        {/if}
      </div>
    </div>
  {/if}
</div>
