import { describe, it, expect } from 'vitest';
import { phoneField, validatePhoneInput } from '@/lib/validators/phone';

describe('phoneField validator', () => {
  it('accepts valid numeric Indonesian phone numbers (10 to 15 digits)', () => {
    expect(phoneField.safeParse('0812345678').success).toBe(true);
    expect(phoneField.safeParse('081234567890').success).toBe(true);
    expect(phoneField.safeParse('628123456789012').success).toBe(true);
    expect(validatePhoneInput('081234567890')).toEqual({ valid: true });
  });

  it('rejects letters, spaces, plus signs, hyphens, and symbols', () => {
    expect(phoneField.safeParse('08123abc890').success).toBe(false);
    expect(phoneField.safeParse('0812-3456-7890').success).toBe(false);
    expect(phoneField.safeParse('+6281234567890').success).toBe(false);
    expect(phoneField.safeParse('0812 3456 7890').success).toBe(false);
    expect(validatePhoneInput('0812-3456-7890').error).toContain('hanya boleh berisi angka');
  });

  it('rejects empty, too short (<10), or too long (>15) phone numbers', () => {
    expect(phoneField.safeParse('').success).toBe(false);
    expect(phoneField.safeParse('081234567').success).toBe(false);
    expect(phoneField.safeParse('0812345678901234').success).toBe(false);
    expect(validatePhoneInput('081234567').error).toContain('minimal 10 digit');
    expect(validatePhoneInput('0812345678901234').error).toContain('maksimal 15 digit');
  });
});
