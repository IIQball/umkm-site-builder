import { apiFetch } from '@/lib/api/parse-response';
import { authClient } from '@/lib/auth-client';

export interface CreatedTenantSummary {
  id: string;
  name: string;
  phone: string;
}

export async function registerTenantByPhone(params: {
  name: string;
  phone: string;
}): Promise<{ ok: boolean; data?: CreatedTenantSummary; message: string }> {
  const result = await apiFetch<CreatedTenantSummary>('/api/admin/users/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      role: 'tenant',
      name: params.name.trim(),
      phone: params.phone.trim(),
    }),
    fallbackError: 'Gagal mendaftarkan merchant',
  });

  if (!result.success || !result.data) {
    return { ok: false, message: result.message };
  }

  return {
    ok: true,
    data: {
      id: result.data.id,
      name: result.data.name || params.name.trim(),
      phone: result.data.phone || params.phone.trim(),
    },
    message: 'Akun merchant berhasil didaftarkan dan langsung aktif!',
  };
}

export async function registerStaffByEmail(params: {
  role: 'admin' | 'designer';
  name: string;
  email: string;
  roleLabel: string;
}): Promise<{ ok: boolean; warning?: string; message: string }> {
  const cleanName = params.name.trim();
  const cleanEmail = params.email.trim();

  const result = await apiFetch<{ id: string; email?: string }>('/api/admin/users/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      role: params.role,
      name: cleanName,
      email: cleanEmail,
    }),
    fallbackError: 'Gagal mendaftarkan pengguna',
  });

  if (!result.success || !result.data) {
    return { ok: false, message: result.message };
  }

  const redirectUrl = `/auth/activation?uid=${result.data.id}&name=${encodeURIComponent(cleanName)}`;
  const { error } = await authClient.requestPasswordReset({
    email: result.data.email || cleanEmail,
    redirectTo: redirectUrl,
  });

  if (error) {
    return {
      ok: true,
      warning: `Akun berhasil dibuat, tetapi gagal mengirim email aktivasi: ${error.message}`,
      message: '',
    };
  }

  return {
    ok: true,
    message: `Akun ${params.roleLabel} berhasil didaftarkan dan email aktivasi telah dikirim.`,
  };
}
