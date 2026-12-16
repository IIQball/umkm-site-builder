<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import { AlertTriangle, ArrowRight, Plus } from "lucide-svelte";
  import { Badge, Button } from "@/components/ui";

  export let remainingDepositUsd: number = 0;
  export let href: string | null = null;
  export let showTopUpAction: boolean = false;
  export let showLowWarning: boolean = false;

  const dispatch = createEventDispatcher<{ topUp: void }>();

  $: isDepleted = remainingDepositUsd <= 0;
  $: isLow = !isDepleted && showLowWarning && remainingDepositUsd < 5;
</script>

{#if isDepleted}
  {#if href}
    <a
      {href}
      class="block w-full rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-error group"
    >
      <div
        class="p-4 sm:p-5 rounded-3xl bg-error/10 border border-error/30 hover:border-error/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm transition-colors"
      >
        <div class="flex items-start gap-3.5">
          <div class="w-10 h-10 rounded-2xl bg-error/20 text-error flex items-center justify-center flex-shrink-0 mt-0.5">
            <AlertTriangle size={22} />
          </div>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-sm sm:text-base font-bold text-main font-heading">
                PERINGATAN KRITIS: Saldo Kuota Token AI Platform Habis! ($0.00 USD)
              </h3>
              <Badge variant="error" size="sm" dot={false}>Darurat</Badge>
            </div>
            <p class="text-xs sm:text-body-sm text-secondary mt-1 leading-relaxed">
              Seluruh transaksi checkout paket kredit AI oleh tenant diblokir otomatis untuk mencegah overbooking. Segera lakukan top up saldo deposit AI platform agar layanan pembuatan desain visual AI tetap berjalan normal.
            </p>
          </div>
        </div>
        <span class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-error shrink-0 group-hover:translate-x-0.5 transition-transform">
          <span>Kelola Deposit AI</span>
          <ArrowRight size={16} />
        </span>
      </div>
    </a>
  {:else}
    <div
      class="p-4 sm:p-5 rounded-3xl bg-error/10 border border-error/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm"
    >
      <div class="flex items-start gap-3.5">
        <div class="w-10 h-10 rounded-2xl bg-error/20 text-error flex items-center justify-center flex-shrink-0 mt-0.5">
          <AlertTriangle size={22} />
        </div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="text-sm sm:text-base font-bold text-main font-heading">
              PERINGATAN KRITIS: Saldo Kuota Token AI Platform Habis! ($0.00 USD)
            </h3>
            <Badge variant="error" size="sm" dot={false}>Darurat</Badge>
          </div>
          <p class="text-xs sm:text-body-sm text-secondary mt-1 leading-relaxed">
            Seluruh transaksi checkout paket kredit AI oleh tenant diblokir otomatis untuk mencegah overbooking. Segera lakukan top up saldo deposit AI platform agar layanan pembuatan desain visual AI tetap berjalan normal.
          </p>
        </div>
      </div>
      {#if showTopUpAction}
        <Button variant="destructive" size="sm" class="font-bold flex-shrink-0 shadow-xs" on:click={() => dispatch("topUp")}>
          <Plus size={16} class="mr-1" />
          <span>Top Up Deposit AI</span>
        </Button>
      {/if}
    </div>
  {/if}
{:else if isLow}
  <div class="p-4 rounded-3xl bg-warning/10 border border-warning/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs">
    <div class="flex items-start gap-3.5">
      <div class="w-10 h-10 rounded-2xl bg-warning/20 text-warning flex items-center justify-center flex-shrink-0 mt-0.5">
        <AlertTriangle size={20} />
      </div>
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="text-sm font-bold text-main font-heading">
            Perhatian: Saldo Deposit Token AI Mulai Menipis (${remainingDepositUsd.toFixed(2)} USD Tersisa)
          </h3>
          <Badge variant="warning" size="sm" dot={false}>Perlu Perhatian</Badge>
        </div>
        <p class="text-xs text-secondary mt-0.5 leading-relaxed">
          Kapasitas kuota token AI sistem mendekati batas minimum. Pertimbangkan untuk melakukan deposit tambahan sebelum saldo habis.
        </p>
      </div>
    </div>
    {#if showTopUpAction}
      <Button variant="secondary" size="sm" class="font-bold flex-shrink-0 shadow-xs" on:click={() => dispatch("topUp")}>
        <Plus size={16} class="mr-1" />
        <span>Tambah Deposit</span>
      </Button>
    {/if}
  </div>
{/if}
