import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, type Href } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { rs } from '../src/data/model';
import { useDerived } from '../src/data/useDerived';
import { useLang } from '../src/i18n/LangProvider';
import {
  getViewedNotificationKeys,
  markAllNotificationsAsViewed,
  markNotificationAsViewed,
  setLastSeenAlertsTime,
} from '../src/notifications/notificationHistory';
import { color, radius } from '../src/theme/tokens';
import { adjust } from '../src/utils/adjust';
import { Col, EmptyState, Row } from '../src/ui/primitives';
import { Screen, TopBar } from '../src/ui/Screen';
import { Txt } from '../src/ui/Txt';

type NotifCategory = 'late' | 'dueToday' | 'ready' | 'tomorrow' | 'unassigned' | 'udhaar';

type NotifItem = {
  key: string;
  category: NotifCategory;
  orderNo?: string;
  custName?: string;
  title: string;
  details?: string;
  timeOrDueDate?: string;
  icon: keyof typeof Ionicons.glyphMap;
  accentColor: string;
  iconBg: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  badgeLabel: string;
  href: Href;
};

export default function Notifications() {
  const router = useRouter();
  const { L, isUr } = useLang();
  const d = useDerived();
  const [viewedKeys, setViewedKeys] = useState<string[]>([]);

  // Load viewed/checked notification keys on mount
  useEffect(() => {
    void getViewedNotificationKeys().then(setViewedKeys);
    void setLastSeenAlertsTime();
  }, []);

  // Aggregate live actionable alert rows in priority order
  const rows = useMemo<NotifItem[]>(() => {
    const out: NotifItem[] = [];

    // 1. Late / Overdue Orders — Crimson Red (Top Priority)
    d.overdueOrders.forEach((o) =>
      out.push({
        key: `late-${o.id}`,
        category: 'late',
        orderNo: d.orderNo(o),
        custName: d.custName(o.cust),
        title: `${d.orderNo(o)} · ${d.custName(o.cust)}`,
        details: d.describe(o),
        timeOrDueDate: d.due(o),
        icon: 'alert-circle',
        accentColor: '#DC2626',
        iconBg: '#FEE2E2',
        badgeBg: '#FEF2F2',
        badgeBorder: '#FECACA',
        badgeText: '#DC2626',
        badgeLabel: isUr ? 'لیٹ آرڈر' : 'LATE',
        href: `/order/${o.id}`,
      }),
    );

    // 2. Orders Due Today — Sky Blue
    d.dueTodayOrders.forEach((o) =>
      out.push({
        key: `today-${o.id}`,
        category: 'dueToday',
        orderNo: d.orderNo(o),
        custName: d.custName(o.cust),
        title: `${d.orderNo(o)} · ${d.custName(o.cust)}`,
        details: d.describe(o),
        timeOrDueDate: `${L.todayWord} · ${isUr ? 'ڈیلیوری کا دن ہے' : 'Due for delivery today'}`,
        icon: 'calendar',
        accentColor: '#0284C7',
        iconBg: '#E0F2FE',
        badgeBg: '#F0F9FF',
        badgeBorder: '#BAE6FD',
        badgeText: '#0369A1',
        badgeLabel: isUr ? 'آج ڈیلیوری' : 'DUE TODAY',
        href: `/order/${o.id}`,
      }),
    );

    // 3. Ready Orders — Emerald Green (Ready for customer pickup / WhatsApp)
    d.readyOrders.forEach((o) =>
      out.push({
        key: `ready-${o.id}`,
        category: 'ready',
        orderNo: d.orderNo(o),
        custName: d.custName(o.cust),
        title: `${d.orderNo(o)} · ${d.custName(o.cust)}`,
        details: `${d.describe(o)} · WhatsApp`,
        timeOrDueDate: `${L.statuses[3]} · ${isUr ? 'گاہک کو مطلع کریں' : 'Ready for pickup'}`,
        icon: 'checkmark-circle',
        accentColor: '#059669',
        iconBg: '#D1FAE5',
        badgeBg: '#ECFDF5',
        badgeBorder: '#A7F3D0',
        badgeText: '#059669',
        badgeLabel: isUr ? 'تیار' : 'READY',
        href: `/order/${o.id}`,
      }),
    );

    // 4. Tomorrow's Delivery Orders — Sky Blue
    d.tomorrowOrders.forEach((o) =>
      out.push({
        key: `tomorrow-${o.id}`,
        category: 'tomorrow',
        orderNo: d.orderNo(o),
        custName: d.custName(o.cust),
        title: `${d.orderNo(o)} · ${d.custName(o.cust)}`,
        details: d.describe(o),
        timeOrDueDate: `${L.tomorrow} · ${isUr ? 'ڈیلیوری متوقع ہے' : 'Due for delivery tomorrow'}`,
        icon: 'calendar-outline',
        accentColor: '#0284C7',
        iconBg: '#E0F2FE',
        badgeBg: '#F0F9FF',
        badgeBorder: '#BAE6FD',
        badgeText: '#0369A1',
        badgeLabel: isUr ? 'کل ڈیلیوری' : 'TOMORROW',
        href: `/order/${o.id}`,
      }),
    );

    // 5. Unassigned Orders — Warm Amber (Needs Karigar)
    d.unassignedOrders.forEach((o) =>
      out.push({
        key: `unassigned-${o.id}`,
        category: 'unassigned',
        orderNo: d.orderNo(o),
        custName: d.custName(o.cust),
        title: `${d.orderNo(o)} · ${d.custName(o.cust)}`,
        details: d.describe(o),
        timeOrDueDate: `${L.unassignedWorker} · ${d.due(o)}`,
        icon: 'person-add',
        accentColor: '#D97706',
        iconBg: '#FEF3C7',
        badgeBg: '#FFFBEB',
        badgeBorder: '#FDE68A',
        badgeText: '#D97706',
        badgeLabel: isUr ? 'کاریگر لگائیں' : 'UNASSIGNED',
        href: `/order/${o.id}`,
      }),
    );

    // 6. Outstanding Balance / Udhaar — Royal Purple
    if (d.udhaarTotal > 0) {
      out.push({
        key: 'udhaar',
        category: 'udhaar',
        title: `${rs(d.udhaarTotal)} ${L.udhaarOut}`,
        details: L.khaataHint,
        timeOrDueDate: isUr ? 'کھاتہ میں وصولی باقی ہے' : 'Pending balances to collect',
        icon: 'wallet-outline',
        accentColor: '#7C3AED',
        iconBg: '#EDE9FE',
        badgeBg: '#F5F3FF',
        badgeBorder: '#DDD6FE',
        badgeText: '#7C3AED',
        badgeLabel: isUr ? 'کھاتہ' : 'KHATA',
        href: '/(owner)/khaata',
      });
    }

    return out;
  }, [d, L, isUr]);

  const viewedSet = useMemo(() => new Set(viewedKeys), [viewedKeys]);

  // Sort so that UNCHECKED / NEW alerts appear at the TOP, and CHECKED alerts at the END
  const sortedRows = useMemo(() => {
    const unviewed = rows.filter((r) => !viewedSet.has(r.key));
    const viewed = rows.filter((r) => viewedSet.has(r.key));
    return [...unviewed, ...viewed];
  }, [rows, viewedSet]);

  const unviewedCount = useMemo(
    () => rows.filter((r) => !viewedSet.has(r.key)).length,
    [rows, viewedSet],
  );

  const handlePressItem = useCallback(
    async (item: NotifItem) => {
      // Mark this alert as opened/viewed
      const updated = await markNotificationAsViewed(item.key);
      setViewedKeys(updated);
      router.push(item.href);
    },
    [router],
  );

  const handleMarkAllChecked = useCallback(async () => {
    const allKeys = rows.map((r) => r.key);
    const updated = await markAllNotificationsAsViewed(allKeys);
    setViewedKeys(updated);
  }, [rows]);

  return (
    <Screen>
      <TopBar
        title={L.notifications}
        onBack={() => router.replace('/(owner)/orders')}
        rightAction={
          unviewedCount > 0 ? (
            <Pressable
              onPress={handleMarkAllChecked}
              hitSlop={10}
              style={({ pressed }) => ({
                paddingVertical: adjust(5, 'height'),
                paddingHorizontal: adjust(10),
                borderRadius: radius.chip,
                backgroundColor: pressed ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.1)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.18)',
              })}>
              <Txt size={adjust(11.5)} weight="bold" colour={color.cream}>
                {isUr ? 'سب دیکھے ہوئے' : 'Mark all read'}
              </Txt>
            </Pressable>
          ) : undefined
        }
      />

      <ScrollView
        contentContainerStyle={{
          padding: adjust(18),
          paddingBottom: adjust(40, 'height'),
          gap: adjust(12, 'height'),
        }}>
        {sortedRows.length === 0 ? (
          <View style={{ marginTop: adjust(40, 'height') }}>
            <EmptyState
              icon="checkmark-circle-outline"
              title={L.noNotifications}
            />
          </View>
        ) : (
          sortedRows.map((n, index) => {
            const isViewed = viewedSet.has(n.key);
            const isFirstChecked = isViewed && index === unviewedCount && unviewedCount > 0;

            return (
              <React.Fragment key={n.key}>
                {/* Clear Section Header for Checked Notifications */}
                {isFirstChecked && (
                  <View style={{ marginTop: adjust(16, 'height'), marginBottom: adjust(2, 'height') }}>
                    <Row justify="space-between" align="center">
                      <Row gap={adjust(6)} align="center">
                        <Ionicons name="checkmark-done-circle" size={adjust(16)} color="#2E7D32" />
                        <Txt size={adjust(12.5)} weight="heavy" colour="#2E7D32">
                          {isUr ? 'چیک شدہ نوٹیفکیشنز' : 'Checked Notifications'}
                        </Txt>
                      </Row>
                      <Txt size={adjust(11)} colour={color.muted}>
                        {isUr ? 'دیکھے جا چکے ہیں' : 'Already reviewed'}
                      </Txt>
                    </Row>
                  </View>
                )}

                {/* 1. DETAILED YET DISTINCT & SOFT CARD FOR CHECKED (REVIEWED) ITEMS */}
                {isViewed ? (
                  <Pressable
                    onPress={() => void handlePressItem(n)}
                    style={({ pressed }) => ({
                      backgroundColor: '#F6F4ED',
                      borderRadius: radius.lg,
                      borderWidth: 1,
                      borderColor: '#E4DFD3',
                      overflow: 'hidden',
                      flexDirection: 'row',
                      alignItems: 'stretch',
                      shadowColor: '#1C1B17',
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: 0.02,
                      shadowRadius: 3,
                      elevation: 1,
                      transform: [{ scale: pressed ? 0.988 : 1 }],
                      opacity: pressed ? 0.88 : 0.95,
                    })}>
                    {/* Left Soft Category Accent Stripe */}
                    <View
                      style={{
                        width: adjust(3.5),
                        backgroundColor: n.accentColor,
                        opacity: 0.45,
                      }}
                    />

                    {/* Card Body */}
                    <View
                      style={{
                        flex: 1,
                        paddingVertical: adjust(11, 'height'),
                        paddingHorizontal: adjust(13),
                        gap: adjust(5, 'height'),
                      }}>
                      {/* Header Line: Category Icon + Order No + Customer Name + Category Tag + Checked Badge */}
                      <Row justify="space-between" align="center" gap={adjust(8)}>
                        <Row gap={adjust(9)} align="center" style={{ flex: 1 }}>
                          {/* Soft Category Icon */}
                          <View
                            style={{
                              width: adjust(34),
                              height: adjust(34, 'height'),
                              borderRadius: adjust(9),
                              backgroundColor: '#EBE6DA',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}>
                            <Ionicons name={n.icon} size={adjust(17)} color="#787367" />
                          </View>

                          {/* Order Number & Customer Name */}
                          <Col style={{ flex: 1 }}>
                            <Row gap={adjust(6)} align="center" style={{ flexWrap: 'wrap' }}>
                              {n.orderNo ? (
                                <View
                                  style={{
                                    backgroundColor: '#EBE6DA',
                                    paddingHorizontal: adjust(6),
                                    paddingVertical: adjust(1, 'height'),
                                    borderRadius: adjust(5),
                                  }}>
                                  <Txt num size={adjust(12)} weight="bold" colour="#615C50">
                                    {n.orderNo}
                                  </Txt>
                                </View>
                              ) : null}
                              <Txt
                                size={adjust(14.5)}
                                weight="bold"
                                colour="#4A463B"
                                numberOfLines={1}>
                                {n.custName || n.title}
                              </Txt>
                            </Row>
                          </Col>
                        </Row>

                        {/* Right Tag: Category Type Badge */}
                        <View
                          style={{
                            backgroundColor: '#EBE6DA',
                            borderWidth: 1,
                            borderColor: '#DDD7CB',
                            paddingHorizontal: adjust(7),
                            paddingVertical: adjust(3, 'height'),
                            borderRadius: adjust(6),
                          }}>
                          <Txt size={adjust(10.5)} weight="bold" colour="#6B665A">
                            {n.badgeLabel}
                          </Txt>
                        </View>
                      </Row>

                      {/* Secondary Row: Garment / Summary Details */}
                      {n.details ? (
                        <Txt
                          size={adjust(12.5)}
                          weight="regular"
                          colour="#706B5E"
                          numberOfLines={2}>
                          {n.details}
                        </Txt>
                      ) : null}

                      {/* Footer Row: Timestamp / Due Date + Open hint */}
                      <Row justify="space-between" align="center" style={{ marginTop: adjust(2, 'height') }}>
                        {n.timeOrDueDate ? (
                          <Row gap={adjust(4)} align="center">
                            <Ionicons name="time-outline" size={adjust(12)} color="#9E988A" />
                            <Txt size={adjust(11)} colour="#7C7667">
                              {n.timeOrDueDate}
                            </Txt>
                          </Row>
                        ) : (
                          <View />
                        )}

                        <Row gap={adjust(3)} align="center">
                          <Txt size={adjust(11)} colour="#8C8678">
                            {isUr ? 'دیکھنے کے لیے ٹیپ کریں →' : 'Tap to open →'}
                          </Txt>
                        </Row>
                      </Row>
                    </View>
                  </Pressable>
                ) : (
                  /* 2. PROMINENT & ELEVATED CARD FOR NEW / UNCHECKED ITEMS */
                  <Pressable
                    onPress={() => void handlePressItem(n)}
                    style={({ pressed }) => ({
                      backgroundColor: color.surface,
                      borderRadius: radius.lg,
                      borderWidth: 1.5,
                      borderColor: '#D4CEBF',
                      overflow: 'hidden',
                      flexDirection: 'row',
                      alignItems: 'stretch',
                      shadowColor: '#1C1B17',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.06,
                      shadowRadius: 6,
                      elevation: 2.5,
                      transform: [{ scale: pressed ? 0.988 : 1 }],
                      opacity: pressed ? 0.92 : 1,
                    })}>
                    {/* Left 5px Bold Colored Stripe */}
                    <View
                      style={{
                        width: adjust(5),
                        backgroundColor: n.accentColor,
                      }}
                    />

                    {/* Card Body */}
                    <View
                      style={{
                        flex: 1,
                        paddingVertical: adjust(12, 'height'),
                        paddingHorizontal: adjust(14),
                        gap: adjust(6, 'height'),
                      }}>
                      {/* Header Line: Category Icon + Order No + Customer Name + Category Badge + NEW Tag */}
                      <Row justify="space-between" align="center" gap={adjust(8)}>
                        <Row gap={adjust(10)} align="center" style={{ flex: 1 }}>
                          {/* Category Icon Badge */}
                          <View
                            style={{
                              width: adjust(38),
                              height: adjust(38, 'height'),
                              borderRadius: adjust(10),
                              backgroundColor: n.iconBg,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}>
                            <Ionicons name={n.icon} size={adjust(19)} color={n.accentColor} />
                          </View>

                          {/* Order Number & Name Header */}
                          <Col style={{ flex: 1 }}>
                            <Row gap={adjust(6)} align="center" style={{ flexWrap: 'wrap' }}>
                              {n.orderNo ? (
                                <View
                                  style={{
                                    backgroundColor: '#F3EFE6',
                                    paddingHorizontal: adjust(6),
                                    paddingVertical: adjust(1, 'height'),
                                    borderRadius: adjust(6),
                                  }}>
                                  <Txt num size={adjust(12.5)} weight="heavy" colour={color.ink}>
                                    {n.orderNo}
                                  </Txt>
                                </View>
                              ) : null}
                              <Txt size={adjust(15)} weight="heavy" colour={color.ink} numberOfLines={1}>
                                {n.custName || n.title}
                              </Txt>
                            </Row>
                          </Col>
                        </Row>

                        {/* Right: Status Pill + NEW Tag */}
                        <Row gap={adjust(6)} align="center">
                          <View
                            style={{
                              backgroundColor: n.badgeBg,
                              borderWidth: 1,
                              borderColor: n.badgeBorder,
                              paddingHorizontal: adjust(7),
                              paddingVertical: adjust(3, 'height'),
                              borderRadius: adjust(6),
                            }}>
                            <Txt size={adjust(10.5)} weight="heavy" colour={n.badgeText}>
                              {n.badgeLabel}
                            </Txt>
                          </View>

                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: adjust(4),
                              backgroundColor: '#FEF2F2',
                              borderWidth: 1,
                              borderColor: '#FECACA',
                              paddingHorizontal: adjust(7),
                              paddingVertical: adjust(3, 'height'),
                              borderRadius: adjust(6),
                            }}>
                            <View
                              style={{
                                width: adjust(6),
                                height: adjust(6, 'height'),
                                borderRadius: adjust(6) / 2,
                                backgroundColor: '#DC2626',
                              }}
                            />
                            <Txt size={adjust(10.5)} weight="heavy" colour="#DC2626">
                              {isUr ? 'نیا' : 'NEW'}
                            </Txt>
                          </View>
                        </Row>
                      </Row>

                      {/* Secondary Row: Garment / Summary Details */}
                      {n.details ? (
                        <Txt size={adjust(13)} weight="bold" colour={color.muted} numberOfLines={2}>
                          {n.details}
                        </Txt>
                      ) : null}

                      {/* Footer Row: Timestamp / Due Date + Open Details Hint */}
                      <Row justify="space-between" align="center" style={{ marginTop: adjust(3, 'height') }}>
                        {n.timeOrDueDate ? (
                          <Row gap={adjust(4)} align="center">
                            <Ionicons name="time-outline" size={adjust(12.5)} color={color.faint} />
                            <Txt size={adjust(11.5)} colour={color.muted}>
                              {n.timeOrDueDate}
                            </Txt>
                          </Row>
                        ) : (
                          <View />
                        )}

                        <Row gap={adjust(3)} align="center">
                          <Txt size={adjust(11)} weight="bold" colour={color.goldDeep}>
                            {isUr ? 'تفصیل دیکھیں →' : 'Open details →'}
                          </Txt>
                        </Row>
                      </Row>
                    </View>
                  </Pressable>
                )}
              </React.Fragment>
            );
          })
        )}
      </ScrollView>
    </Screen>
  );
}
