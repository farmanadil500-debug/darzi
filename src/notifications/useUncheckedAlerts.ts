import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useDerived } from '../data/useDerived';
import { getViewedNotificationKeys } from './notificationHistory';

/**
 * Hook to calculate the count of UNCHECKED (new) notifications in real time.
 * Automatically refreshes on screen focus so the Bell badge in header is always accurate.
 */
export function useUncheckedAlerts() {
  const d = useDerived();
  const [viewedKeys, setViewedKeys] = useState<string[]>([]);

  const refresh = useCallback(() => {
    void getViewedNotificationKeys().then(setViewedKeys);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const viewedSet = new Set(viewedKeys);

  // Count only active alerts that have NOT been checked yet
  let uncheckedCount = 0;

  d.overdueOrders.forEach((o) => {
    if (!viewedSet.has(`late-${o.id}`)) uncheckedCount++;
  });
  d.dueTodayOrders.forEach((o) => {
    if (!viewedSet.has(`today-${o.id}`)) uncheckedCount++;
  });
  d.readyOrders.forEach((o) => {
    if (!viewedSet.has(`ready-${o.id}`)) uncheckedCount++;
  });
  d.tomorrowOrders.forEach((o) => {
    if (!viewedSet.has(`tomorrow-${o.id}`)) uncheckedCount++;
  });
  d.unassignedOrders.forEach((o) => {
    if (!viewedSet.has(`unassigned-${o.id}`)) uncheckedCount++;
  });
  if (d.udhaarTotal > 0 && !viewedSet.has('udhaar')) {
    uncheckedCount++;
  }

  return {
    uncheckedCount,
    totalAlertsCount: d.alertsCount,
    refresh,
  };
}
