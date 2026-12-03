import type { APIRoute } from 'astro';
import { XenditWebhookPayloadSchema } from '@/schemas';
import { transactionService, payoutService } from '@/services';
import { db } from '@/lib/db/client';
import { payoutRequests } from '@/db/schema';
import { eq, or } from 'drizzle-orm';
import { handleApiRoute, jsonSuccess, validate, AppError, parseJsonBody, timingSafeEqualString } from '@/lib/utils';

const PAYOUT_V3_EVENT_STATUS: Record<string, string> = {
  'v3_payout.succeeded': 'COMPLETED',
  'v3_payout.failed': 'FAILED',
  'v3_payout.rejected': 'REJECTED',
  'v3_payout.reversed': 'REVERSED',
};

const DISBURSEMENT_STATUSES = new Set(['COMPLETED', 'SUCCEEDED', 'FAILED', 'REJECTED', 'REVERSED']);

function extractDisbursementPayload(rawBody: Record<string, unknown>): {
  payoutId?: string;
  externalId: string;
  status: string;
  failureCode?: string;
  failureMessage?: string;
} | null {
  const eventName = typeof rawBody.event === 'string' ? rawBody.event : '';
  const dataObj =
    rawBody.data && typeof rawBody.data === 'object'
      ? (rawBody.data as Record<string, unknown>)
      : null;

  if (eventName.startsWith('v3_payout.') && dataObj) {
    const mappedStatus =
      (typeof dataObj.status === 'string' && dataObj.status.toUpperCase()) ||
      PAYOUT_V3_EVENT_STATUS[eventName] ||
      '';
    const referenceId =
      typeof dataObj.reference_id === 'string'
        ? dataObj.reference_id
        : typeof dataObj.external_id === 'string'
          ? dataObj.external_id
          : '';
    const payoutId =
      typeof dataObj.payout_id === 'string'
        ? dataObj.payout_id
        : typeof dataObj.id === 'string'
          ? dataObj.id
          : undefined;
    const failureCode = typeof dataObj.failure_code === 'string' ? dataObj.failure_code : undefined;
    const failureMessage = typeof dataObj.failure_message === 'string' ? dataObj.failure_message : undefined;

    if ((referenceId || payoutId) && DISBURSEMENT_STATUSES.has(mappedStatus)) {
      return {
        payoutId,
        externalId: referenceId || payoutId || '',
        status: mappedStatus,
        failureCode,
        failureMessage,
      };
    }
    return null;
  }

  const rawStatus = typeof rawBody.status === 'string' ? rawBody.status.toUpperCase() : '';
  const externalId = typeof rawBody.external_id === 'string' ? rawBody.external_id : '';
  if (!eventName && externalId && DISBURSEMENT_STATUSES.has(rawStatus)) {
    return {
      payoutId: typeof rawBody.id === 'string' ? rawBody.id : undefined,
      externalId,
      status: rawStatus,
      failureCode: typeof rawBody.failure_code === 'string' ? rawBody.failure_code : undefined,
      failureMessage: typeof rawBody.failure_message === 'string' ? rawBody.failure_message : undefined,
    };
  }

  return null;
}

export const POST: APIRoute = async (context): Promise<Response> => {
  return handleApiRoute(async () => {
    const expectedToken = (
      (import.meta.env.XENDIT_WEBHOOK_SECRET as string | undefined) ||
      process.env.XENDIT_WEBHOOK_SECRET ||
      ''
    ).trim();

    const callbackToken = context.request.headers.get('x-callback-token');

    if (!expectedToken) {
      throw new AppError('Webhook secret not configured', 500);
    }

    if (!callbackToken) {
      throw new AppError('Missing callback token', 403);
    }

    if (!timingSafeEqualString(callbackToken.trim(), expectedToken)) {
      throw new AppError('Invalid callback token', 403);
    }

    const rawBody = await parseJsonBody<Record<string, unknown>>(context.request);
    const disbursement = extractDisbursementPayload(rawBody);

    if (disbursement) {
      const conditions = [
        eq(payoutRequests.id, disbursement.externalId),
        eq(payoutRequests.gatewayReference, disbursement.externalId),
      ];
      if (disbursement.payoutId) {
        conditions.push(eq(payoutRequests.xenditPayoutId, disbursement.payoutId));
      }

      const query = db
        .select()
        .from(payoutRequests)
        .where(or(...conditions));

      const existingPayout = (typeof (query as unknown as { limit?: (n: number) => Promise<unknown[]> }).limit === 'function')
        ? await query.limit(1)
        : await (query as unknown as Promise<unknown[]>);

      if (existingPayout && existingPayout.length > 0) {
        const payout = existingPayout[0] as typeof payoutRequests.$inferSelect;
        await payoutService.processDisbursementWebhook({
          id: disbursement.payoutId,
          external_id: payout.id,
          payoutRequestId: payout.id,
          status: disbursement.status,
          failure_code: disbursement.failureCode,
          failureCode: disbursement.failureCode,
          failure_message: disbursement.failureMessage,
        });
      }

      return jsonSuccess({ received: true }, 200, 'Disbursement webhook processed');
    }

    const externalId = typeof rawBody.external_id === 'string' ? rawBody.external_id : '';
    if (!externalId) {
      throw new AppError('Missing external_id', 400);
    }

    const payload = validate(XenditWebhookPayloadSchema, rawBody);
    const result = await transactionService.processWebhook(payload);

    return jsonSuccess({ processed: true }, 200, result.message);
  });
};
