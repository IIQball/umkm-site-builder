import { describe, it, expect } from 'vitest';
import {
  getNotificationIcon,
  getNotificationLink,
  isLongNotificationMessage,
} from '@/components/shell/navbar/notification.helpers';

describe('Notification helpers', () => {
  it('detects long notification descriptions for expand/collapse toggle', () => {
    expect(isLongNotificationMessage('Notifikasi singkat.')).toBe(false);
    expect(isLongNotificationMessage('a'.repeat(91))).toBe(true);
    expect(isLongNotificationMessage('Baris 1\nBaris 2')).toBe(true);
  });

  it('resolves icon and wallet link for payout_failed notifications', () => {
    const payoutFail = {
      id: 'notif_1',
      type: 'store_managed_by_admin',
      metadata: { reason: 'payout_failed' },
    };
    expect(getNotificationIcon(payoutFail.type, payoutFail.metadata.reason)).toBe('account_balance');
    expect(getNotificationLink(payoutFail, 'designer')).toBe('/designer/wallet');
    expect(getNotificationLink(payoutFail, 'admin')).toBe('/admin/wallet');
  });
});
