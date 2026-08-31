import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useAuth } from '../../src/auth/AuthProvider';
import { rs } from '../../src/data/model';
import { createOrder } from '../../src/data/repo';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { CalendarPicker } from '../../src/ui/CalendarPicker';
import { useLang } from '../../src/i18n/LangProvider';
import { useNewOrder } from '../../src/order/NewOrderProvider';
import { OrderFunnelAnalytics } from '../../src/firebase/analytics';
import { scheduleOrderDeliveryNotification, requestNotificationPermissions } from '../../src/notifications/localNotifications';
import { color, radius } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { Btn, Card, Chip, Col, Field, Row, Stepper } from '../../src/ui/primitives';
import { FooterBar, Screen, TopBar } from '../../src/ui/Screen';
import { KeyboardAwareScrollView } from '../../src/ui/KeyboardAwareScrollView';
import { useToast } from '../../src/ui/Toast';
import { Cap, Txt } from '../../src/ui/Txt';

export default function StepDelivery() {
  const router = useRouter();
  const { L, lang, isUr } = useLang();
  const { record } = useAuth();
  const { workers, branch, branches } = useShop();
  const d = useDerived();
  const { draft, patch, grandTotal, advanceAmount, isAlteration, reset } = useNewOrder();
  const { toast } = useToast();

  const shopId = record?.shopId ?? '';

  React.useEffect(() => {
    void OrderFunnelAnalytics.logStepStarted(4, 'delivery');
    void requestNotificationPermissions();
  }, []);

  const create = () => {
    if (!draft.cust || draft.garment === null) return;
    const orderBranch = branch || branches[0]?.id || 'main';
    const id = createOrder(shopId, {
      cust: draft.cust,
      garmentIndex: draft.garment,
      items: [
        ...draft.items,
        {
          g: draft.garment,
          qty: draft.qty,
          price: draft.price,
          cloth: draft.cloth,
          meters: draft.meters,
          note: draft.note,
        },
      ],
      qty: draft.qty,
      price: grandTotal,
      advance: advanceAmount,
      cloth: draft.cloth,
      meters: draft.meters,
      dueAt: draft.dueAt,
      workerKey: draft.workerKey,
      naap: draft.naap,
      style: draft.style,
      note: draft.note,
      hasPhoto: draft.hasPhoto,
      branch: orderBranch,
      actorId: record?.refId ?? 'owner',
    });

    const desc =
      draft.items.length > 0
        ? [
            ...draft.items.map((it) => `${it.qty || 1}× ${L.garments[it.g]}`),
            `${draft.qty || 1}× ${L.garments[draft.garment]}`,
          ].join(' + ')
        : `${draft.qty || 1}× ${L.garments[draft.garment]}`;

    // Schedule local reminder for delivery date
    void scheduleOrderDeliveryNotification({
      id,
      custName: d.custName(draft.cust),
      summary: desc,
      dueAt: draft.dueAt,
      isUr,
    });

    void OrderFunnelAnalytics.logStepCompleted(4, 'delivery');
    void OrderFunnelAnalytics.logOrderSuccess(id, draft.items.length + 1, grandTotal, advanceAmount);
    router.replace({ pathname: '/new-order/success', params: { id } });
  };

  return (
    <Screen>
      <TopBar
        caption={L.step3Cap ?? (isUr ? 'نیا آرڈر · مرحلہ ۴ / ۴' : 'NEW ORDER · STEP 4 OF 4')}
        title={L.step3Title ?? (isUr ? 'جوڑے اور دن' : 'Day & price')}
        progress={1}
        onBack={() => router.back()}
      />

      <KeyboardAwareScrollView
        contentContainerStyle={{
          padding: adjust(20),
          paddingBottom: adjust(40, 'height'),
          gap: adjust(16, 'height'),
        }}>
        {/* Optional Note Card */}
        <Col gap={adjust(6, 'height')}>
          <Cap colour={color.muted}>{isUr ? 'نوٹ (اختیاری)' : 'Note (optional)'}</Cap>
          <Field
            value={draft.note}
            onChangeText={(v) => patch({ note: v })}
            placeholder={isUr ? 'مثلاً کمر سے کھلا، گاہک کو جمعہ سے پہلے چاہیے' : L.altNotePlaceholder}
            multiline
            style={{ minHeight: adjust(74, 'height'), textAlignVertical: 'top', fontSize: adjust(14) }}
          />
        </Col>

        {/* Quantity Stepper Banner Card */}
        <View
          style={{
            backgroundColor: color.green,
            borderRadius: 20,
            paddingVertical: adjust(14, 'height'),
            paddingHorizontal: adjust(20),
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
          <Txt size={adjust(20)} weight="heavy" colour={color.cream}>
            {isUr ? 'جوڑے' : 'Suits / Qty'}
          </Txt>

          <Row gap={adjust(8)} align="center">
            {/* Minus button */}
            <Pressable
              onPress={() => patch({ qty: Math.max(1, draft.qty - 1) })}
              style={({ pressed }) => ({
                width: adjust(44),
                height: adjust(44, 'height'),
                borderRadius: 12,
                backgroundColor: 'rgba(255, 255, 255, 0.15)',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.7 : 1,
              })}>
              <Ionicons name="remove" size={20} color={color.cream} />
            </Pressable>

            {/* Quantity Number Box */}
            <View
              style={{
                height: adjust(44, 'height'),
                minWidth: adjust(48),
                paddingHorizontal: adjust(10),
                borderRadius: 12,
                backgroundColor: 'rgba(0, 0, 0, 0.2)',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Txt num size={adjust(18)} weight="heavy" colour={color.cream}>
                {draft.qty}
              </Txt>
            </View>

            {/* Plus button */}
            <Pressable
              onPress={() => patch({ qty: draft.qty + 1 })}
              style={({ pressed }) => ({
                width: adjust(44),
                height: adjust(44, 'height'),
                borderRadius: 12,
                backgroundColor: color.gold,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.7 : 1,
              })}>
              <Ionicons name="add" size={20} color={color.green} />
            </Pressable>
          </Row>
        </View>

        {/* Ready By Section */}
        <Col gap={adjust(12, 'height')} style={{ marginTop: adjust(4, 'height') }}>
          <Row align="center" justify="center" gap={adjust(10)}>
            <View style={{ flex: 1, height: 1, backgroundColor: color.border }} />
            <Txt size={adjust(13)} weight="bold" colour={color.muted}>
              {isUr ? 'کب تیار' : 'Ready by'}
            </Txt>
            <View style={{ flex: 1, height: 1, backgroundColor: color.border }} />
          </Row>

          {/* Always Visible Interactive Calendar Picker */}
          <CalendarPicker
            selectedTimestamp={draft.dueAt}
            onSelectDate={(ts) => {
              patch({ dueAt: ts });
            }}
          />
        </Col>

        {/* Big Gold Create Order Button */}
        <Pressable
          onPress={create}
          disabled={!draft.cust || draft.garment === null}
          style={({ pressed }) => ({
            backgroundColor: color.gold,
            borderRadius: 20,
            paddingVertical: adjust(16, 'height'),
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: adjust(10, 'height'),
            opacity: !draft.cust || draft.garment === null ? 0.6 : pressed ? 0.85 : 1,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.15,
            shadowRadius: 4,
          })}>
          <Row gap={adjust(8)} align="center">
            <Txt size={adjust(17)} weight="heavy" colour={color.green}>
              {isUr ? 'آرڈر بنائیں' : 'Create order'}
            </Txt>
            <Ionicons name="checkmark" size={20} color={color.green} />
          </Row>
        </Pressable>

        <Pressable
          onPress={() => {
            reset();
            router.replace('/(owner)/orders');
          }}
          style={{ paddingVertical: adjust(8, 'height'), alignItems: 'center' }}>
          <Txt size={adjust(13.5)} colour={color.muted}>
            {L.cancelWord}
          </Txt>
        </Pressable>
      </KeyboardAwareScrollView>
    </Screen>
  );
}
