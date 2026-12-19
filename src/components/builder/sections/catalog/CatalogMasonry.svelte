<script lang="ts">
  import { formatIDR } from '@/lib/currency';
  import type { ProductItem } from '@/types';
  import { ShoppingBag, ShoppingCart } from 'lucide-svelte';
  import { canvasStore } from '../../stores/editorStore';
  import { resolveProductNodeStyle } from './productCatalog.helpers';

  export let sectionId: string = '';
  export let products: ProductItem[] = [];
  export let buyButtonText: string = 'Beli';
  export let cartButtonText: string = 'Keranjang';
  export let nodeStyles: Record<string, Record<string, string>> = {};
  export let onAddToCart: (product: ProductItem, selections: Record<string, string>) => void = () => {};
  export let onBuyNow: (product: ProductItem, selections: Record<string, string>) => void = () => {};

  const aspectRatios = ['aspect-[4/3]', 'aspect-[3/4]', 'aspect-square', 'aspect-[3/2]'];

  function selectCard(e: Event, idx: number, prod: ProductItem) {
    e.stopPropagation();
    if (sectionId) {
      canvasStore.selectNode(sectionId, prod.id || `product_item_${idx}`);
    }
  }

  function selectImage(e: Event, idx: number) {
    e.stopPropagation();
    if (sectionId) {
      canvasStore.selectNode(sectionId, `product_image_${idx}`);
    }
  }
</script>

<div class="cq-masonry-view text-left">
  {#each products as product, index (product.id || product.name + index)}
    {@const isCardActive = $canvasStore.selectedNodeId === (product.id || `product_item_${index}`)}
    {@const isImgActive = $canvasStore.selectedNodeId === `product_image_${index}`}
    {@const aspectClass = aspectRatios[index % aspectRatios.length]}
    {@const pStyle = resolveProductNodeStyle(product, index, nodeStyles)}
    {@const currentPrice = Number(product.price ?? 0)}
    {@const originalPrice = Number(product.originalPrice) || (product.showOriginalPrice === true && currentPrice > 0 ? Math.round(currentPrice * 1.3) : 0)}
    {@const hasDiscount = (product.showOriginalPrice === true || (product.showOriginalPrice !== false && !!product.originalPrice && Number(product.originalPrice) > currentPrice)) && originalPrice > currentPrice}

    <div
      data-node={product.id || `product_item_${index}`}
      data-node-id={product.id || `product_item_${index}`}
      role="button"
      tabindex="0"
      on:click={(e) => selectCard(e, index, product)}
      on:keydown={(e) => { if (e.key === 'Enter') selectCard(e, index, product); }}
      style={pStyle.marginStyle}
      class={`bg-card p-3 rounded-2xl border border-light/80 shadow-xs transition-all duration-200 cursor-pointer flex flex-col justify-between ${
        isCardActive
          ? 'ring-2 ring-primary ring-offset-2 dark:ring-offset-base-100 shadow-md'
          : 'hover:shadow-md hover:border-light'
      }`}
    >
      <div>
        <div
          data-node={`product_image_${index}`}
          data-node-id={`product_image_${index}`}
          role="button"
          tabindex="0"
          on:click={(e) => selectImage(e, index)}
          on:keydown={(e) => { if (e.key === 'Enter') selectImage(e, index); }}
          class={`rounded-xl overflow-hidden bg-nested w-full ${aspectClass} mb-2 relative group/img cursor-pointer ${
            isImgActive ? 'ring-2 ring-primary' : ''
          }`}
        >
          {#if product.imageUrl}
            <img
              src={product.imageUrl}
              alt={product.name}
              class="w-full h-full object-cover transition-transform duration-300 group-hover/img:scale-105"
              loading="lazy"
            />
          {:else}
            <div class="w-full h-full flex items-center justify-center text-secondary/60">
              <ShoppingBag size={24} />
            </div>
          {/if}

          {#if product.badge}
            <span
              class="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shadow-xs"
              style="background-color: var(--theme-secondary, var(--color-secondary)); color: var(--catalog-badge-text-color, var(--theme-secondary-text, #0f172a)) !important; font-size: var(--theme-text-caption, var(--text-caption-size, 10px)); font-weight: var(--theme-text-caption-weight, var(--text-caption-weight, 700));"
            >
              {product.badge}
            </span>
          {/if}
        </div>

        <h3 class="font-heading font-bold text-xs text-main line-clamp-2" style={pStyle.color ? `color: ${pStyle.color};` : ''}>
          {product.name}
        </h3>
        {#if product.description}
          <p class="text-[11px] text-secondary line-clamp-2 mt-1">
            {product.description}
          </p>
        {/if}
      </div>

      <div class="mt-3 pt-2 border-t border-light/60 flex items-center justify-between">
        <div class="flex items-baseline gap-1.5 flex-wrap">
          <p class="text-[var(--theme-primary,var(--color-primary))] font-heading font-black text-xs">
            {formatIDR(product.price)}
          </p>
          {#if hasDiscount}
            <span class="text-[10px] text-secondary/60 line-through font-mono">
              {formatIDR(originalPrice)}
            </span>
          {/if}
        </div>
        <div class="flex gap-1.5">
          <button
            type="button"
            on:click|stopPropagation={() => onAddToCart(product, {})}
            class="h-7 px-2.5 rounded-lg border border-[var(--theme-btn-secondary-border,color-mix(in_srgb,var(--theme-secondary,var(--color-secondary))_25%,var(--color-border)))] bg-[var(--color-card-base)] hover:bg-[color-mix(in_srgb,var(--theme-secondary,var(--color-secondary))_8%,transparent)] active:scale-[0.98] text-[var(--color-text-main)] text-[11px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer"
          >
            <ShoppingCart size={12} class="text-[var(--theme-secondary,var(--color-secondary))]" />
            <span>{cartButtonText || 'Keranjang'}</span>
          </button>
          <button
            type="button"
            on:click|stopPropagation={() => onBuyNow(product, {})}
            class="h-7 px-3 rounded-lg active:scale-[0.98] text-[var(--theme-btn-primary-text,var(--color-card-base,#ffffff))] text-[11px] font-bold transition-all cursor-pointer shadow-xs hover:opacity-90 flex items-center justify-center"
            style="border-radius: var(--theme-btn-radius, var(--btn-radius, 8px)); background-color: var(--theme-btn-primary-bg, var(--btn-primary-bg, var(--theme-primary, var(--color-primary)))); color: var(--theme-btn-primary-text, var(--btn-primary-text, var(--color-card-base, #ffffff))); font-family: var(--theme-font-heading, var(--font-heading, inherit));"
          >
            {buyButtonText || 'Beli'}
          </button>
        </div>
      </div>
    </div>
  {/each}
</div>
