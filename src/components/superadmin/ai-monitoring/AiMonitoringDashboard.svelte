<script lang="ts">
  import PeriodFilter from "@/components/common/PeriodFilter.svelte";
  import { Button } from "@/components/ui";
  import { apiFetch } from "@/lib/api/parse-response";
  import { toast } from "@/lib/toast";
  import { Bot, Wallet, Plus } from "lucide-svelte";
  import AiDepletedBanner from "./AiDepletedBanner.svelte";
  import { filterByPeriod, computeAvailableYears } from "@/lib/utils/format";
  import type {
    AiMonitoringDashboardData,
    AiMonitoringSummary,
    AiDepositHistoryItem,
  } from "@/types/admin/ai-monitoring.types";
  import AiKeyMetrics from "./AiKeyMetrics.svelte";
  import CostTrendChart from "./CostTrendChart.svelte";
  import AiRecentLogsTable from "./AiRecentLogsTable.svelte";
  import AiDepositHistoryTable from "./AiDepositHistoryTable.svelte";
  import AiDepositModal from "./AiDepositModal.svelte";
  import FeatureDistributionChart from "./FeatureDistributionChart.svelte";
  import TopMerchantsAiTable from "./TopMerchantsAiTable.svelte";

  export let initialData: AiMonitoringDashboardData;
  export let isSuperAdmin: boolean = false;

  let activeTab: "logs" | "deposits" = "logs";
  let summary: AiMonitoringSummary = initialData.summary;
  let recentLogs = initialData.recentLogs || [];
  let depositHistory: AiDepositHistoryItem[] = initialData.depositHistory || [];
  let isRefreshing = false;
  let showDepositModal = false;

  $: remainingUsd = summary?.remainingDepositUsd ?? 0;

  const currentYear = new Date().getFullYear();
  let selectedYear: number = currentYear;
  let selectedMonth: number | "all" = "all";

  $: availableYears = computeAvailableYears(
    [...recentLogs, ...depositHistory],
    (item) => item.createdAt,
  );

  $: filteredLogs = filterByPeriod(
    recentLogs,
    selectedYear,
    selectedMonth,
    (l) => l.createdAt,
  );

  $: filteredDeposits = filterByPeriod(
    depositHistory,
    selectedYear,
    selectedMonth,
    (d) => d.createdAt,
  );

  // Reaktif memuat agregasi metrik database yang akurat saat periode filter berubah
  let lastFetchedPeriod = `${selectedYear}-${selectedMonth}`;
  $: if (selectedYear !== undefined && `${selectedYear}-${selectedMonth}` !== lastFetchedPeriod) {
    lastFetchedPeriod = `${selectedYear}-${selectedMonth}`;
    fetchSummaryForPeriod(selectedYear, selectedMonth);
  }

  async function fetchSummaryForPeriod(year?: number, month?: number | 'all') {
    try {
      const params = new URLSearchParams();
      if (year) params.set('year', String(year));
      if (month && month !== 'all') params.set('month', String(month));
      const res = await apiFetch<AiMonitoringSummary>(`/api/admin/ai/summary?${params.toString()}`);
      if (res.success && res.data) {
        summary = res.data;
      }
    } catch (err) {
      console.error('[AiMonitoringDashboard] Failed to fetch period summary:', err);
      toast.error('Gagal memuat ringkasan monitoring AI.');
    }
  }

  const handleRefresh = async () => {
    if (isRefreshing) return;
    isRefreshing = true;

    try {
      const params = new URLSearchParams();
      if (selectedYear) params.set('year', String(selectedYear));
      if (selectedMonth && selectedMonth !== 'all') params.set('month', String(selectedMonth));

      const [summaryRes, depositsRes] = await Promise.all([
        apiFetch<AiMonitoringSummary>(`/api/admin/ai/summary?${params.toString()}`),
        apiFetch<AiDepositHistoryItem[] | { deposits?: AiDepositHistoryItem[] }>("/api/admin/ai/deposits"),
      ]);

      if (summaryRes.success && summaryRes.data) {
        summary = summaryRes.data;
      }

      if (depositsRes.success && depositsRes.data) {
        depositHistory = Array.isArray(depositsRes.data)
          ? depositsRes.data
          : (depositsRes.data.deposits ?? []);
      }

      if (!summaryRes.success || !depositsRes.success) {
        toast.error('Sebagian data monitoring AI gagal diperbarui.');
      }
    } catch (err) {
      console.error("[AiMonitoringDashboard] Failed to refresh data:", err);
      toast.error("Gagal menyegarkan data monitoring AI.");
    } finally {
      isRefreshing = false;
    }
  };
</script>

<div class="space-y-8 md:space-y-10">
  <!-- Peringatan Kritis Jika Saldo Token AI Platform Habis -->
  <AiDepletedBanner
    remainingDepositUsd={remainingUsd}
    showTopUpAction={isSuperAdmin}
    showLowWarning={true}
    on:topUp={() => (showDepositModal = true)}
  />

  <!-- Period Filter -->
  <PeriodFilter
    {availableYears}
    bind:selectedYear
    bind:selectedMonth
    title="Filter Periode Monitoring AI"
    description="Sesuaikan seluruh riwayat dan statistik komputasi AI platform berdasarkan periode waktu."
  />

  <!-- Reactive Statcards Grid (6 cards - 3x2 Platform Settings style) -->
  <AiKeyMetrics {summary} />

  <!-- Daily AI Cost Trends & Quota Chart -->
  <CostTrendChart
    {selectedYear}
    {selectedMonth}
  />

  <!-- AI Feature Distribution Donut Chart (Requests & Rupiah) -->
  <FeatureDistributionChart
    initialData={initialData.featureDistribution}
    {selectedYear}
    {selectedMonth}
  />

  <!-- Top Active Merchants Ranking Table -->
  <TopMerchantsAiTable
    {selectedYear}
    {selectedMonth}
  />

  <!-- Tab Navigation & Action Bar -->
  <div
    class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-light pb-2"
  >
    <div class="flex items-center gap-2 overflow-x-auto">
      <Button
        variant={activeTab === 'logs' ? 'dark' : 'ghost'}
        size="sm"
        class="!rounded-xl gap-2 font-bold cursor-pointer shrink-0"
        on:click={() => (activeTab = 'logs')}
      >
        <Bot size={16} />
        <span>Log Generasi AI</span>
        <span
          class="text-2xs px-2 py-0.5 rounded-full font-bold {activeTab === 'logs'
            ? 'bg-canvas/20 text-canvas'
            : 'bg-nested text-secondary'}"
        >
          {filteredLogs.length}
        </span>
      </Button>

      <Button
        variant={activeTab === 'deposits' ? 'dark' : 'ghost'}
        size="sm"
        class="!rounded-xl gap-2 font-bold cursor-pointer shrink-0"
        on:click={() => (activeTab = 'deposits')}
      >
        <Wallet size={16} />
        <span>Riwayat Deposit Saldo AI</span>
        <span
          class="text-2xs px-2 py-0.5 rounded-full font-bold {activeTab === 'deposits'
            ? 'bg-canvas/20 text-canvas'
            : 'bg-nested text-secondary'}"
        >
          {filteredDeposits.length}
        </span>
      </Button>
    </div>

    {#if isSuperAdmin}
      <Button
        variant="primary"
        size="sm"
        class="!rounded-xl gap-2 font-bold shadow-xs cursor-pointer w-full sm:w-auto shrink-0"
        on:click={() => (showDepositModal = true)}
      >
        <Plus size={16} />
        <span>Catat Deposit AI</span>
      </Button>
    {/if}
  </div>

  <!-- Tables based on active tab -->
  <div class="animate-fade-in-up delay-200">
    {#if activeTab === "logs"}
      <AiRecentLogsTable
        logs={filteredLogs}
        {isRefreshing}
        on:refresh={handleRefresh}
      />
    {:else}
      <AiDepositHistoryTable
        deposits={filteredDeposits}
        {isRefreshing}
        {isSuperAdmin}
        on:refresh={handleRefresh}
        on:openDeposit={() => (showDepositModal = true)}
      />
    {/if}
  </div>

  <!-- Superadmin AI Deposit Modal -->
  {#if isSuperAdmin}
    <AiDepositModal
      bind:isOpen={showDepositModal}
      on:close={() => (showDepositModal = false)}
      on:success={handleRefresh}
    />
  {/if}
</div>