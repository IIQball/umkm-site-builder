<script lang="ts">
  import { fade, scale } from 'svelte/transition';
  import { X, Plus, Minus, ShoppingCart, ChevronDown, ChevronUp } from 'lucide-svelte';
  import type { ProductItem } from '@/types';
  import { formatIDR } from '@/lib/currency';
  import { Badge } from '@/components/ui';
  import ProductImageGallery from './ProductImageGallery.svelte';

  export let isOpen: boolean = false;
  export let product: ProductItem | null = null;
  export let mode: 'cart' | 'buy' = 'cart';
  export let onClose: () => void = () => {};
  export let onAddToCart: (
    product: ProductItem,
    selections: Record<string, { name: string; priceAdjustment?: number }>,
    qty: number,
    finalUnitPrice: number
  ) => void = () => {};
  export let onBuyNow: (
    product: ProductItem,
    selections: Record<string, { name: string; priceAdjustment?: number }>,
    qty: number,
    finalUnitPrice: number
  ) => void = () => {};

  let qty = 1;
  let selectedVariants: Record<string, { name: string; priceAdjustment?: number }> = {};
  let isDescriptionExpanded = false;

  $: basePrice = Number(product?.basePrice ?? product?.price ?? 0);
  $: hasLongDesc = Boolean(
    product?.description && (product.description.length > 65 || product.description.includes('\n'))
  );

  $: normalizedVariants = Array.isArray(product?.variants)
    ? product.variants.map((group: any, idx: number) => {
        const rawOpts = Array.isArray(group?.options) ? group.options : [];
        const hasBase = rawOpts.some((o: any) => (Number(o?.priceAdjustment) || 0) <= 0);
        const options = (!hasBase && rawOpts.length > 0)
          ? [{ name: 'Normal (Standar)', priceAdjustment: 0, isAvailable: true }, ...rawOpts]
          : rawOpts;
        return {
          id: group?.id || `group_${idx}`,
          groupName: group?.groupName || group?.name || `Varian ${idx + 1}`,
          options,
        };
      })
    : [];

  // Reset & initialize defaults when product opens
  $: if (isOpen && product) {
    qty = 1;
    isDescriptionExpanded = false;
    const initial: Record<string, { name: string; priceAdjustment?: number }> = {};
    normalizedVariants.forEach((group) => {
      const avail = group.options.find((o: any) => o.isAvailable !== false);
      if (avail) {
        initial[group.groupName] = avail;
      } else if (group.options[0]) {
        initial[group.groupName] = group.options[0];
      }
    });
    selectedVariants = initial;
  }

  const handleSelectOption = (groupName: string, option: { name: string; priceAdjustment?: number }) => {
    selectedVariants[groupName] = option;
    selectedVariants = { ...selectedVariants };
  };

  const adjustQty = (delta: number) => {
    const next = qty + delta;
    if (next >= 1 && next <= 99) qty = next;
  };

  $: variantAdjustment = Object.values(selectedVariants).reduce((sum, opt) => sum + (Number(opt?.priceAdjustment) || 0), 0);
  $: unitPrice = basePrice + variantAdjustment;
  $: totalPrice = unitPrice * qty;
  $: galleryImages = (() => {
    const rawList = Array.isArray(product?.imageUrls) && product.imageUrls.length > 0
      ? product.imageUrls
      : [product?.image, product?.imageUrl];
    return Array.from(
      new Set(rawList.filter((url): url is string => typeof url === 'string' && url.trim().length > 0))
    );
  })();
  $: categoryName = product?.categoryName || product?.category?.name || null;

  const handleConfirmAddToCart = () => { if (product) { onAddToCart(product, selectedVariants, qty, unitPrice); onClose(); } };
  const handleConfirmBuyNow = () => { if (product) { onBuyNow(product, selectedVariants, qty, unitPrice); onClose(); } };
  const handleKeydown = (e: KeyboardEvent) => { if (e.key === 'Escape' && isOpen) onClose(); };
</script>

<svelte:window on:keydown={handleKeydown} />

{#if isOpen && product}
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Pilih Varian Produk"
    tabindex="-1"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs"
    transition:fade={{ duration: 180 }}
  >
    <button
      type="button"
      class="fixed inset-0 w-full h-full cursor-default bg-transparent border-none p-0 -z-10"
      on:click={onClose}
      aria-label="Tutup modal"
      tabindex="-1"
    ></button>
    <div
      class="relative w-full max-w-md md:max-w-3xl bg-card rounded-2xl shadow-2xl border border-light overflow-y-auto max-h-[90vh]"
      transition:scale={{ start: 0.95, duration: 200 }}
    >
      <!-- Header -->
      <div class="flex items-center justify-between px-5 py-4 border-b border-light bg-card">
        <h3 class="text-base font-bold text-main">
          {mode === 'buy' ? 'Beli Sekarang' : 'Tambah ke Keranjang'}
        </h3>
        <button
          type="button"
          on:click={onClose}
          class="p-1.5 rounded-full text-muted hover:text-main hover:bg-nested transition-colors"
          aria-label="Tutup"
        >
          <X size={20} />
        </button>
      </div>

      <!-- Content -->
      <div class="p-4 sm:p-5 text-left bg-card">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 items-start">
          <!-- Left: Strict Product Image Gallery -->
          <div class="w-full min-w-0">
            <ProductImageGallery images={galleryImages} alt={product.name} />
          </div>

          <!-- Right: Product Info, Variants & Qty -->
          <div class="space-y-4 min-w-0">
            <div class="bg-nested p-3.5 rounded-xl border border-light">
              <div class="flex-1 min-w-0">
            {#if categoryName}
              <div class="mb-1">
                <Badge variant="slate" size="sm" dot={false} uppercase>
                  {categoryName}
                </Badge>
              </div>
            {/if}
            <h4 class="font-bold text-base-content text-sm line-clamp-1">
              {product.name}
            </h4>
            {#if product.description}
              <div
                class="text-xs text-base-content/70 mt-0.5 leading-relaxed break-words {isDescriptionExpanded
                  ? 'max-h-32 overflow-y-auto pr-1 whitespace-pre-line'
                  : 'line-clamp-2'}"
              >
                {product.description}
              </div>
              {#if hasLongDesc}
                <button
                  type="button"
                  on:click={() => (isDescriptionExpanded = !isDescriptionExpanded)}
                  aria-expanded={isDescriptionExpanded}
                  aria-label={isDescriptionExpanded ? 'Sembunyikan deskripsi lengkap' : 'Lihat deskripsi lengkap'}
                  class="inline-flex items-center gap-0.5 text-xs-dense font-semibold text-[var(--theme-primary,#2563eb)] hover:underline mt-0.5 focus:outline-none"
                >
                  <span>{isDescriptionExpanded ? 'Sembunyikan' : 'Selanjutnya'}</span>
                  {#if isDescriptionExpanded}
                    <ChevronUp size={12} />
                  {:else}
                    <ChevronDown size={12} />
                  {/if}
                </button>
              {/if}
            {/if}
            <p class="text-sm font-extrabold font-mono text-[var(--theme-primary,#2563eb)] mt-1.5">
              {formatIDR(unitPrice)}
            </p>
          </div>
        </div>

        <!-- Variant Groups -->
        {#if normalizedVariants.length > 0}
          <div class="space-y-4 pt-1">
            {#each normalizedVariants as group}
              {#if group.options.length > 0}
                <div>
                  <span class="block text-xs font-bold uppercase tracking-wider text-base-content mb-2">
                    {group.groupName}
                  </span>
                  <div class="flex flex-wrap gap-2">
                    {#each group.options as opt}
                      {@const isSelected = selectedVariants[group.groupName]?.name === opt.name}
                      <button
                        type="button"
                        disabled={opt.isAvailable === false}
                        on:click={() => handleSelectOption(group.groupName, opt)}
                        class="px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-all {
                          isSelected
                            ? 'bg-[var(--theme-primary,#2563eb)] border-[var(--theme-primary,#2563eb)] text-white shadow-sm ring-2 ring-[var(--theme-primary,#2563eb)]/20'
                            : 'bg-card border-light text-main hover:border-primary/50'
                        } disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {opt.name}
                        {#if opt.priceAdjustment}
                          <span class="text-xs-dense ml-1 opacity-90">(+{formatIDR(opt.priceAdjustment)})</span>
                        {/if}
                      </button>
                    {/each}
                  </div>
                </div>
              {/if}
            {/each}
          </div>
        {/if}

        <!-- Quantity Selector -->
        <div class="flex items-center justify-between pt-2 border-t border-light">
          <div>
            <span class="text-xs font-bold uppercase tracking-wider text-main block">
              Jumlah
            </span>
            <span class="text-xs-dense text-muted">Atur kuantitas pesanan</span>
          </div>

          <div class="flex items-center border border-light rounded-xl bg-nested overflow-hidden">
            <button
              type="button"
              on:click={() => adjustQty(-1)}
              class="w-9 h-9 flex items-center justify-center text-muted hover:text-main hover:bg-base-200 transition-colors"
              aria-label="Kurang kuantitas"
            >
              <Minus size={14} />
            </button>
            <span class="w-10 text-center font-bold font-mono text-sm text-main">
              {qty}
            </span>
            <button
              type="button"
              on:click={() => adjustQty(1)}
              class="w-9 h-9 flex items-center justify-center text-muted hover:text-main hover:bg-base-200 transition-colors"
              aria-label="Tambah kuantitas"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
          </div>
        </div>
      </div>

      <!-- Footer & Action Buttons -->
      <div class="p-4 sm:p-5 border-t border-light bg-nested space-y-3">
        <div class="flex items-center justify-between text-sm">
          <span class="text-muted font-medium">Total Pembayaran</span>
          <span class="text-lg font-black font-mono text-[var(--theme-primary,#2563eb)]">
            {formatIDR(totalPrice)}
          </span>
        </div>

        {#if mode === 'buy'}
          <button
            type="button"
            on:click={handleConfirmBuyNow}
            class="w-full py-3.5 px-4 hover:opacity-90 active:scale-[0.98] text-sm font-heading font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            style="border-radius: var(--theme-btn-radius, var(--btn-radius, 0.75rem)); background-color: var(--theme-btn-primary-bg, var(--theme-primary, var(--color-primary))); color: var(--theme-btn-primary-text, var(--color-card-base, #ffffff));"
          >
            <span>Beli Sekarang</span>
          </button>
        {:else}
          <button
            type="button"
            on:click={handleConfirmAddToCart}
            class="w-full py-3.5 px-4 hover:opacity-90 active:scale-[0.98] text-sm font-heading font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            style="border-radius: var(--theme-btn-radius, var(--btn-radius, 0.75rem)); background-color: var(--theme-secondary, var(--color-secondary)); color: var(--theme-secondary-text, var(--color-card-base, #ffffff));"
          >
            <ShoppingCart size={18} />
            <span>+ Keranjang</span>
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}
