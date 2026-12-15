import type { APIRoute } from 'astro';
import { db } from '@/lib/db/client';
import { withTransaction } from '@/lib/db/transaction';
import { wallets, walletMutations, payoutRequests, platformSettings } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { getAuthenticatedUser, isAuthorizedDesigner } from '@/lib/auth';
import {
  calculateEligibleBalance,
  createXenditDisbursement,
  getOrCreateWallet,
} from '@/services/finance';
import { payoutSchema } from '@/schemas';
import { handleApiRoute, validate, AppError, jsonSuccess } from '@/lib/utils';
import { formatIDR } from '@/lib/currency';
import { idempotencyManager, extractIdempotencyKey } from '@/lib/finance/idempotency';
import { logActivity } from '@/services/audit.service';

export const GET: APIRoute = async (context): Promise<Response> => {
  return handleApiRoute(async () => {
    const user = await getAuthenticatedUser(context.request);
    if (!user || !isAuthorizedDesigner(user)) {
      throw new AppError('Akses desainer diperlukan', 401, undefined, 'UNAUTHORIZED');
    }

    const records = await db.query.payoutRequests.findMany({
      where: (payoutRequests, { eq }) => eq(payoutRequests.userId, user.id),
      columns: {
        id: true,
        userId: true,
        amount: true,
        status: true,
        bankAccountId: true,
        xenditPayoutId: true,
        gatewayReference: true,
        gatewayMessage: true,
        createdAt: true,
        updatedAt: true,
      },
      with: {
        bankAccount: {
          columns: {
            id: true,
            bankCode: true,
            bankName: true,
            accountNumber: true,
            accountHolder: true,
          },
        },
      },
      orderBy: (payoutRequests, { desc }) => [desc(payoutRequests.createdAt)],
      limit: 10,
    });

    const settingsList = await db
      .select({ payoutMinimumBalance: platformSettings.payoutMinimumBalance })
      .from(platformSettings)
      .limit(1);
    const minBalance = settingsList.length > 0 ? settingsList[0].payoutMinimumBalance : 50000;

    return jsonSuccess({
      payouts: records,
      minPayoutLimit: minBalance,
    });
  });
};

export const POST: APIRoute = async (context): Promise<Response> => {
  return handleApiRoute(async () => {
    const user = await getAuthenticatedUser(context.request);
    if (!user || !isAuthorizedDesigner(user)) {
      throw new AppError('Akses desainer diperlukan', 401, undefined);
    }

    const body = await context.request.json().catch(() => ({}));
    const validated = validate(payoutSchema, body);
    const { amount, bankAccountId } = validated;
    const idempotencyKey = extractIdempotencyKey(context.request, validated);

    const checkDb = async () => {
      if (!idempotencyKey) return null;
      const existing = await db.query.payoutRequests.findFirst({
        where: and(
          eq(payoutRequests.userId, user.id),
          eq(payoutRequests.gatewayReference, idempotencyKey)
        ),
      });
      return existing || null;
    };

    const executePayout = async () => {
      // 1. Verify bank account exists and belongs to the designer
      const bankAcc = await db.query.bankAccounts.findFirst({
        where: (bankAccounts, { and: bankAnd, eq: bankEq }) =>
          bankAnd(bankEq(bankAccounts.id, bankAccountId), bankEq(bankAccounts.userId, user.id)),
      });
      if (!bankAcc) {
        throw new AppError('Rekening bank tidak ditemukan', 400, undefined, 'VALIDATION_ERROR');
      }

      // 2. Verify amount is >= payoutMinimumBalance
      const settingsList = await db
        .select({ payoutMinimumBalance: platformSettings.payoutMinimumBalance })
        .from(platformSettings)
        .limit(1);
      const minBalance = settingsList.length > 0 ? settingsList[0].payoutMinimumBalance : 50000;
      if (amount < minBalance) {
        throw new AppError(`Nominal penarikan minimal ${formatIDR(minBalance)}`, 400, undefined, 'VALIDATION_ERROR');
      }

      // 3. Verify amount is <= eligible/available balance
      const eligibleBalance = await calculateEligibleBalance(user.id);
      if (amount > eligibleBalance) {
        throw new AppError('Saldo tersedia tidak mencukupi untuk melakukan penarikan', 400, undefined, 'VALIDATION_ERROR');
      }

      // 4. Run atomic database transaction with external call
      let newPayout;
      try {
        newPayout = await withTransaction(async (tx) => {
          const wallet = await getOrCreateWallet(user.id, tx);
          const currentBalance = Number(wallet.balance);

          if (currentBalance < amount) {
            throw new Error('INSUFFICIENT_BALANCE');
          }

          // Check eligible balance inside transaction to avoid race conditions
          const txEligible = await calculateEligibleBalance(user.id, tx);
          if (amount > txEligible) {
            throw new Error('INSUFFICIENT_BALANCE');
          }

          const balanceAfter = currentBalance - amount;
          const availableBalanceAfter = txEligible - amount;

          // Update wallet balance and availableBalance
          await tx.update(wallets)
            .set({
              balance: balanceAfter,
              availableBalance: availableBalanceAfter,
              updatedAt: new Date(),
            })
            .where(eq(wallets.id, wallet.id));

          // Create payoutRequests record with status 'processing' and gatewayReference for idempotency
          const payoutId = `po_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const [record] = await tx.insert(payoutRequests)
            .values({
              id: payoutId,
              userId: user.id,
              bankAccountId,
              amount,
              status: 'processing',
              gatewayReference: idempotencyKey || null,
              createdAt: new Date(),
              updatedAt: new Date(),
            })
            .returning();

          // Record DEBIT mutation with payout referenceId
          const mutationId = `wmut_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          await tx.insert(walletMutations)
            .values({
              id: mutationId,
              walletId: wallet.id,
              type: 'DEBIT',
              amount,
              balanceAfter,
              description: `Penarikan dana ke ${bankAcc.bankName} (${bankAcc.accountNumber})`,
              referenceId: payoutId,
              createdAt: new Date(),
            });

          return record;
        });
      } catch (txError) {
        if (txError instanceof Error && (txError.message === 'WALLET_NOT_FOUND' || txError.message === 'INSUFFICIENT_BALANCE')) {
          throw new AppError('Saldo tersedia tidak mencukupi', 400, undefined, 'VALIDATION_ERROR');
        }
        throw txError;
      }

      // 5. Initiate external disbursement AND mark payout as pending on gateway reference
      try {
        await db
          .update(payoutRequests)
          .set({
            gatewayReference: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            updatedAt: new Date(),
          })
          .where(and(eq(payoutRequests.id, newPayout.id), eq(payoutRequests.status, 'processing')));

        await createXenditDisbursement(newPayout.id);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Unknown Xendit error';
        const isTimeoutOrUnknown = /timeout|network|socket|conn|econn|ETIMEDOUT|ECONNRESET/i.test(errorMessage);

        await db
          .update(payoutRequests)
          .set({
            gatewayMessage: isTimeoutOrUnknown ? `Pending/Unknown Gateway Outcome: ${errorMessage}` : errorMessage,
            updatedAt: new Date(),
          })
          .where(and(eq(payoutRequests.id, newPayout.id), eq(payoutRequests.status, 'processing')));

        if (isTimeoutOrUnknown) {
          console.warn('Xendit disbursement fallback to pending state due to:', errorMessage);
          return newPayout;
        }

        if (err instanceof AppError) {
          throw err;
        }
        throw new AppError(errorMessage, 400, 'XENDIT_DISBURSEMENT_ERROR');
      }

      return newPayout;
    };

    const payoutRecord = idempotencyKey
      ? await idempotencyManager.execute({
          key: `payout_${user.id}_${idempotencyKey}`,
          fn: executePayout,
          checkDb,
        })
      : await executePayout();

    await logActivity({
      userId: user.id,
      action: 'Request Payout',
      details: {
        payoutId: payoutRecord.id,
        amount: payoutRecord.amount,
        bankAccountId: payoutRecord.bankAccountId,
        status: payoutRecord.status,
      },
    });

    return jsonSuccess(payoutRecord);
  });
};

