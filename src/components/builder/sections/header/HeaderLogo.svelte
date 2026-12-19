<script lang="ts">
  import { editorStore, canvasStore, activeNodeId } from '../../stores/editorStore';
  import type { HeaderAnnouncementProps } from '@/types';
  import { Store } from 'lucide-svelte';

  export let props: HeaderAnnouncementProps = {};
  export let sectionId: string = '';
  export let isActive: boolean = false;
  export let hideTextOnMobile: boolean = false;

  $: viewMode = $canvasStore?.viewMode || 'desktop';
  $: isMobile = viewMode === 'mobile';

  $: rawLogoType = props.logoType || 'image_text';
  $: logoType = rawLogoType === 'image' ? 'image_text' : rawLogoType;
  $: logoText = props.logoText || 'Toko UMKM';
  $: logoImageUrl = props.logoImageUrl || '';
  $: logoHeight = Number(props.logoImageHeight) || 40;
  $: logoTextColor = (props.logoTextColor as string) || 'var(--theme-text-primary, var(--color-text-main))';
  $: logoTypographyToken = (props.logoTypographyToken as string) || 'h3';

  $: nodeStyles = props?.nodeStyles?.logo || {};
  $: isNodeActive = isActive && $activeNodeId === 'logo';

  const typoTokenMap: Record<string, string> = {
    h2: 'var(--theme-text-h2, var(--text-h2-size, 26px))',
    h3: 'var(--theme-text-h3, var(--text-h3-size, 20px))',
    body: 'var(--theme-text-body, var(--text-body-size, 16px))',
  };

  $: mobileFontSize =
    logoText.length > 24
      ? 'clamp(11px, 3.2vw, 13px)'
      : logoText.length > 16
        ? 'clamp(12px, 3.6vw, 15px)'
        : 'clamp(14px, 4vw, 17px)';

  $: textInlineStyle = [
    `color: ${nodeStyles.color || logoTextColor}`,
    `font-size: ${nodeStyles.fontSize || (isMobile ? mobileFontSize : (typoTokenMap[logoTypographyToken] || 'var(--theme-text-h3, var(--text-h3-size, 20px))'))}`,
    `font-weight: ${nodeStyles.fontWeight || 'var(--theme-text-h3-weight, var(--text-h3-weight, 700))'}`,
    nodeStyles.fontFamily ? `font-family: ${nodeStyles.fontFamily}` : 'font-family: var(--theme-font-heading, var(--font-heading, inherit))',
  ].filter(Boolean).join('; ');

  const handleClick = (e: MouseEvent) => {
    if (!isActive) return;
    e.stopPropagation();
    editorStore.selectNode(sectionId, 'logo');
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (!isActive) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.stopPropagation();
      editorStore.selectNode(sectionId, 'logo');
    }
  };
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  role={isActive ? 'button' : undefined}
  tabindex={isActive ? 0 : undefined}
  on:click={handleClick}
  on:keydown={handleKeyDown}
  style="border-radius: 8px;"
  class={`flex items-center gap-2.5 transition-all select-none min-w-0 max-w-full ${
    !isActive
      ? ''
      : isNodeActive
        ? 'ring-2 ring-[var(--theme-primary,var(--color-primary))] bg-[var(--theme-primary,var(--color-primary))]/10 cursor-pointer'
        : 'hover:opacity-90 hover:outline-dashed hover:outline-1 hover:outline-primary/50 cursor-pointer'
  }`}
>
  {#if logoType === 'image_only' || logoType === 'image_text'}
    {@const logoShape = props.logoShape || 'square'}
    {#if logoImageUrl}
      <img
        src={logoImageUrl}
        alt={logoText || 'Logo'}
        width={logoHeight}
        height={logoHeight}
        loading="eager"
        decoding="async"
        style={`height: ${logoHeight}px; width: ${logoShape === 'circle' ? `${logoHeight}px` : 'auto'}; max-height: 80px; border-radius: ${logoShape === 'circle' ? '9999px' : (props.logoBorderRadius || '6px')};`}
        class="object-cover select-none pointer-events-none"
      />
    {:else}
      <div
        style={`height: ${logoHeight}px; width: ${logoHeight}px; border-radius: ${logoShape === 'circle' ? '9999px' : (props.logoBorderRadius || '6px')}; background-color: color-mix(in srgb, var(--theme-primary, var(--color-primary)) 12%, transparent); color: var(--theme-primary, var(--color-primary)); border: 1px solid color-mix(in srgb, var(--theme-primary, var(--color-primary)) 25%, transparent);`}
        class="flex items-center justify-center flex-shrink-0"
      >
        <Store size={Math.max(16, Math.min(32, logoHeight * 0.55))} />
      </div>
    {/if}
  {/if}

  {#if logoType === 'text_only' || logoType === 'image_text'}
    <span
      style={textInlineStyle}
      class={`tracking-tight leading-tight text-left break-words whitespace-normal min-w-0 max-w-full ${
        hideTextOnMobile && isMobile ? 'hidden' : 'inline-block'
      }`}
    >
      {logoText || 'Nama Toko'}
    </span>
  {/if}
</div>
