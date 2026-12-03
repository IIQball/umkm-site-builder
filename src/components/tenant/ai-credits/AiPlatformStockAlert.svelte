<script lang="ts">
  import { AlertTriangle, ArrowRight } from "lucide-svelte";

  export let show: boolean = false;
</script>

{#if show}
  <div
    role="alert"
    class="p-4 sm:p-5 rounded-3xl bg-error/10 border border-error/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs"
  >
    <div class="flex items-start gap-3.5">
      <div class="w-10 h-10 rounded-2xl bg-error/20 text-error flex items-center justify-center flex-shrink-0 mt-0.5">
        <AlertTriangle size={20} />
      </div>
      <div>
        <h3 class="text-sm sm:text-base font-bold text-error font-heading">
          Stok Kuota Token AI Sedang Habis
        </h3>
        <p class="text-xs sm:text-body-sm text-main mt-1 leading-relaxed">
          Pembelian paket kredit AI untuk sementara tidak tersedia karena stok kuota token AI platform sedang habis ($0.00 USD). Silakan hubungi admin agar stok token segera diisi ulang.
        </p>
      </div>
    </div>
    <a
      href="/contact"
      class="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-error text-white hover:bg-error/90 font-bold text-xs sm:text-sm transition-colors shadow-xs shrink-0"
    >
      <span>Hubungi Admin</span>
      <ArrowRight size={15} />
    </a>
  </div>
{/if}
