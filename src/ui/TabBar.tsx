import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLang } from '../i18n/LangProvider';
import { color } from '../theme/tokens';
import { adjust } from '../utils/adjust';
import { Txt } from './Txt';

/**
 * The design's bottom bar: icon over a label, deep green when active.
 * `icons`/`labels` are supplied per role so the same bar serves owner, karigar
 * and customer.
 */
export function makeTabBar(
  icons: (keyof typeof Ionicons.glyphMap | '₹' | string)[],
  labelsFor: (L: ReturnType<typeof useLang>['L']) => string[],
) {
  return function TabBar({ state, navigation }: BottomTabBarProps) {
    const insets = useSafeAreaInsets();
    const { L, isUr } = useLang();
    const labels = labelsFor(L);

    return (
      <View
        style={{
          flexDirection: isUr ? 'row-reverse' : 'row',
          backgroundColor: color.surface,
          borderTopWidth: 1,
          borderTopColor: color.border,
          paddingTop: adjust(5, 'height'),
          paddingBottom: insets.bottom,
        }}>
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={labels[i]}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
              }}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                paddingTop: adjust(8, 'height'),
                paddingBottom: isUr ? adjust(8, 'height') : adjust(6, 'height'),
                gap: adjust(3, 'height'),
                minHeight: adjust(56, 'height'),
                borderTopWidth: focused ? 3 : 0,
                borderTopColor: focused ? color.gold : 'transparent',
              }}>
              {icons[i] === '₹' || icons[i] === '$' ? (
                <View style={{ height: adjust(22, 'height'), justifyContent: 'center', alignItems: 'center' }}>
                  <Txt
                    size={adjust(20)}
                    weight={focused ? 'heavy' : 'bold'}
                    colour={focused ? color.green : color.faint}
                    style={{ paddingRight: 0, lineHeight: adjust(22, 'height') }}>
                    $
                  </Txt>
                </View>
              ) : (
                <Ionicons name={icons[i] as any} size={22} color={focused ? color.green : color.faint} />
              )}
              <Txt
                size={isUr ? adjust(11.5) : adjust(11)}
                center
                weight={focused ? 'heavy' : 'bold'}
                colour={focused ? color.green : color.faint}
                lineHeight={isUr ? adjust(22, 'height') : undefined}
                style={{ textAlign: 'center', paddingRight: 0, paddingBottom: isUr ? adjust(4, 'height') : 0 }}>
                {labels[i]}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    );
  };
}
