import { formatIDR } from './currency';
import { trackAnalyticsEvent } from './analytics/track';

export const DEFAULT_DEMO_WA_NUMBER = '6281234567890';

export function normalizeWhatsAppNumber(phone?: string | null): string {
  if (!phone) return '';
  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '62' + cleaned.substring(1);
  } else if (cleaned.startsWith('620')) {
    cleaned = '62' + cleaned.substring(3);
  } else if (cleaned.startsWith('8')) {
    cleaned = '62' + cleaned;
  }
  if (cleaned && !cleaned.startsWith('62')) {
    cleaned = '62' + cleaned;
  }
  return cleaned;
}

export function getEffectiveWhatsAppNumber(phone?: string | null): string {
  const formatted = normalizeWhatsAppNumber(phone);
  return formatted || DEFAULT_DEMO_WA_NUMBER;
}

export function isValidWhatsAppNumber(phone?: string | null): boolean {
  const formatted = normalizeWhatsAppNumber(phone);
  return Boolean(formatted && /^628[0-9]{7,12}$/.test(formatted));
}

export function generateWhatsAppLink(phone?: string | null, customText?: string): string {
  if (!isValidWhatsAppNumber(phone)) {
    return '#';
  }
  const formattedPhone = normalizeWhatsAppNumber(phone);
  const message = customText || 'Halo, saya tertarik dengan produk di toko Anda. Boleh minta informasi lebih lanjut?';
  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
}

export function generateWhatsAppOrderUrl(phone: string, productName: string, productPrice?: number, variantInfo?: string): string {
  if (!isValidWhatsAppNumber(phone)) {
    return '#';
  }
  const formattedPhone = normalizeWhatsAppNumber(phone);

  let message = `Halo, saya tertarik dengan produk ${productName}`;
  if (typeof productPrice === 'number') {
    message += ` (${formatIDR(productPrice)})`;
  }
  if (variantInfo) {
    message += `\n*Varian: ${variantInfo}*`;
  }
  message += '.\n\nBerikut detail pesanan saya:\n- Nama:\n- Nomor Telepon:\n- Alamat Lengkap:\n- Opsi Pengantaran:\n- Jumlah Pesanan:\n- Catatan Tambahan:';

  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
}

/**
 * Open WhatsApp link and track wa_click event for analytics.
 * Call this instead of window.open() for WhatsApp links in live storefronts.
 */
export function openWhatsAppWithTracking(
  waLink: string,
  storeId?: string
): void {
  if (!waLink || waLink === '#') {
    return;
  }
  // Fire tracking event without waiting (fire-and-forget)
  if (storeId && typeof window !== 'undefined') {
    trackAnalyticsEvent(storeId, 'wa_click').catch(() => {
      // Silently fail if tracking doesn't work
    });
  }
  
  // Open WhatsApp immediately
  if (typeof window !== 'undefined') {
    window.open(waLink, '_blank');
  }
}


