import type { AssistedStoreItem } from '@/types/admin';

export type AssistedStoreFilter = 'all' | 'published' | 'draft' | 'suspended' | 'nostore';

export const isAssistedStoreActive = (status: string | null | undefined): boolean =>
  status === 'published' || status === 'active';

export function computeAssistedStoreCounts(stores: AssistedStoreItem[]) {
  return {
    total: stores.length,
    published: stores.filter((s) => isAssistedStoreActive(s.status)).length,
    draft: stores.filter(
      (s) => Boolean(s.id) && !isAssistedStoreActive(s.status) && s.status !== 'suspended'
    ).length,
    suspended: stores.filter((s) => s.status === 'suspended').length,
    noStore: stores.filter((s) => !s.id).length,
  };
}

export function filterAssistedStores(
  stores: AssistedStoreItem[],
  activeFilter: AssistedStoreFilter,
  searchQuery: string
): AssistedStoreItem[] {
  const q = searchQuery.toLowerCase().trim();

  return stores.filter((s) => {
    const matchesFilter =
      activeFilter === 'all'
        ? true
        : activeFilter === 'published'
          ? isAssistedStoreActive(s.status)
          : activeFilter === 'draft'
            ? Boolean(s.id) && !isAssistedStoreActive(s.status) && s.status !== 'suspended'
            : activeFilter === 'suspended'
              ? s.status === 'suspended'
              : !s.id;

    if (!matchesFilter) return false;
    if (!q) return true;

    const ownerName = (s.tenantName || s.owner?.name || '').toLowerCase();
    const ownerEmail = (s.tenantEmail || s.owner?.email || '').toLowerCase();
    const ownerPhone = (s.tenantPhone || s.owner?.phone || '').toLowerCase();
    const storeName = (s.name || '').toLowerCase();
    const subdomain = (s.subdomain || '').toLowerCase();
    const userId = (s.userId || '').toLowerCase();

    return (
      storeName.includes(q) ||
      subdomain.includes(q) ||
      ownerName.includes(q) ||
      ownerEmail.includes(q) ||
      ownerPhone.includes(q) ||
      userId.includes(q)
    );
  });
}
