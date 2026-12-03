import { z } from 'zod';

export const SUPPORTED_BANK_CODES = [
  'BCA',
  'BRI',
  'MANDIRI',
  'BNI',
  'BTN',
  'BSI',
  'CIMB',
  'MAYBANK',
  'PERMATA',
] as const;

export type SupportedBankCode = (typeof SUPPORTED_BANK_CODES)[number];

export const BANK_ACCOUNT_NUMBER_REGEX = /^\d{10,16}$/;
export const BANK_ACCOUNT_DIGITS_ONLY_REGEX = /^\d+$/;

export function validateBankAccountFormat(input: {
  accountNumber: string;
  accountHolder: string;
}): {
  accountNumberError: string;
  accountHolderError: string;
  isValid: boolean;
} {
  const rawNumber = input.accountNumber ?? '';
  let accountNumberError = '';

  if (rawNumber.length === 0) {
    accountNumberError = 'Nomor rekening wajib diisi.';
  } else if (!BANK_ACCOUNT_DIGITS_ONLY_REGEX.test(rawNumber)) {
    accountNumberError = 'Nomor rekening hanya boleh berisi angka tanpa spasi atau tanda baca.';
  } else if (rawNumber.length < 10 || rawNumber.length > 16) {
    accountNumberError = 'Nomor rekening harus terdiri dari 10 sampai 16 digit angka.';
  }

  const trimmedHolder = (input.accountHolder ?? '').trim();
  let accountHolderError = '';
  if (trimmedHolder.length === 0) {
    accountHolderError = 'Nama pemilik rekening wajib diisi.';
  } else if (trimmedHolder.length < 2) {
    accountHolderError = 'Nama pemilik rekening minimal 2 karakter.';
  } else if (trimmedHolder.length > 100) {
    accountHolderError = 'Nama pemilik rekening maksimal 100 karakter.';
  }

  return {
    accountNumberError,
    accountHolderError,
    isValid: !accountNumberError && !accountHolderError,
  };
}

export const bankAccountSchema = z.preprocess((val: unknown) => {
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    return {
      ...obj,
      bankCode: obj.bankCode || obj.bankName,
      accountHolder: obj.accountHolder || obj.holderName || obj.accountHolderName,
    };
  }
  return val;
}, z.object({
  bankCode: z.string().trim().min(2, 'Kode bank minimal 2 karakter').max(50, 'Kode bank maksimal 50 karakter'),
  bankName: z.string().trim().min(2, 'Nama bank minimal 2 karakter').max(50, 'Nama bank maksimal 50 karakter'),
  accountNumber: z
    .string()
    .regex(BANK_ACCOUNT_DIGITS_ONLY_REGEX, 'Nomor rekening hanya boleh berisi angka tanpa spasi atau tanda baca')
    .regex(BANK_ACCOUNT_NUMBER_REGEX, 'Nomor rekening harus terdiri dari 10 sampai 16 digit angka'),
  accountHolder: z
    .string()
    .trim()
    .min(2, 'Nama pemilik rekening minimal 2 karakter')
    .max(100, 'Nama pemilik rekening maksimal 100 karakter'),
}));

export type BankAccountInput = z.infer<typeof bankAccountSchema>;
