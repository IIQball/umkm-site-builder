<script lang="ts">
  import { canvasStore, documentStore, activeNodeId } from '../stores/editorStore';
  import type { FooterProps, SectionStyles, FooterSocialLink, FooterMenuLink } from '@/types';
  import './footer/footer.css';
  import {
    DEFAULT_BRAND_NAME,
    DEFAULT_TAGLINE,
    DEFAULT_ADDRESS,
    DEFAULT_STORE_HOURS,
    DEFAULT_WA_NUMBER,
    DEFAULT_SOCIAL_LINKS,
    buildWhatsAppFooterLink,
    buildMiniMapEmbedUrl,
    formatCopyrightText,
    formatAttributionText,
    getDynamicLandingNavLinks,
  } from './footer/footer.helpers';
  import { getEffectiveFooterElementOrder } from './footer/footerLayout.helpers';
  import FooterMultiColumn from './footer/FooterMultiColumn.svelte';
  import FooterCenteredSimple from './footer/FooterCenteredSimple.svelte';
  import FooterCtaFocused from './footer/FooterCtaFocused.svelte';
  import FooterMinimalSingleRow from './footer/FooterMinimalSingleRow.svelte';
  import FooterGiantWordmark from './footer/FooterGiantWordmark.svelte';
  import FooterNewsletterCentric from './footer/FooterNewsletterCentric.svelte';
  import FooterLiveStatusBadge from './footer/FooterLiveStatusBadge.svelte';
  import FooterSplitMap from './footer/FooterSplitMap.svelte';
  import FooterSocialLinksGrid from './footer/FooterSocialLinksGrid.svelte';
  import FooterBoxedCard from './footer/FooterBoxedCard.svelte';

  export let props: FooterProps = {};
  export let styles: SectionStyles = {};
  export let sectionId: string = '';
  export let isActive: boolean = false;
  export let layoutPreset: string = 'multi_column';
  export let isLiveStorefront: boolean = false;
  export let store: {
    id?: string;
    name?: string;
    waNumber?: string;
    googleMapsUrl?: string;
    address?: string;
    storeHours?: string;
    registeredBy?: string | null;
    managedByAdmin?: { name: string } | null;
    registrar?: { name: string } | null;
    customization?: any;
  } | null = null;

  $: activePreset =
    layoutPreset ||
    (props?.layoutPreset as string) ||
    (styles?.layoutPreset as string) ||
    'multi_column';

  // Otomatis sinkronisasi logo & nama toko dari Header
  $: headerSection = $documentStore?.template?.config?.sections?.find((s) => s.type === 'header_announcement');
  $: headerLogoText = (headerSection?.props?.logoText as string) || '';
  $: headerLogoImageUrl = (headerSection?.props?.logoImageUrl as string) || '';

  // Dual-mode data fallback: Customized Props vs Tenant DB vs Header SSOT
  $: brandName = props?.brandName || props?.logoText || store?.name || headerLogoText || DEFAULT_BRAND_NAME;
  $: logoImageUrl = (props?.logoImageUrl as string) || headerLogoImageUrl || '';
  $: tagline = props?.tagline || props?.description || store?.customization?.tagline || DEFAULT_TAGLINE;
  $: address = store?.address || props?.address || store?.customization?.address || DEFAULT_ADDRESS;
  $: storeHours = store?.customization?.storeHours || store?.storeHours || (props?.storeHours as string) || DEFAULT_STORE_HOURS;
  $: rawWaNumber = isLiveStorefront
    ? (store?.waNumber || (props?.whatsappNumber as string) || '')
    : (store?.waNumber || (props?.whatsappNumber as string) || DEFAULT_WA_NUMBER);
  $: whatsappNumber = rawWaNumber;
  $: whatsappLink = buildWhatsAppFooterLink(rawWaNumber, brandName, undefined, isLiveStorefront);

  $: googleMapsUrl = store?.googleMapsUrl || props?.googleMapsUrl || '';
  $: mapEmbedUrl = buildMiniMapEmbedUrl(googleMapsUrl || address);

  $: dynamicNavLinks = getDynamicLandingNavLinks($documentStore?.template?.config?.sections);
  $: menuLinks = (Array.isArray(props?.footerLinks) && props.footerLinks.length > 0
    ? props.footerLinks
    : Array.isArray(props?.menuLinks) && props.menuLinks.length > 0
      ? props.menuLinks
      : dynamicNavLinks) as FooterMenuLink[];

  $: socialLinks = (Array.isArray(props?.socialLinks) && props.socialLinks.length > 0
    ? props.socialLinks
    : Array.isArray(store?.customization?.socialLinks) && store?.customization?.socialLinks.length > 0
      ? store.customization.socialLinks
      : isLiveStorefront
        ? []
        : DEFAULT_SOCIAL_LINKS) as FooterSocialLink[];

  $: copyrightText = formatCopyrightText(props?.copyrightText, brandName);

  // Preset specific customizable props
  $: floatingCtaTitle = props?.floatingCtaTitle || 'Ingin Pesan Menu Katering Hari Ini?';
  $: floatingCtaSubtitle = props?.floatingCtaSubtitle || 'Dapatkan diskon ongkir untuk pemesanan minimal 10 porsi.';
  $: floatingCtaButtonText = props?.floatingCtaButtonText || 'Chat Sekarang';

  $: newsletterBadge = props?.newsletterBadge || 'Voucher Diskon 15%';
  $: newsletterTitle = props?.newsletterTitle || 'Dapatkan Info Promo Langsung di HP';
  $: newsletterSubtitle = props?.newsletterSubtitle || 'Ketik nomor WhatsApp Anda untuk menerima info diskon dan produk baru.';
  $: newsletterButtonText = props?.newsletterButtonText || 'Daftar Promo';
  $: newsletterPlaceholder = props?.newsletterPlaceholder || 'Masukkan nomor WhatsApp...';

  $: statusBadgeText = props?.statusBadgeText || 'TOKO BUKA';
  $: statusBadgeSubtext = props?.statusBadgeSubtext || 'Siap Menerima Pesanan WhatsApp';
  $: statusChatButtonText = props?.statusChatButtonText || 'Chat Sekarang';

  $: communityTitle = props?.communityTitle || 'Terhubung dengan Kami di Sosial Media';
  $: communitySubtitle = props?.communitySubtitle || 'Ikuti info pembaruan menu harian, voucer promo, dan giveaway menarik.';

  $: boxedOfficialBadge = props?.boxedOfficialBadge || 'Gerai Resmi UMKM';
  $: boxedPrimaryCtaText = props?.boxedPrimaryCtaText || 'Katalog Resmi';
  $: boxedPrimaryCtaLink = props?.boxedPrimaryCtaLink || '#products';
  $: boxedSecondaryCtaText = props?.boxedSecondaryCtaText || 'Konsultasi Pesanan';

  $: designerAdminName = (props?.adminAttributionName as string) || (props?.adminName as string) || '';
  $: attributionText = formatAttributionText({
    store,
    designerAdminName,
    isLiveStorefront,
  });
  $: nodeStyles = ((props?.nodeStyles || styles?.nodeStyles || {}) as unknown) as Record<string, Record<string, string>>;
  $: effectiveOrder = getEffectiveFooterElementOrder(activePreset, props?.elementOrder as string[] | undefined);

  $: currentActiveNodeId = (!isActive || isLiveStorefront || $canvasStore?.selectedSectionId !== sectionId) ? null : $activeNodeId;

  const handleSelectNode = isLiveStorefront
    ? undefined
    : (e: MouseEvent | KeyboardEvent, key: string) => {
        if (!isActive) return;
        e.stopPropagation();
        if (sectionId) canvasStore.selectNode(sectionId, key);
      };
</script>

<footer
  id={sectionId ? `section-${sectionId}` : undefined}
  data-node="footer_container"
  class="footer-card w-full box-border relative transition-all {isActive ? 'relative z-10' : ''} {activePreset === 'boxed_card_footer' || activePreset === 'cta_focused' ? 'py-4' : 'pt-10 pb-6'}"
  style="container-type: inline-size; container-name: footercard;"
>
  <div class="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    {#if activePreset === 'centered_simple'}
      <FooterCenteredSimple
        {brandName}
        {tagline}
        {logoImageUrl}
        {whatsappLink}
        chatButtonText={statusChatButtonText}
        {copyrightText}
        {attributionText}
        {nodeStyles}
        activeNodeId={currentActiveNodeId}
        selectNode={handleSelectNode}
        elementOrder={effectiveOrder}
      />
    {:else if activePreset === 'cta_focused'}
      <FooterCtaFocused
        {brandName}
        {address}
        {floatingCtaTitle}
        {floatingCtaSubtitle}
        {floatingCtaButtonText}
        {whatsappLink}
        {copyrightText}
        {attributionText}
        {nodeStyles}
        activeNodeId={currentActiveNodeId}
        selectNode={handleSelectNode}
        elementOrder={effectiveOrder}
      />
    {:else if activePreset === 'minimal_single_row'}
      <FooterMinimalSingleRow
        {brandName}
        {logoImageUrl}
        {copyrightText}
        {attributionText}
        {socialLinks}
        {nodeStyles}
        activeNodeId={currentActiveNodeId}
        selectNode={handleSelectNode}
        elementOrder={effectiveOrder}
      />
    {:else if activePreset === 'giant_wordmark'}
      <FooterGiantWordmark
        {brandName}
        {tagline}
        {whatsappNumber}
        {whatsappLink}
        {copyrightText}
        {attributionText}
        {nodeStyles}
        activeNodeId={currentActiveNodeId}
        selectNode={handleSelectNode}
        elementOrder={effectiveOrder}
        {isLiveStorefront}
      />
    {:else if activePreset === 'newsletter_centric'}
      <FooterNewsletterCentric
        {newsletterBadge}
        {newsletterTitle}
        {newsletterSubtitle}
        {newsletterButtonText}
        {newsletterPlaceholder}
        {copyrightText}
        {attributionText}
        {nodeStyles}
        activeNodeId={currentActiveNodeId}
        selectNode={handleSelectNode}
        elementOrder={effectiveOrder}
      />
    {:else if activePreset === 'live_status_badge'}
      <FooterLiveStatusBadge
        {statusBadgeText}
        {statusBadgeSubtext}
        {statusChatButtonText}
        {whatsappLink}
        {copyrightText}
        {attributionText}
        {storeHours}
        {nodeStyles}
        activeNodeId={currentActiveNodeId}
        selectNode={handleSelectNode}
        elementOrder={effectiveOrder}
      />
    {:else if activePreset === 'split_map_footer'}
      <FooterSplitMap
        {brandName}
        {tagline}
        {address}
        {whatsappNumber}
        {whatsappLink}
        {mapEmbedUrl}
        {copyrightText}
        {attributionText}
        {nodeStyles}
        activeNodeId={currentActiveNodeId}
        selectNode={handleSelectNode}
        elementOrder={effectiveOrder}
      />
    {:else if activePreset === 'social_links_grid'}
      <FooterSocialLinksGrid
        {communityTitle}
        {communitySubtitle}
        {socialLinks}
        {whatsappLink}
        {copyrightText}
        {attributionText}
        {nodeStyles}
        activeNodeId={currentActiveNodeId}
        selectNode={handleSelectNode}
        elementOrder={effectiveOrder}
        {isLiveStorefront}
      />
    {:else if activePreset === 'boxed_card_footer'}
      <FooterBoxedCard
        {boxedOfficialBadge}
        {brandName}
        {tagline}
        {boxedPrimaryCtaText}
        {boxedPrimaryCtaLink}
        {boxedSecondaryCtaText}
        {whatsappLink}
        {copyrightText}
        {attributionText}
        {nodeStyles}
        activeNodeId={currentActiveNodeId}
        selectNode={handleSelectNode}
        elementOrder={effectiveOrder}
      />
    {:else}
      <!-- Preset 1: multi_column (Default) -->
      <FooterMultiColumn
        {brandName}
        {tagline}
        {logoImageUrl}
        {address}
        {storeHours}
        {whatsappNumber}
        {whatsappLink}
        {menuLinks}
        {copyrightText}
        {attributionText}
        {nodeStyles}
        activeNodeId={currentActiveNodeId}
        selectNode={handleSelectNode}
        elementOrder={effectiveOrder}
      />
    {/if}
  </div>
</footer>
