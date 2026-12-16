<script lang="ts">
  import { onMount } from 'svelte';
  import { CheckCircle, ArrowRight, ExternalLink, AlertTriangle, FolderPlus, PackagePlus } from 'lucide-svelte';
  import { Button } from '@/components/ui';
  import { getMainDomain, getStoreDirectUrl } from '@/lib/domain';

  export let isEdit: boolean = false;
  export let subdomain: string = '';
  export let storeName: string = '';
  export let address: string = '';
  export let storeId: string = '';
  export let hasProducts: boolean = false;
  export let hasProductCategories: boolean = false;
  export let onResetStep: (() => void) | undefined = undefined;

  let mainDomain = 'localhost:4321';
  onMount(() => {
    mainDomain = getMainDomain();
  });

  $: storeUrl = getStoreDirectUrl(subdomain, mainDomain);
  $: categoriesHref = storeId ? `/dashboard/categories?storeId=${encodeURIComponent(storeId)}` : '/dashboard/categories';
  $: productsHref = storeId ? `/dashboard/products?storeId=${encodeURIComponent(storeId)}` : '/dashboard/products';
</script>

<div class="flex flex-col items-center text-center gap-5 py-8 animate-fade-in">
  <div class="w-16 h-16 rounded-full bg-success/15 text-success flex items-center justify-center mb-1">
    <CheckCircle size={36} />
  </div>

  <div>
    <h2 class="text-heading-md font-bold font-heading text-main leading-tight">
      {isEdit ? 'Pengaturan Toko Berhasil Disimpan!' : 'Toko Anda Berhasil Dibuat!'}
    </h2>
    <p class="text-body-sm text-secondary mt-1 max-w-md mx-auto font-sans">
      {isEdit
        ? 'Informasi profil usaha, alamat fisik, dan preferensi operasional toko Anda telah berhasil diperbarui secara langsung.'
        : 'Profil dan konfigurasi awal toko Anda telah siap. Anda dapat menambahkan produk dan mengedit tampilan visual toko kapan saja.'}
    </p>
  </div>

  <div class="bg-nested p-5 rounded-2xl w-full text-left border border-light space-y-3.5 my-2">
    <div>
      <span class="block text-label-caps text-muted mb-0.5">Alamat Subdomain Toko:</span>
      <div class="flex items-center justify-between gap-3">
        <a
          href={storeUrl}
          target="_blank"
          rel="noopener noreferrer"
          class="font-mono font-bold text-main hover:text-primary text-sm hover:underline inline-flex items-center gap-1.5 transition-colors group truncate"
          title="Buka subdomain toko di tab baru"
        >
          <span class="truncate">{subdomain}.{mainDomain}</span>
          <ExternalLink size={14} class="shrink-0 text-muted group-hover:text-primary transition-colors" />
        </a>
        <Button
          href={storeUrl}
          target="_blank"
          rel="noopener noreferrer"
          variant="ghost"
          size="xs"
          class="bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary border-transparent text-xs font-semibold shrink-0"
          title="Buka subdomain toko di tab baru"
        >
          <span>Buka Toko</span>
          <ExternalLink size={12} />
        </Button>
      </div>
    </div>
    <div class="border-t border-light pt-3">
      <span class="block text-label-caps text-muted mb-0.5">Nama Toko:</span>
      <p class="font-medium text-main text-sm font-sans">{storeName}</p>
    </div>
    <div class="border-t border-light pt-3">
      <span class="block text-label-caps text-muted mb-0.5">Alamat Fisik:</span>
      <p class="text-xs text-secondary leading-relaxed font-sans">{address}</p>
    </div>
  </div>

  {#if !isEdit || !hasProducts}
    <div
      role="alert"
      class="w-full p-4 sm:p-5 rounded-2xl bg-warning/10 border border-warning/30 text-left space-y-3"
    >
      <div class="flex items-start gap-3">
        <AlertTriangle size={18} class="text-warning shrink-0 mt-0.5" />
        <div class="space-y-1">
          <h3 class="text-xs sm:text-sm font-bold text-main font-heading">
            {!hasProductCategories
              ? 'Kategori Produk & Produk Masih Kosong'
              : 'Produk Toko Masih Kosong'}
          </h3>
          <p class="text-xs text-secondary leading-relaxed font-sans">
            {#if !hasProductCategories}
              Tambahkan <strong class="text-main">kategori produk terlebih dahulu</strong>, lalu lanjutkan dengan menambahkan produk agar katalog toko tampil lengkap.
            {:else}
              Toko ini belum memiliki produk. Pastikan <strong class="text-main">kategori produk</strong> sudah lengkap terlebih dahulu, lalu tambahkan produk pertama Anda.
            {/if}
          </p>
        </div>
      </div>

      <div class="flex flex-col sm:flex-row gap-2.5 sm:pl-7">
        <Button
          href={categoriesHref}
          variant={!hasProductCategories ? 'primary' : 'secondary'}
          size="sm"
          class="font-bold font-sans flex items-center justify-center gap-1.5"
        >
          <FolderPlus size={15} />
          <span>1. Tambah Kategori Produk</span>
          <ArrowRight size={14} />
        </Button>
        <Button
          href={productsHref}
          variant={!hasProductCategories ? 'secondary' : 'primary'}
          size="sm"
          class="font-bold font-sans flex items-center justify-center gap-1.5"
        >
          <PackagePlus size={15} />
          <span>2. Tambah Produk</span>
          <ArrowRight size={14} />
        </Button>
      </div>
    </div>
  {/if}

  <div class="w-full pt-2 flex flex-col sm:flex-row gap-3">
    {#if isEdit}
      <Button
        variant="secondary"
        size="lg"
        fullWidth
        class="font-bold font-sans flex items-center justify-center gap-2"
        on:click={() => { if (onResetStep) onResetStep(); }}
      >
        <span>Edit Kembali</span>
      </Button>
      <Button
        href={storeUrl}
        target="_blank"
        rel="noopener noreferrer"
        variant="primary"
        size="lg"
        fullWidth
        class="font-bold font-sans flex items-center justify-center gap-2"
      >
        <span>Lihat Toko Online</span>
        <ExternalLink size={18} />
      </Button>
    {:else}
      <Button
        href={storeUrl}
        target="_blank"
        rel="noopener noreferrer"
        variant="secondary"
        size="lg"
        fullWidth
        class="font-bold font-sans flex items-center justify-center gap-2"
      >
        <span>Lihat Toko Online</span>
        <ExternalLink size={18} />
      </Button>
      <Button
        variant="primary"
        size="lg"
        fullWidth
        class="font-bold font-sans flex items-center justify-center gap-2"
        on:click={() => { window.location.href = '/dashboard'; }}
      >
        <span>Ke Dashboard Utama</span>
        <ArrowRight size={18} />
      </Button>
    {/if}
  </div>
</div>
