import { z } from 'zod';

export const PHONE_MIN_LENGTH = 10;
export const PHONE_MAX_LENGTH = 15;
export const PHONE_DIGITS_REGEX = /^[0-9]+$/;

export const phoneField = z
  .string({
    required_error: 'Nomor HP wajib diisi',
    invalid_type_error: 'Nomor HP harus berupa teks angka',
  })
  .trim()
  .min(1, 'Nomor HP wajib diisi')
  .regex(
    PHONE_DIGITS_REGEX,
    'Nomor HP hanya boleh berisi angka (0-9), tanpa huruf, spasi, atau simbol'
  )
  .min(PHONE_MIN_LENGTH, `Nomor HP minimal ${PHONE_MIN_LENGTH} digit angka`)
  .max(PHONE_MAX_LENGTH, `Nomor HP maksimal ${PHONE_MAX_LENGTH} digit angka`);

export function validatePhoneInput(raw: string): { valid: boolean; error?: string } {
  const result = phoneField.safeParse(raw);
  if (result.success) {
    return { valid: true };
  }
  return {
    valid: false,
    error: result.error.issues[0]?.message || 'Format nomor HP tidak valid',
  };
}
