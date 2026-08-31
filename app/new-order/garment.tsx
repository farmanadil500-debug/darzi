import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import {
  ALTERATION_INDEX,
  GARMENT_ICONS,
  getShopGarmentIndices,
  getShopGarmentPrice,
  rs,
} from '../../src/data/model';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { useLang } from '../../src/i18n/LangProvider';
import { useNewOrder } from '../../src/order/NewOrderProvider';
import { OrderFunnelAnalytics } from '../../src/firebase/analytics';
import { color, radius, shadow } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { Col, Row } from '../../src/ui/primitives';
import { Screen, TopBar } from '../../src/ui/Screen';
import { Cap, Txt } from '../../src/ui/Txt';

export default function StepGarment() {
  const router = useRouter();
  const { L } = useLang();
  const { shop } = useShop();
  const d = useDerived();
  const { draft, patch } = useNewOrder();

  const allowedGarmentIndices = getShopGarmentIndices(shop);

  useEffect(() => {
    void OrderFunnelAnalytics.logStepStarted(2, 'garment');
  }, []);

  // If only 1 garment is configured, automatically select it and advance to naap
  useEffect(() => {
    if (allowedGarmentIndices.length === 1) {
      const onlyGarment = allowedGarmentIndices[0];
      const price = getShopGarmentPrice(shop, onlyGarment);
      patch({ garment: onlyGarment, price });
      router.replace(onlyGarment === ALTERATION_INDEX ? '/new-order/delivery' : '/new-order/naap');
    }
  }, [allowedGarmentIndices, shop, patch, router]);

  const pick = (i: number) => {
    const price = getShopGarmentPrice(shop, i);
    patch({ garment: i, price });
    void OrderFunnelAnalytics.logStepCompleted(2, 'garment', { garment_index: i, price });
    // An alteration has no new measurements to take, so it skips the naap step.
    router.push(i === ALTERATION_INDEX ? '/new-order/delivery' : '/new-order/naap');
  };

  return (
    <Screen>
      <TopBar
        caption={L.step1Cap}
        title={L.step1Title}
        progress={0.5}
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: adjust(22), paddingBottom: adjust(36, 'height'), gap: adjust(12, 'height') }}>
        <Row gap={adjust(8)}>
          <Cap colour={color.muted}>{L.tapOne}</Cap>
          {!!draft.cust && (
            <Txt size={adjust(12.5)} colour={color.faint} style={{ flex: 1 }} align="right">
              {d.custName(draft.cust)}
            </Txt>
          )}
        </Row>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: adjust(12) }}>
          {allowedGarmentIndices.map((i) => {
            const label = L.garments[i];
            const selected = draft.garment === i;
            const price = getShopGarmentPrice(shop, i);
            return (
              <Pressable
                key={label || i}
                onPress={() => pick(i)}
                style={({ pressed }) => [
                  {
                    width: allowedGarmentIndices.length === 1 ? '100%' : '47.5%',
                    flexGrow: 1,
                    backgroundColor: selected ? color.green : color.surface,
                    borderWidth: 1,
                    borderColor: selected ? color.gold : color.border,
                    borderRadius: radius.lg,
                    padding: adjust(16),
                    gap: adjust(8),
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                  shadow.card,
                ]}>
                <Ionicons
                  name={GARMENT_ICONS[i] ?? 'shirt-outline'}
                  size={28}
                  color={selected ? color.gold : color.green}
                />
                <Col gap={adjust(2, 'height')}>
                  <Txt size={adjust(14.5)} weight="bold" colour={selected ? color.cream : color.ink}>
                    {label}
                  </Txt>
                  <Txt num size={adjust(12.5)} colour={selected ? color.gold : color.muted}>
                    {rs(price)}
                  </Txt>
                </Col>
              </Pressable>
            );
          })}
        </View>

        {draft.items.length > 0 && (
          <Col gap={adjust(6, 'height')} style={{ marginTop: adjust(8, 'height') }}>
            <Cap colour={color.muted}>{L.totalWord}</Cap>
            {draft.items.map((it, i) => (
              <Row key={`${it.g}-${i}`} gap={adjust(10)}>
                <Txt size={adjust(13.5)} style={{ flex: 1 }}>
                  {it.qty}× {L.garments[it.g]}
                </Txt>
                <Txt num size={adjust(13.5)} weight="bold">
                  {rs(it.price * it.qty)}
                </Txt>
              </Row>
            ))}
          </Col>
        )}
      </ScrollView>
    </Screen>
  );
}
