import { db } from '@/lib/db/client';
import { withTransaction } from '@/lib/db/transaction';
import { payoutRequests, bankAccounts, walletMutations, notifications, users } from '@/db/schema';
import { eq, inArray, and } from 'drizzle-orm';
import { xenditClient } from '@/lib/finance/xendit';
import { creditWallet } from '@/services/finance/wallet.service';
import { AppError } from '@/lib/utils';
import type { PayoutStatus, PayoutDisbursementResult, DbExecutor } from '@/types';

const FAILURE_CODE_MESSAGES: Record<string, string> = {
  INVALID_DESTINATION: 'Nomor rekening tujuan tidak valid atau tidak terdaftar di bank tujuan (INVALID_DESTINATION). Segera perbarui nomor rekening Anda.',
  ACCOUNT_NAME_MISMATCH: 'Nama pemilik rekening tidak cocok dengan data bank tujuan (ACCOUNT_NAME_MISMATCH). Segera perbarui data rekening Anda.',
  REJECTED_BY_CHANNEL: 'Transfer ditolak oleh bank tujuan (REJECTED_BY_CHANNEL). Periksa kembali nomor dan status rekening Anda.',
  DESTINATION_MAXIMUM_LIMIT: 'Rekening tujuan melebihi batas limit transaksi bank (DESTINATION_MAXIMUM_LIMIT).',
  INSUFFICIENT_BALANCE: 'Saldo gateway pencairan tidak mencukupi (INSUFFICIENT_BALANCE).',
};

export function formatPayoutFailureMessage(
  failureCode?: string,
  failureMessage?: string
): string {
  const code = (failureCode || '').trim().toUpperCase();
  if (code && FAILURE_CODE_MESSAGES[code]) {
    return FAILURE_CODE_MESSAGES[code];
  }
  if (failureMessage && failureMessage.trim()) {
    return failureMessage.trim();
  }
  return code ? `Pencairan gagal dengan kode: ${code}` : 'Pencairan gagal diproses oleh bank tujuan.';
}

interface NotifyFailureParams {
  ownerUserId?: string | null;
  payoutId: string;
  amount: number;
  reason: string;
  failureCode?: string | null;
}

async function notifyFailure(params: NotifyFailureParams): Promise<void> {
  try {
    const now = new Date();
    const recipients = new Map<string, string>();

    if (params.ownerUserId) {
      recipients.set(params.ownerUserId, 'designer');
    }

    const admins = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(inArray(users.role, ['superadmin', 'admin'] as const));

    for (const admin of admins) {
      if (admin?.id && !recipients.has(admin.id)) {
        recipients.set(admin.id, admin.role);
      }
    }

    if (recipients.size === 0) return;

    const rows = Array.from(recipients.entries()).map(([userId, recipientType]) => ({
      id: `notif_po_fail_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId,
      type: 'template_reviewed' as const,
      title: recipientType === 'designer' ? 'Dana Gagal Dicairkan' : 'Pencairan Dana Gagal - Perbaiki Nomor Rekening',
      message:
        recipientType === 'designer'
          ? `Pencairan dana (${params.payoutId}) gagal: ${params.reason} Saldo Anda telah dikembalikan. Silakan perbarui nomor rekening di halaman Dompet.`
          : `Pencairan dana (${params.payoutId}) gagal: ${params.reason} Saldo telah dikembalikan ke dompet pengguna terkait.`,
      isRead: false,
      metadata: {
        reason: 'payout_failed',
        payoutId: params.payoutId,
        failureCode: params.failureCode || null,
        failedUserId: params.ownerUserId || null,
        amount: params.amount,
      },
      createdAt: now,
    }));

    await db.insert(notifications).values(rows);
  } catch (err) {
    console.error('[payout.notifyFailure] Failed dispatch payout failure notifications:', err);
  }
}

/**
 * Initiates payout request disbursement Xendit.
 */
export async function createXenditDisbursement(payoutRequestId: string): Promise<void> {
  const [payout] = await db
    .select()
    .from(payoutRequests)
    .where(eq(payoutRequests.id, payoutRequestId))
    .limit(1);

  if (!payout) {
    throw new AppError('Payout request not found', 404, undefined, 'PAYOUT_NOT_FOUND');
  }

  const [bankAcc] = await db
    .select()
    .from(bankAccounts)
    .where(eq(bankAccounts.id, payout.bankAccountId))
    .limit(1);

  if (!bankAcc) {
    throw new AppError('Bank account not found', 404, undefined, 'BANK_ACCOUNT_NOT_FOUND');
  }

  let result: Awaited<ReturnType<typeof xenditClient.createDisbursement>>;
  try {
    result = await xenditClient.createDisbursement({
      externalId: payout.id,
      amount: payout.amount,
      bankCode: bankAcc.bankCode || bankAcc.bankName,
      accountHolderName: bankAcc.accountHolder,
      accountNumber: bankAcc.accountNumber,
      description: `Penarikan Dana Desainer - ${payout.id}`,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown Xendit error';
    const ownerUserId = payout.userId;
    const isTimeoutOrUnknown = /timeout|network|socket|conn|econn|ETIMEDOUT|ECONNRESET/i.test(errorMessage);

    if (!isTimeoutOrUnknown) {
      await withTransaction(async (tx) => {
        const [updated] = await tx
          .update(payoutRequests)
          .set({
            gatewayMessage: errorMessage,
            status: 'rejected' as PayoutStatus,
            updatedAt: new Date(),
          })
          .where(and(eq(payoutRequests.id, payout.id), eq(payoutRequests.status, 'processing')))
          .returning();

        if (updated) {
          if (ownerUserId) {
            await creditWallet({
              designerId: ownerUserId,
              amount: Number(payout.amount),
              description: `Pengembalian Dana Pencairan Gagal (${payout.id})`,
              referenceId: payout.id,
              tx,
            });
          }
          await notifyFailure({
            ownerUserId,
            payoutId: payout.id,
            amount: Number(payout.amount),
            reason: formatPayoutFailureMessage('REJECTED_BY_CHANNEL', errorMessage),
            failureCode: 'REJECTED_BY_CHANNEL',
          });
        }
      });
    } else {
      await db
        .update(payoutRequests)
        .set({
          gatewayMessage: `Pending/Unknown Gateway Outcome: ${errorMessage}`,
          updatedAt: new Date(),
        })
        .where(and(eq(payoutRequests.id, payout.id), eq(payoutRequests.status, 'processing')));
    }

    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(errorMessage, 400, 'XENDIT_DISBURSEMENT_ERROR');
  }

  // Bookkeeping only — the gateway already moved the money, so a failure here
  // must never trigger the refund path above.
  try {
    await db
      .update(payoutRequests)
      .set({
        xenditPayoutId: result.id,
        updatedAt: new Date(),
      })
      .where(and(eq(payoutRequests.id, payout.id), eq(payoutRequests.status, 'processing')));

    if (result.id) {
      await db
        .update(walletMutations)
        .set({ referenceId: result.id })
        .where(eq(walletMutations.referenceId, payout.id));
    }
  } catch (bookkeepingError) {
    console.error('[payout.createXenditDisbursement] Post-disbursement bookkeeping failed:', bookkeepingError);
  }
}

/**
 * Handles Xendit webhook callback for payout disbursements atomically and idempotently.
 */
export async function processDisbursementWebhook(payload: {
  id?: string;
  external_id?: string;
  payoutRequestId?: string;
  amount?: number;
  status: string;
  failureCode?: string;
  failure_code?: string;
  failure_message?: string;
  tx?: DbExecutor;
}): Promise<PayoutDisbursementResult> {
  const requestId = payload.payoutRequestId || payload.external_id || payload.id;
  if (!requestId) {
    return {
      status: 'ignored',
      message: 'Missing payout request identifier',
    };
  }

  const normalizedStatus = payload.status.toUpperCase();
  const isCompleted = normalizedStatus === 'COMPLETED' || normalizedStatus === 'SUCCESS' || normalizedStatus === 'SUCCEEDED';
  const isFailedOrRejected = normalizedStatus === 'FAILED' || normalizedStatus === 'REJECTED' || normalizedStatus === 'REVERSED';

  if (!isCompleted && !isFailedOrRejected) {
    return {
      status: 'ignored',
      message: `Unhandled disbursement status: ${payload.status}`,
    };
  }

  const executeWithClient = async (client: DbExecutor): Promise<PayoutDisbursementResult> => {
    const [payout] = await client
      .select()
      .from(payoutRequests)
      .where(eq(payoutRequests.id, requestId))
      .limit(1);

    if (!payout) {
      return {
        status: 'ignored',
        message: 'Payout request not found',
      };
    }

    const currentStatus = (payout.status || '').toLowerCase();

    // Stale success after rejected is ignored
    if (isCompleted && currentStatus === 'rejected') {
      return {
        status: 'ignored',
        message: `Ignoring completed/success webhook because payout is already rejected`,
      };
    }

    // Already completed/success is idempotent (no-op success)
    if (isCompleted && currentStatus === 'completed') {
      return {
        status: 'completed',
        message: 'Payout request already completed',
      };
    }

    // Already rejected is idempotent (no-op failure)
    if (isFailedOrRejected && currentStatus === 'rejected') {
      return {
        status: 'rejected',
        message: 'Payout request already rejected',
      };
    }

    // Valid reversal from completed only
    if (isFailedOrRejected && currentStatus === 'completed') {
      const failureCode = payload.failure_code || payload.failureCode;
      const reason = formatPayoutFailureMessage(failureCode, payload.failure_message);
      const ownerUserId = (payout as { userId?: string }).userId;

      const updateOp = client
        .update(payoutRequests)
        .set({
          status: 'rejected' as PayoutStatus,
          gatewayMessage: reason,
          updatedAt: new Date(),
        })
        .where(and(eq(payoutRequests.id, payout.id), eq(payoutRequests.status, 'completed')));

      let updatedRecord: unknown = null;
      const opAny = updateOp as unknown as { returning?: () => Promise<unknown[]> };
      if (typeof opAny.returning === 'function') {
        const res = await opAny.returning();
        updatedRecord = res && res[0];
      } else {
        await updateOp;
        const [refreshed] = await client.select().from(payoutRequests).where(eq(payoutRequests.id, payout.id)).limit(1);
        updatedRecord = refreshed;
      }

      if (!updatedRecord) {
        return {
          status: 'ignored',
          message: 'Payout state transition conflict',
        };
      }

      if (ownerUserId) {
        await creditWallet({
          designerId: ownerUserId,
          amount: Number(payout.amount),
          description: `Pengembalian Dana Pencairan Reversed (${payout.id})`,
          referenceId: payout.id,
          tx: client,
        });
      }

      if (!payload.tx) {
        await notifyFailure({
          ownerUserId,
          payoutId: payout.id,
          amount: Number(payout.amount),
          reason,
          failureCode,
        });
      }

      return {
        status: 'rejected',
        message: 'Payout reversed from completed and funds successfully refunded',
      };
    }

    // Normal processing transition completed
    if (isCompleted) {
      const updateOp = client
        .update(payoutRequests)
        .set({
          status: 'completed' as PayoutStatus,
          updatedAt: new Date(),
        })
        .where(and(eq(payoutRequests.id, payout.id), eq(payoutRequests.status, payout.status)));

      let updatedRecord: unknown = null;
      const opAny = updateOp as unknown as { returning?: () => Promise<unknown[]> };
      if (typeof opAny.returning === 'function') {
        const res = await opAny.returning();
        updatedRecord = res && res[0];
      } else {
        await updateOp;
        const [refreshed] = await client.select().from(payoutRequests).where(eq(payoutRequests.id, payout.id)).limit(1);
        updatedRecord = refreshed;
      }

      if (!updatedRecord) {
        return {
          status: 'ignored',
          message: 'Payout state transition conflict',
        };
      }

      return {
        status: 'completed',
        message: 'Payout disbursement processed successfully',
      };
    }

    // Normal processing for transition to rejected / failed
    if (isFailedOrRejected) {
      const failureCode = payload.failure_code || payload.failureCode;
      const reason = formatPayoutFailureMessage(failureCode, payload.failure_message);
      const ownerUserId = (payout as { userId?: string }).userId;

      const updateOp = client
        .update(payoutRequests)
        .set({
          status: 'rejected' as PayoutStatus,
          gatewayMessage: reason,
          updatedAt: new Date(),
        })
        .where(and(eq(payoutRequests.id, payout.id), eq(payoutRequests.status, payout.status)));

      let updatedRecord: unknown = null;
      const opAny = updateOp as unknown as { returning?: () => Promise<unknown[]> };
      if (typeof opAny.returning === 'function') {
        const res = await opAny.returning();
        updatedRecord = res && res[0];
      } else {
        await updateOp;
        const [refreshed] = await client.select().from(payoutRequests).where(eq(payoutRequests.id, payout.id)).limit(1);
        updatedRecord = refreshed;
      }

      if (!updatedRecord) {
        return {
          status: 'ignored',
          message: 'Payout state transition conflict',
        };
      }

      if (ownerUserId) {
        await creditWallet({
          designerId: ownerUserId,
          amount: Number(payout.amount),
          description: `Pengembalian Dana Pencairan Gagal (${payout.id})`,
          referenceId: payout.id,
          tx: client,
        });
      }

      if (!payload.tx) {
        await notifyFailure({
          ownerUserId,
          payoutId: payout.id,
          amount: Number(payout.amount),
          reason,
          failureCode,
        });
      }

      return {
        status: 'rejected',
        message: 'Payout rejected and funds successfully refunded',
      };
    }

    return {
      status: 'ignored',
      message: `Unhandled disbursement status: ${payload.status}`,
    };
  };

  if (payload.tx) {
    return await executeWithClient(payload.tx);
  } else {
    return await withTransaction(async (tx) => {
      return await executeWithClient(tx);
    });
  }
}

export const payoutService = {
  createXenditDisbursement,
  processDisbursementWebhook,
};
