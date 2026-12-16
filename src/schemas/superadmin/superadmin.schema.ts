import { z } from 'zod';
import { phoneField } from '@/lib/validators/phone';

export const reviewTemplateSchema = z
  .object({
    action: z.enum(['approve', 'reject']),
    rejectionReason: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.action === 'reject') {
        return typeof data.rejectionReason === 'string' && data.rejectionReason.trim().length >= 5;
      }
      return true;
    },
    {
      message: 'Alasan penolakan wajib diisi minimal 5 karakter',
      path: ['rejectionReason'],
    }
  );

export type ReviewTemplateInput = z.infer<typeof reviewTemplateSchema>;

export const commissionSettingsSchema = z.object({
  platformFeePercentage: z.number().int().min(0).max(100),
  adminServiceFee: z.number().int().min(0).optional(),
  payoutMinimumBalance: z.number().int().min(0).optional(),
  settlementDelayDays: z.number().int().min(0).optional(),
  maxStoreBranches: z.number().int().min(1).max(50).optional(),
  maxTemplateRevisions: z.number().int().min(1).max(20).optional(),
  contactPhone: z
    .string()
    .trim()
    .refine((val) => !val || /^[0-9+() -]{8,20}$/.test(val), {
      message: 'Format nomor telepon tidak valid (minimal 8 digit)',
    })
    .optional(),
  contactEmail: z
    .string()
    .trim()
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: 'Format email tidak valid',
    })
    .optional(),
});

export type CommissionSettingsInput = z.infer<typeof commissionSettingsSchema>;

export const adminWhitelistSchema = z.object({
  name: z.string().min(3, 'Nama minimal 3 karakter'),
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter'),
  confirmPassword: z.string().min(8, 'Konfirmasi sandi minimal 8 karakter'),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Konfirmasi kata sandi tidak cocok",
  path: ["confirmPassword"],
});

export type AdminWhitelistInput = z.infer<typeof adminWhitelistSchema>;

export const adminStatusUpdateSchema = z.object({
  status: z.enum(['active', 'suspended']),
  suspendReason: z.string().optional(),
}).refine(
  (data) => {
    if (data.status === 'suspended') {
      return typeof data.suspendReason === 'string' && data.suspendReason.trim().length >= 5;
    }
    return true;
  },
  {
    message: 'Alasan penangguhan wajib diisi minimal 5 karakter',
    path: ['suspendReason'],
  }
);

export type AdminStatusUpdateInput = z.infer<typeof adminStatusUpdateSchema>;

export const manualTenantRegistrationSchema = z.object({
  role: z.literal('tenant'),
  name: z
    .string({ error: 'Nama lengkap wajib diisi' })
    .trim()
    .min(3, 'Nama minimal 3 karakter')
    .max(100, 'Nama maksimal 100 karakter'),
  phone: z.preprocess(
    (value) => typeof value === 'string' && !value.trim() ? undefined : value,
    phoneField.optional()
  ),
});

export const manualStaffRegistrationSchema = z.object({
  role: z.enum(['designer', 'admin']),
  name: z
    .string({ error: 'Nama lengkap wajib diisi' })
    .trim()
    .min(3, 'Nama minimal 3 karakter')
    .max(100, 'Nama maksimal 100 karakter'),
  email: z
    .string({ error: 'Alamat email wajib diisi' })
    .trim()
    .toLowerCase()
    .email('Format email tidak valid'),
});

export const manualUserRegistrationSchema = z.discriminatedUnion('role', [
  manualTenantRegistrationSchema,
  manualStaffRegistrationSchema,
]);

export type ManualUserRegistrationInput = z.infer<typeof manualUserRegistrationSchema>;

export const grantTenantEmailSchema = z.object({
  email: z
    .string({ error: 'Alamat email wajib diisi' })
    .trim()
    .toLowerCase()
    .min(1, 'Alamat email wajib diisi')
    .email('Format email tidak valid'),
});

export type GrantTenantEmailInput = z.infer<typeof grantTenantEmailSchema>;
