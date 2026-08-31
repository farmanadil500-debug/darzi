import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { View } from 'react-native';

import { useShop } from '../data/ShopProvider';
import { useSync } from '../firebase/sync';
import { useLang } from '../i18n/LangProvider';
import { color } from '../theme/tokens';
import { adjust } from '../utils/adjust';
import { Row } from './primitives';
import { Txt } from './Txt';

/**
 * The design's offline strip. Shows only when it tells the user something new:
 * no connection, or writes still queued locally.
 */
export function SyncBanner() {
  const { online } = useSync();
  const { pending } = useShop();
  const { L } = useLang();

  if (online && !pending) return null;
  const offline = !online;

  return (
    <View
      style={{
        backgroundColor: offline ? color.goldBg : color.greenBg,
        borderBottomWidth: 1,
        borderBottomColor: offline ? color.gold : color.border,
        paddingVertical: adjust(8, 'height'),
        paddingHorizontal: adjust(16),
      }}>
      <Row gap={adjust(8)} align="center">
        <Ionicons
          name={offline ? 'cloud-offline-outline' : 'sync-outline'}
          size={14}
          color={offline ? color.goldDeep : color.green}
        />
        <Txt
          size={adjust(12.5)}
          weight="bold"
          colour={offline ? color.goldDeep : color.green}
          style={{ flex: 1 }}>
          {offline ? L.offlineBanner : L.pendingBanner}
        </Txt>
      </Row>
    </View>
  );
}
