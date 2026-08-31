import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useAuth } from '../../src/auth/AuthProvider';
import { useShop } from '../../src/data/ShopProvider';
import { useSync } from '../../src/firebase/sync';
import { useLang } from '../../src/i18n/LangProvider';
import { color, shadow } from '../../src/theme/tokens';
import { adjust } from '../../src/utils/adjust';
import { Screen } from '../../src/ui/Screen';
import { ConfirmDialog } from '../../src/ui/Sheet';
import { SyncBanner } from '../../src/ui/SyncBanner';
import { Cap, Txt } from '../../src/ui/Txt';

export default function More() {
  const router = useRouter();
  const { L, isUr } = useLang();
  const { signOut } = useAuth();
  const { shop } = useShop();
  const { forcedOffline, toggleForcedOffline } = useSync();
  const [confirmOut, setConfirmOut] = useState(false);

  const menuItems = [
    {
      id: 'customers',
      label: L.customers,
      icon: '👥',
      onPress: () => router.push('/customers'),
    },
    {
      id: 'cashbook',
      label: L.cashbook,
      icon: '📒',
      onPress: () => router.push('/cashbook'),
    },
    {
      id: 'reports',
      label: L.reports,
      icon: '📊',
      onPress: () => router.push('/reports'),
    },
    {
      id: 'branches',
      label: L.branches,
      icon: '🏪',
      onPress: () => router.push('/branches'),
    },
    {
      id: 'export-data',
      label: isUr ? 'ڈیٹا ڈاؤنلوڈ' : 'Export Data',
      icon: '📥',
      onPress: () => router.push('/export-data'),
    },
    {
      id: 'settings',
      label: L.settings,
      icon: '🧰',
      onPress: () => router.push('/settings'),
    },
    {
      id: 'offline',
      label: forcedOffline ? L.offlineWord : L.onlineWord,
      icon: '📶',
      onPress: toggleForcedOffline,
    },
  ];

  return (
    <Screen>
      {/* Top Header in Dark Green */}
      <View
        style={{
          backgroundColor: color.green,
          paddingHorizontal: adjust(22),
          paddingTop: adjust(16, 'height'),
          paddingBottom: adjust(22, 'height'),
          gap: adjust(4, 'height'),
        }}>
        <Cap colour={color.gold} style={{ letterSpacing: 1.5, fontWeight: '700' }}>
          {(shop?.name ?? 'DARZI').toUpperCase()}
        </Cap>
        <Txt head size={adjust(30)} weight="heavy" colour={color.cream} lineHeight={isUr ? adjust(42, 'height') : undefined}>
          {L.more}
        </Txt>
      </View>

      <SyncBanner />

      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'space-between',
          padding: adjust(20),
          paddingBottom: adjust(28, 'height'),
        }}>
        {/* 2-Column Grid (3 rows x 2 columns) */}
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            rowGap: adjust(16, 'height'),
          }}>
          {menuItems.map((item) => (
            <Pressable
              key={item.id}
              onPress={item.onPress}
              style={({ pressed }) => [
                {
                  width: '47.5%',
                  backgroundColor: color.surface,
                  borderRadius: 24,
                  borderWidth: 1,
                  borderColor: color.border,
                  paddingVertical: adjust(24, 'height'),
                  paddingHorizontal: adjust(12),
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: adjust(14, 'height'),
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                },
                shadow.card,
              ]}>
              {/* Icon Container with Warm Beige Background */}
              <View
                style={{
                  width: adjust(58),
                  height: adjust(58, 'height'),
                  borderRadius: 18,
                  backgroundColor: '#F5EFE6',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Txt size={adjust(28)} center style={{ paddingRight: 0 }}>
                  {item.icon}
                </Txt>
              </View>

              {/* Title Label in Deep Green */}
              <Txt
                size={adjust(16)}
                weight="heavy"
                colour={color.green}
                center
                lineHeight={isUr ? adjust(26, 'height') : undefined}>
                {item.label}
              </Txt>
            </Pressable>
          ))}
        </View>

        {/* Bottom Switch/Logout Action Button */}
        <Pressable
          onPress={() => setConfirmOut(true)}
          accessibilityRole="button"
          accessibilityLabel={L.switchRole}
          style={({ pressed }) => [
            {
              backgroundColor: color.surface,
              borderWidth: 1,
              borderColor: color.border,
              borderRadius: 20,
              paddingVertical: adjust(15, 'height'),
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: adjust(32, 'height'),
              opacity: pressed ? 0.8 : 1,
            },
            shadow.card,
          ]}>
          <Ionicons name="swap-horizontal" size={24} color={color.green} />
        </Pressable>
      </ScrollView>

      <ConfirmDialog
        visible={confirmOut}
        title={L.logoutWord}
        body={L.switchRole}
        okLabel={L.logoutWord}
        cancelLabel={L.cancelWord}
        onCancel={() => setConfirmOut(false)}
        onOk={async () => {
          setConfirmOut(false);
          await signOut();
          router.replace('/(auth)/login');
        }}
      />
    </Screen>
  );
}
