import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Order } from '../data/model';

export const NOTIFICATION_HISTORY_KEY = 'darzi.fired_notifications';
export const LAST_SEEN_ALERTS_KEY = 'darzi.last_seen_alerts';
export const VIEWED_NOTIFICATIONS_KEY = 'darzi.viewed_notification_keys';

export interface FiredNotificationRecord {
  id: string;
  type: 'delivery' | 'test' | 'system';
  orderId?: string;
  orderNo?: string;
  custName?: string;
  summary?: string;
  title: string;
  body: string;
  scheduledFor: number;
  firedAt: number;
  read?: boolean;
}

/**
 * Retrieve the list of notification keys that the user has opened/checked.
 */
export async function getViewedNotificationKeys(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(VIEWED_NOTIFICATIONS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/**
 * Mark a single notification key as opened/checked.
 */
export async function markNotificationAsViewed(key: string): Promise<string[]> {
  try {
    const current = await getViewedNotificationKeys();
    if (!current.includes(key)) {
      const updated = [key, ...current].slice(0, 300);
      await AsyncStorage.setItem(VIEWED_NOTIFICATIONS_KEY, JSON.stringify(updated));
      return updated;
    }
    return current;
  } catch (e) {
    console.warn('[NotificationHistory] Failed to mark key as viewed:', e);
    return [];
  }
}

/**
 * Mark multiple notification keys as opened/checked.
 */
export async function markAllNotificationsAsViewed(keys: string[]): Promise<string[]> {
  try {
    const current = await getViewedNotificationKeys();
    const set = new Set([...current, ...keys]);
    const updated = Array.from(set).slice(0, 300);
    await AsyncStorage.setItem(VIEWED_NOTIFICATIONS_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.warn('[NotificationHistory] Failed to mark all as viewed:', e);
    return [];
  }
}

/**
 * Get timestamp when alerts were last viewed by the user.
 */
export async function getLastSeenAlertsTime(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(LAST_SEEN_ALERTS_KEY);
    return raw ? Number(raw) : 0;
  } catch {
    return 0;
  }
}

/**
 * Record timestamp when the user views the alerts/notifications screen.
 */
export async function setLastSeenAlertsTime(ts = Date.now()): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_SEEN_ALERTS_KEY, String(ts));
  } catch (e) {
    console.warn('[NotificationHistory] Failed to set last seen alerts time:', e);
  }
}

/**
 * Retrieve all persisted fired notifications from local storage, sorted descending by firedAt.
 */
export async function getFiredNotifications(): Promise<FiredNotificationRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(NOTIFICATION_HISTORY_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as FiredNotificationRecord[];
    return Array.isArray(list) ? list.sort((a, b) => b.firedAt - a.firedAt) : [];
  } catch (e) {
    console.warn('[NotificationHistory] Failed to read fired notifications:', e);
    return [];
  }
}

/**
 * Save or update a fired notification in local persistent storage.
 */
export async function saveFiredNotification(
  record: FiredNotificationRecord,
): Promise<FiredNotificationRecord[]> {
  try {
    const current = await getFiredNotifications();
    // Deduplicate by id
    const filtered = current.filter((item) => item.id !== record.id);
    const updated = [record, ...filtered].slice(0, 100); // Keep last 100 notifications
    await AsyncStorage.setItem(NOTIFICATION_HISTORY_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.warn('[NotificationHistory] Failed to save fired notification:', e);
    return [];
  }
}

/**
 * Remove a single notification record from storage.
 */
export async function deleteFiredNotification(id: string): Promise<FiredNotificationRecord[]> {
  try {
    const current = await getFiredNotifications();
    const updated = current.filter((item) => item.id !== id);
    await AsyncStorage.setItem(NOTIFICATION_HISTORY_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.warn('[NotificationHistory] Failed to delete fired notification:', e);
    return [];
  }
}

/**
 * Clear all fired notification records.
 */
export async function clearAllFiredNotifications(): Promise<void> {
  try {
    await AsyncStorage.removeItem(NOTIFICATION_HISTORY_KEY);
  } catch (e) {
    console.warn('[NotificationHistory] Failed to clear fired notifications:', e);
  }
}

/**
 * Reconcile fired delivery reminder notifications:
 * For every active order whose delivery reminder trigger time has arrived (<= Date.now()),
 * ensure a corresponding entry exists in local persistent storage so it appears in the
 * in-app Notifications list, even if the app was closed or device was offline when it fired.
 */
export async function reconcileFiredDeliveryNotifications(
  orders: Order[],
  custNameFn: (id: string) => string,
  orderNoFn: (o: Order) => string,
  describeFn: (o: Order) => string,
  isUr = false,
): Promise<FiredNotificationRecord[]> {
  try {
    const now = Date.now();
    const currentList = await getFiredNotifications();
    const existingIds = new Set(currentList.map((n) => n.id));
    let hasNew = false;
    const updatedList = [...currentList];

    for (const order of orders) {
      if (order.cancelled || order.status >= 4 || !order.dueAt) continue;

      // Delivery target is 9:00 AM on the day of delivery, or dueAt if specified
      const dueDate = new Date(order.dueAt);
      const target9AM = new Date(
        dueDate.getFullYear(),
        dueDate.getMonth(),
        dueDate.getDate(),
        9,
        0,
        0,
      ).getTime();

      // If the reminder target time has arrived / passed
      if (target9AM <= now || order.dueAt <= now) {
        const notifId = `delivery-reminder-${order.id}`;
        if (!existingIds.has(notifId)) {
          const cName = custNameFn(order.cust);
          const oNo = orderNoFn(order);
          const desc = describeFn(order);

          const title = isUr
            ? `${oNo} · ڈیلیوری کا دن`
            : `${oNo} · Delivery Reminder`;

          const body = isUr
            ? `${cName} کا آرڈر (${desc}) آج ڈیلیور ہونا ہے`
            : `Order ${oNo} for ${cName} (${desc}) is due for delivery today`;

          const record: FiredNotificationRecord = {
            id: notifId,
            type: 'delivery',
            orderId: order.id,
            orderNo: oNo,
            custName: cName,
            summary: desc,
            title,
            body,
            scheduledFor: target9AM <= now ? target9AM : order.dueAt,
            firedAt: Math.min(now, Math.max(target9AM, order.dueAt)),
            read: false,
          };

          updatedList.push(record);
          existingIds.add(notifId);
          hasNew = true;
        }
      }
    }

    if (hasNew) {
      updatedList.sort((a, b) => b.firedAt - a.firedAt);
      await AsyncStorage.setItem(NOTIFICATION_HISTORY_KEY, JSON.stringify(updatedList.slice(0, 100)));
    }

    return updatedList;
  } catch (e) {
    console.warn('[NotificationHistory] Failed to reconcile delivery notifications:', e);
    return getFiredNotifications();
  }
}
