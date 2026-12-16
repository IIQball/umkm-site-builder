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
  import { createSectionPresetStore } from './presetLoader';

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

  const presetStore = createSectionPresetStore('footer', layoutPreset || (props?.layoutPreset as string) || (styles?.layoutPreset as string) || 'multi_column');
  $: presetStore.sync(activePreset);

  $: footerPresetProps = (() => {
    const shared = {
      copyrightText,
      attributionText,
      nodeStyles,
      activeNodeId: currentActiveNodeId,
      selectNode: handleSelectNode,
      elementOrder: effectiveOrder,
    };
    switch (activePreset) {
      case 'centered_simple':
        return {
          ...shared,
          brandName,
          tagline,
          logoImageUrl,
          whatsappLink,
          chatButtonText: statusChatButtonText,
        };
      case 'cta_focused':
        return {
          ...shared,
          brandName,
          address,
          floatingCtaTitle,
          floatingCtaSubtitle,
          floatingCtaButtonText,
          whatsappLink,
        };
      case 'minimal_single_row':
        return { ...shared, brandName, logoImageUrl, socialLinks };
      case 'giant_wordmark':
        return { ...shared, brandName, tagline, whatsappNumber, whatsappLink, isLiveStorefront };
      case 'newsletter_centric':
        return {
          ...shared,
          newsletterBadge,
          newsletterTitle,
          newsletterSubtitle,
          newsletterButtonText,
          newsletterPlaceholder,
        };
      case 'live_status_badge':
        return {
          ...shared,
          statusBadgeText,
          statusBadgeSubtext,
          statusChatButtonText,
          whatsappLink,
          storeHours,
        };
      case 'split_map_footer':
        return { ...shared, brandName, tagline, address, whatsappNumber, whatsappLink, mapEmbedUrl };
      case 'social_links_grid':
        return { ...shared, communityTitle, communitySubtitle, socialLinks, whatsappLink, isLiveStorefront };
      case 'boxed_card_footer':
        return {
          ...shared,
          boxedOfficialBadge,
          brandName,
          tagline,
          boxedPrimaryCtaText,
          boxedPrimaryCtaLink,
          boxedSecondaryCtaText,
          whatsappLink,
        };
      default:
        return {
          ...shared,
          brandName,
          tagline,
          logoImageUrl,
          address,
          storeHours,
          whatsappNumber,
          whatsappLink,
          menuLinks,
        };
    }
  })();
</script>

<footer
  id={sectionId ? `section-${sectionId}` : undefined}
  data-node="footer_container"
  class="footer-card w-full box-border relative transition-all {isActive ? 'relative z-10' : ''} {activePreset === 'boxed_card_footer' || activePreset === 'cta_focused' ? 'py-4' : 'pt-10 pb-6'}"
  style="container-type: inline-size; container-name: footercard;"
>
  <div class="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    {#if $presetStore}
      <svelte:component this={$presetStore} {...footerPresetProps} />
    {/if}
  </div>
</footer>
