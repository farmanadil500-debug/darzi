import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { View } from 'react-native';

import { rs } from '../../src/data/model';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { useLang } from '../../src/i18n/LangProvider';
import { useNewOrder } from '../../src/order/NewOrderProvider';
import { OrderFunnelAnalytics } from '../../src/firebase/analytics';
import { color, radius } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { Btn, Col, Row } from '../../src/ui/primitives';
import { Screen } from '../../src/ui/Screen';
import { Txt } from '../../src/ui/Txt';

export default function Success() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { L, isUr } = useLang();
  const { orders } = useShop();
  const d = useDerived();
  const { reset } = useNewOrder();

  const order = orders.find((o) => o.id === id);

  useEffect(() => {
    void OrderFunnelAnalytics.logStepStarted(5, 'success', { order_id: id ?? 'unknown' });

    const timer = setTimeout(() => {
      reset();
      router.replace('/(owner)/orders');
    }, 3000);

    return () => clearTimeout(timer);
  }, [id, reset, router]);

  const home = () => {
    reset();
    router.replace('/(owner)/orders');
  };

  const openDetail = () => {
    reset();
    router.replace(`/order/${id}`);
  };

  return (
    <Screen>
      <Col gap={adjust(16, 'height')} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: adjust(32) }}>
        <View
          style={{
            width: adjust(92),
            height: adjust(92, 'height'),
            borderRadius: adjust(92) / 2,
            backgroundColor: color.greenBg,
            borderWidth: 1.5,
            borderColor: color.green,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Ionicons name="checkmark" size={44} color={color.green} />
        </View>

        <Txt head size={adjust(26)} weight="bold" center>
          {L.orderCreated}
        </Txt>

        <Txt size={adjust(13)} colour={color.muted} center>
          {isUr ? '۳ سیکنڈ میں ہوم اسکرین پر منتقل ہو رہے ہیں...' : 'Redirecting to home screen in 3 seconds...'}
        </Txt>

        {order && (
          <Col gap={adjust(8, 'height')} style={{ alignItems: 'center' }}>
            <Txt num size={adjust(20)} weight="heavy" colour={color.gold}>
              {d.orderNo(order)}
            </Txt>
            <Txt size={adjust(14)} colour={color.muted} center>
              {d.custName(order.cust)} · {d.due(order)} · {rs(order.price)}
            </Txt>
          </Col>
        )}

        {order?.seq == null && (
          <Row
            gap={adjust(8)}
            align="center"
            style={{ backgroundColor: color.goldBg, borderRadius: radius.md, padding: adjust(12) }}>
            <Ionicons name="cloud-offline-outline" size={15} color={color.goldDeep} />
            <Txt size={adjust(12.5)} colour={color.goldDeep} center style={{ flex: 1 }}>
              {L.offlineBanner}
            </Txt>
          </Row>
        )}

        <Col gap={adjust(10, 'height')} style={{ alignSelf: 'stretch', marginTop: adjust(12, 'height') }}>
          <Btn label={L.orderCap} tone="green" onPress={openDetail} />
          <Btn label={L.backHome} tone="outline" onPress={home} />
        </Col>
      </Col>
    </Screen>
  );
}
