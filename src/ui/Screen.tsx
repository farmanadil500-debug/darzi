import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLang } from '../i18n/LangProvider';
import { color, radius } from '../theme/tokens';
import { adjust } from '../utils/adjust';
import { Col, Row } from './primitives';
import { KeyboardAwareScrollView } from './KeyboardAwareScrollView';
import { Cap, Txt } from './Txt';

/** Back button styled with gold arrow matching design mockup. */
export function BackButton({
  onPress,
  style,
}: {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const router = useRouter();
  const { isUr } = useLang();
  const handlePress = onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));

  return (
    <Pressable
      onPress={handlePress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Back"
      style={({ pressed }) => [
        {
          padding: adjust(4),
          opacity: pressed ? 0.6 : 1,
        },
        style,
      ]}>
      <Ionicons
        name={isUr ? 'arrow-forward' : 'arrow-back'}
        size={22}
        color={color.gold}
      />
    </Pressable>
  );
}

/** Full-bleed page background + safe-area top padding. */
export function Screen({
  children,
  dark = false,
  style,
}: {
  children: React.ReactNode;
  dark?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[{ flex: 1, backgroundColor: dark ? color.green : color.cream }, style]}>
      <View style={{ height: insets.top, backgroundColor: color.green }} />
      {children}
    </View>
  );
}

/** Scroll body with bottom padding clear of the tab bar. */
export function Body({
  children,
  gap = 0,
  pad = 22,
  extraBottom = 24,
}: {
  children: React.ReactNode;
  gap?: number;
  pad?: number;
  extraBottom?: number;
}) {
  return (
    <KeyboardAwareScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: adjust(pad), paddingTop: adjust(pad + 4, 'height'), paddingBottom: adjust(pad + extraBottom, 'height'), gap: gap ? adjust(gap, 'height') : adjust(6, 'height') }}>
      {children}
    </KeyboardAwareScrollView>
  );
}

/**
 * The deep-green header used on every inner screen: back arrow, small gold
 * caption, large title, optional trailing slot.
 */
export function TopBar({
  caption,
  title,
  onBack,
  right,
  progress,
  rightAction,
}: {
  caption?: string;
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
  rightAction?: React.ReactNode;
  /** 0..1 — renders the gold step rail beneath the bar */
  progress?: number;
}) {
  const { isUr } = useLang();

  return (
    <View>
      <View
        style={{
          backgroundColor: color.green,
          paddingHorizontal: adjust(22),
          paddingTop: isUr ? adjust(16, 'height') : adjust(16, 'height'),
          paddingBottom: isUr ? adjust(20, 'height') : adjust(20, 'height'),
          gap: adjust(4, 'height'),
          borderBottomWidth: 1,
          borderBottomColor: color.goldBorderSoft,
        }}>
        {!!caption && (
          <Cap
            colour={color.gold}
            style={{
              letterSpacing: 1.5,
              fontWeight: '700',
              marginLeft: isUr ? 0 : adjust(34),
              marginRight: isUr ? adjust(34) : 0,
            }}>
            {caption}
          </Cap>
        )}
        <Row gap={10} align="center">
          <BackButton onPress={onBack} />
          <Txt
            head
            size={adjust(26)}
            weight="heavy"
            colour={color.cream}
            numberOfLines={1}
            lineHeight={isUr ? adjust(48, 'height') : undefined}
            style={{ flex: 1, paddingBottom: isUr ? adjust(6, 'height') : 0 }}>
            {title}
          </Txt>
          {!!(right || rightAction) && (
            <Row gap={6} align="center">
              {right ?? rightAction}
            </Row>
          )}
        </Row>
      </View>
      {progress !== undefined && (
        <View style={{ height: adjust(4, 'height'), backgroundColor: color.border }}>
          <View
            style={{
              width: `${Math.round(progress * 100)}%`,
              height: adjust(4, 'height'),
              backgroundColor: color.gold,
              alignSelf: isUr ? 'flex-end' : 'flex-start',
            }}
          />
        </View>
      )}
    </View>
  );
}

/** Sticky footer CTA that sits above the safe-area inset. */
export function FooterBar({ children }: { children: React.ReactNode }) {
  const { isUr } = useLang();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        padding: adjust(16),
        paddingBottom: adjust(isUr ? 20 : 16, 'height') + insets.bottom,
        backgroundColor: color.cream,
        borderTopWidth: 1,
        borderTopColor: color.border,
        gap: adjust(10, 'height'),
      }}>
      {children}
    </View>
  );
}

/** Rounded tile used by the stat strip on Orders and Cash Book. */
export function StatTile({
  value,
  label,
  tone = 'neutral',
}: {
  value: string;
  label: string;
  tone?: 'neutral' | 'danger' | 'gold' | 'green';
}) {
  const { isUr } = useLang();
  const bg = {
    neutral: color.neutralBg,
    danger: color.dangerBg,
    gold: color.goldBg,
    green: color.greenBg,
  }[tone];
  const fg = {
    neutral: color.muted,
    danger: color.danger,
    gold: color.goldDeep,
    green: color.green,
  }[tone];
  return (
    <Col
      gap={2}
      style={{
        flex: 1,
        backgroundColor: bg,
        borderRadius: radius.md,
        paddingHorizontal: adjust(6),
        paddingTop: isUr ? adjust(8, 'height') : adjust(10, 'height'),
        paddingBottom: isUr ? adjust(12, 'height') : adjust(10, 'height'),
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Txt num size={adjust(22)} weight="heavy" colour={fg} center style={{ paddingRight: 0 }}>
        {value}
      </Txt>
      <Txt size={isUr ? adjust(11) : adjust(11.5)} weight="bold" colour={color.muted} center numberOfLines={1} lineHeight={isUr ? adjust(22, 'height') : undefined} style={{ paddingRight: 0 }}>
        {label}
      </Txt>
    </Col>
  );
}
