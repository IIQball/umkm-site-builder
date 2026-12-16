import type { RegionData, SavedOnboardingState } from './onboarding.types';
import { apiFetch, parseApiResponse } from '@/lib/api/parse-response';

export const DEFAULT_WA_CHECKOUT_TEMPLATE =
  'Halo, saya ingin bertanya seputar produk di toko Anda. Boleh minta informasi lebih lanjut?';

export const DEFAULT_REGION: RegionData = {
  province: 'Jawa Timur',
  city: 'Banyuwangi',
  district: '',
  subDistrict: '',
  hamlet: '',
  street: '',
};

export interface StoreInfoValidationInput {
  storeName: string;
  categoryId: string;
  waNumber: string;
  googleMapsUrl: string;
  address: string;
  regionData: RegionData;
}

export function validateStoreInfo(data: StoreInfoValidationInput): {
  isValid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  let isValid = true;

  if (!data.storeName || data.storeName.trim().length < 3) {
    errors.storeName = 'Nama toko minimal 3 karakter';
    isValid = false;
  } else if (data.storeName.trim().length > 100) {
    errors.storeName = 'Nama toko maksimal 100 karakter';
    isValid = false;
  }

  if (!data.categoryId) {
    errors.categoryId = 'Kategori bisnis wajib dipilih';
    isValid = false;
  }

  const trimmedWa = data.waNumber?.trim() || '';
  if (trimmedWa && !/^628[0-9]{7,12}$/.test(trimmedWa)) {
    errors.waNumber = 'Nomor WhatsApp tidak valid. Gunakan format 628...';
    isValid = false;
  }

  if (!data.googleMapsUrl || !data.googleMapsUrl.trim()) {
    errors.googleMapsUrl = 'Link Google Maps wajib diisi';
    isValid = false;
  } else {
    try {
      new URL(data.googleMapsUrl.trim());
    } catch {
      errors.googleMapsUrl = 'URL Google Maps tidak valid';
      isValid = false;
    }
  }

  return { isValid, errors };
}

export async function checkSubdomainAvailability(
  val: string,
  signal?: AbortSignal
): Promise<{
  status: 'available' | 'taken' | 'invalid' | 'error';
  message: string;
} | null> {
  try {
    const res = await fetch('/api/stores/check-subdomain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subdomain: val }),
      signal,
    });

    if (res.status === 401) {
      return { status: 'error', message: 'Sesi kedaluwarsa. Silakan masuk kembali.' };
    }

    if (res.status === 429) {
      return { status: 'error', message: 'Terlalu sering memeriksa. Mohon tunggu beberapa detik.' };
    }

    const parsed = await parseApiResponse<{ available?: boolean }>(res, 'Validasi subdomain gagal');
    if (!parsed.success) {
      return { status: 'invalid', message: parsed.message };
    }

    if (parsed.data?.available) {
      return { status: 'available', message: 'Subdomain tersedia' };
    }
    return { status: 'taken', message: 'Subdomain sudah digunakan' };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null;
    }
    return { status: 'error', message: 'Gagal memeriksa ketersediaan' };
  }
}

export interface OnboardPayload {
  subdomain: string;
  name: string;
  categoryId: string;
  waNumber: string;
  googleMapsUrl: string;
  address: string;
  regionData: RegionData;
  templateId?: string;
  tenantId?: string;
  customization?: Record<string, unknown>;
}

export async function submitOnboardStore(payload: OnboardPayload): Promise<{
  ok: boolean;
  storeId?: string;
  error?: string;
  code?: string;
}> {
  try {
    const result = await apiFetch<{ storeId?: string }>('/api/stores/onboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      fallbackError: 'Gagal membuat toko',
    });

    if (result.status === 401) {
      window.location.href = '/auth/login';
      return { ok: false, error: 'Unauthorized' };
    }

    if (!result.success) {
      return {
        ok: false,
        error: result.message,
        code: result.errorCode,
      };
    }
    return { ok: true, storeId: result.data?.storeId };
  } catch {
    return { ok: false, error: 'Terjadi kesalahan sistem. Silakan coba lagi.' };
  }
}

export interface UpdateStorePayload {
  storeId: string;
  name: string;
  categoryId: string;
  waNumber: string;
  googleMapsUrl: string;
  address: string;
  regionData: RegionData;
  templateId?: string;
  isOpen?: boolean;
  waCheckoutTemplate?: string;
  customization?: Record<string, unknown>;
}

export async function submitUpdateStore(payload: UpdateStorePayload): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const endpoint = `/api/stores/settings?storeId=${encodeURIComponent(payload.storeId)}`;
    const result = await apiFetch(endpoint, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      fallbackError: 'Gagal menyimpan pengaturan toko',
    });

    if (result.status === 401) {
      window.location.href = '/auth/login';
      return { ok: false, error: 'Unauthorized' };
    }

    if (!result.success) {
      return {
        ok: false,
        error: result.message,
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Terjadi kesalahan sistem. Silakan coba lagi.' };
  }
}

export const ONBOARDING_STORAGE_KEY = 'onboarding_state';

export function loadSavedOnboardingState(): SavedOnboardingState | null {
  try {
    const saved = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    return saved ? (JSON.parse(saved) as SavedOnboardingState) : null;
  } catch {
    localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    return null;
  }
}

export function saveOnboardingState(data: SavedOnboardingState): void {
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota/security errors
  }
}

export function clearOnboardingState(): void {
  try {
    localStorage.removeItem(ONBOARDING_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export const TEMPLATE_SWITCH_LIMIT = 5;
export const TEMPLATE_SWITCH_WINDOW_MS = 10_000;
export const TEMPLATE_SWITCH_COOLDOWN_MS = 5_000;

export interface TemplateSwitchGuardState {
  timestamps: number[];
  blockedUntil: number;
}

/** Evaluates whether a template switch is allowed under a sliding-window rate limit. */
export function evaluateTemplateSwitch(
  state: TemplateSwitchGuardState,
  now: number = Date.now(),
  maxSwitches: number = TEMPLATE_SWITCH_LIMIT,
  windowMs: number = TEMPLATE_SWITCH_WINDOW_MS,
  cooldownMs: number = TEMPLATE_SWITCH_COOLDOWN_MS
): { allowed: boolean; nextState: TemplateSwitchGuardState; retryAfterSeconds: number } {
  if (now < state.blockedUntil) {
    return {
      allowed: false,
      nextState: state,
      retryAfterSeconds: Math.max(1, Math.ceil((state.blockedUntil - now) / 1000)),
    };
  }

  const recent = state.timestamps.filter((ts) => now - ts < windowMs);
  if (recent.length >= maxSwitches) {
    return {
      allowed: false,
      nextState: { timestamps: [], blockedUntil: now + cooldownMs },
      retryAfterSeconds: Math.max(1, Math.ceil(cooldownMs / 1000)),
    };
  }

  return {
    allowed: true,
    nextState: { timestamps: [...recent, now], blockedUntil: 0 },
    retryAfterSeconds: 0,
  };
}

/** Manages template-switch anti-spam cooldown state and countdown timer for UI pickers. */
export function createTemplateSwitchGuard(
  onCooldownChange: (seconds: number) => void,
  options?: { maxSwitches?: number; windowMs?: number; cooldownMs?: number }
) {
  let state: TemplateSwitchGuardState = { timestamps: [], blockedUntil: 0 };
  let timer: ReturnType<typeof setInterval> | null = null;

  const stopTimer = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const syncCooldown = () => {
    const remaining =
      state.blockedUntil > Date.now()
        ? Math.max(1, Math.ceil((state.blockedUntil - Date.now()) / 1000))
        : 0;
    onCooldownChange(remaining);
    if (remaining === 0) stopTimer();
  };

  return {
    attemptSwitch(currentId: string, nextId: string, onAllow: (id: string) => void) {
      if (!nextId || nextId === currentId) return;

      const result = evaluateTemplateSwitch(
        state,
        Date.now(),
        options?.maxSwitches,
        options?.windowMs,
        options?.cooldownMs
      );
      state = result.nextState;

      if (!result.allowed) {
        onCooldownChange(result.retryAfterSeconds);
        if (!timer) {
          timer = setInterval(syncCooldown, 1000);
        }
        return;
      }

      onCooldownChange(0);
      onAllow(nextId);
    },
    destroy: stopTimer,
  };
}

export const MAX_ONBOARDING_TEMPLATES = 3;

export interface OnboardingTemplateCandidate {
  id: string;
  price?: number | null;
  isOwned?: boolean;
}

/**
 * Selects up to 3 onboarding templates: owned/purchased first (paid before claimed free),
 * active store template when present, then free templates to fill remaining slots.
 */
export function selectOnboardingTemplates<T extends OnboardingTemplateCandidate>(params: {
  ownedTemplates: T[];
  freeTemplates: T[];
  activeTemplate?: T | null;
  fallbackTemplates?: T[];
  limit?: number;
}): T[] {
  const limit = params.limit ?? MAX_ONBOARDING_TEMPLATES;
  const result: T[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: T | null | undefined, asOwned?: boolean) => {
    if (!item || seen.has(item.id) || result.length >= limit) return;
    seen.add(item.id);
    result.push(asOwned === undefined ? item : { ...item, isOwned: asOwned });
  };

  const sortedOwned = [...params.ownedTemplates].sort((a, b) => {
    const aPaid = (a.price ?? 0) > 0 ? 1 : 0;
    const bPaid = (b.price ?? 0) > 0 ? 1 : 0;
    return bPaid - aPaid;
  });

  for (const tpl of sortedOwned) {
    pushUnique(tpl, true);
  }

  if (params.activeTemplate) {
    pushUnique(params.activeTemplate);
  }

  for (const tpl of params.freeTemplates) {
    pushUnique(tpl, false);
  }

  for (const tpl of params.fallbackTemplates ?? []) {
    pushUnique(tpl, false);
  }

  return result;
}

/** Builds the tenant/admin template gallery URL preserving store or tenant context. */
export function getTemplateGalleryHref(storeId?: string, tenantId?: string): string {
  if (storeId) return `/dashboard/templates?storeId=${encodeURIComponent(storeId)}`;
  if (tenantId) return `/dashboard/templates?tenantId=${encodeURIComponent(tenantId)}`;
  return '/dashboard/templates';
}
