import type { TemplateConfig } from '@/schemas';
import type { ProductItem } from '@/types/templates';

export interface StorefrontCategory {
  id: string;
  name: string;
  slug: string;
}

export interface StorefrontSafeStore {
  id: string;
  name: string;
  subdomain: string;
  templateId: string | null;
  waNumber: string;
  whatsappTemplate?: string;
  address: string | null;
  googleMapsUrl: string | null;
  googleMapsEmbedUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  branchMode: 'single' | 'multi';
  branches: unknown[];
  logoUrl: string | null;
  category: StorefrontCategory | null;
  managedByAdmin: { name: string } | null;
}

export interface StorefrontPageData {
  title: string;
  description: string;
  image: string;
  favicon?: string;
  heroImageUrl: string;
  googleFontsUrl: string | null;
  themeCss: string;
  finalConfig: TemplateConfig;
  safeStore: StorefrontSafeStore;
  storeProducts: ProductItem[];
  categories: StorefrontCategory[];
  isOpen: boolean;
  initialViewMode: 'mobile' | 'desktop';
}
