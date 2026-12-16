<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import { Badge, Button } from '@/components/ui';
  import { getStoreDirectUrl } from '@/lib/domain';
  import type { AssistedStoreItem } from '@/types/admin';

  export let rowNumber: number = 1;
  export let store: AssistedStoreItem;
  export let mainDomain: string = 'localhost:4321';
  export let copiedId: string | null = null;
  export let onCopyId: (id: string) => void;
  export let formatDate: (d: Date | string) => string;
  export let onSuspend: ((store: AssistedStoreItem) => void) | undefined = undefined;
  export let onUnsuspend: ((store: AssistedStoreItem) => void) | undefined = undefined;
  export let onGrantLogin: ((store: AssistedStoreItem) => void) | undefined = undefined;

  let isManageMenuOpen = false;
  let triggerWrapperEl: HTMLDivElement | undefined;
  let menuEl: HTMLDivElement | undefined;
  let menuCoords = { top: 0, right: 0 };

  $: canGrantOrVerifyEmail = Boolean(!store.tenantEmail || !store.tenantEmailVerified);
  $: grantLoginLabel = store.tenantEmail ? 'Kirim Ulang Akses' : 'Beri Akses Login';

  const isStoreActive = (status: string | null | undefined) =>
    status === 'published' || status === 'active';

  $: manageStoreOptions = store.id
    ? [
        { label: 'Ubah Info Toko', href: `/onboarding?storeId=${store.id}` },
        { label: 'Tambah Kategori', href: `/dashboard/categories?storeId=${store.id}` },
        { label: 'Tambah Produk', href: `/dashboard/products?storeId=${store.id}` },
        { label: 'Galeri Template', href: `/dashboard/templates?storeId=${store.id}` },
        { label: 'Beli Template', href: `/templates?tenantId=${store.userId}` },
      ]
    : [];

  function closeManageMenu() {
    isManageMenuOpen = false;
  }

  async function toggleManageMenu() {
    if (isManageMenuOpen) {
      closeManageMenu();
      return;
    }
    if (!triggerWrapperEl) return;

    const rect = triggerWrapperEl.getBoundingClientRect();
    const estimatedMenuHeight = 228;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedMenuHeight && rect.top > estimatedMenuHeight;

    menuCoords = {
      top: openUpward ? Math.max(8, rect.top - estimatedMenuHeight - 6) : rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
    };
    isManageMenuOpen = true;
    await tick();

    if (openUpward && menuEl) {
      menuCoords = {
        ...menuCoords,
        top: Math.max(8, rect.top - menuEl.offsetHeight - 6),
      };
    }
  }

  function handleWindowClick(event: MouseEvent) {
    if (!isManageMenuOpen) return;
    const target = event.target as Node | null;
    if (target && (triggerWrapperEl?.contains(target) || menuEl?.contains(target))) return;
    closeManageMenu();
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (isManageMenuOpen && event.key === 'Escape') {
      closeManageMenu();
    }
  }

  onDestroy(() => {
    isManageMenuOpen = false;
  });

  $: badge = !store.id
    ? { label: 'Belum Setup', variant: 'warning' as const, dot: true, pulse: false }
    : isStoreActive(store.status)
    ? { label: 'Publik / Aktif', variant: 'success' as const, dot: true, pulse: false }
    : store.status === 'suspended'
    ? { label: 'Ditangguhkan', variant: 'error' as const, dot: true, pulse: false }
    : { label: 'Draf Toko', variant: 'info' as const, dot: true, pulse: false };
</script>

<svelte:window
  on:click={handleWindowClick}
  on:keydown={handleWindowKeydown}
  on:scroll={closeManageMenu}
  on:resize={closeManageMenu}
/>

<tr class="transition-colors group hover:bg-nested/40">
  <!-- Sequence Number (#) -->
  <td class="px-3 py-4 text-center font-mono text-2xs text-secondary font-bold">
    {rowNumber}
  </td>
  <!-- Store & Merchant Info -->
  <td class="px-6 py-4">
    <div class="flex items-center gap-3.5">
      <div class="w-10 h-10 rounded-xl bg-nested border border-light flex items-center justify-center flex-shrink-0 shadow-2xs">
        <span class="material-symbols-outlined text-lg {store.id ? 'text-primary' : 'text-muted'}">storefront</span>
      </div>

      <div class="min-w-0 max-w-[280px]">
        <div class="flex items-center gap-2">
          <span class="font-bold text-xs text-main truncate block leading-tight font-heading">
            {store.name || 'Belum Membuat Toko'}
          </span>
          <button
            type="button"
            on:click={() => onCopyId(store.userId)}
            class="text-xs text-muted hover:text-primary transition-colors inline-flex items-center gap-0.5 cursor-pointer font-mono bg-nested/80 px-1.5 py-0.5 rounded-md border border-light active:scale-95 flex-shrink-0"
            title="Salin ID Merchant"
          >
            <span>#{store.userId.slice(0, 6)}</span>
            <span class="material-symbols-outlined text-[10px]">
              {copiedId === store.userId ? 'check' : 'content_copy'}
            </span>
          </button>
        </div>
        <div class="flex items-center gap-1.5 mt-0.5 flex-wrap">
          <span class="text-2xs text-secondary font-medium truncate max-w-[120px] font-sans">
            {store.tenantName || store.owner?.name || 'Tanpa Nama'}
          </span>
          <span class="text-xs text-muted">•</span>
          <span class="text-2xs text-muted font-mono truncate max-w-[140px]">
            {store.tenantEmail || store.tenantPhone || store.owner?.email || store.owner?.phone || '-'}
          </span>
          {#if !store.tenantEmail}
            <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-nested border border-light text-secondary">
              Tanpa Email
            </span>
          {:else if !store.tenantEmailVerified}
            <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-warning/10 border border-warning/20 text-warning">
              Menunggu Verifikasi
            </span>
          {/if}
        </div>
      </div>
    </div>
  </td>

  <!-- Subdomain / URL -->
  <td class="px-4 py-4 whitespace-nowrap">
    {#if store.subdomain}
      <a
        href={getStoreDirectUrl(store.subdomain)}
        target="_blank"
        rel="noreferrer"
        class="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-secondary hover:text-primary bg-nested/80 hover:bg-card px-2.5 py-1 rounded-xl border border-light transition-all shadow-2xs"
      >
        <span>{store.subdomain}.{mainDomain}</span>
        <span class="material-symbols-outlined text-xs">open_in_new</span>
      </a>
    {:else}
      <span class="text-xs font-mono text-muted bg-nested/50 px-2 py-0.5 rounded-md border border-light/60">
        Belum Ada Subdomain
      </span>
    {/if}
  </td>

  <!-- Status Badge -->
  <td class="px-4 py-4 whitespace-nowrap">
    <Badge variant={badge.variant} dot={badge.dot} pulse={badge.pulse} size="sm">
      {badge.label}
    </Badge>
  </td>

  <!-- Registered Date -->
  <td class="px-4 py-4 text-2xs text-secondary font-mono whitespace-nowrap">
    {formatDate(store.createdAt)}
  </td>

  <!-- Actions -->
  <td class="px-6 py-4 text-right whitespace-nowrap">
    <div class="flex items-center justify-end gap-2">
      {#if canGrantOrVerifyEmail && onGrantLogin}
        <Button
          on:click={() => onGrantLogin?.(store)}
          variant="secondary"
          size="sm"
          className="rounded-xl font-bold text-xs"
          title={store.tenantEmail ? 'Ubah Email atau Kirim Ulang Verifikasi Login' : 'Tambahkan Email & Kirim Verifikasi Login'}
        >
          <span class="material-symbols-outlined text-xs">mark_email_unread</span>
          <span>{grantLoginLabel}</span>
        </Button>
      {/if}
      {#if !store.id}
        <!-- Belum Setup: Setup Toko | Beli Template -->
        <Button
          href={`/onboarding?tenantId=${store.userId}`}
          variant="primary"
          size="sm"
          className="rounded-xl font-bold text-xs"
          title="Setup Toko Baru"
        >
          <span class="material-symbols-outlined text-xs">storefront</span>
          <span>Setup Toko</span>
        </Button>
        <Button
          href={`/templates?tenantId=${store.userId}`}
          variant="secondary"
          size="sm"
          className="rounded-xl font-bold text-xs"
          title="Beli Template untuk Toko Ini"
        >
          <span class="material-symbols-outlined text-xs">shopping_bag</span>
          <span>Beli Template</span>
        </Button>
      {:else}
        <!-- Sudah Ada Toko (Aktif, Draft, atau Ditangguhkan): Dropdown Kelola Toko -->
        <div class="inline-block" bind:this={triggerWrapperEl}>
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="rounded-xl font-bold text-xs"
            title="Kelola Toko"
            ariaPressed={isManageMenuOpen}
            on:click={toggleManageMenu}
          >
            <span class="material-symbols-outlined text-xs">tune</span>
            <span>Kelola Toko</span>
            <span class="material-symbols-outlined text-xs transition-transform duration-150 {isManageMenuOpen ? 'rotate-180' : ''}">
              expand_more
            </span>
          </Button>
        </div>

        {#if isManageMenuOpen}
          <div
            bind:this={menuEl}
            role="menu"
            style="top: {menuCoords.top}px; right: {menuCoords.right}px;"
            class="fixed z-50 w-48 rounded-2xl bg-card border border-light shadow-xl py-1.5 text-left animate-fade-in-up"
          >
            {#each manageStoreOptions as option}
              <a
                href={option.href}
                role="menuitem"
                on:click={closeManageMenu}
                class="flex items-center justify-between px-3.5 py-2 text-xs font-semibold text-main hover:bg-nested hover:text-primary transition-colors"
              >
                <span>{option.label}</span>
                <span class="material-symbols-outlined text-xs text-muted">chevron_right</span>
              </a>
            {/each}
          </div>
        {/if}

        {#if isStoreActive(store.status) && onSuspend}
          <Button
            on:click={() => onSuspend?.(store)}
            variant="secondary"
            size="sm"
            className="rounded-xl font-bold text-xs text-error hover:text-error"
            title="Tangguhkan Toko"
          >
            <span class="material-symbols-outlined text-xs">block</span>
            <span>Tangguhkan</span>
          </Button>
        {:else if store.status === 'suspended' && onUnsuspend}
          <Button
            on:click={() => onUnsuspend?.(store)}
            variant="secondary"
            size="sm"
            className="rounded-xl font-bold text-xs text-success hover:text-success"
            title="Pulihkan Toko"
          >
            <span class="material-symbols-outlined text-xs">restore</span>
            <span>Pulihkan</span>
          </Button>
        {/if}
      {/if}
    </div>
  </td>
</tr>
