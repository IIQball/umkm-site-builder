import type { APIRoute } from 'astro';
import {
  users,
  tenantInvitations,
  activityLogs,
  adminWhitelist,
  verifications,
} from '@/db/index';
import { withTransaction } from '@/lib/db/transaction';
import { getAuthenticatedUser, isAuthorizedAdmin } from '@/lib/auth';
import { grantTenantEmailSchema } from '@/schemas/admin';
import { handleApiRoute, jsonSuccess, validate, AppError } from '@/lib/utils';
import { and, eq, gt, isNull, like, ne, sql } from 'drizzle-orm';

export const POST: APIRoute = async (context): Promise<Response> => {
  return handleApiRoute(async () => {
    const user = await getAuthenticatedUser(context.request);
    if (!user || !isAuthorizedAdmin(user)) {
      throw new AppError('Admin access required', 403);
    }

    const userId = context.params.userId;
    if (!userId) {
      throw new AppError('ID merchant wajib diisi', 400);
    }

    const body = await context.request.json().catch(() => ({}));
    const validated = validate(grantTenantEmailSchema, body);

    return withTransaction(async (tx) => {
      const [targetUser] = await tx
        .select()
        .from(users)
        .where(and(eq(users.id, userId), isNull(users.deletedAt)))
        .limit(1)
        .for('update');

      if (!targetUser) {
        throw new AppError('Akun merchant tidak ditemukan', 404);
      }

      if (targetUser.role !== 'tenant') {
        throw new AppError(
          'Penambahan email akses login hanya berlaku untuk akun merchant',
          400
        );
      }

      if (user.role === 'admin' && targetUser.registeredBy !== user.id) {
        throw new AppError(
          'Anda tidak memiliki izin mengelola akses login merchant ini',
          403
        );
      }

      if (targetUser.status === 'suspended') {
        throw new AppError(
          'Akun merchant sedang ditangguhkan. Pulihkan akun terlebih dahulu.',
          400
        );
      }

      if (targetUser.email && targetUser.emailVerified) {
        throw new AppError(
          'Akun merchant ini sudah memiliki email akses login yang terverifikasi',
          409
        );
      }

      const existingEmailUser = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(sql`lower(${users.email}) = ${validated.email}`, ne(users.id, userId)))
        .limit(1);

      if (existingEmailUser.length > 0) {
        throw new AppError('Email tersebut sudah terdaftar pada akun lain', 400);
      }

      const whitelisted = await tx
        .select({ id: adminWhitelist.id })
        .from(adminWhitelist)
        .where(sql`lower(${adminWhitelist.email}) = ${validated.email}`)
        .limit(1);

      if (whitelisted.length > 0) {
        throw new AppError(
          'Email tersebut terdaftar sebagai administrator sistem',
          400
        );
      }

      if (targetUser.email?.toLowerCase() !== validated.email) {
        const activeInvitation = await tx
          .select({ id: tenantInvitations.id })
          .from(tenantInvitations)
          .where(
            and(
              sql`lower(${tenantInvitations.email}) = ${validated.email}`,
              isNull(tenantInvitations.acceptedAt),
              gt(tenantInvitations.expiresAt, new Date())
            )
          )
          .limit(1);

        if (activeInvitation.length > 0) {
          throw new AppError(
            'Email tersebut sedang menunggu verifikasi untuk akun lain',
            400
          );
        }
      }

      // Revoke any outstanding reset-password / activation tokens for this user before replacing email
      await tx
        .delete(verifications)
        .where(and(like(verifications.identifier, 'reset-password:%'), eq(verifications.value, userId)));

      if (targetUser.email) {
        await tx
          .delete(tenantInvitations)
          .where(eq(tenantInvitations.email, targetUser.email));
      }
      await tx
        .delete(tenantInvitations)
        .where(eq(tenantInvitations.email, validated.email));

      await tx
        .update(users)
        .set({
          email: validated.email,
          emailVerified: false,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));

      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24);

      await tx.insert(tenantInvitations).values({
        id: crypto.randomUUID(),
        name: targetUser.name,
        email: validated.email,
        token: crypto.randomUUID(),
        invitedBy: user.id,
        expiresAt,
      });

      await tx.insert(activityLogs).values({
        id: crypto.randomUUID(),
        userId: user.id,
        action: 'Grant Tenant Login Access',
        details: {
          targetUserId: userId,
          email: validated.email,
          phone: targetUser.phone || null,
        },
      });

      return jsonSuccess(
        {
          id: userId,
          name: targetUser.name,
          email: validated.email,
        },
        200,
        'Email berhasil ditambahkan. Menunggu pengiriman verifikasi.'
      );
    });
  });
};
