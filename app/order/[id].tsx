import Ionicons from '@expo/vector-icons/Ionicons';
import { onSnapshot } from '@react-native-firebase/firestore';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, TextInput, View } from 'react-native';

import { useAuth } from '../../src/auth/AuthProvider';
import { toE164 } from '../../src/auth/phone';
import {
  NAAP_KEYS,
  naapOf,
  orderOverpaid,
  orderRemaining,
  quarters,
  rs,
  type Order,
} from '../../src/data/model';
import {
  advanceOrder,
  collectOnOrder,
  refundOverpay,
  setOrderCancelled,
  sub,
  updateOrder,
} from '../../src/data/repo';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { dayMonth } from '../../src/i18n/dates';
import { useLang } from '../../src/i18n/LangProvider';
import {
  cancelOrderDeliveryNotification,
  rescheduleOrderDeliveryNotification,
} from '../../src/notifications/localNotifications';
import { useNewOrder } from '../../src/order/NewOrderProvider';
import { color, shadow } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { CalendarPicker } from '../../src/ui/CalendarPicker';
import { Col, Row, SectionHeader } from '../../src/ui/primitives';
import { BackButton, Screen, TopBar } from '../../src/ui/Screen';
import { KeyboardAwareScrollView } from '../../src/ui/KeyboardAwareScrollView';
import { ConfirmDialog } from '../../src/ui/Sheet';
import { useToast } from '../../src/ui/Toast';
import { Cap, Txt } from '../../src/ui/Txt';

type Tab = 'order' | 'edit' | 'pay';

export default function OrderDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { L, lang, isUr, backArrow } = useLang();
  const { record } = useAuth();
  const { orders, customers, loading, shop } = useShop();
  const d = useDerived();
  const { toast } = useToast();
  const { patch } = useNewOrder();

  const [tab, setTab] = useState<Tab>('order');
  const [payMethodIndex, setPayMethodIndex] = useState(0);
  const [collectAmt, setCollectAmt] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);

  const shopId = record?.shopId ?? '';
  const inShopOrder = orders.find((o) => o.id === id);
  const [directOrder, setDirectOrder] = useState<Order | null>(null);
  const [fetchingDirect, setFetchingDirect] = useState<boolean>(false);

  useEffect(() => {
    if (inShopOrder || !shopId || !id) return;
    setFetchingDirect(true);
    return onSnapshot(
      sub(shopId, 'orders', id),
      (snap) => {
        if (snap && snap.exists()) {
          setDirectOrder({ id: snap.id, ...(snap.data() as object) } as Order);
        } else {
          setDirectOrder(null);
        }
        setFetchingDirect(false);
      },
      (err) => {
        console.warn('[OrderDetail] Error fetching order doc:', err);
        setFetchingDirect(false);
      },
    );
  }, [inShopOrder, shopId, id]);

  const order = inShopOrder ?? directOrder;

  const [noteInput, setNoteInput] = useState(order?.note ?? '');

  useEffect(() => {
    if (order?.note !== undefined) {
      setNoteInput(order.note);
    }
  }, [order?.note]);

  if (!order) {
    return (
      <Screen>
        <TopBar title={L.orderCap} />
        <Col style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: adjust(12) }}>
          {loading || fetchingDirect ? (
            <ActivityIndicator color={color.gold} size="large" />
          ) : (
            <Pressable
              onPress={() => router.replace('/')}
              style={{
                backgroundColor: color.gold,
                paddingHorizontal: adjust(20),
                paddingVertical: adjust(12, 'height'),
                borderRadius: 14,
              }}>
              <Txt weight="heavy" colour="#FFFFFF">
                {L.backHome}
              </Txt>
            </Pressable>
          )}
        </Col>
      </Screen>
    );
  }

  const remaining = orderRemaining(order);
  const overpaid = orderOverpaid(order);
  const naap = naapOf(customers.find((c) => c.id === order.cust)?.naap, order.naap);

  const move = () => {
    advanceOrder(shopId, order, record?.refId ?? 'owner');
    const next = order.status + 1;
    toast(
      next === 3
        ? `${d.orderNo(order)} ${L.toastReady} ${d.custName(order.cust)}`
        : next === 4
          ? `${d.orderNo(order)} ${L.toastPicked}`
          : `${d.orderNo(order)} ${L.toastMoved} ${L.statuses[next]}`,
      next === 4 ? 'sparkles' : 'checkmark-circle',
    );
  };

  const whatsapp = () => {
    const custObj = customers.find((c) => c.id === order.cust);
    const rawPhone = custObj?.phone;
    if (!rawPhone) {
      toast(L.noPhone, 'warning');
      return;
    }
    const cleanPhone = toE164(rawPhone)?.replace('+', '') || rawPhone.replace(/\D/g, '');

    const itemsList = (order.items && order.items.length > 0 ? order.items : [{ g: 0, qty: 1, price: order.price }])
      .map((it) => `• ${it.qty}× ${L.garments[it.g] ?? ''} (${rs(it.price * it.qty)})`)
      .join('\n');

    const shopNameHeader = shop?.name ? `\n*${shop.name}*` : '';

    const msg = isUr
      ? `السلام علیکم *${custObj?.name ?? ''}*!\n🧾 *رسید آرڈر #${d.orderNo(order)}*${shopNameHeader}\n\n*تفصیل کپڑے:*\n${itemsList}\n\n*کل قیمت:* ${rs(order.price)}\n*ایڈوانس:* ${rs(order.advance)}\n*باقی:* ${rs(remaining)}\n*تاریخ ڈلیوری:* ${d.due(order)}\n\nشکریہ!`
      : `Assalam o Alaikum *${custObj?.name ?? ''}*!\n🧾 *Receipt for Order #${d.orderNo(order)}*${shopNameHeader}\n\n*Items:*\n${itemsList}\n\n*Total Price:* ${rs(order.price)}\n*Advance Paid:* ${rs(order.advance)}\n*Remaining Due:* ${rs(remaining)}\n*Ready By:* ${d.due(order)}\n\nThank you!`;

    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
    void Linking.openURL(url);
    toast(`${L.toastReceipt} ${d.custName(order.cust)}`, 'logo-whatsapp');
  };

  const payMethods = ['Cash', 'JazzCash', 'EasyPaisa'];

  return (
    <Screen>
      {/* Top Header in Deep Green with Order #, Customer Name, WhatsApp button, and 3-tab segmented bar */}
      <View
        style={{
          backgroundColor: color.green,
          paddingHorizontal: adjust(20),
          paddingTop: adjust(14, 'height'),
          paddingBottom: adjust(16, 'height'),
          gap: adjust(12, 'height'),
        }}>
        {/* Top Row */}
        <Row gap={adjust(10)} align="center">
          <BackButton />
          <Col style={{ flex: 1 }}>
            <Cap colour={color.gold} style={{ letterSpacing: 1.5, fontWeight: '700' }}>
              ORDER #{d.orderNo(order)}
            </Cap>
            <Pressable
              onPress={() => router.push(`/customers/${order.cust}`)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: adjust(6) }}>
              <Txt head size={adjust(22)} weight="heavy" colour={color.cream} numberOfLines={1}>
                {d.custName(order.cust)} →
              </Txt>
            </Pressable>
          </Col>

          {/* WhatsApp Button */}
          <Pressable
            onPress={whatsapp}
            style={({ pressed }) => [
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: adjust(6),
                borderWidth: 1,
                borderColor: color.gold,
                borderRadius: 999,
                paddingHorizontal: adjust(14),
                paddingVertical: adjust(8, 'height'),
                backgroundColor: 'rgba(0,0,0,0.15)',
                opacity: pressed ? 0.8 : 1,
              },
            ]}>
            <Ionicons name="logo-whatsapp" size={16} color={color.gold} />
            <Txt size={adjust(13)} weight="heavy" colour={color.gold}>
              WhatsApp
            </Txt>
          </Pressable>
        </Row>

        {/* 3 Segmented Tabs: Order | Edit | Payment */}
        <Row gap={adjust(8)}>
          {(['order', 'edit', 'pay'] as const).map((t, idx) => {
            const active = tab === t;
            const labels = ['Order', 'Edit', 'Payment'];
            return (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    backgroundColor: active ? color.gold : 'transparent',
                    borderWidth: 1,
                    borderColor: active ? color.gold : 'rgba(193,154,63,0.4)',
                    borderRadius: 999,
                    paddingVertical: adjust(9, 'height'),
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}>
                <Txt
                  size={adjust(13.5)}
                  weight="heavy"
                  colour={active ? '#FFFFFF' : color.gold}>
                  {labels[idx]}
                </Txt>
              </Pressable>
            );
          })}
        </Row>
      </View>

      {/* Tab 1: Order Tab */}
      {tab === 'order' && (
        <ScrollView
          contentContainerStyle={{ padding: adjust(18), paddingBottom: adjust(40, 'height'), gap: adjust(14, 'height') }}
          keyboardShouldPersistTaps="handled">
          {/* Main White Card Container */}
          <View
            style={[
              {
                backgroundColor: color.surface,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: color.border,
                padding: adjust(18),
                gap: adjust(16, 'height'),
              },
              shadow.card,
            ]}>
            {/* Header: Garment Title & Delivery Date */}
            <Row justify="space-between" align="center">
              <Txt size={adjust(16.5)} weight="heavy" colour={color.ink}>
                {order.items?.length > 0
                  ? `${order.items.reduce((s, it) => s + (it.qty || 1), 0)}× ${L.garments[order.items[0]?.g ?? 0] ?? 'Shalwar Kameez'}`
                  : `1× ${L.garments[0]}`}
              </Txt>
              <Txt size={adjust(13)} weight="bold" colour={color.muted}>
                {d.due(order)}
              </Txt>
            </Row>

            {/* Note Box */}
            <View
              style={{
                backgroundColor: '#FFFDF5',
                borderWidth: 1,
                borderColor: '#F3E9D2',
                borderRadius: 14,
                padding: adjust(12),
                flexDirection: 'row',
                alignItems: 'center',
                gap: adjust(8),
              }}>
              <Txt size={adjust(14)}>✏️</Txt>
              <Txt size={adjust(13)} colour={color.muted} style={{ flex: 1 }}>
                {order.note || 'Kameez thora khula rakhein — pichli baar tight tha'}
              </Txt>
            </View>

            {/* Dark Green Naap & Style Card */}
            <View
              style={{
                backgroundColor: color.green,
                borderRadius: 20,
                padding: adjust(18),
                gap: adjust(14, 'height'),
              }}>
              {/* Style Details */}
              <Txt size={adjust(13)} colour={color.cream} weight="bold">
                {d.styleLine(order) || 'Ban collar · Kaf with buttons · Front pocket · Round daman'}
              </Txt>

              <View style={{ height: adjust(1), backgroundColor: 'rgba(255,255,255,0.15)' }} />

              {/* Naap Header */}
              <Row gap={adjust(6)} align="center">
                <Txt size={adjust(13)}>✏️</Txt>
                <Cap colour={color.gold} style={{ letterSpacing: 1.5, fontWeight: '700' }}>
                  NAAP
                </Cap>
              </Row>

              {/* 3-Column Naap Measurements Grid */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: adjust(16, 'height') }}>
                {NAAP_KEYS.map((key, i) => (
                  <Col key={key} style={{ width: '33.33%', gap: adjust(2, 'height') }}>
                    <Txt num size={adjust(22)} weight="heavy" colour={color.cream}>
                      {quarters(naap[key])}
                    </Txt>
                    <Txt size={adjust(11)} colour={color.onGreenMuted} numberOfLines={2}>
                      {L.naapFields[i]}
                    </Txt>
                  </Col>
                ))}
              </View>
            </View>

            {/* Status Stepper Pipeline */}
            <View style={{ paddingHorizontal: adjust(4), gap: 0, marginTop: adjust(4, 'height') }}>
              {L.statuses.slice(0, 4).map((label, i) => {
                const done = order.status > i;
                const current = order.status === i;
                return (
                  <Row key={label} gap={adjust(14)} align="flex-start">
                    {/* Step Icon & Vertical Line */}
                    <Col style={{ alignItems: 'center', width: adjust(24) }}>
                      <View
                        style={{
                          width: adjust(22),
                          height: adjust(22, 'height'),
                          borderRadius: adjust(22) / 2,
                          borderWidth: 1.5,
                          backgroundColor: done ? color.green : current ? color.goldBg : color.surface,
                          borderColor: done ? color.green : current ? color.gold : color.border,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                        {done ? (
                          <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                        ) : current ? (
                          <View style={{ width: adjust(8), height: adjust(8, 'height'), borderRadius: adjust(8) / 2, backgroundColor: color.gold }} />
                        ) : null}
                      </View>
                      {i < 3 && (
                        <View
                          style={{
                            width: adjust(2),
                            height: adjust(28, 'height'),
                            backgroundColor: done ? color.green : color.border,
                          }}
                        />
                      )}
                    </Col>

                    {/* Label */}
                    <Txt
                      size={adjust(15)}
                      weight={current ? 'heavy' : 'bold'}
                      colour={current ? color.goldDeep : done ? color.ink : color.faint}
                      style={{ paddingBottom: adjust(16, 'height') }}>
                      {label}
                    </Txt>
                  </Row>
                );
              })}
            </View>

            {/* Next Step Primary Button */}
            {order.status < 4 && !order.cancelled && (
              <Pressable
                onPress={move}
                style={({ pressed }) => [
                  {
                    backgroundColor: color.green,
                    borderRadius: 16,
                    paddingVertical: adjust(15, 'height'),
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.85 : 1,
                  },
                  shadow.card,
                ]}>
                <Txt size={adjust(16)} weight="heavy" colour={color.cream}>
                  {order.status === 2 ? 'Mark ready →' : `${L.nexts[order.status]} →`}
                </Txt>
              </Pressable>
            )}

            {/* Divider & Who Updated History */}
            <View style={{ height: adjust(1), backgroundColor: color.border, marginVertical: adjust(4, 'height') }} />

            <Col gap={adjust(10)}>
              <Cap colour={color.muted} style={{ letterSpacing: 1.2, fontWeight: '700' }}>
                WHO UPDATED — HISTORY
              </Cap>
              {order.log && order.log.length > 0 ? (
                order.log.map((e, idx) => (
                  <Row key={`${e.st}-${idx}`} gap={adjust(8)} align="center">
                    <Txt size={adjust(12)} colour={color.goldDeep}>
                      ●
                    </Txt>
                    <Txt size={adjust(13.5)} weight="bold" colour={color.ink}>
                      {L.statuses[e.st]}
                    </Txt>
                    <Txt size={adjust(13)} colour={color.muted}>
                      · {e.by === 'owner' ? 'Counter (owner)' : d.workerName(e.by)}
                    </Txt>
                  </Row>
                ))
              ) : (
                <>
                  <Row gap={adjust(8)} align="center">
                    <Txt size={adjust(12)} colour={color.goldDeep}>
                      ●
                    </Txt>
                    <Txt size={adjust(13.5)} weight="bold" colour={color.ink}>
                      Received
                    </Txt>
                    <Txt size={adjust(13)} colour={color.muted}>
                      · Counter (owner)
                    </Txt>
                  </Row>
                  <Row gap={adjust(8)} align="center">
                    <Txt size={adjust(12)} colour={color.goldDeep}>
                      ●
                    </Txt>
                    <Txt size={adjust(13.5)} weight="bold" colour={color.ink}>
                      Cutting
                    </Txt>
                    <Txt size={adjust(13)} colour={color.muted}>
                      · {d.workerName(order.workerKey) || 'Naseer'}
                    </Txt>
                  </Row>
                  <Row gap={adjust(8)} align="center">
                    <Txt size={adjust(12)} colour={color.goldDeep}>
                      ●
                    </Txt>
                    <Txt size={adjust(13.5)} weight="bold" colour={color.ink}>
                      Stitching
                    </Txt>
                    <Txt size={adjust(13)} colour={color.muted}>
                      · {d.workerName(order.workerKey) || 'Ustad Bashir'}
                    </Txt>
                  </Row>
                </>
              )}
            </Col>
          </View>
        </ScrollView>
      )}

      {/* Tab 2: Edit Tab */}
      {tab === 'edit' && (
        <KeyboardAwareScrollView
          contentContainerStyle={{
            padding: adjust(18),
            paddingBottom: adjust(40, 'height'),
            gap: adjust(16, 'height'),
          }}>
          <SectionHeader label="EDIT ORDER" />

          {/* Price Card */}
          <View
            style={[
              {
                backgroundColor: color.surface,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: color.border,
                padding: adjust(16),
              },
              shadow.card,
            ]}>
            <Row justify="space-between" align="center">
              <Txt size={adjust(15.5)} weight="heavy" colour={color.ink}>
                {L.priceWord ?? 'Price'}
              </Txt>
              <Row gap={adjust(8)} align="center">
                <Pressable
                  onPress={() => updateOrder(shopId, order.id, { price: Math.max(50, order.price - 50) })}
                  style={({ pressed }) => ({
                    width: adjust(44),
                    height: adjust(44, 'height'),
                    borderRadius: 12,
                    backgroundColor: '#F5EFE6',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.7 : 1,
                  })}>
                  <Ionicons name="remove" size={20} color={color.ink} />
                </Pressable>

                <View
                  style={{
                    height: adjust(44, 'height'),
                    paddingHorizontal: adjust(16),
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: color.border,
                    backgroundColor: color.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    gap: adjust(4),
                  }}>
                  <Txt size={adjust(13)} weight="bold" colour={color.muted}>
                    Rs
                  </Txt>
                  <Txt num size={adjust(16.5)} weight="heavy" colour={color.green}>
                    {order.price}
                  </Txt>
                </View>

                <Pressable
                  onPress={() => updateOrder(shopId, order.id, { price: order.price + 50 })}
                  style={({ pressed }) => ({
                    width: adjust(44),
                    height: adjust(44, 'height'),
                    borderRadius: 12,
                    backgroundColor: color.green,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.7 : 1,
                  })}>
                  <Ionicons name="add" size={20} color={color.gold} />
                </Pressable>
              </Row>
            </Row>
          </View>

          {/* Ready By Section (Outside container) */}
          <Col gap={adjust(12, 'height')} style={{ marginTop: adjust(2, 'height') }}>
            <Row align="center" justify="center" gap={adjust(10)}>
              <View style={{ flex: 1, height: adjust(1), backgroundColor: color.border }} />
              <Txt size={adjust(13)} weight="bold" colour={color.muted}>
                {isUr ? 'کب تیار' : 'Ready by'}
              </Txt>
              <View style={{ flex: 1, height: adjust(1), backgroundColor: color.border }} />
            </Row>

            {/* Interactive Calendar Picker */}
            <CalendarPicker
              selectedTimestamp={order.dueAt}
              onSelectDate={(ts) => {
                updateOrder(shopId, order.id, { dueAt: ts });
                void rescheduleOrderDeliveryNotification({
                  id: order.id,
                  custName: d.custName(order.cust),
                  orderNo: d.orderNo(order),
                  summary: d.describe(order),
                  dueAt: ts,
                  isUr,
                });
              }}
            />
          </Col>

          {/* Note Card */}
          <Col gap={adjust(6, 'height')}>
            <Cap colour={color.muted}>{isUr ? 'نوٹ (اختیاری)' : 'NOTE (OPTIONAL)'}</Cap>
            <TextInput
              value={noteInput}
              onChangeText={setNoteInput}
              onBlur={() => updateOrder(shopId, order.id, { note: noteInput })}
              placeholder="Kameez thora khula rakhein — pichli baar tight tha"
              placeholderTextColor={color.muted}
              multiline
              style={{
                backgroundColor: color.surface,
                borderWidth: 1,
                borderColor: color.border,
                borderRadius: 16,
                padding: adjust(14),
                minHeight: adjust(74, 'height'),
                textAlignVertical: 'top',
                fontSize: adjust(14),
                color: color.ink,
              }}
            />
          </Col>

          {/* Edit Naap Button */}
          <Pressable
            onPress={() => {
              patch({
                cust: order.cust,
                naap,
                style: order.style,
                editingOrder: order.id,
              });
              router.push('/new-order/naap');
            }}
            style={({ pressed }) => [
              {
                backgroundColor: color.surface,
                borderWidth: 1,
                borderColor: color.border,
                borderRadius: 16,
                paddingVertical: adjust(14, 'height'),
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: adjust(8),
                opacity: pressed ? 0.8 : 1,
              },
              shadow.card,
            ]}>
            <Txt size={adjust(15)}>✏️</Txt>
            <Txt size={adjust(14.5)} weight="heavy" colour={color.ink}>
              {L.editNaapBtn ?? 'Edit naap'}
            </Txt>
          </Pressable>
        </KeyboardAwareScrollView>
      )}

      {/* Tab 3: Payment Tab */}
      {tab === 'pay' && (
        <KeyboardAwareScrollView
          contentContainerStyle={{
            padding: adjust(18),
            paddingBottom: adjust(40, 'height'),
            gap: adjust(14, 'height'),
          }}>
          <SectionHeader label="PAYMENT" />

          {/* Main Payment Card */}
          <View
            style={[
              {
                backgroundColor: color.surface,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: color.border,
                padding: adjust(18),
                gap: adjust(16, 'height'),
              },
              shadow.card,
            ]}>
            {/* Summary Lines */}
            <Col gap={adjust(10, 'height')}>
              <Row justify="space-between">
                <Txt size={adjust(14.5)} colour={color.muted}>
                  {L.total}
                </Txt>
                <Txt num size={adjust(16)} weight="heavy" colour={color.ink}>
                  {rs(order.price)}
                </Txt>
              </Row>
              <Row justify="space-between">
                <Txt size={adjust(14.5)} colour={color.muted}>
                  {L.advancePaid}
                </Txt>
                <Txt num size={adjust(16)} weight="heavy" colour={color.green}>
                  {rs(order.advance)}
                </Txt>
              </Row>

              <View
                style={{
                  height: adjust(1),
                  borderStyle: 'dashed',
                  borderWidth: 0.5,
                  borderColor: color.border,
                  marginVertical: adjust(2, 'height'),
                }}
              />

              <Row justify="space-between">
                <Txt size={adjust(15)} weight="heavy" colour={color.muted}>
                  {L.remaining}
                </Txt>
                <Txt num size={adjust(18)} weight="heavy" colour={remaining > 0 ? color.danger : color.green}>
                  {rs(remaining)}
                </Txt>
              </Row>
            </Col>

            {/* Payment Method Pills (Cash | JazzCash | EasyPaisa) */}
            <Row gap={adjust(8)}>
              {payMethods.map((mName, idx) => {
                const isSelected = payMethodIndex === idx;
                return (
                  <Pressable
                    key={mName}
                    onPress={() => setPayMethodIndex(idx)}
                    style={({ pressed }) => [
                      {
                        flex: 1,
                        backgroundColor: isSelected ? color.green : color.surface,
                        borderWidth: 1,
                        borderColor: isSelected ? color.green : color.border,
                        borderRadius: 999,
                        paddingVertical: adjust(9, 'height'),
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}>
                    <Txt
                      size={adjust(13)}
                      weight="heavy"
                      colour={isSelected ? color.gold : color.muted}>
                      {mName}
                    </Txt>
                  </Pressable>
                );
              })}
            </Row>

            {/* Amount Input Row with "Full" button */}
            <Row gap={adjust(8)} align="center">
              <View
                style={{
                  flex: 1,
                  height: adjust(48, 'height'),
                  backgroundColor: '#F7F4EC',
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: color.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: adjust(14),
                  gap: adjust(6),
                }}>
                <Txt size={adjust(13)} weight="bold" colour={color.muted}>
                  Rs
                </Txt>
                <TextInput
                  value={collectAmt}
                  onChangeText={setCollectAmt}
                  keyboardType="number-pad"
                  placeholder={String(remaining)}
                  placeholderTextColor={color.muted}
                  style={{
                    flex: 1,
                    fontSize: adjust(16),
                    fontWeight: 'bold',
                    color: color.green,
                  }}
                />
              </View>

              <Pressable
                onPress={() => setCollectAmt(String(remaining))}
                style={({ pressed }) => [
                  {
                    height: adjust(48, 'height'),
                    paddingHorizontal: adjust(18),
                    borderRadius: 14,
                    backgroundColor: color.surface,
                    borderWidth: 1,
                    borderColor: color.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}>
                <Txt size={adjust(13.5)} weight="heavy" colour={color.ink}>
                  Full
                </Txt>
              </Pressable>
            </Row>

            {/* Collect Remaining Button (Gold wide button) */}
            {remaining > 0 && (
              <Pressable
                onPress={() => {
                  const amt = parseInt(collectAmt || String(remaining), 10);
                  if (amt > 0) {
                    collectOnOrder(shopId, order, amt, payMethods[payMethodIndex]);
                    toast(`${rs(amt)} ${L.toastCollect} ${d.custName(order.cust)}`, 'cash-outline');
                    setCollectAmt('');
                  }
                }}
                style={({ pressed }) => [
                  {
                    backgroundColor: color.gold,
                    borderRadius: 16,
                    paddingVertical: adjust(15, 'height'),
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    gap: adjust(8),
                    opacity: pressed ? 0.85 : 1,
                  },
                  shadow.card,
                ]}>
                <Txt size={adjust(18)}>💰</Txt>
                <Txt size={adjust(16)} weight="heavy" colour="#FFFFFF">
                  {L.collectRemaining ?? 'Collect remaining'}
                </Txt>
              </Pressable>
            )}

            {/* Action Cards (Side-by-side) */}
            <Row gap={adjust(10)}>
              {/* Send receipt on WhatsApp */}
              <Pressable
                onPress={whatsapp}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    backgroundColor: color.surface,
                    borderWidth: 1,
                    borderColor: color.border,
                    borderRadius: 18,
                    paddingVertical: adjust(16, 'height'),
                    paddingHorizontal: adjust(10),
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: adjust(6, 'height'),
                    opacity: pressed ? 0.8 : 1,
                  },
                  shadow.card,
                ]}>
                <Txt size={adjust(18)}>📱</Txt>
                <Txt size={adjust(12)} weight="heavy" colour={color.green} center>
                  Send receipt on WhatsApp
                </Txt>
              </Pressable>

              {/* Print naap slip */}
              <Pressable
                onPress={() => toast(L.toastSlip, 'print-outline')}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    backgroundColor: color.surface,
                    borderWidth: 1.5,
                    borderColor: color.gold,
                    borderRadius: 18,
                    paddingVertical: adjust(16, 'height'),
                    paddingHorizontal: adjust(10),
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: adjust(6, 'height'),
                    opacity: pressed ? 0.8 : 1,
                  },
                  shadow.card,
                ]}>
                <Txt size={adjust(18)}>🖨️</Txt>
                <Txt size={adjust(12)} weight="heavy" colour={color.goldDeep} center>
                  Print naap slip
                </Txt>
              </Pressable>
            </Row>
          </View>

          {/* Cancel order button */}
          <Pressable
            onPress={() => setConfirmCancel(true)}
            style={({ pressed }) => [
              {
                backgroundColor: color.surface,
                borderWidth: 1,
                borderColor: '#F6D2CA',
                borderRadius: 18,
                paddingVertical: adjust(15, 'height'),
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: adjust(6, 'height'),
                opacity: pressed ? 0.8 : 1,
              },
            ]}>
            <Txt size={adjust(14.5)} weight="heavy" colour={color.danger}>
              ✕ {L.cancelOrder ?? 'Cancel order'}
            </Txt>
          </Pressable>
        </KeyboardAwareScrollView>
      )}

      {/* Cancel Order Confirm Dialog */}
      <ConfirmDialog
        visible={confirmCancel}
        title={L.confirmCancelTitle}
        body={L.confirmCancelBody}
        okLabel={L.confirmCancelOk}
        cancelLabel={L.keepIt}
        onCancel={() => setConfirmCancel(false)}
        onOk={() => {
          setConfirmCancel(false);
          setOrderCancelled(shopId, order.id, true);
          toast(`${d.orderNo(order)} ${L.toastCancel}`, 'close-circle-outline');
          router.back();
        }}
      />
    </Screen>
  );
}
