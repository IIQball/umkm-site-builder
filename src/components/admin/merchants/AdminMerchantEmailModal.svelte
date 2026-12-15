<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import { Button, Input, Modal } from '@/components/ui';
  import { apiFetch } from '@/lib/api/parse-response';
  import { authClient } from '@/lib/auth-client';
  import { toast } from '@/lib/toast';
  import type { AssistedStoreItem } from '@/types/admin';

  export let open = false;
  export let store: AssistedStoreItem | null = null;

  const dispatch = createEventDispatcher<{ close: void; success: void }>();

  let email = '';
  let isSubmitting = false;
  let lastStoreUserId: string | null = null;

  $: if (open && store && store.userId !== lastStoreUserId) {
    lastStoreUserId = store.userId;
    email = store.tenantEmail || '';
  }

  $: if (!open) {
    lastStoreUserId = null;
  }

  $: isResendOrUpdate = Boolean(store?.tenantEmail && !store?.tenantEmailVerified);

  const handleClose = () => {
    if (isSubmitting) return;
    email = '';
    dispatch('close');
  };

  const handleSubmit = async () => {
    if (!store || !email.trim()) return;

    isSubmitting = true;
    try {
      const result = await apiFetch<{ id: string; name: string; email: string }>(
        `/api/admin/users/${store.userId}/grant-login`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim() }),
          fallbackError: 'Gagal menambahkan email akses login',
        }
      );

      if (!result.success || !result.data) {
        toast.error(result.message);
        return;
      }

      const targetEmail = result.data.email || email.trim();
      const targetName = result.data.name || store.tenantName || 'Merchant';
      const redirectUrl = `/auth/activation?uid=${store.userId}&name=${encodeURIComponent(targetName)}`;

      const { error } = await authClient.requestPasswordReset({
        email: targetEmail,
        redirectTo: redirectUrl,
      });

      if (error) {
        toast.error(
          `Email berhasil disimpan, tetapi gagal mengirim email verifikasi: ${error.message}`
        );
      } else {
        toast.success(
          'Email berhasil ditambahkan dan tautan verifikasi login telah dikirim ke pemilik/pengelola.'
        );
      }

      dispatch('success');
    } catch {
      toast.error('Terjadi kesalahan jaringan');
    } finally {
      isSubmitting = false;
    }
  };
</script>

<Modal {open} on:close={handleClose} size="md">
  <svelte:fragment slot="header">
    <div class="flex items-center gap-3">
      <div
        class="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 shadow-2xs"
      >
        <span class="material-symbols-outlined text-lg">mark_email_unread</span>
      </div>
      <div>
        <h3 class="text-base font-extrabold text-main font-heading leading-tight">
          {isResendOrUpdate
            ? 'Perbarui / Kirim Ulang Verifikasi Email'
            : 'Beri Akses Login Merchant'}
        </h3>
        <p class="text-2xs text-muted mt-0.5">
          Tambahkan alamat email pemilik atau keluarga agar dapat verifikasi dan
          mengelola akun sendiri.
        </p>
      </div>
    </div>
  </svelte:fragment>

  {#if store}
    <form on:submit|preventDefault={handleSubmit} class="space-y-4 pt-1">
      <div class="rounded-xl bg-nested border border-light p-3.5 text-xs space-y-1">
        <div class="flex items-center justify-between gap-2">
          <span class="text-secondary">Pemilik Usaha:</span>
          <span class="font-bold text-main">{store.tenantName || 'Merchant'}</span>
        </div>
        {#if store.tenantPhone}
          <div class="flex items-center justify-between gap-2">
            <span class="text-secondary">Nomor HP:</span>
            <span class="font-mono text-main">{store.tenantPhone}</span>
          </div>
        {/if}
        <div class="flex items-center justify-between gap-2">
          <span class="text-secondary">Toko UMKM:</span>
          <span class="font-semibold text-main">{store.name || 'Belum Membuat Toko'}</span>
        </div>
      </div>

      <Input
        id="grant_login_email"
        type="email"
        label="Alamat Email Pemilik / Keluarga"
        autocomplete="email"
        bind:value={email}
        disabled={isSubmitting}
        required
        placeholder="pemilik@email.com"
        helper="Tautan verifikasi & pembuatan kata sandi akan dikirim ke email ini."
        size="md"
      />

      <div class="bg-nested border border-light rounded-xl p-3.5 text-xs text-main leading-relaxed">
        Selama menunggu pemilik/keluarga menyelesaikan verifikasi email dan membuat
        kata sandi, akun dan toko merchant <strong>tetap aktif</strong> serta masih
        dapat Anda kelola.
      </div>

      <div class="flex items-center justify-end gap-2 pt-3 border-t border-light">
        <Button
          variant="secondary"
          size="sm"
          class="rounded-xl font-bold"
          on:click={handleClose}
          disabled={isSubmitting}
        >
          Batal
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          class="rounded-xl font-bold"
          disabled={isSubmitting || !email.trim()}
          loading={isSubmitting}
        >
          {isSubmitting ? 'Mengirim Verifikasi...' : 'Simpan & Kirim Verifikasi'}
        </Button>
      </div>
    </form>
  {/if}
</Modal>
