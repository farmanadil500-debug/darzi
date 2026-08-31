import { Platform } from 'react-native';
import { router } from 'expo-router';
import { saveFiredNotification } from './notificationHistory';

const CHANNEL_ID = 'order-delivery-reminders';

let isModuleChecked = false;
let NotificationsMod: typeof import('expo-notifications') | null = null;

/**
 * Safely retrieve the expo-notifications module.
 * If the native module (ExpoPushTokenManager) is not linked in the currently
 * running development binary, this catches the error gracefully and prevents any app crash.
 */
function getNotifications(): typeof import('expo-notifications') | null {
  if (isModuleChecked) return NotificationsMod;
  isModuleChecked = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-notifications') as typeof import('expo-notifications');
    if (mod && typeof mod.setNotificationHandler === 'function') {
      mod.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });
      NotificationsMod = mod;
    }
  } catch (err) {
    console.warn(
      '[Notifications] expo-notifications native module is not linked in the currently running dev binary. Local notifications will work once a native dev-client build or standalone APK is compiled.',
      err,
    );
    NotificationsMod = null;
  }
  return NotificationsMod;
}

/**
 * Initialize Android notification channels, foreground presentation, and tap listeners.
 * Should be called once at app launch in root layout.
 */
export async function initLocalNotifications() {
  const Notifications = getNotifications();
  if (!Notifications) return () => {};

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Order Delivery Reminders',
        description: 'Reminders when customer tailor orders are due for delivery',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#0F3D33',
        sound: 'default',
        enableVibrate: true,
        showBadge: true,
      });
    }

    // Listener for when a notification is received while the app is foregrounded or backgrounded
    const receivedSubscription = Notifications.addNotificationReceivedListener(async (notification) => {
      const { title, body, data } = notification.request.content;
      const notifData = data as Record<string, unknown> | undefined;

      if (notifData?.type === 'order-due' || notifData?.orderId) {
        const orderId = String(notifData?.orderId || '');
        await saveFiredNotification({
          id: `delivery-reminder-${orderId}`,
          type: 'delivery',
          orderId,
          orderNo: notifData?.orderNo ? String(notifData.orderNo) : undefined,
          custName: notifData?.custName ? String(notifData.custName) : undefined,
          summary: notifData?.summary ? String(notifData.summary) : undefined,
          title: title || 'Order Delivery Due Today',
          body: body || '',
          scheduledFor: Number(notifData?.dueAt || Date.now()),
          firedAt: Date.now(),
          read: false,
        });
      } else if (notifData?.type === 'test') {
        await saveFiredNotification({
          id: `test-${Date.now()}`,
          type: 'test',
          title: title || 'Order Reminder Test 🧵',
          body: body || '',
          scheduledFor: Date.now(),
          firedAt: Date.now(),
          read: false,
        });
      }
    });

    // Handle user tapping on a notification to open the specific order
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(async (response) => {
      const { title, body, data } = response.notification.request.content;
      const notifData = data as Record<string, unknown> | undefined;

      if (notifData && typeof notifData.orderId === 'string' && notifData.orderId) {
        await saveFiredNotification({
          id: `delivery-reminder-${notifData.orderId}`,
          type: 'delivery',
          orderId: notifData.orderId,
          orderNo: notifData?.orderNo ? String(notifData.orderNo) : undefined,
          custName: notifData?.custName ? String(notifData.custName) : undefined,
          summary: notifData?.summary ? String(notifData.summary) : undefined,
          title: title || 'Order Delivery Due Today',
          body: body || '',
          scheduledFor: Number(notifData?.dueAt || Date.now()),
          firedAt: Date.now(),
          read: true,
        });
        router.push(`/order/${notifData.orderId}`);
      }
    });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  } catch (err) {
    console.warn('[Notifications] Error during initialization:', err);
    return () => {};
  }
}

/**
 * Request notification permissions from the OS (Android 13+ & iOS).
 * Returns true if granted.
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  const Notifications = getNotifications();
  if (!Notifications) return false;

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
      finalStatus = status;
    }

    return finalStatus === 'granted';
  } catch (err) {
    console.warn('[Notifications] Failed to request permissions:', err);
    return false;
  }
}

export interface OrderNotificationPayload {
  id: string;
  custName?: string;
  orderNo?: string;
  summary?: string;
  dueAt: number;
  isUr?: boolean;
}

/**
 * Calculate the exact Date when the reminder should fire:
 * - Default: 9:00 AM on the day of delivery.
 * - If 9:00 AM has already passed today:
 *   - If dueAt is explicitly in near-future (e.g. 2-minute test), fire at dueAt.
 *   - If due date is today, fire in 5 seconds so same-day bookings are alerted.
 * - If due date was before today, returns null (no notification needed).
 */
export function calculateNotificationTriggerDate(dueAt: number): Date | null {
  const now = Date.now();
  const dueDate = new Date(dueAt);
  const today = new Date();

  const isToday =
    dueDate.getFullYear() === today.getFullYear() &&
    dueDate.getMonth() === today.getMonth() &&
    dueDate.getDate() === today.getDate();

  // Set target to 9:00 AM on delivery date
  const target9AM = new Date(
    dueDate.getFullYear(),
    dueDate.getMonth(),
    dueDate.getDate(),
    9,
    0,
    0,
  ).getTime();

  if (target9AM > now) {
    return new Date(target9AM);
  }

  // If due date is today and 9:00 AM has already passed:
  if (isToday) {
    return new Date(dueAt > now ? dueAt : now + 5000);
  }

  // If timestamp itself is in the future
  if (dueAt > now) {
    return new Date(dueAt);
  }

  // Past date
  return null;
}

/**
 * Schedule a local notification for an order delivery date.
 * Free, offline-first, uses OS local alarm scheduler.
 */
export async function scheduleOrderDeliveryNotification(order: OrderNotificationPayload): Promise<string | null> {
  if (!order.id || !order.dueAt) return null;

  const Notifications = getNotifications();
  if (!Notifications) return null;

  try {
    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) {
      console.log('[Notifications] Permission not granted, skipping schedule');
      return null;
    }

    const triggerDate = calculateNotificationTriggerDate(order.dueAt);
    if (!triggerDate) {
      console.log('[Notifications] Target date is in the past, skipping schedule');
      return null;
    }

    const identifier = `order-delivery-${order.id}`;

    // Cancel any previous notification with this ID before re-scheduling
    await cancelOrderDeliveryNotification(order.id);

    const title = order.isUr ? 'آرڈر کی ڈیلیوری کا دن' : 'Order Delivery Due Today';
    const body = order.isUr
      ? `${order.custName ? `${order.custName} کا ` : ''}آرڈر ${order.orderNo ? `${order.orderNo} ` : ''}آج تیار کر کے دینا ہے`
      : `Order ${order.orderNo ? `${order.orderNo} ` : ''}for ${order.custName || 'Customer'} is due for delivery today.`;

    const notifId = await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title,
        body,
        data: {
          orderId: order.id,
          orderNo: order.orderNo,
          custName: order.custName,
          summary: order.summary,
          dueAt: order.dueAt,
          type: 'order-due',
        },
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: CHANNEL_ID,
      },
    });

    console.log(`[Notifications] Scheduled local reminder for order ${order.id} at ${triggerDate.toISOString()}`);
    return notifId;
  } catch (err) {
    console.warn('[Notifications] Error scheduling notification:', err);
    return null;
  }
}

/**
 * Cancel the scheduled delivery reminder for a specific order.
 * Called when an order is completed/delivered (status 4), cancelled, or deleted.
 */
export async function cancelOrderDeliveryNotification(orderId: string): Promise<void> {
  if (!orderId) return;

  const Notifications = getNotifications();
  if (!Notifications) return;

  try {
    const identifier = `order-delivery-${orderId}`;
    await Notifications.cancelScheduledNotificationAsync(identifier);
    console.log(`[Notifications] Cancelled scheduled reminder for order ${orderId}`);
  } catch (err) {
    console.warn('[Notifications] Error canceling notification:', err);
  }
}

/**
 * Reschedule notification with updated delivery date.
 */
export async function rescheduleOrderDeliveryNotification(order: OrderNotificationPayload): Promise<string | null> {
  await cancelOrderDeliveryNotification(order.id);
  return scheduleOrderDeliveryNotification(order);
}

/**
 * Test utility: schedule a local notification to fire in N seconds (for offline verification).
 */
export async function scheduleTestNotification(secondsFromNow = 5, isUr = false): Promise<string | null> {
  const Notifications = getNotifications();
  if (!Notifications) return null;

  try {
    await requestNotificationPermissions();
    const triggerDate = new Date(Date.now() + secondsFromNow * 1000);

    const title = isUr ? 'ٹیسٹ ڈیلیوری نوٹیفکیشن 🧵' : 'Delivery Reminder Test 🧵';
    const body = isUr
      ? 'یہ آرڈر ڈیلیوری کا ٹیسٹ نوٹیفکیشن ہے جو آف لائن بھی وقت پر موصول ہوا ہے۔'
      : 'Local delivery reminder test: offline local alarm scheduler fired exactly on time!';

    return await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: { type: 'test' },
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: CHANNEL_ID,
      },
    });
  } catch (err) {
    console.warn('[Notifications] Error scheduling test notification:', err);
    return null;
  }
}

