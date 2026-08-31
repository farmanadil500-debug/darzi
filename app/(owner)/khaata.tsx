import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';

import { useAuth } from '../../src/auth/AuthProvider';
import { toE164 } from '../../src/auth/phone';
import { orderRemaining, rs, type KhaataEntry, type Order } from '../../src/data/model';
import { collectOnKhaata, collectOnOrder } from '../../src/data/repo';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { useLang } from '../../src/i18n/LangProvider';
import { color, radius } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { AmountSheet, type AmountTarget } from '../../src/ui/AmountSheet';
import { Avatar, Card, Col, EmptyState, Row } from '../../src/ui/primitives';
import { Screen } from '../../src/ui/Screen';
import { SyncBanner } from '../../src/ui/SyncBanner';
import { useToast } from '../../src/ui/Toast';
import { Cap, Txt } from '../../src/ui/Txt';

type Pending =
  | { kind: 'order'; order: Order; target: AmountTarget }
  | { kind: 'khaata'; entry: KhaataEntry; target: AmountTarget };

export default function Khaata() {
  const router = useRouter();
  const { L, isUr } = useLang();
  const { record } = useAuth();
  const { shop, khaata, customers, branch } = useShop();
  const d = useDerived();
  const { toast } = useToast();

  const [pending, setPending] = useState<Pending | null>(null);
  const [method, setMethod] = useState(0);

  const shopId = record?.shopId ?? '';

  const orderDebts = d.branchOrders.filter((o) => orderRemaining(o) > 0);
  const standing = khaata.filter((k) => k.branch === branch && !k.paid);

  const remind = (custId: string, amount?: number, detail?: string) => {
    const cust = customers.find((c) => c.id === custId);
    const rawPhone = cust?.phone;
    if (!rawPhone) {
      toast(L.noPhone ?? 'No phone number for customer', 'warning');
      return;
    }
    const cleanPhone = toE164(rawPhone)?.replace('+', '') || rawPhone.replace(/\D/g, '');
    const shopNameHeader = shop?.name ? `\n*${shop.name}*` : '';
    const custNameStr = cust?.name || d.custName(custId) || '';

    const msg = isUr
      ? `السلام علیکم *${custNameStr}*!${shopNameHeader}\n\nآپ کا بقایا کھاتہ حساب *${amount ? rs(amount) : ''}* واجب الادا ہے۔\nبراہ کرم جلد از جلد رقم ادا کر دیں۔\n\nشکریہ!`
      : `Assalam-o-Alaikum *${custNameStr}*!${shopNameHeader}\n\nThis is a reminder that your remaining due payment is *${amount ? rs(amount) : ''}*.\nPlease clear your payment at your earliest convenience.\n\nThank you!`;

    const appUrl = `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`;
    const webUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;

    void Linking.canOpenURL(appUrl)
      .then((canOpen) => {
        if (canOpen) {
          return Linking.openURL(appUrl);
        }
        return Linking.openURL(webUrl);
      })
      .catch(() => {
        void Linking.openURL(webUrl);
      });

    toast(`${L.toastRemind ?? 'Reminder sent on WhatsApp to'} ${custNameStr}`, 'logo-whatsapp');
  };

  const confirm = (amount: number) => {
    if (!pending) return;
    const name = pending.target.name;
    if (pending.kind === 'order') {
      collectOnOrder(shopId, pending.order, amount, L.payNames[method]);
    } else {
      collectOnKhaata(shopId, pending.entry, amount, L.payNames[method]);
    }
    const left = pending.target.due - amount;
    toast(
      `${rs(amount)} (${L.payNames[method]}) ${L.toastCollect} ${name}` +
        (left > 0 ? ` · ${L.afterThis} ${rs(left)}` : ''),
      'cash-outline',
    );
  };

  const rows = [
    ...orderDebts.map((o) => ({
      key: `o-${o.id}`,
      cust: o.cust,
      title: d.custName(o.cust),
      sub: `${d.orderNo(o)} · ${d.describe(o)}`,
      amount: orderRemaining(o),
      open: () => router.push(`/order/${o.id}`),
      collect: () =>
        setPending({
          kind: 'order',
          order: o,
          target: {
            name: d.custName(o.cust),
            initials: d.custInitials(o.cust),
            sub: `${d.orderNo(o)} · ${d.describe(o)}`,
            due: orderRemaining(o),
          },
        }),
    })),
    ...standing.map((k) => ({
      key: `k-${k.id}`,
      cust: k.cust,
      title: d.custName(k.cust),
      sub: k.label || 'Udhaar',
      amount: k.amount,
      open: () => router.push(`/customers/${k.cust}`),
      collect: () =>
        setPending({
          kind: 'khaata',
          entry: k,
          target: {
            name: d.custName(k.cust),
            initials: d.custInitials(k.cust),
            sub: k.label || 'Udhaar',
            due: k.amount,
          },
        }),
    })),
  ];

  return (
    <Screen>
      {/* Top Header in Dark Green */}
      <View
        style={{
          backgroundColor: color.green,
          paddingHorizontal: adjust(20),
          paddingTop: adjust(14, 'height'),
          paddingBottom: adjust(18, 'height'),
          gap: adjust(3, 'height'),
        }}>
        <Cap colour={color.gold} style={{ letterSpacing: 1.5 }}>
          {(shop?.name ?? 'Darzi').toUpperCase()}
        </Cap>
        <Txt head size={adjust(26)} weight="heavy" colour={color.cream} lineHeight={isUr ? adjust(38, 'height') : undefined}>
          {L.khaata}
        </Txt>
        <Txt size={adjust(13.5)} colour={color.onGreenMuted} lineHeight={isUr ? adjust(24, 'height') : undefined}>
          {isUr ? 'گاہک پیسے دے تو ✓ دبائیں' : 'Tap ✓ when a customer pays'}
        </Txt>
      </View>

      <SyncBanner />

      <ScrollView contentContainerStyle={{ paddingBottom: adjust(36, 'height') }}>
        {/* Top Summary Card: Udhaar outstanding & Collected today */}
        <View style={{ paddingHorizontal: adjust(18), paddingTop: adjust(16, 'height'), paddingBottom: adjust(8, 'height') }}>
          <Card
            style={{
              backgroundColor: color.surface,
              borderRadius: 18,
              paddingVertical: adjust(16, 'height'),
              paddingHorizontal: adjust(16),
            }}>
            <Row align="center" justify="space-between">
              {/* Left Column: Udhaar outstanding */}
              <Col gap={adjust(4, 'height')} style={{ flex: 1, paddingRight: adjust(10) }}>
                <Txt size={adjust(12.5)} weight="bold" colour={color.muted}>
                  {L.udhaarOut}
                </Txt>
                <Col gap={0}>
                  <Txt num size={adjust(20)} weight="heavy" colour={color.danger} style={{ lineHeight: adjust(24, 'height') }}>
                    Rs
                  </Txt>
                  <Txt num size={adjust(26)} weight="heavy" colour={color.danger} style={{ lineHeight: adjust(30, 'height') }}>
                    {d.udhaarTotal.toLocaleString('en-US')}
                  </Txt>
                </Col>
              </Col>

              {/* Vertical Divider */}
              <View
                style={{
                  width: 1,
                  height: adjust(56, 'height'),
                  backgroundColor: color.border,
                  marginHorizontal: adjust(6),
                }}
              />

              {/* Right Column: Collected today */}
              <Col gap={adjust(4, 'height')} style={{ flex: 1, paddingLeft: adjust(12) }}>
                <Txt size={adjust(12.5)} weight="bold" colour={color.muted}>
                  {L.collectedToday}
                </Txt>
                <Col gap={0}>
                  <Txt num size={adjust(20)} weight="heavy" colour={color.green} style={{ lineHeight: adjust(24, 'height') }}>
                    Rs
                  </Txt>
                  <Txt num size={adjust(26)} weight="heavy" colour={color.green} style={{ lineHeight: adjust(30, 'height') }}>
                    {d.collectedToday.toLocaleString('en-US')}
                  </Txt>
                </Col>
              </Col>
            </Row>
          </Card>
        </View>

        {/* Customer Khaata Cards List */}
        <Col gap={adjust(12, 'height')} style={{ paddingHorizontal: adjust(18), paddingTop: adjust(6, 'height') }}>
          {rows.length === 0 ? (
            <EmptyState icon="checkmark-circle-outline" title={L.noPayments} />
          ) : (
            rows.map((r) => (
              <Card
                key={r.key}
                style={{
                  backgroundColor: color.surface,
                  borderRadius: 18,
                  padding: adjust(14),
                }}>
                <Row align="center" gap={adjust(12)}>
                  {/* Circular Avatar */}
                  <Pressable onPress={r.open}>
                    <Avatar initials={d.custInitials(r.cust)} size={44} />
                  </Pressable>

                  {/* Customer Name & Sub details */}
                  <Pressable onPress={r.open} style={{ flex: 1 }}>
                    <Col gap={adjust(2, 'height')}>
                      <Txt size={adjust(15.5)} weight="heavy" colour={color.ink} numberOfLines={1}>
                        {r.title}
                      </Txt>
                      <Txt size={adjust(12.5)} colour={color.muted} numberOfLines={2}>
                        {r.sub}
                      </Txt>
                    </Col>
                  </Pressable>

                  {/* Right Section: Amount + Remind on left, Checkmark ✓ button on right */}
                  <Row gap={adjust(10)} align="center">
                    <Col align="flex-end" gap={adjust(4, 'height')}>
                      <Txt num size={adjust(16)} weight="heavy" colour={color.danger}>
                        {rs(r.amount)}
                      </Txt>
                      <Pressable
                        onPress={() => remind(r.cust, r.amount, r.sub)}
                        style={({ pressed }) => ({
                          borderWidth: 1,
                          borderColor: '#25D366',
                          borderRadius: 14,
                          paddingVertical: adjust(4, 'height'),
                          paddingHorizontal: adjust(8),
                          backgroundColor: pressed ? '#E8F8EE' : '#F0FAF3',
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: adjust(4),
                          opacity: pressed ? 0.8 : 1,
                        })}>
                        <Ionicons name="logo-whatsapp" size={12} color="#128C7E" />
                        <Txt size={adjust(11.5)} weight="heavy" colour="#128C7E">
                          {L.remind ?? 'Remind'}
                        </Txt>
                      </Pressable>
                    </Col>

                    {/* Dark Green Square Checkmark (✓) Button */}
                    <Pressable
                      onPress={r.collect}
                      style={({ pressed }) => ({
                        width: adjust(46),
                        height: adjust(46, 'height'),
                        borderRadius: 14,
                        backgroundColor: color.green,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: pressed ? 0.85 : 1,
                        transform: [{ scale: pressed ? 0.96 : 1 }],
                      })}>
                      <Ionicons name="checkmark" size={24} color={color.gold} />
                    </Pressable>
                  </Row>
                </Row>
              </Card>
            ))
          )}
        </Col>
      </ScrollView>

      <AmountSheet
        visible={!!pending}
        onClose={() => setPending(null)}
        target={pending?.target ?? null}
        title={L.collectTitle}
        dueLabel={L.dueNow}
        amountCap={L.collectAmount}
        ctaWord={L.confirmCollect}
        afterLabel={L.afterThis}
        onConfirm={confirm}
        methods={L.payNames}
        method={method}
        onMethod={setMethod}
      />
    </Screen>
  );
}
