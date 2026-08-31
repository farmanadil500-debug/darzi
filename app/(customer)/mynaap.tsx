import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { ScrollView, View } from 'react-native';

import { useEffectiveIdentity } from '../../src/auth/AuthProvider';
import { NAAP_KEYS, naapOf, quarters } from '../../src/data/model';
import { useShop } from '../../src/data/ShopProvider';
import { useLang } from '../../src/i18n/LangProvider';
import { color, radius } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { Btn, Col, Row } from '../../src/ui/primitives';
import { Screen } from '../../src/ui/Screen';
import { SyncBanner } from '../../src/ui/SyncBanner';
import { useToast } from '../../src/ui/Toast';
import { Cap, Txt } from '../../src/ui/Txt';

export default function MyNaap() {
  const { L } = useLang();
  const { refId } = useEffectiveIdentity();
  const { customers } = useShop();
  const { toast } = useToast();

  const me = customers.find((c) => c.id === refId);
  const naap = naapOf(me?.naap);

  return (
    <Screen>
      <View style={{ backgroundColor: color.green, paddingHorizontal: adjust(22), paddingTop: adjust(14, 'height'), paddingBottom: adjust(18, 'height') }}>
        <Txt head size={adjust(21)} weight="bold" colour={color.cream}>
          {L.myNaap}
        </Txt>
        <Txt size={adjust(13)} colour={color.onGreenMuted} style={{ marginTop: adjust(2, 'height') }}>
          {L.myNaapHint}
        </Txt>
      </View>

      <SyncBanner />

      <ScrollView contentContainerStyle={{ padding: adjust(22), paddingBottom: adjust(32, 'height'), gap: adjust(14, 'height') }}>
        <Cap colour={color.muted}>{L.savedNaap}</Cap>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: adjust(10) }}>
          {NAAP_KEYS.map((key, i) => (
            <Col
              key={key}
              gap={adjust(3, 'height')}
              style={{
                width: '47%',
                flexGrow: 1,
                backgroundColor: color.surface,
                borderWidth: 1,
                borderColor: color.border,
                borderRadius: radius.lg,
                padding: adjust(14),
              }}>
              <Txt size={adjust(12)} colour={color.muted} numberOfLines={1}>
                {L.naapFields[i]}
              </Txt>
              <Txt num size={adjust(22)} weight="heavy" colour={color.green}>
                {quarters(naap[key])}
              </Txt>
            </Col>
          ))}
        </View>

        <Row gap={adjust(8)} align="center" style={{ backgroundColor: color.goldBg, borderRadius: radius.md, padding: adjust(13) }}>
          <Ionicons name="body-outline" size={15} color={color.goldDeep} />
          <Txt size={adjust(12.5)} colour={color.goldDeep} style={{ flex: 1 }}>
            {L.myNaapHint}
          </Txt>
        </Row>

        <Btn
          label={L.requestChange}
          icon="create-outline"
          tone="outline"
          onPress={() => toast(L.toastChange, 'create-outline')}
        />
      </ScrollView>
    </Screen>
  );
}
