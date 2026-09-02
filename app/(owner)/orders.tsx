import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  UIManager,
  View,
} from 'react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

import { useAuth } from '../../src/auth/AuthProvider';
import { type Order } from '../../src/data/model';
import { advanceOrder } from '../../src/data/repo';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { useLang } from '../../src/i18n/LangProvider';
import { useNewOrder } from '../../src/order/NewOrderProvider';
import { color, fonts, radius } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { Card, Col, EmptyState, Row, SearchField } from '../../src/ui/primitives';
import { Screen } from '../../src/ui/Screen';
import { SyncBanner } from '../../src/ui/SyncBanner';
import { useToast } from '../../src/ui/Toast';
import { Txt } from '../../src/ui/Txt';
import { useUncheckedAlerts } from '../../src/notifications/useUncheckedAlerts';

type Filter = 'all' | 'work' | 'ready' | 'late' | 'unassigned';

export default function Orders() {
  const router = useRouter();
  const { L, fwdArrow, lang, isUr, row, toggleLang } = useLang();
  const { record } = useAuth();
  const { shop, branches, branch, customers, orders, loading } = useShop();
  const d = useDerived();
  const { toast } = useToast();
  const { reset } = useNewOrder();

  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [isSearchingUI, setIsSearchingUI] = useState(false);

  const shopId = record?.shopId ?? '';

  const searchActive = isSearchingUI || search.length > 0;

  const openSearch = () => {
    LayoutAnimation.configureNext({
      duration: 250,
      create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
      update: { type: LayoutAnimation.Types.easeInEaseOut },
      delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
    });
    setIsSearchingUI(true);
  };

  const closeSearch = () => {
    LayoutAnimation.configureNext({
      duration: 220,
      create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
      update: { type: LayoutAnimation.Types.easeInEaseOut },
      delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
    });
    setSearch('');
    setIsSearchingUI(false);
    Keyboard.dismiss();
  };

  const clearSearch = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSearch('');
  };

  const onSearchChange = (text: string) => {
    setSearch(text);
  };

  const activeBranch = branches.find((b) => b.id === branch);
  const branchLabel = activeBranch?.name ?? branches[0]?.name ?? shop?.name ?? L.branches;

  const activeOrders = useMemo(() => {
    return orders.filter((o) => !o.cancelled && (!branch || o.branch === branch || branches.length <= 1));
  }, [orders, branch, branches.length]);

  const hasOrders = activeOrders.length > 0 || orders.length > 0;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cleanQ = q.replace(/[^0-9a-zA-Z\u0600-\u06FF]/g, '');

    return activeOrders.filter((o) => {
      if (!q) {
        switch (filter) {
          case 'work':
            return o.status > 0 && o.status < 3;
          case 'ready':
            return o.status === 3;
          case 'unassigned':
            return o.workerKey === 'none' || !o.workerKey;
          case 'late':
            return d.overdue(o);
          default:
            return true;
        }
      }

      const cust = customers.find((c) => c.id === o.cust);
      const custName = d.custName(o.cust).toLowerCase();
      const rawPhone = (cust?.phone ?? '').toLowerCase();
      const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
      const orderSeq = String(o.seq ?? '');
      const orderNo = d.orderNo(o).toLowerCase();
      const garment = (o.garment ?? '').toLowerCase();
      const note = (o.note ?? '').toLowerCase();

      return (
        orderSeq.includes(q) ||
        orderNo.includes(q) ||
        custName.includes(q) ||
        rawPhone.includes(q) ||
        (cleanQ.length > 0 && cleanPhone.includes(cleanQ)) ||
        garment.includes(q) ||
        note.includes(q)
      );
    });
  }, [activeOrders, filter, search, customers, d]);

  const dueTodayCount = useMemo(() => activeOrders.filter(d.needsAttentionToday).length, [activeOrders, d]);
  const workingCount = useMemo(() => activeOrders.filter((o) => o.status > 0 && o.status < 3).length, [activeOrders]);
  const readyCount = useMemo(() => activeOrders.filter((o) => o.status === 3).length, [activeOrders]);

  const { uncheckedCount: alerts } = useUncheckedAlerts();

  const startOrder = () => {
    reset();
    router.push('/new-order/customer');
  };

  const move = (o: Order) => {
    advanceOrder(shopId, o, record?.refId ?? 'owner');
    const next = o.status + 1;
    const no = d.orderNo(o);
    toast(
      next === 3
        ? `${no} ${L.toastReady} ${d.custName(o.cust)}`
        : next === 4
          ? `${no} ${L.toastPicked}`
          : `${no} ${L.toastMoved} ${L.statuses[next]}`,
      next === 4 ? 'sparkles' : 'checkmark-circle',
    );
  };

  // Header above orders list
  const renderHeader = useMemo(() => {
    return (
      <View>
        {/* Stat Tiles: Due Today (Red), In Work (Teal/Dark), Ready (Gold) - HIDDEN in search mode */}
        {!searchActive && (
          <Row
            gap={adjust(10)}
            style={{ paddingHorizontal: adjust(18), paddingTop: adjust(16, 'height') }}>
            {/* Stat 1: Due Today */}
            <Pressable
              onPress={() => setFilter(filter === 'late' ? 'all' : 'late')}
              style={({ pressed }) => [
                {
                  flex: 1,
                  backgroundColor: color.surface,
                  borderRadius: 16,
                  paddingVertical: adjust(14, 'height'),
                  paddingHorizontal: adjust(6),
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: filter === 'late' ? 1.5 : 1,
                  borderColor: filter === 'late' ? color.danger : color.border,
                  shadowColor: '#000',
                  shadowOpacity: 0.04,
                  shadowRadius: 6,
                  elevation: 2,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <Txt num size={adjust(24)} weight="heavy" colour={color.danger}>
                {String(dueTodayCount)}
              </Txt>
              <Txt
                size={adjust(12)}
                weight="bold"
                colour={color.muted}
                center
                numberOfLines={1}
                lineHeight={isUr ? adjust(22, 'height') : undefined}>
                {L.dueToday}
              </Txt>
            </Pressable>

            {/* Stat 2: In Work */}
            <Pressable
              onPress={() => setFilter(filter === 'work' ? 'all' : 'work')}
              style={({ pressed }) => [
                {
                  flex: 1,
                  backgroundColor: color.surface,
                  borderRadius: 16,
                  paddingVertical: adjust(14, 'height'),
                  paddingHorizontal: adjust(6),
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: filter === 'work' ? 1.5 : 1,
                  borderColor: filter === 'work' ? color.green : color.border,
                  shadowColor: '#000',
                  shadowOpacity: 0.04,
                  shadowRadius: 6,
                  elevation: 2,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <Txt num size={adjust(24)} weight="heavy" colour={color.green}>
                {String(workingCount)}
              </Txt>
              <Txt
                size={adjust(12)}
                weight="bold"
                colour={color.muted}
                center
                numberOfLines={1}
                lineHeight={isUr ? adjust(22, 'height') : undefined}>
                {L.inWork}
              </Txt>
            </Pressable>

            {/* Stat 3: Ready */}
            <Pressable
              onPress={() => setFilter(filter === 'ready' ? 'all' : 'ready')}
              style={({ pressed }) => [
                {
                  flex: 1,
                  backgroundColor: color.surface,
                  borderRadius: 16,
                  paddingVertical: adjust(14, 'height'),
                  paddingHorizontal: adjust(6),
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: filter === 'ready' ? 1.5 : 1,
                  borderColor: filter === 'ready' ? color.gold : color.border,
                  shadowColor: '#000',
                  shadowOpacity: 0.04,
                  shadowRadius: 6,
                  elevation: 2,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <Txt num size={adjust(24)} weight="heavy" colour={color.goldDeep}>
                {String(readyCount)}
              </Txt>
              <Txt
                size={adjust(12)}
                weight="bold"
                colour={color.muted}
                center
                numberOfLines={1}
                lineHeight={isUr ? adjust(22, 'height') : undefined}>
                {L.ready}
              </Txt>
            </Pressable>
          </Row>
        )}

        {/* Normal Search Field (Tapping this opens top focused search) */}
        {!searchActive && (
          <View style={{ paddingHorizontal: adjust(18), paddingTop: adjust(14, 'height') }}>
            <Pressable onPress={openSearch}>
              <View pointerEvents="none">
                <SearchField value="" onChangeText={() => {}} placeholder={L.searchOrder} />
              </View>
            </Pressable>
          </View>
        )}

        {/* Filter Chips: Single Horizontal Row (RTL / LTR) - HIDDEN in search mode */}
        {!searchActive && (
          <View style={{ paddingTop: adjust(12, 'height'), paddingBottom: adjust(6, 'height') }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                flexDirection: isUr ? 'row-reverse' : 'row',
                gap: adjust(8),
                paddingHorizontal: adjust(18),
              }}>
              {(['all', 'work', 'ready', 'late', 'unassigned'] as Filter[]).map((f) => {
                const isSelected = filter === f;
                return (
                  <Pressable
                    key={f}
                    onPress={() => setFilter(f)}
                    style={({ pressed }) => ({
                      backgroundColor: isSelected ? color.green : color.surface,
                      borderWidth: 1,
                      borderColor: isSelected ? color.green : color.border,
                      borderRadius: radius.chip,
                      paddingVertical: isUr ? adjust(6, 'height') : adjust(8, 'height'),
                      paddingHorizontal: adjust(18),
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: pressed ? 0.85 : 1,
                      shadowColor: '#000',
                      shadowOpacity: isSelected ? 0.1 : 0.03,
                      shadowRadius: 4,
                      elevation: 1,
                    })}>
                    <Txt
                      size={adjust(13.5)}
                      weight="bold"
                      lineHeight={isUr ? adjust(26, 'height') : undefined}
                      colour={isSelected ? '#FFFFFF' : color.ink}>
                      {L.filters[f]}
                    </Txt>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Search Results Summary (when search is active) */}
        {searchActive && (
          <Row
            justify="space-between"
            align="center"
            style={{
              paddingHorizontal: adjust(20),
              paddingTop: adjust(16, 'height'),
              paddingBottom: adjust(6, 'height'),
            }}>
            <Txt size={adjust(13)} weight="bold" colour={color.muted}>
              {search.trim().length > 0
                ? isUr
                  ? `${visible.length} آرڈر ملے`
                  : `${visible.length} orders found`
                : isUr
                  ? 'تمام آرڈرز'
                  : 'All orders'}
            </Txt>
            {search.trim().length > 0 && (
              <Pressable onPress={clearSearch} hitSlop={8}>
                <Txt size={adjust(12.5)} weight="bold" colour={color.goldDeep}>
                  {isUr ? 'صاف کریں' : 'Clear search'}
                </Txt>
              </Pressable>
            )}
          </Row>
        )}
      </View>
    );
  }, [
    searchActive,
    filter,
    dueTodayCount,
    workingCount,
    readyCount,
    isUr,
    L,
    search,
    visible.length,
  ]);

  // Order item card renderer
  const renderOrderItem = useCallback(
    ({ item: o }: { item: Order }) => {
      const late = d.overdue(o);

      return (
        <View style={{ paddingHorizontal: adjust(18), marginBottom: adjust(12, 'height') }}>
          <Card
            padded={false}
            onPress={() => router.push(`/order/${o.id}`)}
            style={{
              borderRadius: radius.lg,
              overflow: 'hidden',
              backgroundColor: color.surface,
              borderWidth: 1,
              borderColor: color.border,
              shadowColor: color.green,
              shadowOpacity: 0.08,
              shadowOffset: { width: 0, height: 3 },
              shadowRadius: 10,
              elevation: 3,
            }}>
            <Col gap={adjust(10, 'height')} style={{ padding: adjust(16) }}>
              {/* Top Line: #1255  Government School ........ Date */}
              <Row justify="space-between" align="center">
                <Row gap={adjust(6)} align="center" style={{ flex: 1, paddingRight: adjust(8) }}>
                  <Txt num size={adjust(14)} weight="heavy" colour={color.muted}>
                    {d.orderNo(o)}
                  </Txt>
                  <Txt size={adjust(16.5)} weight="heavy" colour={color.ink} numberOfLines={1}>
                    {d.custName(o.cust)}
                  </Txt>
                </Row>
                <Txt
                  size={adjust(12.5)}
                  weight="bold"
                  colour={late ? color.danger : color.muted}>
                  {d.due(o)}
                </Txt>
              </Row>

              {/* Middle Line: Description · Worker */}
              <Txt size={adjust(13.5)} weight="bold" colour={color.muted} numberOfLines={1}>
                {d.describe(o)}
                {o.workerKey && o.workerKey !== 'none' ? ` · ${d.workerName(o.workerKey)}` : ''}
              </Txt>

              {/* Bottom Line: Status Badge (Right) + Action Button (Left) */}
              <Row justify="space-between" align="center" style={{ marginTop: adjust(4, 'height') }}>
                {/* Status Badge (Warm Beige Pill) */}
                <View
                  style={{
                    backgroundColor: late ? color.dangerBg : color.greenBg,
                    borderRadius: radius.chip,
                    paddingHorizontal: adjust(14),
                    paddingVertical: adjust(6, 'height'),
                    borderWidth: 1,
                    borderColor: late ? color.dangerBorder : color.border,
                    alignSelf: 'center',
                  }}>
                  <Txt
                    size={adjust(12.5)}
                    weight="bold"
                    colour={late ? color.danger : color.ink}
                    lineHeight={isUr ? adjust(24, 'height') : undefined}>
                    {L.statuses[o.status]}
                  </Txt>
                </View>

                {/* Action CTA Button */}
                {o.status < 4 ? (
                  <Pressable
                    onPress={() => move(o)}
                    style={({ pressed }) => ({
                      backgroundColor: color.green,
                      borderRadius: 20,
                      paddingVertical: adjust(8, 'height'),
                      paddingHorizontal: adjust(16),
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: adjust(6),
                      opacity: pressed ? 0.85 : 1,
                    })}>
                    <Txt
                      size={adjust(13.5)}
                      weight="heavy"
                      colour="#FFFFFF"
                      lineHeight={isUr ? adjust(26, 'height') : undefined}>
                      {L.nexts[o.status]}
                    </Txt>
                    <Ionicons name={fwdArrow} size={14} color={color.gold} />
                  </Pressable>
                ) : (
                  <Row gap={adjust(4)} align="center" style={{ paddingRight: adjust(4) }}>
                    <Txt size={adjust(13.5)} weight="bold" colour={color.green}>
                      {L.statuses[4]}
                    </Txt>
                    <Ionicons name="checkmark" size={16} color={color.green} />
                  </Row>
                )}
              </Row>
            </Col>
          </Card>
        </View>
      );
    },
    [d, L, fwdArrow, isUr, router, move],
  );

  // Empty state renderer
  const renderEmpty = useCallback(() => {
    if (loading) {
      return (
        <View style={{ paddingVertical: adjust(40, 'height'), alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={color.gold} />
        </View>
      );
    }

    if (!hasOrders) {
      return (
        <View
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: adjust(28),
            paddingVertical: adjust(40, 'height'),
          }}>
          <View
            style={{
              width: adjust(104),
              height: adjust(104, 'height'),
              borderRadius: adjust(104) / 2,
              backgroundColor: '#EDE8DE',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: adjust(20, 'height'),
            }}>
            <Txt size={adjust(52)} center style={{ paddingRight: 0 }}>
              🧵
            </Txt>
          </View>
          <Txt
            head
            size={adjust(22)}
            weight="heavy"
            colour={color.ink}
            center
            lineHeight={isUr ? adjust(34, 'height') : adjust(28, 'height')}
            style={{ marginBottom: adjust(8, 'height') }}>
            {isUr ? 'پہلا آرڈر بنائیں' : 'Create your first order'}
          </Txt>
          <Txt
            size={adjust(14.5)}
            colour={color.muted}
            center
            lineHeight={isUr ? adjust(26, 'height') : adjust(22, 'height')}
            style={{ maxWidth: adjust(300), marginBottom: adjust(28, 'height') }}>
            {isUr
              ? 'صرف 30 سیکنڈ میں گاہک کا ناپ، تاریخ اور ایڈوانس درج کریں۔'
              : 'Customer naap, delivery date & advance payment in 30 seconds.'}
          </Txt>
          <Pressable
            onPress={startOrder}
            style={({ pressed }) => ({
              backgroundColor: color.gold,
              borderRadius: 16,
              paddingVertical: adjust(14, 'height'),
              paddingHorizontal: adjust(44),
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: color.gold,
              shadowOpacity: 0.3,
              shadowOffset: { width: 0, height: 4 },
              shadowRadius: 8,
              elevation: 4,
              transform: [{ scale: pressed ? 0.985 : 1 }],
            })}>
            <Row gap={adjust(8)} align="center" justify="center">
              <Ionicons name="add" size={20} color="#FFFFFF" />
              <Txt
                size={adjust(16.5)}
                weight="heavy"
                colour="#FFFFFF"
                lineHeight={isUr ? adjust(30, 'height') : adjust(20, 'height')}>
                {`+ ${L.newOrder}`}
              </Txt>
            </Row>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={{ paddingHorizontal: adjust(18), paddingVertical: adjust(20, 'height') }}>
        <EmptyState
          icon={searchActive ? 'search-outline' : 'receipt-outline'}
          title={
            searchActive
              ? isUr
                ? 'کوئی آرڈر نہیں ملا'
                : 'No Matching Orders'
              : L.emptyFilter
          }
          sub={
            searchActive
              ? isUr
                ? `"${search}" کے نام یا نمبر پر کوئی آرڈر موجود نہیں ہے`
                : `No orders matching "${search}". Check the name or phone number.`
              : L.emptyFilterSub
          }
        />
      </View>
    );
  }, [loading, hasOrders, isUr, L, startOrder, searchActive, search]);

  return (
    <Screen>
      {/* Search Active Top Bar */}
      {searchActive ? (
        <View
          style={{
            backgroundColor: color.green,
            paddingHorizontal: adjust(16),
            paddingTop: adjust(10, 'height'),
            paddingBottom: adjust(14, 'height'),
            shadowColor: '#000',
            shadowOpacity: 0.1,
            shadowRadius: 6,
            elevation: 4,
          }}>
          <Row gap={adjust(10)} align="center">
            <Pressable
              onPress={closeSearch}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close search"
              style={({ pressed }) => ({
                width: adjust(44),
                height: adjust(44, 'height'),
                borderRadius: adjust(44) / 2,
                backgroundColor: pressed ? 'rgba(193, 154, 63, 0.3)' : 'rgba(255, 255, 255, 0.1)',
                alignItems: 'center',
                justifyContent: 'center',
              })}>
              <Ionicons
                name={isUr ? 'arrow-forward' : 'arrow-back'}
                size={22}
                color={color.gold}
              />
            </Pressable>

            <View style={{ flex: 1 }}>
              <SearchField
                value={search}
                onChangeText={onSearchChange}
                placeholder={
                  isUr ? 'گاہک کا نام، فون یا آرڈر نمبر...' : 'Search by name, phone or order #...'
                }
                autoFocus
                onDark
              />
            </View>
          </Row>
        </View>
      ) : (
        /* Normal Green Header Section */
        <View
          style={{
            backgroundColor: color.green,
            paddingHorizontal: adjust(20),
            paddingTop: adjust(12, 'height'),
            paddingBottom: hasOrders ? adjust(18, 'height') : adjust(16, 'height'),
            gap: adjust(16, 'height'),
          }}>
          {/* Top Header Row: Shop Info & Header Actions */}
          <Row justify="space-between" align="center" gap={adjust(12)}>
            {/* Shop name, with the branch switcher under it */}
            <Col gap={adjust(6, 'height')} style={{ flexShrink: 1 }}>
              <Txt head size={adjust(22)} weight="heavy" colour={color.cream} numberOfLines={1}>
                {shop?.name ?? L.shopNameSetting}
              </Txt>

              {/* Only the branch is switchable — the caret belongs here, not on the shop name */}
              <Pressable
                onPress={() => router.push('/branches')}
                accessibilityRole="button"
                accessibilityLabel={`${branchLabel} — ${L.branches}`}
                hitSlop={8}
                style={({ pressed }) => ({
                  alignSelf: isUr ? 'flex-end' : 'flex-start',
                  maxWidth: '100%',
                  flexDirection: row,
                  alignItems: 'center',
                  gap: adjust(6),
                  paddingVertical: adjust(5, 'height'),
                  paddingHorizontal: adjust(11),
                  borderRadius: radius.chip,
                  borderWidth: 1,
                  borderColor: color.goldBorderMid,
                  backgroundColor: pressed ? 'rgba(193, 154, 63, 0.25)' : color.overlayLight,
                })}>
                <Ionicons name="storefront-outline" size={12} color={color.gold} />
                <Txt
                  size={adjust(12.5)}
                  weight="bold"
                  colour={color.gold}
                  numberOfLines={1}
                  lineHeight={isUr ? adjust(22, 'height') : adjust(16, 'height')}
                  style={{ flexShrink: 1, paddingRight: 0 }}>
                  {branchLabel}
                </Txt>
                <Ionicons name="chevron-down" size={12} color={color.gold} />
              </Pressable>
            </Col>

            {/* Action Buttons: Notifications + Language Switcher */}
            <Row gap={adjust(10)} align="center" style={{ flexShrink: 0 }}>
              {/* Notification Bell Button */}
              <Pressable
                onPress={() => router.push('/notifications')}
                style={({ pressed }) => ({
                  width: adjust(44),
                  height: adjust(44, 'height'),
                  borderRadius: adjust(44) / 2,
                  borderWidth: 1.5,
                  borderColor: color.gold,
                  backgroundColor: pressed ? 'rgba(193, 154, 63, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                  alignItems: 'center',
                  justifyContent: 'center',
                })}>
                <Ionicons name="notifications" size={20} color={color.gold} />
                {alerts > 0 && (
                  <View
                    style={{
                      position: 'absolute',
                      top: -2,
                      right: -2,
                      minWidth: adjust(18),
                      height: adjust(18, 'height'),
                      borderRadius: adjust(18) / 2,
                      backgroundColor: color.danger,
                      borderWidth: 2,
                      borderColor: color.green,
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingHorizontal: adjust(3),
                    }}>
                    <Txt num size={adjust(10)} weight="heavy" colour="#FFFFFF">
                      {alerts}
                    </Txt>
                  </View>
                )}
              </Pressable>

              {/* Language Switcher Button - Instant 1-Click Toggle */}
              <Pressable
                onPress={toggleLang}
                style={({ pressed }) => ({
                  height: adjust(44, 'height'),
                  paddingHorizontal: adjust(16),
                  borderRadius: adjust(44) / 2,
                  borderWidth: 1.5,
                  borderColor: color.gold,
                  backgroundColor: pressed ? 'rgba(193, 154, 63, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                  alignItems: 'center',
                  justifyContent: 'center',
                })}>
                <Txt
                  size={adjust(14)}
                  weight="bold"
                  colour={color.gold}
                  style={isUr ? undefined : { fontFamily: fonts.urduBold }}>
                  {lang === 'ur' ? 'English' : 'اردو'}
                </Txt>
              </Pressable>
            </Row>
          </Row>

          {/* Big Gold + New Order Button inside Green Header (ONLY WHEN ORDERS EXIST) */}
          {hasOrders && (
            <Pressable
              onPress={startOrder}
              style={({ pressed }) => [
                {
                  backgroundColor: color.gold,
                  borderRadius: 16,
                  paddingVertical: adjust(14, 'height'),
                  alignItems: 'center',
                  justifyContent: 'center',
                  shadowColor: color.gold,
                  shadowOpacity: 0.3,
                  shadowOffset: { width: 0, height: 4 },
                  shadowRadius: 8,
                  elevation: 4,
                  transform: [{ scale: pressed ? 0.985 : 1 }],
                },
              ]}>
              <Row gap={adjust(8)} align="center" justify="center">
                <Ionicons name="add" size={22} color="#FFFFFF" />
                <Txt
                  size={adjust(17)}
                  weight="heavy"
                  colour="#FFFFFF"
                  lineHeight={isUr ? adjust(32, 'height') : adjust(20, 'height')}>
                  {L.newOrder}
                </Txt>
              </Row>
            </Pressable>
          )}
        </View>
      )}

      <SyncBanner />

      {/* Main Content Area with Virtualized FlatList */}
      <FlatList<Order>
        data={visible}
        keyExtractor={(item) => item.id}
        renderItem={renderOrderItem}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={{ paddingBottom: adjust(36, 'height') }}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={10}
        removeClippedSubviews={Platform.OS === 'android'}
      />
    </Screen>
  );
}
