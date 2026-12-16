import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { createXenditDisbursement, processDisbursementWebhook } from '@/services/finance/payout.service';
import { xenditClient } from '@/lib/finance/xendit';
import { db } from '@/lib/db/client';
import { withTransaction } from '@/lib/db/transaction';

// Mock DB client
vi.mock('@/lib/db/client', () => {
  const mockDb = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  };
  return { db: mockDb };
});

// Mock transaction helper
vi.mock('@/lib/db/transaction', () => ({
  withTransaction: vi.fn(),
}));

// Mock Xendit client
vi.mock('@/lib/finance/xendit', () => {
  return {
    xenditClient: {
      createDisbursement: vi.fn(),
    },
  };
});

describe('Payout Service (Xendit Payouts & Webhook processing)', () => {
  const mockSelect = db.select as unknown as Mock;
  const mockUpdate = db.update as unknown as Mock;
  const mockTransaction = withTransaction as unknown as Mock;
  const mockCreateDisbursement = xenditClient.createDisbursement as unknown as Mock;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createXenditDisbursement', () => {
    it('creates xendit disbursement and updates payoutRequests', async () => {
      mockSelect.mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 'po_123',
                amount: 100000,
                bankAccountId: 'ba_123',
              },
            ]),
          }),
        }),
      });

      mockSelect.mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 'ba_123',
                bankName: 'BCA',
                accountNumber: '1234567',
                accountHolder: 'John Doe',
              },
            ]),
          }),
        }),
      });

      mockCreateDisbursement.mockResolvedValueOnce({
        id: 'disb_xendit_123',
        externalId: 'po_123',
        status: 'PENDING',
      });

      mockUpdate.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([
            {
              id: 'po_123',
            },
          ]),
        }),
      });

      await createXenditDisbursement('po_123');

      expect(mockCreateDisbursement).toHaveBeenCalledWith({
        externalId: 'po_123',
        amount: 100000,
        bankCode: 'BCA',
        accountHolderName: 'John Doe',
        accountNumber: '1234567',
        description: 'Penarikan Dana Desainer - po_123',
      });
    });

    it('does not refund the wallet when post-disbursement bookkeeping fails', async () => {
      mockSelect.mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 'po_123',
                userId: 'usr_designer',
                amount: 100000,
                bankAccountId: 'ba_123',
              },
            ]),
          }),
        }),
      });

      mockSelect.mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 'ba_123',
                bankName: 'BCA',
                accountNumber: '1234567',
                accountHolder: 'John Doe',
              },
            ]),
          }),
        }),
      });

      // Gateway already accepted the disbursement: a broken write-back must not refund it
      mockCreateDisbursement.mockResolvedValueOnce({ id: 'disb_xendit_123', externalId: 'po_123', status: 'PENDING' });
      mockUpdate.mockImplementation(() => {
        throw new Error('write-back failed');
      });

      await expect(createXenditDisbursement('po_123')).resolves.toBeUndefined();
      expect(mockTransaction).not.toHaveBeenCalled();
    });

    it('records error message on Xendit API failure', async () => {
      mockSelect.mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 'po_123',
                amount: 100000,
                bankAccountId: 'ba_123',
              },
            ]),
          }),
        }),
      });

      mockSelect.mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 'ba_123',
                bankName: 'BCA',
                accountNumber: '1234567',
                accountHolder: 'John Doe',
              },
            ]),
          }),
        }),
      });

      mockCreateDisbursement.mockRejectedValueOnce(new Error('API failure'));

      mockUpdate.mockReturnValueOnce({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([]),
        }),
      });

      await expect(createXenditDisbursement('po_123')).rejects.toThrow('API failure');
    });
  });

  describe('processDisbursementWebhook', () => {
    it('sets payout request status to completed on SUCCESS status', async () => {
      const mockTx = {
        select: vi.fn().mockReturnValue({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([
                {
                  id: 'po_123',
                  amount: 100000,
                  status: 'processing',
                },
              ]),
            }),
          }),
        }),
        update: vi.fn().mockReturnValue({
          set: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              returning: vi.fn().mockResolvedValue([{ id: 'po_123', status: 'completed' }]),
            }),
          }),
        }),
      };

      mockTransaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) => {
        return cb(mockTx);
      });

      await processDisbursementWebhook({
        payoutRequestId: 'po_123',
        status: 'SUCCESS',
      });
    });

    it('sets status to rejected and rolls back wallet balance on FAILED status', async () => {
      const mockTx = {
        select: vi.fn().mockImplementation(() => ({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([
                {
                  id: 'po_123',
                  amount: 100000,
                  status: 'processing',
                  designerId: 'des_123',
                },
              ]),
            }),
          }),
        })),
        update: vi.fn().mockReturnValue({
          set: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              returning: vi.fn().mockResolvedValue([{ id: 'po_123', status: 'rejected' }]),
            }),
          }),
        }),
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockResolvedValue([]),
        }),
      };

      mockTransaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) => {
        return cb(mockTx);
      });

      const res = await processDisbursementWebhook({
        payoutRequestId: 'po_123',
        status: 'FAILED',
        failureCode: 'INVALID_DESTINATION',
      });

      expect(res.status).toBe('rejected');
    });

    it('handles gateway timeout gracefully without marking rejected immediately', async () => {
      mockSelect.mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 'po_123',
                amount: 100000,
                bankAccountId: 'ba_123',
                status: 'processing',
                userId: 'user_123',
              },
            ]),
          }),
        }),
      });

      mockSelect.mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              {
                id: 'ba_123',
                bankName: 'BCA',
                accountNumber: '1234567',
                accountHolder: 'John Doe',
              },
            ]),
          }),
        }),
      });

      mockCreateDisbursement.mockRejectedValueOnce(new Error('ETIMEDOUT connection failed'));

      mockUpdate.mockReturnValueOnce({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([]),
        }),
      });

      await expect(createXenditDisbursement('po_123')).rejects.toThrow('ETIMEDOUT');
      expect(mockUpdate).toHaveBeenCalled();
    });
  });
});
