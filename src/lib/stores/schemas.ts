import { z } from 'zod';
import { subdomainField } from '@lib/validators/subdomain';

export const CheckSubdomainInput = z.object({
  subdomain: subdomainField,
});

export const RegisterSubdomainInput = z.object({
  subdomain: subdomainField,
  googleMapsUrl: z.string().url('URL Google Maps tidak valid'),
  tenantId: z.string().optional(),
});

const optionalWaNumberField = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || /^628[0-9]{7,12}$/.test(val),
    'Nomor WhatsApp tidak valid. Gunakan format 628...'
  )
  .optional()
  .default('');

const settingsWaNumberField = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || /^628[0-9]{7,12}$/.test(val),
    'Nomor WhatsApp tidak valid. Gunakan format 628...'
  )
  .optional();

export const OnboardStoreInput = z.object({
  subdomain: subdomainField,
  name: z.string().min(3, 'Nama toko minimal 3 karakter').max(100, 'Nama toko maksimal 100 karakter'),
  categoryId: z.string().min(1, 'Kategori bisnis wajib dipilih'),
  waNumber: optionalWaNumberField,
  googleMapsUrl: z.string().url('URL Google Maps tidak valid'),
  address: z.string().trim().optional().default(''),
  regionData: z.record(z.string(), z.any()).optional(),
  templateId: z.string().optional(),
  tenantId: z.string().optional(),
  customization: z.record(z.string(), z.any()).optional(),
});

export const StoreSettingsInput = z.object({
  name: z.string().min(3, 'Nama toko minimal 3 karakter').max(100, 'Nama toko maksimal 100 karakter'),
  waNumber: settingsWaNumberField,
  googleMapsUrl: z.string().url('URL Google Maps tidak valid').optional().or(z.literal('')),
  address: z.string().optional(),
  categoryId: z.string().optional(),
  regionData: z.record(z.string(), z.any()).optional(),
  templateId: z.string().optional(),
  isOpen: z.boolean().optional(),
  waCheckoutTemplate: z.string().optional(),
  storeId: z.string().optional(),
  customization: z.record(z.string(), z.any()).optional(),
});

export const StoreStatusInput = z.object({
  isOpen: z.boolean(),
});

export type CheckSubdomainInput = z.infer<typeof CheckSubdomainInput>;
export type RegisterSubdomainInput = z.infer<typeof RegisterSubdomainInput>;
export type OnboardStoreInput = z.infer<typeof OnboardStoreInput>;
export type StoreSettingsInput = z.infer<typeof StoreSettingsInput>;
export type StoreStatusInput = z.infer<typeof StoreStatusInput>;
