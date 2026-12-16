import type { APIRoute } from 'astro';
import { db } from '@/db';
import { stores } from '@/db/schema';
import { RegisterSubdomainInput } from '@/lib/stores/schemas';
import { getAuthenticatedUser } from '@/lib/auth';
import { canOnboardMerchant, hasExistingStore, isSubdomainTaken } from '@/services/stores';
import { ZodError } from 'zod';
import { handleApiRoute, jsonSuccess, jsonError, parseJsonBody } from '@/lib/utils/api-handler';
import { resolveStoreCoordinates } from '@/lib/stores/coordinates';
import { logActivity } from '@/services/audit.service';
import { DEFAULT_TEMPLATE_ID } from '@/schemas';

export const POST: APIRoute = async ({ request }) => {
  return handleApiRoute(async () => {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return jsonError('Silakan login terlebih dahulu', 401, undefined, 'UNAUTHORIZED');
    }

    if (user.status !== 'active') {
      return jsonError('Akun Anda ditangguhkan', 403, undefined, 'FORBIDDEN');
    }

    const isAdminOrSuper = user.role === 'admin' || user.role === 'superadmin';
    if (user.role !== 'tenant' && !isAdminOrSuper) {
      return jsonError(
        'Akses ditolak. Hanya tenant atau admin yang dapat mendaftarkan subdomain',
        403,
        undefined,
        'FORBIDDEN'
      );
    }

    try {
      const body = await parseJsonBody(request);
      const { subdomain, googleMapsUrl, tenantId } = RegisterSubdomainInput.parse(body);

      if (isAdminOrSuper && (!tenantId || !(await canOnboardMerchant(user, tenantId)))) {
        return jsonError('Anda tidak memiliki izin membuat toko untuk merchant ini', 403, undefined, 'FORBIDDEN');
      }

      const targetUserId = isAdminOrSuper && tenantId ? tenantId : user.id;
      const registeredBy = isAdminOrSuper ? user.id : null;
      const lastEditedBy = user.id;

      if (await hasExistingStore(targetUserId)) {
        return jsonError('Pengguna ini sudah memiliki toko aktif', 409, undefined, 'INVALID_STATE');
      }

      if (await isSubdomainTaken(subdomain)) {
        return jsonError('Subdomain sudah digunakan', 409, undefined, 'DUPLICATE_KEY');
      }

      const storeId = crypto.randomUUID();
      const coords = await resolveStoreCoordinates({ googleMapsUrl });

      await db.insert(stores).values({
        id: storeId,
        name: subdomain,
        subdomain,
        userId: targetUserId,
        templateId: DEFAULT_TEMPLATE_ID,
        waNumber: '',
        googleMapsUrl,
        latitude: coords.lat,
        longitude: coords.lng,
        status: 'active',
        registeredBy,
        lastEditedBy,
      });

      await logActivity({
        userId: user.id,
        storeId,
        action: 'Register Subdomain',
        details: {
          subdomain,
          tenantId: targetUserId,
          registeredBy: registeredBy || null,
          assistedByAdmin: Boolean(isAdminOrSuper),
        },
      });

      return jsonSuccess({ storeId, subdomain }, 201, 'Subdomain berhasil didaftarkan');
    } catch (err) {
      if (err instanceof ZodError) {
        return jsonError(err.issues[0]?.message || 'Validasi gagal', 400, err.issues, 'VALIDATION_ERROR');
      }
      throw err;
    }
  });
};
