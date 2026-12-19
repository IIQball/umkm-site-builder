<script lang="ts">
  import { onMount } from "svelte";
  import { Card, Table, Pagination, Button } from "@/components/ui";
  import AdminStoreRow from "./merchants/AdminStoreRow.svelte";
  import AdminStoreSuspendModal from "./merchants/AdminStoreSuspendModal.svelte";
  import AdminMerchantEmailModal from "./merchants/AdminMerchantEmailModal.svelte";
  import AdminUserAddModal from "@/components/superadmin/user-management/AdminUserAddModal.svelte";
  import {
    computeAssistedStoreCounts,
    filterAssistedStores,
    type AssistedStoreFilter,
  } from "./merchants/assistedStores.helpers";
  import { addToast } from "@/lib/toast";
  import { formatDate } from "@/lib/utils/format";
  import { getMainDomain } from "@/lib/domain";
  import type { AssistedStoreItem } from "@/types/admin";
  import type { PaginatedResult } from "@/types/common";

  export let stores: AssistedStoreItem[] = [];
  export let pagination: PaginatedResult<any> | undefined = undefined;
  export let currentUser: { id?: string; role?: string } | null = null;

  let searchQuery = "";
  let activeFilter: AssistedStoreFilter = "all";
  let copiedId: string | null = null;
  let currentPage = 1;
  let suspendModalOpen = false;
  let isUnsuspendModal = false;
  let selectedStoreForSuspend: AssistedStoreItem | null = null;
  let addMerchantModalOpen = false;
  let grantLoginModalOpen = false;
  let selectedStoreForLogin: AssistedStoreItem | null = null;

  $: if (pagination?.currentPage) currentPage = pagination.currentPage;
  const pageSize = 10;
  let mainDomain = "localhost:4321";

  $: activePage = pagination ? pagination.currentPage : currentPage;
  $: activePageSize = pagination ? pagination.pageSize : pageSize;
  $: activeTotalItems = pagination ? pagination.totalItems : filteredStores.length;

  onMount(() => {
    mainDomain = getMainDomain();
  });

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      copiedId = text;
      addToast({
        type: "success",
        message: `ID Merchant #${text.slice(0, 8)} disalin!`,
      });
      setTimeout(() => {
        copiedId = null;
      }, 1800);
    } catch {
      // clipboard unavailable
    }
  };

  $: counts = computeAssistedStoreCounts(stores);
  $: filteredStores = filterAssistedStores(stores, activeFilter, searchQuery);

  $: {
    searchQuery;
    activeFilter;
    if (!pagination) currentPage = 1;
  }

  $: paginatedStores = pagination
    ? stores
    : filteredStores.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize,
      );

  const tableHeaders = [
    { label: '#', align: 'center' as const, width: '40px' },
    { label: "Merchant & Toko", align: "left" as const },
    { label: "Subdomain Toko", align: "left" as const, width: "w-56" },
    { label: "Status Toko", align: "left" as const, width: "w-36" },
    { label: "Terdaftar Pada", align: "left" as const, width: "w-36" },
    { label: "Aksi", align: "right" as const, width: "w-72" },
  ];

  function handleSuspendClick(store: AssistedStoreItem) {
    selectedStoreForSuspend = store;
    isUnsuspendModal = false;
    suspendModalOpen = true;
  }

  function handleUnsuspendClick(store: AssistedStoreItem) {
    selectedStoreForSuspend = store;
    isUnsuspendModal = true;
    suspendModalOpen = true;
  }

  function handleGrantLoginClick(store: AssistedStoreItem) {
    selectedStoreForLogin = store;
    grantLoginModalOpen = true;
  }
</script>

<Card
  variant="bordered"
  padding="none"
  radius="2xl"
  className="shadow-xs overflow-hidden"
>
  <div
    class="p-5 sm:p-6 border-b border-light flex flex-col lg:flex-row lg:items-center justify-between gap-4"
  >
    <div class="flex items-center gap-3">
      <div
        class="w-10 h-10 rounded-2xl bg-main text-canvas dark:bg-nested flex items-center justify-center flex-shrink-0 shadow-2xs"
      >
        <span class="material-symbols-outlined text-lg">storefront</span>
      </div>
      <div>
        <h3 class="text-heading-md text-main font-bold font-heading leading-tight">
          Daftar Toko & Merchant Binaan
        </h3>
        <p class="text-body-sm text-secondary mt-0.5 font-sans">
          Daftar seluruh UMKM yang didampingi, status publikasi toko, dan akses login pemilik
        </p>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2.5">
      <Button
        id="btn-register-merchant"
        variant="primary"
        size="sm"
        className="rounded-xl font-bold text-xs shadow-2xs"
        on:click={() => (addMerchantModalOpen = true)}
      >
        <span class="material-symbols-outlined text-sm mr-1">person_add</span>
        <span>Daftarkan Merchant</span>
      </Button>

      <div class="relative">
        <span
          class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-muted text-sm pointer-events-none"
          >search</span
        >
        <input
          type="text"
          bind:value={searchQuery}
          placeholder="Cari toko / nama / no. HP..."
          class="bg-nested/80 border border-light rounded-full pl-8 pr-3 py-1.5 text-xs text-main placeholder:text-muted focus:outline-none focus:border-primary focus:bg-card transition-all w-44 sm:w-52"
        />
      </div>

      <div
        class="flex items-center gap-1 bg-nested/80 border border-light rounded-full p-1 overflow-x-auto"
      >
        <button
          type="button"
          on:click={() => (activeFilter = "all")}
          class="px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer active:scale-[0.98] {activeFilter ===
          'all'
            ? 'bg-main text-canvas dark:bg-primary shadow-2xs'
            : 'text-muted hover:text-main'}"
        >
          Semua ({counts.total})
        </button>
        <button
          type="button"
          on:click={() => (activeFilter = "published")}
          class="px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer active:scale-[0.98] flex items-center gap-1.5 {activeFilter ===
          'published'
            ? 'bg-main text-canvas dark:bg-primary shadow-2xs'
            : 'text-muted hover:text-main'}"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-success"></span>
          Aktif ({counts.published})
        </button>
        <button
          type="button"
          on:click={() => (activeFilter = "draft")}
          class="px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer active:scale-[0.98] flex items-center gap-1.5 {activeFilter ===
          'draft'
            ? 'bg-main text-canvas dark:bg-primary shadow-2xs'
            : 'text-muted hover:text-main'}"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-info"></span>
          Draft ({counts.draft})
        </button>
        {#if counts.suspended > 0}
          <button
            type="button"
            on:click={() => (activeFilter = "suspended")}
            class="px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer active:scale-[0.98] flex items-center gap-1.5 {activeFilter ===
            'suspended'
              ? 'bg-main text-canvas dark:bg-primary shadow-2xs'
              : 'text-muted hover:text-main'}"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-error"></span>
            Ditangguhkan ({counts.suspended})
          </button>
        {/if}
        <button
          type="button"
          on:click={() => (activeFilter = "nostore")}
          class="px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer active:scale-[0.98] flex items-center gap-1.5 {activeFilter ===
          'nostore'
            ? 'bg-main text-canvas dark:bg-primary shadow-2xs'
            : 'text-muted hover:text-main'}"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-warning"></span>
          Belum Setup ({counts.noStore})
        </button>
      </div>
    </div>
  </div>

  {#if filteredStores.length === 0}
    <div class="py-16 px-8 flex flex-col items-center text-center">
      <div
        class="w-14 h-14 rounded-2xl bg-nested border border-light flex items-center justify-center text-muted mx-auto mb-3 shadow-2xs"
      >
        <span class="material-symbols-outlined text-2xl">storefront</span>
      </div>
      <h4 class="text-heading-md font-bold text-main mb-1.5 font-heading">
        Tidak Ada Merchant Ditemukan
      </h4>
      <p
        class="text-body-sm text-secondary max-w-xs leading-relaxed mb-4 font-sans"
      >
        {searchQuery
          ? "Tidak ada toko yang cocok dengan kata kunci pencarian Anda."
          : "Belum ada merchant binaan yang terdaftar dalam program pendampingan."}
      </p>
    </div>
  {:else}
    <Table headers={tableHeaders} minWidth="min-w-[820px]">
      {#each paginatedStores as store, idx (store.userId)}
        <AdminStoreRow
          rowNumber={(activePage - 1) * activePageSize + idx + 1}
          {store}
          {mainDomain}
          {copiedId}
          {formatDate}
          onCopyId={copyToClipboard}
          onSuspend={handleSuspendClick}
          onUnsuspend={handleUnsuspendClick}
          onGrantLogin={handleGrantLoginClick}
        />
      {/each}
    </Table>
  {/if}

  {#if activeTotalItems > 0}
    <Pagination
      bind:currentPage={currentPage}
      totalItems={activeTotalItems}
      pageSize={activePageSize}
      autoUpdateUrl={Boolean(pagination)}
    />
  {/if}
</Card>

<AdminStoreSuspendModal
  bind:open={suspendModalOpen}
  isUnsuspend={isUnsuspendModal}
  store={selectedStoreForSuspend}
/>

<AdminUserAddModal
  isOpen={addMerchantModalOpen}
  {currentUser}
  forceRole="tenant"
  on:close={() => (addMerchantModalOpen = false)}
  on:success={() => {
    addMerchantModalOpen = false;
    window.location.reload();
  }}
/>

<AdminMerchantEmailModal
  open={grantLoginModalOpen}
  store={selectedStoreForLogin}
  on:close={() => {
    grantLoginModalOpen = false;
    selectedStoreForLogin = null;
  }}
  on:success={() => {
    grantLoginModalOpen = false;
    selectedStoreForLogin = null;
    window.location.reload();
  }}
/>
