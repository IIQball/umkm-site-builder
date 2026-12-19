import { and, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db/client';
import { products, storeCategories, stores } from '@/db/schema';
import { resolveGoogleMapsUrl } from '@/lib/stores/coordinates';
import { migrateTemplateConfig } from '@/lib/templates/migration';
import { mergeStoreCustomization } from '@/lib/templates/mergeCustomization';
import { buildStorefrontCssTheme } from '@/components/builder/canvas/canvasCss.helpers';
import { buildGoogleFontsUrl, extractFontNames } from '@/components/builder/canvas/fontLoader.helpers';
import { firstProductImageUrl } from '@/lib/products/image';
import { deserializeVariants } from '@/components/tenant/products/productForm.helpers';
import type { ProductItem, StorefrontPageData } from '@/types';

const SubdomainParamSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(63)
  .regex(/^[a-z0-9-]+$/);

const DEFAULT_HERO_IMAGE =
  'https://images.unsplash.com/photo-1555421689-491a97ff2040?auto=format&fit=crop&w=1200&q=80';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function detectMobileViewport(userAgent: string, secChUaMobile: string | null): 'mobile' | 'desktop' {
  const isMobile =
    secChUaMobile === '?1' || /Mobile|Android|iPhone|iPad|iPod/i.test(userAgent);
  return isMobile ? 'mobile' : 'desktop';
}

export async function loadStoreProductsAndCategories(storeId: string): Promise<{
  storeProducts: ProductItem[];
  categories: Array<{ id: string; name: string; slug: string }>;
}> {
  const [dbProducts, dbCategories] = await Promise.all([
    db.query.products.findMany({
      where: and(
        eq(products.storeId, storeId),
        eq(products.isAvailable, true),
        isNull(products.deletedAt)
      ),
      with: { category: true },
      orderBy: [sql`${products.sortOrder} ASC`],
    }),
    db.query.storeCategories.findMany({
      where: and(eq(storeCategories.storeId, storeId), isNull(storeCategories.deletedAt)),
    }),
  ]);

  const storeProducts: ProductItem[] = dbProducts.map((p) => {
    const resolvedImage = firstProductImageUrl(p.imageUrls);
    return {
      id: p.id,
      name: p.name,
      price: Number(p.basePrice || 0),
      basePrice: Number(p.basePrice || 0),
      image: resolvedImage,
      imageUrl: resolvedImage,
      imageUrls: Array.isArray(p.imageUrls) ? (p.imageUrls as string[]) : [],
      description: p.description || '',
      variants: deserializeVariants(p.variants),
      category: p.category
        ? { id: p.category.id, name: p.category.name, slug: p.category.slug }
        : null,
      categoryName: p.category?.name || null,
      badge: p.isAvailable ? undefined : 'Habis',
      sortOrder: p.sortOrder ?? undefined,
    };
  });

  const categories = dbCategories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
  }));

  return { storeProducts, categories };
}

export async function loadStorefrontBySubdomain(
  rawSubdomain: string,
  userAgent = '',
  secChUaMobile: string | null = null
): Promise<StorefrontPageData | null> {
  const parsed = SubdomainParamSchema.safeParse(rawSubdomain);
  if (!parsed.success) {
    return null;
  }

  const subdomain = parsed.data;
  const store = await db.query.stores.findFirst({
    where: and(eq(stores.subdomain, subdomain), isNull(stores.deletedAt)),
    with: {
      category: true,
      template: {
        with: {
          category: true,
        },
      },
      registrar: {
        columns: { name: true },
      },
    },
  });

  if (!store || store.status !== 'active') {
    return null;
  }

  const [{ storeProducts, categories }, canonicalMapsUrl] = await Promise.all([
    loadStoreProductsAndCategories(store.id),
    resolveGoogleMapsUrl(store.googleMapsUrl),
  ]);

  const normalizedConfig = migrateTemplateConfig(store.template?.config);
  const storeCustomization = asRecord(store.customization);
  const mapsCustomization = asRecord(storeCustomization.maps);
  const headerCustomization = asRecord(storeCustomization.header);

  const branchMode =
    (mapsCustomization.branchMode ?? storeCustomization.branchMode) === 'multi'
      ? 'multi'
      : 'single';
  const branches = Array.isArray(mapsCustomization.branches)
    ? mapsCustomization.branches
    : Array.isArray(storeCustomization.branches)
      ? storeCustomization.branches
      : [];

  const headerSection = normalizedConfig.sections?.find((s) => s.type === 'header_announcement');
  const customSections = Array.isArray(storeCustomization.sections)
    ? (storeCustomization.sections as Array<Record<string, unknown>>)
    : [];
  const customHeaderProps = asRecord(
    customSections.find((s) => s?.type === 'header_announcement')?.props
  );
  const customFooterProps = asRecord(
    customSections.find((s) => s?.type === 'footer')?.props
  );
  const templateLogoUrl =
    typeof headerSection?.props?.logoImageUrl === 'string'
      ? headerSection.props.logoImageUrl
      : undefined;
  const activeLogoUrl =
    (typeof storeCustomization.logoUrl === 'string' && storeCustomization.logoUrl) ||
    (typeof headerCustomization.logoImageUrl === 'string' && headerCustomization.logoImageUrl) ||
    (typeof customHeaderProps.logoImageUrl === 'string' && customHeaderProps.logoImageUrl) ||
    (typeof customFooterProps.logoImageUrl === 'string' && customFooterProps.logoImageUrl) ||
    templateLogoUrl ||
    null;

  const finalConfig = mergeStoreCustomization(normalizedConfig, store.customization, {
    id: store.id,
    name: store.name,
    subdomain: store.subdomain,
    address: store.address,
    waNumber: store.waNumber,
    googleMapsEmbedUrl: store.googleMapsEmbedUrl,
    googleMapsUrl: canonicalMapsUrl,
    categoryName: store.category?.name || undefined,
    latitude: store.latitude,
    longitude: store.longitude,
    branchMode,
    branches,
    logoUrl: activeLogoUrl,
  });

  const themeCss = buildStorefrontCssTheme(finalConfig.theme ?? {});
  const fontNames = [
    ...extractFontNames(finalConfig.theme?.typography?.headingFont || ''),
    ...extractFontNames(finalConfig.theme?.typography?.bodyFont || ''),
  ];
  const googleFontsUrl = buildGoogleFontsUrl(fontNames) || null;

  const isOpen = storeCustomization.isOpen !== false;
  const storeLogo = activeLogoUrl || storeProducts[0]?.image || '/og-image.png';
  const heroSection = finalConfig.sections?.find((s) => s.type === 'hero');
  const heroImageUrl =
    (typeof heroSection?.props?.imageUrl === 'string' && heroSection.props.imageUrl) ||
    DEFAULT_HERO_IMAGE;

  return {
    title: `${store.name} — ${store.category?.name || 'Toko Online'}`,
    description: `${store.name} — Toko online resmi di Banyuwangi. ${store.address ? `${store.address}. ` : ''}Pesan produk lokal terbaik langsung via WhatsApp.`,
    image: storeLogo,
    favicon: activeLogoUrl || undefined,
    heroImageUrl,
    googleFontsUrl,
    themeCss,
    finalConfig,
    safeStore: {
      id: store.id,
      name: store.name,
      subdomain: store.subdomain,
      templateId: store.templateId,
      waNumber: store.waNumber,
      whatsappTemplate:
        typeof storeCustomization.waCheckoutTemplate === 'string'
          ? storeCustomization.waCheckoutTemplate
          : undefined,
      address: store.address,
      googleMapsUrl: canonicalMapsUrl,
      googleMapsEmbedUrl: store.googleMapsEmbedUrl,
      latitude: store.latitude,
      longitude: store.longitude,
      status: store.status,
      branchMode,
      branches,
      logoUrl: activeLogoUrl,
      category: store.category
        ? { id: store.category.id, name: store.category.name, slug: store.category.slug }
        : null,
      managedByAdmin:
        store.registeredBy && store.registrar?.name ? { name: store.registrar.name } : null,
    },
    storeProducts,
    categories,
    isOpen,
    initialViewMode: detectMobileViewport(userAgent, secChUaMobile),
  };
}
