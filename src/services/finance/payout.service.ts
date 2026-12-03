import { db } from '@/lib/db/client';
import { withTransaction } from '@/lib/db/transaction';
import { payoutRequests, bankAccounts, walletMutations, notifications, users } from '@/db/schema';
import { eq, inArray } from 'drizzle-orm';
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
  if (failureMessage) {
    return code ? `${failureMessage} (${code})` : failureMessage;
  }
  if (code) {
    return `Transfer payout gagal pada gateway (${code}). Periksa kembali nomor rekening Anda.`;
  }
  return 'Transfer payout gagal pada gateway. Periksa kembali nomor rekening Anda.';
}

async function notifyPayoutFailure(params: {
  payoutId: string;
  ownerUserId?: string;
  amount: number;
  reason: string;
  failureCode?: string;
}): Promise<void> {
  try {
    const adminRows = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(inArray(users.role, ['admin', 'superadmin']));

    const recipients = new Map<string, string>();
    if (params.ownerUserId) {
      recipients.set(params.ownerUserId, 'owner');
    }
    for (const admin of adminRows || []) {
      if (admin?.id && !recipients.has(admin.id)) {
        recipients.set(admin.id, admin.role);
      }
    }

    if (recipients.size === 0) return;

    const now = new Date();
    const rows = Array.from(recipients.entries()).map(([userId, recipientType]) => ({
      id: `notif_po_fail_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId,
      type: 'store_managed_by_admin' as const,
      title: 'Pencairan Dana Gagal - Perbaiki Nomor Rekening',
      message:
        recipientType === 'owner'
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
    console.error('[payout.notifyFailure] Failed to dispatch payout failure notifications:', err);
  }
}

/**
 * Initiates payout request disbursement to Xendit.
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

  try {
    const result = await xenditClient.createDisbursement({
      externalId: payout.id,
      amount: payout.amount,
      bankCode: bankAcc.bankCode || bankAcc.bankName,
      accountHolderName: bankAcc.accountHolder,
      accountNumber: bankAcc.accountNumber,
      description: `Penarikan Dana Desainer - ${payout.id}`,
    });

    await db
      .update(payoutRequests)
      .set({
        xenditPayoutId: result.id,
        gatewayReference: result.externalId,
        updatedAt: new Date(),
      })
      .where(eq(payoutRequests.id, payout.id));

    // Update walletMutations referenceId to match the Xendit payout id
    try {
      await db
        .update(walletMutations)
        .set({
          referenceId: result.id || payout.id,
        })
        .where(eq(walletMutations.referenceId, payout.id));
    } catch {
      // Non-blocking fallback; getDesignerWalletSummary dynamically synchronizes referenceId
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Disbursement creation failed';
    await db
      .update(payoutRequests)
      .set({
        gatewayMessage: errorMessage,
        updatedAt: new Date(),
      })
      .where(eq(payoutRequests.id, payout.id));
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(errorMessage, 400, undefined, 'XENDIT_DISBURSEMENT_ERROR');
  }
}

/**
 * Handles Xendit webhook callback for payout disbursements.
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

  const [payout] = await db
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

  const normalizedStatus = payload.status.toUpperCase();

  if (normalizedStatus === 'COMPLETED' || normalizedStatus === 'SUCCESS' || normalizedStatus === 'SUCCEEDED') {
    await db
      .update(payoutRequests)
      .set({
        status: 'completed' as PayoutStatus,
        updatedAt: new Date(),
      })
      .where(eq(payoutRequests.id, payout.id));

    return {
      status: 'completed',
      message: 'Payout disbursement processed successfully',
    };
  }

  if (normalizedStatus === 'FAILED' || normalizedStatus === 'REJECTED' || normalizedStatus === 'REVERSED') {
    const failureCode = payload.failure_code || payload.failureCode;
    const reason = formatPayoutFailureMessage(failureCode, payload.failure_message);
    const ownerUserId =
      (payout as { userId?: string; designerId?: string }).userId ??
      (payout as { designerId?: string }).designerId;

    const executeRollback = async (client: DbExecutor) => {
      await client
        .update(payoutRequests)
        .set({
          status: 'rejected' as PayoutStatus,
          gatewayMessage: reason,
          updatedAt: new Date(),
        })
        .where(eq(payoutRequests.id, payout.id));

      if (ownerUserId) {
        await creditWallet({
          designerId: ownerUserId,
          amount: payout.amount,
          description: `Refund Penarikan Dana Gagal (Ref: ${payout.id})`,
          referenceId: payout.id,
          tx: client,
        });
      }
    };

    if (payload.tx) {
      await executeRollback(payload.tx);
    } else {
      await withTransaction(async (tx) => {
        await executeRollback(tx);
      });
    }

    await notifyPayoutFailure({
      payoutId: payout.id,
      ownerUserId,
      amount: payout.amount,
      reason,
      failureCode,
    });

    return {
      status: 'rejected',
      message: 'Payout disbursement failed and balance refunded',
    };
  }

  return {
    status: 'ignored',
    message: `Unhandled disbursement status: ${payload.status}`,
  };
}

export const payoutService = {
  createXenditDisbursement,
  processDisbursementWebhook,
};
