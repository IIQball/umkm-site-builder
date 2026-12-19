<script lang="ts">
  import { Palette, RotateCcw } from 'lucide-svelte';
  import { Pagination, Button, Badge, Card } from '@/components/ui';
  import { apiFetch } from '@/lib/api/parse-response';
  import { addToast } from '@/lib/toast';
  import type { PublicTemplate, CategoryItem, AssistedTenant } from './marketplace.types';
  import MarketplaceFilterBar from './marketplace/MarketplaceFilterBar.svelte';
  import MarketplaceCard from './marketplace/MarketplaceCard.svelte';
  import TemplatePurchaseModal from './marketplace/TemplatePurchaseModal.svelte';
  import AssistedTenantBanner from './marketplace/AssistedTenantBanner.svelte';
  import { filterTemplates } from './marketplace/marketplace.helpers';

  export let initialTemplates: PublicTemplate[] = [];
  export let categories: CategoryItem[] = [];
  export let ownedTemplateIds: string[] = [];
  export let assistedTenants: AssistedTenant[] = [];
  export let initialTenantId: string = '';
  export let currentUserId: string | null = null;
  export let isLoggedIn: boolean = false;
  export let userRole: string | null = null;
  export let adminServiceFee: number = 5000;
  export let pagination: { currentPage: number; totalItems: number; pageSize: number; totalPages: number } | undefined = undefined;

  $: isAdmin = userRole === 'admin';
  $: isTenantOrGuest = !isLoggedIn || userRole === 'tenant';

  let templates = [...initialTemplates];
  $: templates = [...initialTemplates];
  let searchQuery = '';
  let selectedCategorySlug: string = 'all';
  let selectedPriceFilter: 'all' | 'free' | 'paid' | 'under50' | '50to100' | 'above100' = 'all';
  let selectedSort: 'newest' | 'price_asc' | 'price_desc' | 'name_asc' = 'newest';
  let selectedTenantId: string = initialTenantId;

  $: tenantOptions = assistedTenants.map((t) => ({
    value: t.id,
    label: t.storeName,
    sublabel: `Pemilik: ${t.name}`,
  }));

  $: selectedTenant = assistedTenants.find((t) => t.id === selectedTenantId);
  $: selectedTenantOwnedTemplateIds = selectedTenant?.ownedTemplateIds || [];

  let purchasingId: string | null = null;
  let isPurchaseModalOpen = false;
  let selectedPurchaseTemplate: PublicTemplate | null = null;
  let isSubmittingPurchase = false;
  let currentPage = 1;
  const pageSize = 10;

  $: filteredTemplates = filterTemplates(
    templates,
    selectedCategorySlug,
    selectedPriceFilter,
    searchQuery,
    selectedSort
  );

  $: if (pagination?.currentPage) currentPage = pagination.currentPage;

  $: paginatedTemplates = pagination
    ? filteredTemplates
    : filteredTemplates.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const resetFilters = () => {
    searchQuery = '';
    selectedCategorySlug = 'all';
    selectedPriceFilter = 'all';
    selectedSort = 'newest';
    currentPage = 1;
  };

  const handlePurchase = (template: PublicTemplate) => {
    if (!isLoggedIn) {
      window.location.href = `/auth/login?redirect=/templates`;
      return;
    }

    if (userRole === 'designer' || userRole === 'superadmin') {
      addToast({
        type: 'error',
        message: userRole === 'designer'
          ? 'Akun desainer tidak dapat membeli template'
          : 'Akun superadmin tidak dapat membeli template',
      });
      return;
    }

    if (isAdmin && !selectedTenantId) {
      addToast({
        type: 'error',
        message: 'Silakan pilih merchant binaan terlebih dahulu di dropdown!',
      });
      const el = document.getElementById('assisted-tenant-select');
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    selectedPurchaseTemplate = template;
    isPurchaseModalOpen = true;
  };

  $: isPurchaseModalOwned = Boolean(
    selectedTenant &&
      selectedPurchaseTemplate &&
      (selectedPurchaseTemplate.price === 0 || selectedTenantOwnedTemplateIds.includes(selectedPurchaseTemplate.id))
  );

  const closeModal = () => {
    if (!isSubmittingPurchase) {
      isPurchaseModalOpen = false;
      selectedPurchaseTemplate = null;
    }
  };

  const executePurchase = async () => {
    if (!selectedPurchaseTemplate) return;
    const template = selectedPurchaseTemplate;
    isSubmittingPurchase = true;
    purchasingId = template.id;

    try {
      const isAlreadyOwned = Boolean(
        selectedTenant && (template.price === 0 || selectedTenantOwnedTemplateIds.includes(template.id))
      );

      // Skenario toko sudah memiliki template -> Pasang langsung ke toko binaan tanpa tagihan baru
      if (isAdmin && selectedTenant && isAlreadyOwned) {
        const result = await apiFetch(`/api/stores/${selectedTenant.storeId}/apply-template`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ templateId: template.id }),
          fallbackError: 'Gagal memasang template ke toko',
        });
        if (!result.success) throw new Error(result.message);

        addToast({
          type: 'success',
          message: `Template "${template.name}" berhasil dipasang ke toko ${selectedTenant.storeName}!`,
        });
        isPurchaseModalOpen = false;
        selectedTenant.currentTemplateId = template.id;
        if (!selectedTenant.ownedTemplateIds?.includes(template.id)) {
          selectedTenant.ownedTemplateIds = [...(selectedTenant.ownedTemplateIds || []), template.id];
        }
        setTimeout(() => { window.location.href = `/admin/merchants`; }, 1500);
        return;
      }

      // Skenario pembelian template berbayar baru
      const idempotencyKey = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `pay_${Date.now()}`;
      const payload: { templateId: string; tenantId?: string; assistedBy?: string | null; idempotencyKey: string } = {
        templateId: template.id,
        idempotencyKey,
      };

      if (isAdmin && selectedTenantId) {
        payload.tenantId = selectedTenantId;
        payload.assistedBy = currentUserId;
      }

      const result = await apiFetch<{ isFree?: boolean; externalId?: string }>(
        '/api/tenant/transactions/template-purchase',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify(payload),
          fallbackError: 'Gagal memproses transaksi',
        }
      );
      if (!result.success) {
        throw new Error(result.message);
      }

      if (result.data?.isFree) {
        addToast({
          type: 'success',
          message: isAdmin
            ? `Template gratis "${template.name}" berhasil dipasangkan ke merchant binaan!`
            : `Template gratis "${template.name}" berhasil dipasang ke toko Anda!`,
        });
        isPurchaseModalOpen = false;
        setTimeout(() => {
          window.location.href = isAdmin ? '/admin' : '/dashboard';
        }, 1500);
      } else if (result.data?.externalId) {
        window.location.href = `/checkout/${result.data.externalId}`;
      } else {
        throw new Error('Respons tidak valid dari server');
      }
    } catch (err) {
      addToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menghubungi server',
      });
      isSubmittingPurchase = false;
    } finally {
      purchasingId = null;
    }
  };
</script>

<div class="space-y-8 animate-fade-in-up">
  {#if isAdmin}
    <AssistedTenantBanner
      bind:selectedTenantId
      {tenantOptions}
      {selectedTenant}
      {adminServiceFee}
    />
  {/if}

  <!-- Search & Filter Controls -->
  <MarketplaceFilterBar
    bind:searchQuery
    bind:selectedCategorySlug
    bind:selectedPriceFilter
    bind:selectedSort
    {categories}
    {templates}
    onReset={resetFilters}
  />

  <!-- Active Filter Summary & Result Count -->
  <div class="flex items-center justify-between text-xs text-secondary px-1">
    <div class="flex items-center gap-2">
      <span class="font-bold text-main">
        Menampilkan {filteredTemplates.length} dari {templates.length} template
      </span>
      {#if selectedCategorySlug !== 'all'}
        <span class="text-muted">•</span>
        <Badge variant="primary" size="sm">
          Kategori: {categories.find((c) => c.slug === selectedCategorySlug)?.name || selectedCategorySlug}
        </Badge>
      {/if}
      {#if selectedPriceFilter !== 'all'}
        <span class="text-muted">•</span>
        <Badge variant="orange" size="sm">
          {selectedPriceFilter === 'free' ? 'Gratis' : selectedPriceFilter === 'under50' ? '< Rp 50.000' : selectedPriceFilter === '50to100' ? 'Rp 50rb - 100rb' : 'Berbayar'}
        </Badge>
      {/if}
    </div>
  </div>

  <!-- Templates Grid -->
  {#if filteredTemplates.length === 0}
    <Card variant="bordered" radius="2xl" class="py-20 px-8 text-center space-y-4">
      <div class="w-16 h-16 rounded-3xl bg-nested border border-light flex items-center justify-center text-muted mx-auto shadow-2xs">
        <Palette size={32} />
      </div>
      <h2 class="text-heading-md font-bold text-main">Tidak Ada Template yang Cocok</h2>
      <p class="text-body-sm text-secondary max-w-md mx-auto leading-relaxed">
        Kami tidak menemukan template yang sesuai dengan filter atau kata kunci pencarian Anda. Coba reset filter untuk melihat seluruh koleksi.
      </p>
      <div class="pt-2">
        <Button variant="primary" size="sm" on:click={resetFilters}>
          <RotateCcw size={14} />
          Reset Semua Filter
        </Button>
      </div>
    </Card>
  {:else}
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
      {#each paginatedTemplates as tpl (tpl.id)}
        {@const isOwned = ownedTemplateIds.includes(tpl.id)}
        {@const isOwnedBySelectedTenant = Boolean(
          selectedTenant && (tpl.price === 0 || selectedTenantOwnedTemplateIds.includes(tpl.id))
        )}
        {@const isPurchasing = purchasingId === tpl.id}
        <MarketplaceCard
          {tpl}
          {isOwned}
          {isPurchasing}
          {isTenantOrGuest}
          {userRole}
          {adminServiceFee}
          hasSelectedTenant={Boolean(selectedTenantId)}
          {isOwnedBySelectedTenant}
          onPurchase={handlePurchase}
        />
      {/each}
    </div>

    {#if pagination ? pagination.totalItems > pagination.pageSize : filteredTemplates.length > pageSize}
      <div class="pt-6 flex justify-center">
        <Pagination bind:currentPage totalItems={pagination ? pagination.totalItems : filteredTemplates.length} pageSize={pagination ? pagination.pageSize : pageSize} autoUpdateUrl={Boolean(pagination)} />
      </div>
    {/if}
  {/if}

  <TemplatePurchaseModal
    open={isPurchaseModalOpen}
    template={selectedPurchaseTemplate}
    {isAdmin}
    {selectedTenant}
    {adminServiceFee}
    isOwnedForTenant={isPurchaseModalOwned}
    isSubmitting={isSubmittingPurchase}
    onConfirm={executePurchase}
    onCancel={closeModal}
  />
</div>
