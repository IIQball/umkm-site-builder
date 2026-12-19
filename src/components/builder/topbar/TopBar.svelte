<script lang="ts">
  import {
    Save,
    Send,
    CheckCircle2,
    ArrowLeft,
    Bug,
    Sun,
    Moon,
  } from 'lucide-svelte';
  import { openBugReportModal } from '@/components/common/bugReport.helpers';
  import { editorStore, canvasStore } from '../stores/editorStore';
  import SubmitReviewModal from './SubmitReviewModal.svelte';
  import TopBarViewportControls from './TopBarViewportControls.svelte';
  import { Badge, Button, Modal } from '@/components/ui';

  export let templateId: string = '';
  export let templateName: string = 'Template';
  export let templatePrice: number = 0;
  export let templateDescription: string | null | undefined = '';
  export let templateThumbnailUrl: string | null | undefined = '';
  export let templateCategoryName: string | null | undefined = 'Umum';
  export let platformFeePercentage: number = 30;
  export let status: string = 'draft';
  export let rejectionReason: string | null | undefined = undefined;
  export let revisionCount: number = 0;
  export let viewMode: 'desktop' | 'tablet' | 'mobile' = 'desktop';
  export let isDirty: boolean = false;
  export let saving: boolean = false;
  export let saveSuccess: boolean = false;
  export let onViewModeChange: (mode: 'desktop' | 'tablet' | 'mobile') => void;
  export let onSave: () => void;
  export let onSubmit: (revisionNotes?: string) => Promise<boolean | void> = async () => {};

  let isSubmitModalOpen = false;
  let isRejectionModalOpen = false;
  let isEditingName = false;
  let nameInputValue = templateName;

  $: nameInputValue = templateName;

  const focus = (el: HTMLInputElement) => el.focus();

  const handleNameSave = () => {
    isEditingName = false;
    if (nameInputValue.trim() && nameInputValue.trim() !== templateName) {
      editorStore.updateTemplateName(nameInputValue.trim());
    }
  };

  const getStatusBadge = (s: string) => {
    switch (s) {
      case 'draft':
        return { label: 'Draft', variant: 'amber' as const };
      case 'pending':
        return { label: 'Menunggu Review', variant: 'sky' as const };
      case 'approved':
        return { label: 'Disetujui', variant: 'emerald' as const };
      case 'rejected':
        return { label: 'Ditolak', variant: 'error' as const };
      default:
        return { label: s, variant: 'slate' as const };
    }
  };

  $: badge = getStatusBadge(status);
</script>

<header class="h-14 bg-card border-b border-light px-4 flex items-center justify-between flex-shrink-0 select-none text-main transition-colors z-30">
  <!-- Left info & Editable Title -->
  <div class="flex items-center gap-2.5 min-w-0">
    <Button
      href={templateId ? `/builder/new?id=${templateId}` : '/designer/templates'}
      variant="secondary"
      size="xs"
      title="Kembali ke Studio Inisialisasi Template"
    >
      <ArrowLeft size={13} />
      <span class="hidden sm:inline">Kembali</span>
    </Button>

    <div class="h-4 w-px bg-nested border-r border-light"></div>

    {#if isEditingName}
      <input
        type="text"
        bind:value={nameInputValue}
        on:blur={handleNameSave}
        on:keydown={(e) => e.key === 'Enter' && handleNameSave()}
        class="text-xs font-semibold text-main bg-nested border border-primary rounded px-2 py-1 focus:outline-none max-w-xs"
        use:focus
      />
    {:else}
      <Button
        type="button"
        variant="ghost"
        size="xs"
        on:click={() => (isEditingName = true)}
        class="!p-1 !h-auto !min-h-0 text-xs sm:text-sm font-semibold text-main truncate hover:text-primary hover:bg-nested rounded text-left max-w-[140px] sm:max-w-[220px]"
        title="Klik untuk mengubah nama template"
      >
        {templateName}
      </Button>
    {/if}

    {#if status === 'rejected'}
      <button
        type="button"
        on:click={() => (isRejectionModalOpen = true)}
        class="inline-flex cursor-pointer hover:opacity-85 active:scale-95 transition-all rounded-full focus:outline-none focus:ring-2 focus:ring-error/40"
        title="Klik untuk melihat alasan penolakan"
        aria-label="Lihat alasan penolakan template"
      >
        <Badge variant={badge.variant} size="sm" className="capitalize">
          {badge.label}
        </Badge>
      </button>
    {:else}
      <Badge variant={badge.variant} size="sm" className="hidden sm:inline-flex capitalize">
        {badge.label}
      </Badge>
    {/if}
  </div>

  <!-- Center: Viewport Controls & Grid Guides -->
  <TopBarViewportControls
    {viewMode}
    {onViewModeChange}
  />

  <!-- Right actions -->
  <div class="flex items-center gap-2">
    <Button
      type="button"
      variant="ghost"
      size="sm"
      on:click={openBugReportModal}
      class="!p-2 !h-auto !min-h-0 rounded-lg text-secondary hover:text-main hover:bg-nested border border-light transition-colors"
      aria-label="Laporkan masalah atau bug"
      title="Laporkan Masalah / Bug"
    >
      <Bug size={14} class="text-primary" />
    </Button>

    <!-- Theme Toggle -->
    <Button
      type="button"
      variant="ghost"
      size="sm"
      on:click={() => canvasStore.toggleEditorTheme()}
      class="!p-2 !h-auto !min-h-0 rounded-lg text-secondary hover:text-main hover:bg-nested border border-light transition-colors"
      aria-label="Ubah tema editor"
      title={$canvasStore.editorTheme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
    >
      {#if $canvasStore.editorTheme === 'dark'}
        <Sun size={14} class="text-warning" />
      {:else}
        <Moon size={14} class="text-secondary" />
      {/if}
    </Button>

    <!-- Save Status / Button -->
    <Button
      variant={saveSuccess ? 'secondary' : isDirty ? 'primary' : 'secondary'}
      size="sm"
      loading={saving}
      disabled={saving}
      on:click={onSave}
      class={saveSuccess ? '!bg-success/10 !text-success !border-success/20' : ''}
      title={isDirty ? 'Ada perubahan belum disimpan (Ctrl+S)' : 'Semua perubahan tersimpan'}
    >
      {#if !saving}
        {#if saveSuccess}
          <CheckCircle2 size={13} />
          <span class="hidden sm:inline">Tersimpan</span>
        {:else}
          <Save size={13} />
          <span class="hidden sm:inline">{isDirty ? 'Simpan' : 'Tersimpan'}</span>
        {/if}
      {:else}
        <span class="hidden sm:inline">Menyimpan...</span>
      {/if}
    </Button>

    <!-- Ajukan Kurasi (Review) Button -->
    {#if status === 'draft' || status === 'rejected'}
      <Button
        variant="dark"
        size="sm"
        on:click={() => (isSubmitModalOpen = true)}
        title="Ajukan template ke admin untuk ditinjau"
      >
        <Send size={13} />
        <span class="hidden sm:inline">Ajukan Review</span>
      </Button>
    {/if}
  </div>
</header>

<SubmitReviewModal
  isOpen={isSubmitModalOpen}
  {templateId}
  {templateName}
  {templatePrice}
  {templateDescription}
  {templateThumbnailUrl}
  {templateCategoryName}
  {status}
  {rejectionReason}
  {revisionCount}
  initialPlatformFeePercentage={platformFeePercentage}
  onClose={() => (isSubmitModalOpen = false)}
  onConfirm={async (notes) => {
    const res = await onSubmit(notes);
    isSubmitModalOpen = false;
    return res;
  }}
/>

<Modal
  bind:open={isRejectionModalOpen}
  title="Alasan Penolakan Template"
  description="Perbaiki catatan berikut lalu ajukan ulang untuk ditinjau admin."
  size="md"
  on:close={() => (isRejectionModalOpen = false)}
>
  <div class="p-4 rounded-xl bg-error/10 border border-error/25 text-sm text-main leading-relaxed whitespace-pre-line">
    {rejectionReason?.trim() || 'Desain atau konfigurasi template memerlukan penyesuaian. Silakan periksa kembali dan ajukan ulang.'}
  </div>
  <svelte:fragment slot="footer">
    <Button variant="secondary" size="sm" on:click={() => (isRejectionModalOpen = false)}>
      Tutup
    </Button>
    <Button
      variant="dark"
      size="sm"
      on:click={() => {
        isRejectionModalOpen = false;
        isSubmitModalOpen = true;
      }}
    >
      <Send size={13} />
      <span>Ajukan Ulang</span>
    </Button>
  </svelte:fragment>
</Modal>

