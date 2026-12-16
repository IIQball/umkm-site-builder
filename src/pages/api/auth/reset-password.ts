import { auth } from '../../../lib/auth';
import type { APIRoute } from 'astro';
import { z } from 'zod';
import { db, users, sessions, tenantInvitations, verifications } from '../../../db/index';
import { withTransaction } from '../../../lib/db/transaction';
import { logActivity } from '../../../services/audit.service';
import { and, eq, gt } from 'drizzle-orm';
import { AppError, handleApiRoute, jsonError, jsonSuccess, parseJsonBody } from '../../../lib/utils/api-handler';
import { errorLog } from '../../../lib/utils/logger';

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token verifikasi tidak valid atau kedaluwarsa'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter'),
  uid: z.string().optional(),
  name: z.string().optional(),
});

export const POST: APIRoute = async ({ request }) => {
  return handleApiRoute(async () => {
    const body = await parseJsonBody(request);
    const result = resetPasswordSchema.safeParse(body);

    if (!result.success) {
      return jsonError(result.error.issues[0].message, 400, result.error.flatten().fieldErrors, 'VALIDATION_ERROR');
    }

    const { token, password, name } = result.data;
    const verRecord = await db.query.verifications.findFirst({
      where: and(eq(verifications.identifier, `reset-password:${token}`), gt(verifications.expiresAt, new Date())),
    });
    const targetUser = verRecord?.value ? await db.query.users.findFirst({
      where: eq(users.id, verRecord.value),
    }) : null;
    if (!targetUser) {
      throw new AppError('Token reset kata sandi tidak valid atau telah kedaluwarsa.', 400, undefined, 'INVALID_TOKEN');
    }

    let invitation: typeof tenantInvitations.$inferSelect | undefined;
    const isPendingActivation = targetUser.status === 'pending';
    const isPendingTenantEmailActivation =
      targetUser.status === 'active' &&
      targetUser.role === 'tenant' &&
      !targetUser.emailVerified &&
      Boolean(targetUser.registeredBy);

    if (isPendingActivation || isPendingTenantEmailActivation) {
      if (!targetUser.email) {
        throw new AppError('Akun ini belum memiliki email untuk verifikasi.', 400, undefined, 'EMAIL_REQUIRED');
      }
      invitation = await db.query.tenantInvitations.findFirst({
        where: and(eq(tenantInvitations.email, targetUser.email), gt(tenantInvitations.expiresAt, new Date())),
      });
      if (
        !invitation ||
        !targetUser.registeredBy ||
        (isPendingActivation && invitation.invitedBy !== targetUser.registeredBy) ||
        invitation.acceptedAt
      ) {
        throw new AppError('Undangan tidak valid atau telah kedaluwarsa.', 400, undefined, 'INVALID_INVITATION');
      }
    }

    try {
      await auth.api.resetPassword({
        body: { newPassword: password, token },
        headers: request.headers,
      });
    } catch (authError) {
      errorLog('RESET_PASSWORD_TOKEN', authError);
      throw new AppError('Token reset kata sandi tidak valid atau telah kedaluwarsa.', 400, undefined, 'INVALID_TOKEN');
    }

    if (invitation) {
      try {
        await withTransaction(async (tx) => {
          const activationTargetWhere = isPendingActivation
            ? and(eq(users.id, targetUser.id), eq(users.status, 'pending'))
            : and(
                eq(users.id, targetUser.id),
                eq(users.status, 'active'),
                eq(users.emailVerified, false),
                eq(users.email, invitation.email)
              );

          const activated = await tx
            .update(users)
            .set({ status: 'active', emailVerified: true, ...(name ? { name } : {}) })
            .where(activationTargetWhere)
            .returning({ id: users.id });
          if (!activated || activated.length === 0) {
            throw new Error('ACTIVATION_UPDATE_FAILED');
          }
          if (activated.length) {
            await tx.delete(sessions).where(eq(sessions.userId, targetUser.id));
            await tx.delete(tenantInvitations).where(eq(tenantInvitations.id, invitation.id));
          }
        });
      } catch (txError) {
        errorLog('MERCHANT_ACTIVATION_TX', txError);
        try {
          await auth.api.requestPasswordReset({
            body: { email: targetUser.email! },
            headers: request.headers,
          });
          throw new AppError('Aktivasi akun gagal. Tautan aktivasi baru telah dikirimkan ke email Anda. Silakan gunakan tautan baru tersebut.', 400, undefined, 'ACTIVATION_FAILED_NEW_LINK_SENT');
        } catch (resendError) {
          if (resendError instanceof AppError && resendError.code === 'ACTIVATION_FAILED_NEW_LINK_SENT') {
            throw resendError;
          }
          errorLog('MERCHANT_ACTIVATION_RESEND', resendError);
          throw new AppError('Aktivasi akun gagal. Silakan minta admin Anda untuk mengirim ulang undangan.', 400, undefined, 'ACTIVATION_FAILED_ASK_ADMIN');
        }
      }
    }
    await logActivity({
      userId: targetUser.id,
      action: invitation ? 'USER_ACTIVATED' : 'Reset Password',
      details: { email: targetUser.email, role: targetUser.role },
    });
    const userEmail = targetUser.email;
    const userRole = targetUser.role;

    return jsonSuccess(
      { email: userEmail, role: userRole },
      200,
      'Kata sandi berhasil diatur ulang'
    );
  });
};
