import type { APIRoute } from 'astro';
import { db } from '@/db';
import { stores, templates, users } from '@/db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import { OnboardStoreInput } from '@/lib/stores/schemas';
import { getAuthenticatedUser, canAdminManageTenant } from '@/lib/auth';
import { getMaxStoreBranches } from '@/services/finance';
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
      return jsonError('Akses ditolak. Hanya tenant atau admin yang dapat membuat profil toko', 403, undefined, 'FORBIDDEN');
    }

    try {
      const body = await parseJsonBody(request);
      const parsedData = OnboardStoreInput.parse(body);
    const { subdomain, name, categoryId, waNumber, googleMapsUrl, address, regionData, templateId, tenantId } = parsedData;

    if (isAdminOrSuper && (!tenantId || !(await canOnboardMerchant(user, tenantId)))) {
      return jsonError('Anda tidak memiliki izin membuat toko untuk merchant ini', 403, undefined, 'FORBIDDEN');
    }

    const maxBranches = await getMaxStoreBranches();
    const mapsCustomization = (parsedData.customization as Record<string, unknown> | undefined)?.maps as { branches?: unknown[] } | undefined;
    if (Array.isArray(mapsCustomization?.branches) && mapsCustomization.branches.length > maxBranches) {
      return jsonError(`Jumlah cabang toko melebihi batas maksimal (${maxBranches} cabang)`, 400, undefined, 'MAX_BRANCHES_EXCEEDED');
    }

    const targetUserId = (isAdminOrSuper && tenantId) ? tenantId : user.id;
    const [targetUser] = await db
      .select({ id: users.id, registeredBy: users.registeredBy })
      .from(users)
      .where(and(eq(users.id, targetUserId), isNull(users.deletedAt)))
      .limit(1);

    if (!targetUser) {
      return jsonError('Akun tenant tidak ditemukan', 404, undefined, 'NOT_FOUND');
    }

    if (isAdminOrSuper && !canAdminManageTenant(user, targetUser)) {
      return jsonError('Anda hanya dapat mengelola toko milik tenant yang Anda daftarkan', 403, undefined, 'FORBIDDEN');
    }

    const registeredBy = isAdminOrSuper ? user.id : (targetUser.registeredBy ?? null);
    const lastEditedBy = user.id;

    if (await hasExistingStore(targetUserId)) {
      return jsonError('Pengguna ini sudah memiliki toko aktif', 409, undefined, 'INVALID_STATE');
    }

    if (await isSubdomainTaken(subdomain)) {
      return jsonError('Subdomain sudah digunakan', 409, undefined, 'DUPLICATE_KEY');
    }

    let selectedTemplateId = templateId;
    if (selectedTemplateId) {
      const validTpl = await db.query.templates.findFirst({
        where: and(eq(templates.id, selectedTemplateId), isNull(templates.deletedAt)),
        columns: { id: true },
      });
      if (!validTpl) {
        selectedTemplateId = DEFAULT_TEMPLATE_ID;
      }
    } else {
      selectedTemplateId = DEFAULT_TEMPLATE_ID;
    }

    const storeId = crypto.randomUUID();

    const coords = await resolveStoreCoordinates({
      googleMapsUrl,
      address,
      district: typeof regionData?.district === 'string' ? regionData.district : undefined,
    });

    await db.insert(stores).values({
      id: storeId,
      name,
      subdomain,
      userId: targetUserId,
      templateId: selectedTemplateId,
      categoryId,
      address,
      waNumber,
      googleMapsUrl,
      latitude: coords.lat,
      longitude: coords.lng,
      status: 'active',
      customization: {
        isOnboarded: true,
        ...(regionData ? { region: regionData } : {}),
        ...(parsedData.customization && typeof parsedData.customization === 'object'
          ? parsedData.customization
          : {}),
      },
      registeredBy,
      lastEditedBy,
    });

    await logActivity({
      userId: user.id,
      storeId,
      action: 'Create Store',
      details: {
        name,
        subdomain,
        categoryId,
        tenantId: targetUserId,
        registeredBy: registeredBy || null,
        assistedByAdmin: !!isAdminOrSuper,
      },
    });

    return jsonSuccess({ storeId, subdomain, name }, 201, 'Toko berhasil dibuat');
    } catch (err) {
      if (err instanceof ZodError) {
        return jsonError(err.issues[0]?.message || 'Validasi gagal', 400, err.issues, 'VALIDATION_ERROR');
      }
      throw err;
    }
  });
};
