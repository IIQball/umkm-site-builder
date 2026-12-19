import type { TemplateSection } from '@/schemas';
import type { ProductItem, FAQItem } from '@/types';
import { getDefaultHeroSlots, getHeroSlotLabel, getEffectiveHeroElementOrder } from '../sections/hero/heroLayout.helpers';
import { getDefaultFeaturesSlots, getFeaturesSlotLabel, getEffectiveFeaturesElementOrder } from '../sections/features/featuresLayout.helpers';
import { getDefaultCatalogSlots, getCatalogSlotLabel, getEffectiveCatalogElementOrder } from '../sections/catalog/catalogLayout.helpers';
import { getHeaderSupportedSlots } from '../sections/header/headerLayout.helpers';
import {
  getAllowedFaqSlots,
  getFaqSlotLabel,
  getEffectiveFaqElementOrder,
  getAllowedMapsSlots,
  getMapsSlotLabel,
  getEffectiveMapsElementOrder,
  getAllowedFooterSlots,
  getFooterSlotLabel,
  getEffectiveFooterElementOrder,
} from '../inspector/sectionSlot.helpers';
import { getSectionNodes } from './layerPanel.helpers';

export type NodeOption = { type: string; label: string };

const GENERIC_NODE_MAP: Partial<Record<TemplateSection['type'], NodeOption[]>> = {
  testimonials: [{ type: 'item', label: '+ Ulasan Pelanggan Baru' }],
};

const HEADER_DELETABLE_NODES = new Set([
  'announcement', 'announcement_bar', 'contact_bar', 'delivery_bar', 'countdown_bar',
]);

/**
 * Determines whether a child layer node can actually be deleted without being
 * immediately restored by its layout helper (SSOT with applyDeleteNode).
 */
export function canDeleteNode(section: TemplateSection, nodeId: string, totalNodes: number): boolean {
  if (section.type === 'header_announcement') {
    // getEffectiveHeaderNavbarOrder always restores logo/nav_links/cta/search_bar/store_badges
    return HEADER_DELETABLE_NODES.has(nodeId) || /^nav_\d+$/.test(nodeId);
  }
  if (section.type === 'google_maps') {
    // mapsLayout.helpers always keeps preset default slots active
    return false;
  }
  if (totalNodes <= 1) {
    // Standard layout helpers fall back to [...defaultSlots] when elementOrder becomes empty
    return false;
  }
  return true;
}

export function getAvailableNodeOptions(section: TemplateSection): NodeOption[] {
  const preset =
    (section.layoutPreset as string) ||
    (section.props?.layoutPreset as string) ||
    (section.styles?.layoutPreset as string) ||
    (section.type === 'hero' ? 'split_left_text' : section.type === 'features' ? 'grid_3_cards' : 'default_split');

  if (section.type === 'hero') {
    const defaultSlots = getDefaultHeroSlots(preset);
    const activeOrder = getEffectiveHeroElementOrder(preset, section.props?.elementOrder, section.props?.heroPreset as string);
    return defaultSlots.filter((s) => !activeOrder.includes(s)).map((s) => ({ type: s, label: `+ ${getHeroSlotLabel(s, preset)}` }));
  }
  if (section.type === 'features') {
    const defaultSlots = getDefaultFeaturesSlots(preset);
    const activeOrder = getEffectiveFeaturesElementOrder(preset, section.props?.elementOrder, section.props?.featuresPreset as string);
    return defaultSlots.filter((s) => !activeOrder.includes(s)).map((s) => ({ type: s, label: `+ ${getFeaturesSlotLabel(s, preset)}` }));
  }
  if (section.type === 'header_announcement') {
    const activeNodes = getSectionNodes(section);
    const supported = getHeaderSupportedSlots(preset);
    const isTopBarId = (id: string) => ['announcement', 'announcement_bar', 'contact_bar', 'delivery_bar', 'countdown_bar'].includes(id);
    return supported
      .filter((slot) => (isTopBarId(slot.id) ? !activeNodes.some((n) => isTopBarId(n.id)) : !activeNodes.some((n) => n.id === slot.id)))
      .map((s) => ({ type: s.id, label: `+ ${s.name}` }));
  }
  if (section.type === 'product_catalog') {
    const prods = Array.isArray(section.props?.products) ? (section.props.products as ProductItem[]) : undefined;
    const defaultSlots = getDefaultCatalogSlots(preset, prods);
    const activeOrder = getEffectiveCatalogElementOrder(preset, section.props?.elementOrder, prods, section.props?.catalogPreset as string);
    const options = defaultSlots
      .filter((s) => !s.startsWith('product_item_') && !activeOrder.includes(s))
      .map((s) => ({ type: s, label: `+ ${getCatalogSlotLabel(s, preset, prods)}` }));
    options.push({ type: 'product_item', label: '+ Produk Baru' });
    return options;
  }
  if (section.type === 'faq') {
    const faqsList = Array.isArray(section.props?.faqs) ? (section.props.faqs as FAQItem[]) : undefined;
    const allowed = getAllowedFaqSlots(preset, faqsList);
    const active = getEffectiveFaqElementOrder(preset, section.props?.elementOrder, faqsList, section.props?.faqPreset as string);
    const options = allowed
      .filter((s) => !s.startsWith('faq_item_') && !active.includes(s))
      .map((s) => ({ type: s, label: `+ ${getFaqSlotLabel(s, preset, faqsList)}` }));
    options.push({ type: 'item', label: '+ Pertanyaan Baru' });
    return options;
  }
  if (section.type === 'google_maps') {
    const allowed = getAllowedMapsSlots(preset, section.props?.branchMode as string);
    const active = getEffectiveMapsElementOrder(preset, section.props?.elementOrder, section.props?.branchMode as string);
    return allowed.filter((s) => !active.includes(s)).map((s) => ({ type: s, label: `+ ${getMapsSlotLabel(s, preset)}` }));
  }
  if (section.type === 'footer') {
    const allowed = getAllowedFooterSlots(preset);
    const active = getEffectiveFooterElementOrder(preset, section.props?.elementOrder as string[] | undefined);
    return allowed.filter((s) => !active.includes(s)).map((s) => ({ type: s, label: `+ ${getFooterSlotLabel(s, preset)}` }));
  }
  return GENERIC_NODE_MAP[section.type] || [];
}
