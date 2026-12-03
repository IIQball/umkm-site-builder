<script lang="ts">
  import type { BankAccount } from '@/types';
  import { Modal, Input, Select, Button } from '@/components/ui';
  import { validateBankAccountFormat } from '@/schemas/designer/bank-account.schema';
  import { BANK_OPTIONS } from './bankBranding.helpers';

  export let showModal = false;
  export let bankAccount: BankAccount | null = null;
  export let inputBankName = 'BCA';
  export let inputAccountNumber = '';
  export let inputHolderName = '';
  export let isLoading = false;
  export let apiError = '';
  export let onSave: () => void = () => {};
  export let onClose: () => void = () => {};

  let touchedNumber = false;
  let touchedHolder = false;

  $: if (!showModal) {
    touchedNumber = false;
    touchedHolder = false;
  }

  $: if (showModal && bankAccount && !inputAccountNumber && !inputHolderName) {
    inputBankName = bankAccount.bankCode || bankAccount.bankName || inputBankName;
  }

  $: validation = validateBankAccountFormat({
    accountNumber: inputAccountNumber,
    accountHolder: inputHolderName,
  });

  $: numberError = touchedNumber || inputAccountNumber.length > 0 ? validation.accountNumberError : '';
  $: holderError = apiError || (touchedHolder ? validation.accountHolderError : '');
  $: canSubmit = !isLoading && validation.isValid;

  const handleSave = () => {
    touchedNumber = true;
    touchedHolder = true;
    if (!validation.isValid) return;
    onSave();
  };
</script>

<Modal
  bind:open={showModal}
  size="sm"
  on:close={onClose}
>
  <svelte:fragment slot="header">
    <div class="flex items-center gap-3">
      <div class="w-10 h-10 rounded-2xl bg-main text-canvas dark:bg-nested flex items-center justify-center flex-shrink-0 shadow-2xs">
        <span class="material-symbols-outlined text-lg">account_balance</span>
      </div>
      <div>
        <h3 class="text-base font-extrabold text-main font-heading leading-tight">
          Tambah Rekening Bank
        </h3>
        <p class="text-2xs text-muted mt-0.5">
          Pilih bank dan masukkan nomor rekening (maksimal 3 rekening terdaftar)
        </p>
      </div>
    </div>
  </svelte:fragment>

  <div class="space-y-4">
    <div class="space-y-3 pt-1">
      <Select
        label="Nama Bank Resmi (9 Bank Didukung)"
        options={BANK_OPTIONS}
        bind:value={inputBankName}
        disabled={isLoading}
        size="sm"
      />

      <div>
        <Input
          label="Nomor Rekening"
          placeholder="Contoh: 7128391829"
          bind:value={inputAccountNumber}
          disabled={isLoading}
          maxlength={16}
          inputmode="numeric"
          on:input={() => (touchedNumber = true)}
          on:blur={() => (touchedNumber = true)}
          size="sm"
          class="font-mono font-bold"
          error={numberError}
        />

        {#if !numberError}
          <p class="mt-1.5 text-xs {validation.accountNumberError ? 'text-muted' : 'text-success font-medium'}">
            {validation.accountNumberError
              ? 'Masukkan 10–16 digit angka tanpa spasi atau tanda baca.'
              : 'Format nomor rekening valid (10–16 digit angka).'}
          </p>
        {/if}
      </div>

      <div>
        <Input
          label="Nama Pemilik Rekening"
          placeholder="Contoh: Budi Santoso"
          bind:value={inputHolderName}
          disabled={isLoading}
          maxlength={100}
          on:input={() => (touchedHolder = true)}
          on:blur={() => (touchedHolder = true)}
          size="sm"
          className="font-semibold"
          error={holderError}
        />
        <p class="mt-1 text-2xs text-muted">
          Pastikan nama pemilik rekening sesuai dengan buku tabungan untuk kelancaran pencairan dana.
        </p>
      </div>
    </div>

    <div class="p-3 bg-nested/80 border border-light rounded-2xl flex items-center gap-2.5">
      <span class="material-symbols-outlined text-xs text-muted flex-shrink-0">lock</span>
      <span class="text-xs text-secondary font-medium leading-relaxed">
        Data rekening disimpan aman dan diverifikasi oleh sistem bank saat proses pencairan dana dilakukan.
      </span>
    </div>
  </div>

  <svelte:fragment slot="footer">
    <Button
      variant="secondary"
      size="sm"
      disabled={isLoading}
      on:click={onClose}
    >
      Batal
    </Button>
    <Button
      variant="orange"
      size="sm"
      disabled={!canSubmit}
      loading={isLoading}
      on:click={handleSave}
    >
      <span class="material-symbols-outlined text-sm">check</span>
      <span>Simpan Rekening</span>
    </Button>
  </svelte:fragment>
</Modal>
