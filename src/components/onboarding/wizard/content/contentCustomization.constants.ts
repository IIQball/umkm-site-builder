/**
 * =============================================================================
 * CATATAN ARSIP / STATUS FITUR (TA FOKUS: TEMPLATE BUILDER):
 * File ini sengaja disembunyikan sementara dari alur Onboarding untuk keperluan
 * fokus topik Tugas Akhir (TA) mahasiswa: "Modul Template Builder (Section-Based)".
 * Pada skenario ini, kustomisasi konten & gaya (warna, tipografi, teks seksi) diserahkan
 * sepenuhnya kepada modul Template Builder & Designer Studio, bukan di onboarding.
 *
 * JANGAN DIHAPUS. File ini tetap dipertahankan sebagai modul kustomisasi konten
 * bawaan (legacy/fallback) atau untuk re-integrasi masa depan.
 * =============================================================================
 */
export {
  MAX_TITLE_WORDS,
  MAX_DESCRIPTION_WORDS,
  countWords,
  clampWords,
} from '@/lib/utils/text';

export const ICON_CHOICES = [
  { label: 'Keamanan / Garansi', value: 'ShieldCheck' },
  { label: 'Pengiriman Cepat', value: 'Truck' },
  { label: 'Chat & WhatsApp', value: 'MessageCircle' },
  { label: 'Kualitas Juara', value: 'Award' },
  { label: 'Pelayanan Cepat', value: 'Clock' },
  { label: 'Favorit / Disukai', value: 'Heart' },
  { label: 'Bintang / Terpercaya', value: 'Star' },
  { label: 'Spesial & Baru', value: 'Sparkles' },
];

export const COLOR_PALETTES = [
  { name: 'Sky Blue', hex: '#0ea5e9' },
  { name: 'Emerald Green', hex: '#10b981' },
  { name: 'Royal Indigo', hex: '#6366f1' },
  { name: 'Rose Pink', hex: '#f43f5e' },
  { name: 'Warm Amber', hex: '#f59e0b' },
  { name: 'Deep Slate', hex: '#334155' },
];

export const HERO_IMAGE_PRESETS = [
  {
    name: 'Toko Modern',
    url: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80',
  },
  {
    name: 'Kuliner & Makanan',
    url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80',
  },
  {
    name: 'Fashion & Pakaian',
    url: 'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?auto=format&fit=crop&w=1200&q=80',
  },
  {
    name: 'Kerajinan Tangan',
    url: 'https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=1200&q=80',
  },
];
