<script lang="ts">
  import { ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-svelte';

  export let images: string[] = [];
  export let alt: string = 'Produk';

  let activeIndex = 0;

  $: safeImages = Array.from(
    new Set(images.filter((url) => typeof url === 'string' && url.trim().length > 0))
  );
  $: if (activeIndex >= safeImages.length) activeIndex = 0;
  $: hasMultiple = safeImages.length > 1;
  $: currentImage = safeImages[activeIndex] || '';
  $: otherImages = safeImages
    .map((url, idx) => ({ url, idx }))
    .filter((item) => item.idx !== activeIndex);

  function prev() {
    if (activeIndex > 0) activeIndex -= 1;
  }

  function next() {
    if (activeIndex < safeImages.length - 1) activeIndex += 1;
  }
</script>

<div class="space-y-2.5">
  <div class="relative w-full h-[220px] sm:h-[260px] md:h-auto md:aspect-square rounded-xl overflow-hidden bg-nested border border-light">
    {#if currentImage}
      <img
        src={currentImage}
        alt={`${alt} - Gambar ${activeIndex + 1}`}
        class="w-full h-full object-cover"
      />
    {:else}
      <div class="w-full h-full flex items-center justify-center text-muted">
        <ShoppingBag size={32} />
      </div>
    {/if}

    {#if hasMultiple && activeIndex > 0}
      <button
        type="button"
        on:click|stopPropagation={prev}
        aria-label="Gambar sebelumnya"
        class="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-card border border-light text-main shadow-md flex items-center justify-center transition-colors cursor-pointer hover:bg-nested"
        style="background-color: var(--color-card-base, #ffffff);"
      >
        <ChevronLeft size={16} />
      </button>
    {/if}

    {#if hasMultiple && activeIndex < safeImages.length - 1}
      <button
        type="button"
        on:click|stopPropagation={next}
        aria-label="Gambar berikutnya"
        class="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-card border border-light text-main shadow-md flex items-center justify-center transition-colors cursor-pointer hover:bg-nested"
        style="background-color: var(--color-card-base, #ffffff);"
      >
        <ChevronRight size={16} />
      </button>
    {/if}

    {#if hasMultiple}
      <span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-2xs font-mono font-semibold">
        {activeIndex + 1}/{safeImages.length}
      </span>
    {/if}
  </div>

  {#if hasMultiple}
    <div class="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-thin">
      {#each otherImages as item (item.url + item.idx)}
        <button
          type="button"
          on:click|stopPropagation={() => (activeIndex = item.idx)}
          aria-label={`Lihat gambar ${item.idx + 1}`}
          class="w-14 h-14 rounded-lg overflow-hidden shrink-0 border border-light hover:border-primary opacity-85 hover:opacity-100 transition-all cursor-pointer"
        >
          <img
            src={item.url}
            alt={`${alt} thumbnail ${item.idx + 1}`}
            class="w-full h-full object-cover"
            loading="lazy"
          />
        </button>
      {/each}
    </div>
  {/if}
</div>
