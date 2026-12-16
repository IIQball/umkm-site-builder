import { describe, it, expect } from 'vitest';
import {
  bankAccountSchema,
  SUPPORTED_BANK_CODES,
  validateBankAccountFormat,
} from '@/schemas/designer/bank-account.schema';

describe('Standard bank account format validation (Admin & Designer)', () => {
  it('accepts valid 10 to 16 digit numeric account numbers with accountHolder', () => {
    for (const accountNumber of ['1234567890', '1234567890123', '1234567890123456']) {
      const uiResult = validateBankAccountFormat({
        accountNumber,
        accountHolder: 'Budi Santoso',
      });
      expect(uiResult.isValid).toBe(true);

      const schemaResult = bankAccountSchema.safeParse({
        bankCode: 'BCA',
        bankName: 'Bank BCA',
        accountNumber,
        accountHolder: 'Budi Santoso',
      });
      expect(schemaResult.success).toBe(true);
    }
  });

  it('rejects account numbers shorter than 10 digits or longer than 16 digits', () => {
    for (const invalid of ['123456789', '12345678901234567']) {
      const uiResult = validateBankAccountFormat({
        accountNumber: invalid,
        accountHolder: 'Budi Santoso',
      });
      expect(uiResult.isValid).toBe(false);

      const schemaResult = bankAccountSchema.safeParse({
        bankCode: 'BCA',
        bankName: 'Bank BCA',
        accountNumber: invalid,
        accountHolder: 'Budi Santoso',
      });
      expect(schemaResult.success).toBe(false);
    }
  });

  it('rejects account numbers containing spaces, dashes, or non-digit punctuation', () => {
    for (const invalid of ['1234 5678 90', '1234-5678-90', '1234567890 ', ' 1234567890', '12345abc90']) {
      const uiResult = validateBankAccountFormat({
        accountNumber: invalid,
        accountHolder: 'Budi Santoso',
      });
      expect(uiResult.isValid).toBe(false);

      const schemaResult = bankAccountSchema.safeParse({
        bankCode: 'BRI',
        bankName: 'Bank BRI',
        accountNumber: invalid,
        accountHolder: 'Budi Santoso',
      });
      expect(schemaResult.success).toBe(false);
    }
  });

  it('requires non-empty accountHolder name', () => {
    for (const holder of ['', '   ', 'A']) {
      const uiResult = validateBankAccountFormat({
        accountNumber: '1234567890',
        accountHolder: holder,
      });
      expect(uiResult.isValid).toBe(false);

      const schemaResult = bankAccountSchema.safeParse({
        bankCode: 'BNI',
        bankName: 'Bank BNI',
        accountNumber: '1234567890',
        accountHolder: holder,
      });
      expect(schemaResult.success).toBe(false);
    }
  });

  it('keeps all 9 official supported bank codes', () => {
    expect(SUPPORTED_BANK_CODES).toHaveLength(9);
  });
});
