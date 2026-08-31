import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';

import { useAuth, useEffectiveIdentity } from '../../src/auth/AuthProvider';
import { orderRemaining, rs } from '../../src/data/model';
import { useShop } from '../../src/data/ShopProvider';
import { useDerived } from '../../src/data/useDerived';
import { useLang } from '../../src/i18n/LangProvider';
import { color, radius } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { Btn, Card, Col, EmptyState, Row, StatusBadge } from '../../src/ui/primitives';
import { Screen } from '../../src/ui/Screen';
import { ConfirmDialog } from '../../src/ui/Sheet';
import { SyncBanner } from '../../src/ui/SyncBanner';
import { useToast } from '../../src/ui/Toast';
import { Cap, Txt } from '../../src/ui/Txt';
import { openWhatsAppSupport } from '../../src/utils/support';

export default function Track() {
  const router = useRouter();
  const { L } = useLang();
  const { signOut } = useAuth();
  const { refId } = useEffectiveIdentity();
  const { orders, shop, customers } = useShop();
  const d = useDerived();
  const { toast } = useToast();
  const [confirmOut, setConfirmOut] = useState(false);

  const me = customers.find((c) => c.id === refId);
  const mine = orders.filter((o) => o.cust === refId && !o.cancelled);
  const open = mine.filter((o) => o.status < 4);
  const shown = open.length > 0 ? open : mine.slice(0, 3);

  const contact = () => {
    if (shop?.ownerPhone) void Linking.openURL(`https://wa.me/${shop.ownerPhone.replace('+', '')}`);
    toast(L.toastMsg, 'logo-whatsapp');
  };

  return (
    <Screen>
      <View style={{ backgroundColor: color.green, paddingHorizontal: adjust(22), paddingTop: adjust(14, 'height'), paddingBottom: adjust(18, 'height') }}>
        <Cap>{L.yourOrderAt}</Cap>
        <Txt head size={adjust(21)} weight="bold" colour={color.cream}>
          {shop?.name ?? '—'}
        </Txt>
        <Txt size={adjust(13)} colour={color.onGreenMuted} style={{ marginTop: adjust(2, 'height') }}>
          {me?.name ?? ''}
        </Txt>
      </View>

      <SyncBanner />

      <ScrollView contentContainerStyle={{ padding: adjust(22), paddingBottom: adjust(32, 'height'), gap: adjust(12, 'height') }}>
        {shown.length === 0 ? (
          <EmptyState icon="cube-outline" title={L.noOrdersYet} />
        ) : (
          shown.map((o) => {
            const remaining = orderRemaining(o);
            return (
              <Card key={o.id}>
                <Row gap={adjust(10)}>
                  <Col style={{ flex: 1 }}>
                    <Txt num size={adjust(15.5)} weight="bold">
                      {d.orderNo(o)}
                    </Txt>
                    <Txt size={adjust(13)} colour={color.muted}>
                      {d.describe(o)}
                    </Txt>
                  </Col>
                  <StatusBadge
                    label={L.statuses[o.status]}
                    status={o.status}
                    overdue={d.overdue(o)}
                  />
                </Row>

                <View style={{ height: adjust(12, 'height') }} />

                {L.statuses.slice(0, 4).map((label, i) => {
                  const done = o.status > i;
                  const current = o.status === i;
                  return (
                    <Row key={label} gap={adjust(12)} align="flex-start">
                      <Col style={{ alignItems: 'center', width: adjust(22) }}>
                        <View
                          style={{
                            width: adjust(16),
                            height: adjust(16, 'height'),
                            borderRadius: adjust(16) / 2,
                            borderWidth: 1.5,
                            backgroundColor: done
                              ? color.green
                              : current
                                ? color.gold
                                : color.surface,
                            borderColor: done ? color.green : current ? color.gold : color.border,
                          }}
                        />
                        {i < 3 && (
                          <View
                            style={{
                              width: adjust(2),
                              height: adjust(22, 'height'),
                              backgroundColor: done ? color.green : color.border,
                            }}
                          />
                        )}
                      </Col>
                      <Txt
                        size={adjust(13.5)}
                        weight={current ? 'heavy' : 'regular'}
                        colour={current ? color.goldDeep : done ? color.ink : color.faint}
                        style={{ flex: 1, paddingBottom: adjust(6, 'height') }}>
                        {label}
                      </Txt>
                    </Row>
                  );
                })}

                <Row
                  gap={adjust(10)}
                  style={{
                    marginTop: adjust(8, 'height'),
                    backgroundColor: color.neutralBg,
                    borderRadius: radius.md,
                    padding: adjust(12),
                  }}>
                  <Col style={{ flex: 1 }}>
                    <Txt size={adjust(11.5)} colour={color.muted}>
                      {L.pickupBy}
                    </Txt>
                    <Txt size={adjust(14)} weight="bold" colour={d.overdue(o) ? color.danger : color.ink}>
                      {d.due(o)}
                    </Txt>
                  </Col>
                  <Col>
                    <Txt size={adjust(11.5)} colour={color.muted} align="right">
                      {L.remaining}
                    </Txt>
                    <Txt
                      num
                      size={adjust(16)}
                      weight="heavy"
                      colour={remaining > 0 ? color.danger : color.green}
                      align="right">
                      {rs(remaining)}
                    </Txt>
                  </Col>
                </Row>
              </Card>
            );
          })
        )}

        <Btn label={L.contactShop} icon="logo-whatsapp" tone="outline" onPress={contact} />
        <Btn label={L.logoutWord} tone="danger" onPress={() => setConfirmOut(true)} />

        <Pressable onPress={() => openWhatsAppSupport()} style={{ padding: adjust(6), marginTop: adjust(4, 'height') }}>
          <Row gap={adjust(5)} justify="center" align="center">
            <Ionicons name="logo-whatsapp" size={13} color={color.muted} />
            <Txt size={adjust(12.5)} colour={color.muted} center>
              {L.needHelp}{' '}
              <Txt size={adjust(12.5)} weight="bold" colour={color.goldDeep}>
                03491089456
              </Txt>
            </Txt>
          </Row>
        </Pressable>
      </ScrollView>

      <ConfirmDialog
        visible={confirmOut}
        title={L.logoutWord}
        body={L.switchRole}
        okLabel={L.logoutWord}
        cancelLabel={L.cancelWord}
        onCancel={() => setConfirmOut(false)}
        onOk={() => {
          setConfirmOut(false);
          void signOut().then(() => router.replace('/(auth)/login'));
        }}
      />
    </Screen>
  );
}
