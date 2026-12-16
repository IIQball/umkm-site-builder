import type { APIRoute } from 'astro';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { stores, users } from '@/db/schema';
import { getAuthenticatedUser, canManageStore, canAdminManageTenant } from '@/lib/auth';
import { handleApiRoute, jsonSuccess, jsonError } from '@/lib/utils/api-handler';
import { getTenantOwnedTemplates } from '@/services/store-template.service';

export const GET: APIRoute = async ({ request }) => {
  return handleApiRoute(async () => {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return jsonError('Silakan login terlebih dahulu', 401);
    }

    if (user.role !== 'tenant' && user.role !== 'admin' && user.role !== 'superadmin') {
      return jsonError('Akses ditolak: Hanya tenant atau admin pendamping yang dapat mengakses daftar template', 403);
    }

    const url = new URL(request.url);
    const storeIdParam = url.searchParams.get('storeId');
    const tenantIdParam = url.searchParams.get('tenantId');

    let targetUserId = user.id;

    if (storeIdParam) {
      const store = await db.query.stores.findFirst({
        where: and(eq(stores.id, storeIdParam), isNull(stores.deletedAt)),
        with: { owner: { columns: { registeredBy: true } } },
      });
      if (!store) {
        return jsonError('Toko tidak ditemukan', 404);
      }
      const allowed = canManageStore(user, {
        userId: store.userId,
        registeredBy: store.registeredBy,
        ownerRegisteredBy: store.owner?.registeredBy ?? null,
      });
      if (!allowed) {
        return jsonError('Anda tidak memiliki akses ke galeri template toko ini', 403);
      }
      targetUserId = store.userId;
    } else if (tenantIdParam && tenantIdParam !== user.id) {
      const tenant = await db.query.users.findFirst({
        where: and(eq(users.id, tenantIdParam), isNull(users.deletedAt)),
        columns: { id: true, registeredBy: true },
      });
      if (!tenant) {
        return jsonError('Akun tenant tidak ditemukan', 404);
      }
      if (!canAdminManageTenant(user, tenant)) {
        return jsonError('Anda tidak memiliki akses ke galeri template tenant ini', 403);
      }
      targetUserId = tenant.id;
    }

    const templates = await getTenantOwnedTemplates(targetUserId);
    return jsonSuccess({ templates });
  });
};
