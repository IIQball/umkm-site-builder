<script lang="ts">
  import type { TemplateItem, StoreBranchItem } from "../onboarding.types";
  import OnboardingContentPreview from "./OnboardingContentPreview.svelte";
  import { mergeStoreCustomization } from "@/lib/templates/mergeCustomization";
  import { migrateTemplateConfig } from "@/lib/templates/migration";
  import { DEFAULT_TEMPLATE_CONFIG } from "@/schemas/templates/template.defaults";
  import { buildCanvasCssVars } from "@/components/builder/canvas/canvasCss.helpers";
  import { loadDynamicGoogleFonts } from "@/components/builder/canvas/fontLoader.helpers";

  export let activeTemplate: TemplateItem | undefined = undefined;
  export let categories: Array<{ id: string; name: string }> = [];
  export let storeName: string = "";
  export let subdomain: string = "";
  export let waNumber: string = "";
  export let address: string = "";
  export let googleMapsUrl: string = "";
  export let branchMode: "single" | "multi" = "single";
  export let branches: StoreBranchItem[] = [];
  export let mainDomain: string = "localhost:4321";

  let previewViewMode: "desktop" | "tablet" | "mobile" = "desktop";

  $: baseConfig = activeTemplate?.config
    ? migrateTemplateConfig(activeTemplate.config)
    : DEFAULT_TEMPLATE_CONFIG;

  $: activeStoreData = {
    id: "preview-store",
    templateId: activeTemplate?.id || "preview-template",
    name: storeName || subdomain || "Toko UMKM",
    subdomain: subdomain || "toko",
    address: address || "",
    waNumber: waNumber || "",
    googleMapsUrl: googleMapsUrl || branches?.[0]?.googleMapsUrl || "",
    branchMode: branchMode || "single",
    branches: branches || [],
  };

  $: finalMergedConfig = mergeStoreCustomization(baseConfig, null, activeStoreData);
  $: canvasCssVars = buildCanvasCssVars(finalMergedConfig.theme ?? {}, false, previewViewMode);
  $: loadDynamicGoogleFonts(
    finalMergedConfig.theme?.typography?.headingFont,
    finalMergedConfig.theme?.typography?.bodyFont
  );
</script>

<div class="lg:col-span-7 order-1 lg:order-2 sticky top-6">
  <OnboardingContentPreview
    {baseConfig}
    {finalMergedConfig}
    {activeStoreData}
    {categories}
    {subdomain}
    {mainDomain}
    {canvasCssVars}
    bind:previewViewMode
  />
</div>
