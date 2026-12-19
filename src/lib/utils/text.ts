export const MAX_TITLE_WORDS = 10;
export const MAX_DESCRIPTION_WORDS = 50;

export function countWords(text?: string | null): number {
  if (!text) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function clampWords(text: string, maxWords = MAX_DESCRIPTION_WORDS): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(' ');
}

const TITLE_KEYS = new Set(['title', 'heading', 'question']);
const DESC_KEYS = new Set(['subtitle', 'subheading', 'description', 'tagline', 'comment', 'answer']);

export function clampCustomizationSectionsText(customization: Record<string, unknown>): void {
  const sections = customization.sections;
  if (!Array.isArray(sections)) return;
  for (const section of sections) {
    if (!section || typeof section !== 'object') continue;
    const props = (section as { props?: Record<string, unknown> }).props;
    if (!props || typeof props !== 'object') continue;
    clampPropsObject(props);
  }
}

function clampPropsObject(obj: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      if (TITLE_KEYS.has(key)) obj[key] = clampWords(value, MAX_TITLE_WORDS);
      else if (DESC_KEYS.has(key)) obj[key] = clampWords(value, MAX_DESCRIPTION_WORDS);
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item === 'object') clampPropsObject(item as Record<string, unknown>);
      }
    }
  }
}

const SUSPICIOUS_IMPERSONATION_RE =
  /(^|[.-])(faceb00k|facbook|fbook-login|sh0pee|shoppe-promo|t0k0pedia|tokped-promo|instagr4m|wh4tsapp|wa-verify|paypa1|g00gle|laz4da|bukal4pak)([.-]|$)/i;

export function validateSafeExternalUrl(raw: string): { ok: boolean; normalized: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, normalized: '' };
  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return { ok: true, normalized: trimmed };
  }
  if (/^http:\/\//i.test(trimmed)) {
    return { ok: false, normalized: trimmed, error: 'Gunakan https:// (http:// tidak diizinkan demi keamanan).' };
  }
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { ok: false, normalized: trimmed, error: 'Skema tautan tidak aman dan ditolak.' };
  }
  // Reject non-ASCII homograph lookalikes in host before URL punycode conversion
  const hostPart = trimmed.replace(/^https:\/\//i, '').split(/[/?#]/)[0] || '';
  if ([...hostPart].some((ch) => ch.charCodeAt(0) > 127)) {
    return { ok: false, normalized: trimmed, error: 'Terdeteksi karakter menyerupai huruf palsu (homograph/phishing).' };
  }
  if (hostPart.includes('@')) {
    return { ok: false, normalized: trimmed, error: 'Format tautan dengan @ mencurigakan dan ditolak.' };
  }
  const candidate = /^https:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return { ok: false, normalized: trimmed, error: 'Format tautan tidak aman.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host.includes('xn--') ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
      host.startsWith('[') ||
      !host.includes('.')
    ) {
      return { ok: false, normalized: trimmed, error: 'Domain tautan mencurigakan / tidak diizinkan.' };
    }
    if (SUSPICIOUS_IMPERSONATION_RE.test(host)) {
      return { ok: false, normalized: trimmed, error: 'Domain terindikasi menyerupai situs populer (risiko phishing).' };
    }
    return { ok: true, normalized: parsed.toString() };
  } catch {
    return { ok: false, normalized: trimmed, error: 'Format tautan URL tidak valid.' };
  }
}
