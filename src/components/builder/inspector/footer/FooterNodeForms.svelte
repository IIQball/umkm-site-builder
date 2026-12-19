<script lang="ts">
  import { Sparkles } from 'lucide-svelte';
  import type { TemplateSection } from '@/schemas';
  import type { FooterMenuLink, FooterSocialLink } from '@/types';
  import { DEFAULT_MENU_LINKS, DEFAULT_SOCIAL_LINKS } from '../../sections/footer/footer.helpers';
  import { normalizeWhatsAppNumber } from '@/lib/whatsapp';
  import FooterNavLinksForm from './FooterNavLinksForm.svelte';
  import FooterSocialsForm from './FooterSocialsForm.svelte';
  import HeroCtaLinkSelect from '../hero/HeroCtaLinkSelect.svelte';
  import { MAX_TITLE_WORDS, MAX_DESCRIPTION_WORDS, countWords, clampWords, validateSafeExternalUrl } from '@/lib/utils/text';

  export let section: TemplateSection;
  export let nodeId: string | null = null;
  export let onPropChange: (prop: string, val: unknown) => void;

  let footerMapError = '';
  function handleFooterMapBlur(e: Event) {
    const raw = (e.currentTarget as HTMLInputElement).value;
    if (!raw.trim() || (!/^(https?:|javascript:|data:|vbscript:|file:)/i.test(raw.trim()) && !raw.includes('.'))) {
      footerMapError = '';
      return;
    }
    const res = validateSafeExternalUrl(raw);
    if (!res.ok) {
      footerMapError = res.error || 'Tautan tidak aman.';
      return;
    }
    footerMapError = '';
    if (res.normalized !== raw) onPropChange('googleMapsUrl', res.normalized);
  }

  const handleWaChange = (val: string) => {
    const cleaned = normalizeWhatsAppNumber(val);
    onPropChange('whatsappNumber', cleaned);
  };

  $: props = section.props || {};
  $: activePreset = (section.layoutPreset || props.layoutPreset || section.styles?.layoutPreset || 'multi_column') as string;

  $: tagline = (props.tagline as string) || (props.description as string) || '';
  $: whatsappNumber = (props.whatsappNumber as string) || '';
  $: address = (props.address as string) || '';
  $: storeHours = (props.storeHours as string) || '';

  $: floatingCtaTitle = (props.floatingCtaTitle as string) || '';
  $: floatingCtaSubtitle = (props.floatingCtaSubtitle as string) || '';
  $: floatingCtaButtonText = (props.floatingCtaButtonText as string) || '';

  $: newsletterBadge = (props.newsletterBadge as string) || '';
  $: newsletterTitle = (props.newsletterTitle as string) || '';
  $: newsletterSubtitle = (props.newsletterSubtitle as string) || '';
  $: newsletterButtonText = (props.newsletterButtonText as string) || '';

  $: statusBadgeText = (props.statusBadgeText as string) || '';
  $: statusBadgeSubtext = (props.statusBadgeSubtext as string) || '';
  $: statusChatButtonText = (props.statusChatButtonText as string) || '';

  $: boxedOfficialBadge = (props.boxedOfficialBadge as string) || '';
  $: boxedPrimaryCtaText = (props.boxedPrimaryCtaText as string) || '';
  $: boxedPrimaryCtaLink = (props.boxedPrimaryCtaLink as string) || '';
  $: boxedSecondaryCtaText = (props.boxedSecondaryCtaText as string) || '';

  $: communityTitle = (props.communityTitle as string) || '';
  $: communitySubtitle = (props.communitySubtitle as string) || '';
  $: googleMapsUrl = (props.googleMapsUrl as string) || '';
  $: copyrightText = (props.copyrightText as string) || '';
  $: adminAttributionName = (props.adminAttributionName as string) ?? (props.adminName as string) ?? 'Admin Pendamping';

  $: menuLinks = (Array.isArray(props.footerLinks) && props.footerLinks.length > 0
    ? props.footerLinks
    : Array.isArray(props.menuLinks) && props.menuLinks.length > 0
      ? props.menuLinks
      : DEFAULT_MENU_LINKS) as FooterMenuLink[];

  $: socialLinks = (Array.isArray(props.socialLinks) && props.socialLinks.length > 0
    ? props.socialLinks
    : Array.isArray(props.footerSocialLinks) && props.footerSocialLinks.length > 0
      ? props.footerSocialLinks
      : DEFAULT_SOCIAL_LINKS) as FooterSocialLink[];
</script>

<div class="space-y-4 text-left">
  {#if nodeId === 'footer_brand' || nodeId === 'footer_brand_logo'}
    <div class="space-y-3">
      <h4 class="text-xs font-bold uppercase tracking-wider text-base-content/60">Identitas & Logo Brand</h4>
      <div class="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 rounded-xl space-y-1">
        <div class="flex items-center gap-1.5 text-blue-700 dark:text-blue-300 font-semibold text-xs">
          <Sparkles size={13} />
          <span>Tersinkronisasi Otomatis</span>
        </div>
        <p class="text-[11px] text-base-content/70">
          Nama toko dan logo di footer otomatis tersinkronisasi dari Header agar selalu konsisten di seluruh halaman.
        </p>
      </div>
      {#if activePreset === 'boxed_card_footer'}
        <div>
          <label for="b-badge" class="block text-xs font-semibold text-base-content/70 mb-1">Badge Resmi</label>
          <input id="b-badge" type="text" value={boxedOfficialBadge} on:input={(e) => onPropChange('boxedOfficialBadge', e.currentTarget.value)} placeholder="Gerai Resmi UMKM" class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
        </div>
      {/if}
      <div>
        <div class="flex items-center justify-between mb-1">
          <label for="b-tagline" class="block text-xs font-semibold text-base-content/70">Deskripsi / Tagline Toko</label>
          <span class="text-2xs font-mono text-base-content/50">{countWords(tagline)}/{MAX_DESCRIPTION_WORDS} kata</span>
        </div>
        <textarea
          id="b-tagline"
          rows="3"
          value={tagline}
          on:input={(e) => {
            const v = clampWords(e.currentTarget.value, MAX_DESCRIPTION_WORDS);
            onPropChange('tagline', v);
            onPropChange('description', v);
          }}
          placeholder="Pelopor kuliner khas nusantara..."
          class="w-full px-3 py-2 bg-base-200/50 border border-base-300 rounded-lg text-xs resize-y leading-relaxed"
        ></textarea>
      </div>
    </div>

  {:else if nodeId === 'footer_contact'}
    <div class="space-y-3">
      <h4 class="text-xs font-bold uppercase tracking-wider text-base-content/60">Kontak & Alamat Toko</h4>
      <div>
        <label for="c-wa" class="block text-xs font-semibold text-base-content/70 mb-1">Nomor WhatsApp</label>
        <input
          id="c-wa"
          type="tel"
          value={whatsappNumber}
          on:input={(e) => {
            handleWaChange(e.currentTarget.value);
          }}
          placeholder="6281234567890"
          pattern="^628[0-9]&#123;8,13&#125;$"
          class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs font-mono"
        />
      </div>
      <div>
        <label for="c-addr" class="block text-xs font-semibold text-base-content/70 mb-1">Alamat Fisik</label>
        <textarea id="c-addr" rows="3" value={address} on:input={(e) => onPropChange('address', e.currentTarget.value)} placeholder="Jl. Raya Sukowati No. 42..." class="w-full px-3 py-2 bg-base-200/50 border border-base-300 rounded-lg text-xs resize-y min-h-[84px] leading-relaxed"></textarea>
      </div>
      <div>
        <label for="c-hrs" class="block text-xs font-semibold text-base-content/70 mb-1">Jam Operasional</label>
        <input id="c-hrs" type="text" value={storeHours} on:input={(e) => onPropChange('storeHours', e.currentTarget.value)} placeholder="08.00 - 21.00 WIB" class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
      </div>
      {#if activePreset === 'centered_simple' || activePreset === 'live_status_badge'}
        <div>
          <label for="c-btn" class="block text-xs font-semibold text-base-content/70 mb-1">Teks Tombol Chat</label>
          <input id="c-btn" type="text" value={statusChatButtonText} on:input={(e) => onPropChange('statusChatButtonText', e.currentTarget.value)} placeholder="Chat Admin" class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
        </div>
      {/if}
      {#if activePreset === 'boxed_card_footer'}
        <div class="space-y-2 pt-1">
          <div>
            <label for="b-cta1-t" class="block text-xs font-semibold text-base-content/70 mb-1">Teks CTA 1</label>
            <input id="b-cta1-t" type="text" value={boxedPrimaryCtaText} on:input={(e) => onPropChange('boxedPrimaryCtaText', e.currentTarget.value)} placeholder="Katalog Resmi" class="w-full px-2 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
          </div>
          <HeroCtaLinkSelect
            id="b-cta1-l"
            label="Link CTA 1"
            value={boxedPrimaryCtaLink || '#produk'}
            onChange={(val) => onPropChange('boxedPrimaryCtaLink', val)}
          />
        </div>
        <div>
          <label for="b-cta2-t" class="block text-xs font-semibold text-base-content/70 mb-1">Teks CTA 2</label>
          <input id="b-cta2-t" type="text" value={boxedSecondaryCtaText} on:input={(e) => onPropChange('boxedSecondaryCtaText', e.currentTarget.value)} placeholder="Konsultasi" class="w-full px-2 py-1 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
        </div>
      {/if}
    </div>

  {:else if nodeId === 'footer_navigation'}
    <FooterNavLinksForm {menuLinks} {onPropChange} />

  {:else if nodeId === 'footer_floating_cta'}
    <div class="space-y-3">
      <h4 class="text-xs font-bold uppercase tracking-wider text-base-content/60">Banner Floating CTA</h4>
      <div>
        <div class="flex items-center justify-between mb-1">
          <label for="fl-title" class="block text-xs font-semibold text-base-content/70">Judul Penawaran</label>
          <span class="text-2xs font-mono text-base-content/50">{countWords(floatingCtaTitle)}/{MAX_TITLE_WORDS} kata</span>
        </div>
        <input id="fl-title" type="text" value={floatingCtaTitle} on:input={(e) => onPropChange('floatingCtaTitle', clampWords(e.currentTarget.value, MAX_TITLE_WORDS))} placeholder="Ingin Pesan Menu Katering?" class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
      </div>
      <div>
        <div class="flex items-center justify-between mb-1">
          <label for="fl-sub" class="block text-xs font-semibold text-base-content/70">Subjudul</label>
          <span class="text-2xs font-mono text-base-content/50">{countWords(floatingCtaSubtitle)}/{MAX_DESCRIPTION_WORDS} kata</span>
        </div>
        <textarea id="fl-sub" rows="3" value={floatingCtaSubtitle} on:input={(e) => onPropChange('floatingCtaSubtitle', clampWords(e.currentTarget.value, MAX_DESCRIPTION_WORDS))} class="w-full px-3 py-2 bg-base-200/50 border border-base-300 rounded-lg text-xs resize-y leading-relaxed"></textarea>
      </div>
      <div>
        <label for="fl-btn" class="block text-xs font-semibold text-base-content/70 mb-1">Teks Tombol</label>
        <input id="fl-btn" type="text" value={floatingCtaButtonText} on:input={(e) => onPropChange('floatingCtaButtonText', e.currentTarget.value)} placeholder="Chat Sekarang" class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
      </div>
    </div>

  {:else if nodeId === 'footer_newsletter'}
    <div class="space-y-3">
      <h4 class="text-xs font-bold uppercase tracking-wider text-base-content/60">Form Langganan Promo WA</h4>
      <div>
        <label for="nl-b" class="block text-xs font-semibold text-base-content/70 mb-1">Badge Promo</label>
        <input id="nl-b" type="text" value={newsletterBadge} on:input={(e) => onPropChange('newsletterBadge', e.currentTarget.value)} placeholder="Voucher Diskon 15%" class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
      </div>
      <div>
        <label for="nl-t" class="block text-xs font-semibold text-base-content/70 mb-1">Judul Utama</label>
        <input id="nl-t" type="text" value={newsletterTitle} on:input={(e) => onPropChange('newsletterTitle', e.currentTarget.value)} placeholder="Dapatkan Info Promo" class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
      </div>
      <div>
        <label for="nl-s" class="block text-xs font-semibold text-base-content/70 mb-1">Subjudul</label>
        <textarea id="nl-s" rows="3" value={newsletterSubtitle} on:input={(e) => onPropChange('newsletterSubtitle', e.currentTarget.value)} class="w-full px-3 py-2 bg-base-200/50 border border-base-300 rounded-lg text-xs resize-y min-h-[84px] leading-relaxed"></textarea>
      </div>
      <div>
        <label for="nl-bt" class="block text-xs font-semibold text-base-content/70 mb-1">Teks Tombol Form</label>
        <input id="nl-bt" type="text" value={newsletterButtonText} on:input={(e) => onPropChange('newsletterButtonText', e.currentTarget.value)} placeholder="Daftar Promo" class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
      </div>
    </div>

  {:else if nodeId === 'footer_status_badge'}
    <div class="space-y-3">
      <h4 class="text-xs font-bold uppercase tracking-wider text-base-content/60">Bilah Status Operasional Toko</h4>
      <div>
        <label for="st-t" class="block text-xs font-semibold text-base-content/70 mb-1">Teks Status Toko</label>
        <input id="st-t" type="text" value={statusBadgeText} on:input={(e) => onPropChange('statusBadgeText', e.currentTarget.value)} placeholder="TOKO BUKA" class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
      </div>
      <div>
        <label for="st-s" class="block text-xs font-semibold text-base-content/70 mb-1">Subteks Operasional</label>
        <input id="st-s" type="text" value={statusBadgeSubtext} on:input={(e) => onPropChange('statusBadgeSubtext', e.currentTarget.value)} placeholder="Siap Menerima Pesanan" class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
      </div>
    </div>

  {:else if nodeId === 'footer_mini_map'}
    <div class="space-y-3">
      <h4 class="text-xs font-bold uppercase tracking-wider text-base-content/60">Peta Mini Lokasi</h4>
      <div>
        <label for="m-url" class="block text-xs font-semibold text-base-content/70 mb-1">URL Google Maps / Query</label>
        <input id="m-url" type="text" value={googleMapsUrl} on:input={(e) => { footerMapError = ''; onPropChange('googleMapsUrl', e.currentTarget.value); }} on:blur={handleFooterMapBlur} placeholder="https://maps.google.com/maps?q=..." class="w-full px-3 py-1.5 bg-base-200/50 border rounded-lg text-xs font-mono {footerMapError ? 'border-error' : 'border-base-300'}" />
        {#if footerMapError}
          <span class="block text-2xs text-error mt-0.5">{footerMapError}</span>
        {/if}
      </div>
    </div>

  {:else if nodeId === 'footer_socials'}
    <FooterSocialsForm {socialLinks} {communityTitle} {communitySubtitle} {onPropChange} />

  {:else if nodeId === 'footer_copyright'}
    <div class="space-y-3">
      <h4 class="text-xs font-bold uppercase tracking-wider text-base-content/60">Baris Hak Cipta & Didukung oleh Pinoka</h4>
      <div>
        <label for="cr-val" class="block text-xs font-semibold text-base-content/70 mb-1">Teks Hak Cipta</label>
        <input id="cr-val" type="text" value={copyrightText} on:input={(e) => onPropChange('copyrightText', e.currentTarget.value)} placeholder="© 2026 Warung Berkah..." class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
      </div>
      <div>
        <label for="cr-admin" class="block text-xs font-semibold text-base-content/70 mb-1">Nama Admin Pendamping (Preview Template)</label>
        <input id="cr-admin" type="text" value={adminAttributionName} on:input={(e) => onPropChange('adminAttributionName', e.currentTarget.value)} placeholder="Admin Pendamping" class="w-full px-3 py-1.5 bg-base-200/50 border border-base-300 rounded-lg text-xs" />
        <p class="text-[10px] text-base-content/60 mt-1">Pada toko merchant, teks ini otomatis menyesuaikan: jika didaftarkan admin muncul "Didampingi oleh [Nama]", jika mandiri hanya "Didukung oleh Pinoka".</p>
      </div>
    </div>
  {/if}
</div>
