import {
  getAnalytics,
  logEvent as fbLogEvent,
  logScreenView as fbLogScreenView,
  setUserId as fbSetUserId,
  setUserProperty as fbSetUserProperty,
  type Analytics,
} from '@react-native-firebase/analytics';

/**
 * Firebase Analytics helper service for tracking screens, user identity,
 * feature interactions, and drop-off conversion funnels across Tailor App.
 */

let analyticsInstance: Analytics | null = null;

try {
  analyticsInstance = getAnalytics();
} catch (err) {
  console.warn('[Analytics] Failed to initialize:', err);
}

/**
 * Log screen views automatically or manually.
 */
export async function logScreenView(screenName: string, screenClass?: string): Promise<void> {
  if (!analyticsInstance) return;
  try {
    await fbLogScreenView(analyticsInstance, {
      screen_name: screenName,
      screen_class: screenClass || screenName,
    });
    console.log(`[Analytics] Screen View: ${screenName}`);
  } catch (err) {
    console.warn('[Analytics] logScreenView error:', err);
  }
}

/**
 * Set user identity and persistent user properties.
 */
export async function setAnalyticsUser(params: {
  userId: string | null;
  role?: string;
  shopId?: string | null;
  language?: string;
}): Promise<void> {
  if (!analyticsInstance) return;
  try {
    await fbSetUserId(analyticsInstance, params.userId);
    if (params.role) {
      await fbSetUserProperty(analyticsInstance, 'user_role', params.role);
    }
    if (params.shopId) {
      await fbSetUserProperty(analyticsInstance, 'shop_id', params.shopId);
    }
    if (params.language) {
      await fbSetUserProperty(analyticsInstance, 'user_language', params.language);
    }
    console.log(`[Analytics] User context updated: ${params.userId || 'anonymous'}`);
  } catch (err) {
    console.warn('[Analytics] setAnalyticsUser error:', err);
  }
}

/**
 * Log custom events with clean key-value parameters.
 */
export async function logCustomEvent(
  eventName: string,
  params?: Record<string, string | number | boolean | null | undefined>
): Promise<void> {
  if (!analyticsInstance) return;
  try {
    const cleanParams: Record<string, string | number | boolean> = {};
    if (params) {
      for (const [key, val] of Object.entries(params)) {
        if (val !== undefined && val !== null) {
          cleanParams[key] = val;
        }
      }
    }
    await fbLogEvent(analyticsInstance, eventName as any, cleanParams);
    console.log(`[Analytics] Event: ${eventName}`, cleanParams);
  } catch (err) {
    console.warn(`[Analytics] logCustomEvent (${eventName}) error:`, err);
  }
}

/**
 * Auth Funnel Event helper
 */
export const AuthAnalytics = {
  logLoginAttempt: (method: string) =>
    logCustomEvent('auth_login_attempt', { method }),
  logOtpSent: () =>
    logCustomEvent('auth_otp_sent'),
  logOtpVerified: (success: boolean, reason?: string) =>
    logCustomEvent('auth_otp_verified', { success, reason }),
  logSetupCompleted: (role: string, shopName?: string) =>
    logCustomEvent('auth_setup_completed', { role, has_shop_name: !!shopName }),
  logAuthFailed: (step: string, errorMsg: string) =>
    logCustomEvent('auth_failed', { step, error_message: errorMsg }),
};

/**
 * Order Funnel Event helper for tracking drop-offs across order steps:
 * Step 1: Customer Selection
 * Step 2: Garment Selection
 * Step 3: Measurement Entry (Naap)
 * Step 4: Delivery & Pricing Details
 * Step 5: Order Completed
 */
export const OrderFunnelAnalytics = {
  logStepStarted: (stepNumber: number, stepName: string, extra?: Record<string, string | number | boolean>) =>
    logCustomEvent('order_funnel_step_started', {
      step_number: stepNumber,
      step_name: stepName,
      ...extra,
    }),
  logStepCompleted: (stepNumber: number, stepName: string, extra?: Record<string, string | number | boolean>) =>
    logCustomEvent('order_funnel_step_completed', {
      step_number: stepNumber,
      step_name: stepName,
      ...extra,
    }),
  logFunnelAbandoned: (lastStepNumber: number, lastStepName: string, reason?: string) =>
    logCustomEvent('order_funnel_abandoned', {
      last_step_number: lastStepNumber,
      last_step_name: lastStepName,
      reason,
    }),
  logOrderSuccess: (orderId: string, itemCount: number, totalAmount: number, advanceAmount: number) =>
    logCustomEvent('order_funnel_success', {
      order_id: orderId,
      item_count: itemCount,
      total_amount: totalAmount,
      advance_amount: advanceAmount,
    }),
};

/**
 * Business operations & user engagement events
 */
export const BusinessAnalytics = {
  logCustomerAdded: (source: string) =>
    logCustomEvent('customer_created', { source }),
  logMeasurementSaved: (garmentType: string) =>
    logCustomEvent('measurement_saved', { garment_type: garmentType }),
  logCashbookTransaction: (type: 'cash_in' | 'cash_out', amount: number, category: string) =>
    logCustomEvent('cashbook_transaction', { type, amount, category }),
  logWorkerAssigned: () =>
    logCustomEvent('worker_assigned'),
  logOrderStatusUpdated: (newStatus: string) =>
    logCustomEvent('order_status_updated', { status: newStatus }),
};

/**
 * Deletion events tracking (Customer, Worker, Expense, Account SignOut)
 */
export const DeletionAnalytics = {
  logCustomerDeleted: (customerId: string, name?: string) =>
    logCustomEvent('deletion_customer', { customer_id: customerId, name }),
  logWorkerDeleted: (workerId: string, name?: string) =>
    logCustomEvent('deletion_worker', { worker_id: workerId, name }),
  logExpenseDeleted: (expenseId: string) =>
    logCustomEvent('deletion_expense', { expense_id: expenseId }),
  logSignOut: (reason?: string) =>
    logCustomEvent('auth_signout', { reason: reason || 'user_action' }),
};

/**
 * User Stuck & Error Diagnostics tracking (where user gets stuck in auth or flows)
 */
export const StuckAnalytics = {
  logUserStuck: (context: string, action: string, reason: string, extra?: Record<string, string | number | boolean>) =>
    logCustomEvent('user_stuck', {
      context,
      action,
      reason,
      ...extra,
    }),
};

