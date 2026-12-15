/**
 * Admin Domain Types
 */

export interface AdminUserItem {
  id: string;
  name: string;
  email: string | null;
  phone?: string | null;
  emailVerified?: boolean;
  role: 'tenant' | 'designer' | 'admin';
  status: 'active' | 'suspended' | 'pending';
  suspendReason: string | null;
  createdAt: string;
  hasStore?: boolean;
}

export interface AdminWhitelistItem {
  id: string;
  email: string;
  name: string | null;
  role: 'admin' | 'superadmin';
  createdAt: string;
}

export interface CommissionSettingsData {
  platformFeePercentage: number;
  designerCommissionPercentage: number;
  settlementDelayDays: number;
  payoutMinimumBalance: number;
}

export interface AssistedStoreItem {
  id: string | null;
  name: string | null;
  subdomain: string | null;
  status: string | null;
  userId: string;
  createdAt: string;
  tenantName?: string | null;
  tenantEmail?: string | null;
  tenantPhone?: string | null;
  tenantEmailVerified?: boolean;
  totalWaClicks?: number;
  totalViews?: number;
  owner?: {
    id: string;
    name: string | null;
    email: string | null;
    phone?: string | null;
    emailVerified?: boolean;
  } | null;
  category?: {
    id: string;
    name: string;
  } | null;
}

export * from './ai-monitoring.types';
