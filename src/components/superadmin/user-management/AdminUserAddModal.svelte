<script lang="ts">
  import { toast } from '@/lib/toast';
  import { createEventDispatcher } from 'svelte';
  import { Button, Input, Modal } from '@/components/ui';
  import {
    PHONE_MAX_LENGTH,
    PHONE_MIN_LENGTH,
    validatePhoneInput,
  } from '@/lib/validators/phone';
  import {
    registerStaffByEmail,
    registerTenantByPhone,
    type CreatedTenantSummary,
  } from './userAddModal.helpers';

  export let isOpen = false;
  export let currentUser: { role?: string; id?: string } | null = null;
  export let forceRole: 'tenant' | 'admin' | null = null;

  const dispatch = createEventDispatcher<{ success: void; close: void }>();

  $: selectedRole = forceRole
    ? forceRole
    : currentUser?.role === 'superadmin'
      ? 'admin'
      : 'tenant';
  $: isTenantRegistration = selectedRole === 'tenant';
  $: roleLabel = selectedRole === 'admin' ? 'Admin' : 'Merchant';
  $: roleIcon = selectedRole === 'admin' ? 'manage_accounts' : 'storefront';

  let newName = '';
  let newPhone = '';
  let newEmail = '';
  let phoneTouched = false;
  let isSubmitting = false;
  let createdTenant: CreatedTenantSummary | null = null;

  $: phoneValidation = validatePhoneInput(newPhone);
  $: phoneError =
    phoneTouched && !phoneValidation.valid ? phoneValidation.error : '';

  const close = () => {
    if (isSubmitting) return;
    const hadCreated = Boolean(createdTenant);
    dispatch('close');
    if (hadCreated) {
      dispatch('success');
    }
    setTimeout(resetForm, 300);
  };

  const resetForm = () => {
    newName = '';
    newPhone = '';
    newEmail = '';
    phoneTouched = false;
    createdTenant = null;
  };

  const handleAdd = async () => {
    if (isTenantRegistration) {
      phoneTouched = true;
      if (newName.trim().length < 3) {
        toast.error('Nama lengkap pemilik usaha minimal 3 karakter');
        return;
      }
      if (!phoneValidation.valid) {
        toast.error(phoneValidation.error || 'Format nomor HP tidak valid');
        return;
      }

      isSubmitting = true;
      try {
        const res = await registerTenantByPhone({ name: newName, phone: newPhone });
        if (res.ok && res.data) {
          toast.success(res.message);
          createdTenant = res.data;
        } else {
          toast.error(res.message);
        }
      } catch {
        toast.error('Terjadi kesalahan jaringan');
      } finally {
        isSubmitting = false;
      }
      return;
    }

    if (!newName || !newEmail) return;

    isSubmitting = true;
    try {
      const res = await registerStaffByEmail({
        role: selectedRole as 'admin' | 'designer',
        name: newName,
        email: newEmail,
        roleLabel,
      });

      if (res.ok) {
        if (res.warning) toast.error(res.warning);
        else toast.success(res.message);
        resetForm();
        dispatch('success');
      } else {
        toast.error(res.message);
      }
    } catch {
      toast.error('Terjadi kesalahan jaringan');
    } finally {
      isSubmitting = false;
    }
  };

  const finishTenantFlow = () => {
    resetForm();
    dispatch('success');
  };
</script>

<Modal open={isOpen} on:close={close} size="md">
  <svelte:fragment slot="header">
    <div class="flex items-center gap-3">
      <div class="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 shadow-2xs">
        <span class="material-symbols-outlined text-lg">{roleIcon}</span>
      </div>
      <div>
        <h3 class="text-base font-extrabold text-main font-heading leading-tight">
          {createdTenant
            ? 'Merchant Berhasil Didaftarkan'
            : isTenantRegistration
              ? 'Daftarkan Merchant Baru'
              : `Tambah ${roleLabel} Baru`}
        </h3>
        <p class="text-2xs text-muted mt-0.5">
          {#if createdTenant}
            Akun pemilik usaha langsung aktif. Anda dapat langsung mendaftarkan tokonya.
          {:else if isTenantRegistration}
            Daftarkan akun pemilik usaha menggunakan nomor HP tanpa email. Akun langsung aktif.
          {:else}
            Kirimkan link undangan registrasi ke email calon {roleLabel.toLowerCase()} baru untuk aktivasi akun.
          {/if}
        </p>
      </div>
    </div>
  </svelte:fragment>

  {#if createdTenant}
    <div class="space-y-4 pt-1">
      <div class="rounded-2xl border border-success/30 bg-success/5 p-4 space-y-2">
        <div class="flex items-center gap-2 text-success font-bold text-sm">
          <span class="material-symbols-outlined text-lg">check_circle</span>
          <span>Akun Merchant Langsung Aktif</span>
        </div>
        <p class="text-xs text-main leading-relaxed">
          Pemilik usaha <strong>{createdTenant.name}</strong> ({createdTenant.phone})
          sudah aktif dan siap untuk dibuatkan toko UMKM.
        </p>
      </div>

      <div class="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-light">
        <Button variant="secondary" size="sm" class="rounded-xl font-bold" on:click={finishTenantFlow}>
          Nanti Saja
        </Button>
        <Button href={`/onboarding?tenantId=${createdTenant.id}`} variant="primary" size="sm" class="rounded-xl font-bold">
          <span class="material-symbols-outlined text-sm mr-1">storefront</span>
          <span>Lanjut Daftarkan Toko</span>
        </Button>
      </div>
    </div>
  {:else}
    <form on:submit|preventDefault={handleAdd} class="space-y-4 pt-1">
      <Input
        id="inv_name"
        label={isTenantRegistration ? 'Nama Lengkap Pemilik Usaha' : 'Nama Lengkap'}
        autocomplete="name"
        bind:value={newName}
        disabled={isSubmitting}
        required
        minlength={3}
        maxlength={100}
        placeholder="Contoh: Budi Santoso"
        size="md"
      />

      {#if isTenantRegistration}
        <Input
          id="inv_phone"
          type="tel"
          inputmode="numeric"
          label="Nomor HP Pemilik Usaha"
          autocomplete="tel"
          bind:value={newPhone}
          on:input={() => (phoneTouched = true)}
          disabled={isSubmitting}
          required
          minlength={PHONE_MIN_LENGTH}
          maxlength={PHONE_MAX_LENGTH}
          error={phoneError}
          helper={`Wajib ${PHONE_MIN_LENGTH}–${PHONE_MAX_LENGTH} digit angka (contoh: 081234567890). Tidak boleh huruf, spasi, atau simbol.`}
          placeholder="081234567890"
          size="md"
        />

        <div class="bg-nested border border-light rounded-xl p-3.5 text-xs text-main leading-relaxed font-sans">
          Akun merchant akan <strong>langsung aktif</strong> tanpa email dan tanpa menunggu verifikasi kata sandi. Email dapat ditambahkan nanti jika pemilik atau keluarga membutuhkan akses login mandiri.
        </div>
      {:else}
        <Input
          id="inv_email"
          type="email"
          label="Alamat Email"
          autocomplete="email"
          bind:value={newEmail}
          disabled={isSubmitting}
          required
          placeholder="budi@email.com"
          size="md"
        />

        <div class="bg-nested border border-light rounded-xl p-3.5 text-xs text-main leading-relaxed font-sans">
          Sistem akan mengirimkan link aktivasi ke
          {#if newEmail}<strong class="font-bold text-main">{newEmail}</strong>{:else}<span class="text-secondary italic">alamat email di atas</span>{/if}.
          Pengguna dapat membuat kata sandi mereka secara mandiri melalui link tersebut.
        </div>
      {/if}

      <div class="flex items-center justify-end gap-2 pt-3 border-t border-light">
        <Button variant="secondary" size="sm" class="rounded-xl font-bold" on:click={close} disabled={isSubmitting}>
          Batal
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          class="rounded-xl font-bold"
          disabled={isSubmitting || newName.trim().length < 3 || (isTenantRegistration ? !phoneValidation.valid : !newEmail.trim())}
          loading={isSubmitting}
        >
          {isSubmitting ? (isTenantRegistration ? 'Mendaftarkan...' : 'Mengirim...') : (isTenantRegistration ? 'Daftarkan & Aktifkan' : 'Kirim Undangan')}
        </Button>
      </div>
    </form>
  {/if}
</Modal>
