<script lang="ts">
  import { MessageCircle } from 'lucide-svelte';
  import type { TemplateSection } from '@/schemas';
  import { makeHandlePropChange } from '../content.helpers';
  import HeaderLogoContent from './HeaderLogoContent.svelte';
  import HeaderMegaMenuContent from './HeaderMegaMenuContent.svelte';
  import HeaderTopBarContent from './HeaderTopBarContent.svelte';
  import NavLinksNodeForm from './NavLinksNodeForm.svelte';
  import {
    getHeaderTopBarType,
    headerSupportsCta,
    headerSupportsNavLinks,
    getEffectiveHeaderNavbarOrder,
    headerHasRowOrder,
  } from '../../sections/header/headerLayout.helpers';

  export let section: TemplateSection;
  export let onUpdate: (section: TemplateSection) => void;

  $: handlePropChange = makeHandlePropChange(section, onUpdate);

  $: activePreset =
    (section.layoutPreset as string) ||
    (section.props?.layoutPreset as string) ||
    (section.styles?.layoutPreset as string) ||
    'default_split';

  $: topBarType = getHeaderTopBarType(activePreset);
  $: supportsCta = headerSupportsCta(activePreset);
  $: supportsNavLinks = headerSupportsNavLinks(activePreset);
  $: isStoreBadge = activePreset === 'store_badge_highlight';
  $: showAnnouncement = (section.props?.showAnnouncement as boolean) ?? true;

  $: navbarOrder = getEffectiveHeaderNavbarOrder(activePreset, section.props?.navbarOrder);

  $: hasRows = headerHasRowOrder(activePreset);
  $: rowOrder = (section.props?.rowOrder as string[]) || (hasRows ? ['announcement_bar', 'navbar'] : ['navbar']);
  $: showTopBar = (hasRows && rowOrder.includes('announcement_bar') && topBarType !== 'none') || isStoreBadge;
</script>

<div class="space-y-6">
  <!-- 0. Posisi Bilah Navigasi (Sticky vs Relatif) -->
  <div class="p-3 bg-base-200/40 rounded-xl border border-base-200 flex items-center justify-between gap-3">
    <div>
      <span class="font-bold block text-xs text-base-content">Navigasi Menempel (Sticky)</span>
      <span class="text-[10px] text-base-content/70">Navbar tetap di atas layar saat halaman digulir.</span>
    </div>
    <input
      id="header-sticky-toggle"
      type="checkbox"
      checked={(section.props?.isSticky as boolean) ?? (section.props?.stickyNav as boolean) ?? true}
      on:change={(e) => {
        handlePropChange('isSticky', e.currentTarget.checked);
        handlePropChange('stickyNav', e.currentTarget.checked);
      }}
      class="toggle toggle-primary toggle-sm cursor-pointer"
      aria-label="Navigasi Menempel (Sticky)"
    />
  </div>

  <!-- 1. Konfigurasi Bilah Atas & Lencana Legalitas (Hanya jika didukung layout) -->
  {#if showTopBar}
    <HeaderTopBarContent
      {section}
      {handlePropChange}
      {topBarType}
      {isStoreBadge}
      {showAnnouncement}
    />
  {/if}

  <!-- 2. Logo Brand & Toko -->
  {#if navbarOrder.includes('logo')}
    <HeaderLogoContent {section} {handlePropChange} />
  {/if}

  <!-- 3. Pengaturan Konten Kategori Mega Menu (Khusus preset mega_menu_dropdown) -->
  {#if activePreset === 'mega_menu_dropdown'}
    <HeaderMegaMenuContent {section} {handlePropChange} />
  {/if}

  <!-- 4. Menu Navigasi Toko (Ditampilkan jika layout mendukung nav_links) -->
  {#if supportsNavLinks && navbarOrder.includes('nav_links')}
    <div class="p-3 bg-base-200/40 rounded-xl border border-base-200">
      <NavLinksNodeForm
        {section}
        onPropChange={handlePropChange}
        onSectionUpdate={onUpdate}
      />
    </div>
  {/if}

  <!-- 5. Tombol WhatsApp (CTA) - Hanya ditampilkan jika preset mendukung CTA dan ada di navbarOrder -->
  {#if supportsCta && navbarOrder.includes('cta')}
    <div class="space-y-3 p-3 bg-base-200/40 rounded-xl border border-base-200">
      <div class="flex items-center gap-1.5 text-xs font-semibold text-base-content">
        <MessageCircle size={14} class="text-emerald-500" />
        <span>Tombol Pesan WhatsApp (CTA)</span>
      </div>

      <div class="p-2.5 bg-emerald-500/10 rounded-lg border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <MessageCircle size={15} class="text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          <div>
            <span class="font-bold block text-[11px]">Nomor WhatsApp Otomatis</span>
            <span class="text-[10px] opacity-80">Terhubung otomatis dengan nomor WhatsApp toko yang aktif.</span>
          </div>
        </div>
      </div>

      <div>
        <label for="header-cta-text" class="block font-medium text-[11px] text-base-content/70 mb-1">
          Teks Tombol WhatsApp
        </label>
        <input
          id="header-cta-text"
          type="text"
          value={section.props?.ctaText ?? 'Chat WA'}
          on:input={(e) => handlePropChange('ctaText', e.currentTarget.value)}
          class="px-3 py-2 min-h-[38px] bg-base-100 border border-base-300 rounded-xl text-xs text-base-content placeholder:text-base-content/40 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all min-h-[38px] h-9.5 text-xs rounded-xl w-full"
          placeholder="Chat WA"
        />
      </div>
    </div>
  {/if}
</div>
