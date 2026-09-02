import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {
  Pressable,
  ScrollView,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { useLang } from '../i18n/LangProvider';
import { color, fonts, radius, shadow, statusStyle } from '../theme/tokens';
import { adjust } from '../utils/adjust';
import { Cap, Txt } from './Txt';

/** ---------- layout ---------- */

export function Row({
  children,
  gap = 0,
  align = 'center',
  justify,
  style,
  reverse = false,
}: {
  children: React.ReactNode;
  gap?: number;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  style?: StyleProp<ViewStyle>;
  /** Lay out against the reading direction (rare — e.g. a trailing action) */
  reverse?: boolean;
}) {
  const { row, rowReverse } = useLang();
  return (
    <View
      style={[
        { flexDirection: reverse ? rowReverse : row, alignItems: align, justifyContent: justify, gap: gap ? adjust(gap) : 0 },
        style,
      ]}>
      {children}
    </View>
  );
}

export function Col({
  children,
  gap = 0,
  align,
  justify,
  style,
}: {
  children: React.ReactNode;
  gap?: number;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        { flexDirection: 'column', alignItems: align, justifyContent: justify, gap: gap ? adjust(gap, 'height') : 0 },
        style,
      ]}>
      {children}
    </View>
  );
}

export function Spacer({ h = 0, flex }: { h?: number; flex?: number }) {
  return <View style={{ height: adjust(h, 'height'), flex }} />;
}

export function Divider({ colour = color.border }: { colour?: string }) {
  return <View style={{ height: adjust(1, 'height'), backgroundColor: colour }} />;
}

export function SectionHeader({
  label,
  right,
  style,
}: {
  label: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Row gap={10} align="center" style={[{ marginVertical: adjust(4, 'height') }, style]}>
      <Cap colour={color.muted} style={{ letterSpacing: 1.2, fontWeight: '700' }}>
        {label}
      </Cap>
      <View style={{ flex: 1, height: adjust(1, 'height'), backgroundColor: color.border }} />
      {!!right && right}
    </Row>
  );
}

/** ---------- surfaces ---------- */

export function Card({
  children,
  onPress,
  style,
  padded = true,
  borderColour = color.border,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  borderColour?: string;
}) {
  const body = (
    <View
      style={[
        {
          backgroundColor: color.surface,
          borderWidth: 1,
          borderColor: borderColour,
          borderRadius: radius.xl,
          padding: padded ? adjust(18) : 0,
        },
        shadow.card,
        style,
      ]}>
      {children}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [pressed && { transform: [{ scale: 0.985 }], opacity: 0.9 }]}>
      {body}
    </Pressable>
  );
}

export function Avatar({ initials, size = 42 }: { initials: string; size?: number }) {
  const responsiveSize = adjust(size);
  return (
    <View
      style={{
        width: responsiveSize,
        height: responsiveSize,
        borderRadius: responsiveSize / 2,
        backgroundColor: color.green,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Txt num size={size * 0.33} weight="bold" colour={color.gold}>
        {initials}
      </Txt>
    </View>
  );
}

/** ---------- controls ---------- */

export function Chip({
  label,
  selected,
  onPress,
  /** Gold-on-white rather than ink-on-white when idle (dates, pay methods) */
  quiet = false,
  /** Leading icon shown while idle — selected always shows a checkmark instead */
  icon,
  style,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  quiet?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const { isUr } = useLang();
  const iconColor = quiet ? color.gold : color.cream;
  const styleObj = (Array.isArray(style) ? Object.assign({}, ...style) : style) as ViewStyle | undefined;
  const customPadV = styleObj?.paddingVertical;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        {
          backgroundColor: selected ? color.green : color.surface,
          borderWidth: 1,
          borderColor: selected ? color.gold : color.border,
          borderRadius: radius.chip,
          paddingHorizontal: isUr ? adjust(14) : adjust(15),
          opacity: pressed ? 0.85 : 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: adjust(5),
        },
        style,
        {
          paddingTop: isUr ? (customPadV !== undefined ? Number(customPadV) + adjust(3, 'height') : adjust(8, 'height')) : (customPadV ?? adjust(9, 'height')),
          paddingBottom: isUr ? (customPadV !== undefined ? Number(customPadV) + adjust(6, 'height') : adjust(11, 'height')) : (customPadV ?? adjust(9, 'height')),
        },
      ]}>
      {selected && <Ionicons name="checkmark" size={13} color={iconColor} />}
      {!selected && !!icon && (
        <Ionicons name={icon} size={13} color={quiet ? color.gold : color.muted} />
      )}
      <Txt
        size={isUr ? 12.5 : 13.5}
        weight="bold"
        center
        lineHeight={isUr ? 26 : 17}
        colour={selected ? iconColor : quiet ? color.muted : color.ink}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Btn({
  label,
  onPress,
  disabled = false,
  tone = 'gold',
  icon,
  iconPosition = 'start',
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'gold' | 'green' | 'outline' | 'danger';
  icon?: keyof typeof Ionicons.glyphMap;
  iconPosition?: 'start' | 'end';
  style?: StyleProp<ViewStyle>;
}) {
  const { isUr } = useLang();
  const tones = {
    gold: { bg: color.gold, fg: '#FFFFFF', border: color.gold },
    green: { bg: color.green, fg: color.gold, border: color.green },
    outline: { bg: 'transparent', fg: color.gold, border: color.gold },
    danger: { bg: color.dangerBg, fg: color.danger, border: color.dangerBorder },
  }[tone];
  const fg = disabled ? color.faint : tones.fg;
  const styleObj = (Array.isArray(style) ? Object.assign({}, ...style) : style) as ViewStyle | undefined;
  const customPadV = styleObj?.paddingVertical;

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      style={({ pressed }) => [
        {
          backgroundColor: disabled ? color.border : tones.bg,
          borderWidth: 1,
          borderColor: disabled ? color.border : tones.border,
          borderRadius: radius.md,
          paddingHorizontal: isUr ? adjust(20) : adjust(18),
          minWidth: adjust(104),
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: isUr ? adjust(56, 'height') : adjust(48, 'height'),
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
        {
          paddingTop: isUr ? (customPadV !== undefined ? Number(customPadV) + adjust(4, 'height') : adjust(14, 'height')) : (customPadV ?? adjust(16, 'height')),
          paddingBottom: isUr ? (customPadV !== undefined ? Number(customPadV) + adjust(6, 'height') : adjust(16, 'height')) : (customPadV ?? adjust(16, 'height')),
        },
      ]}>
      <Row gap={8} justify="center">
        {!!icon && iconPosition === 'start' && <Ionicons name={icon} size={17} color={fg} />}
        <Txt size={16} weight="heavy" colour={fg} center lineHeight={isUr ? 36 : 20}>
          {label}
        </Txt>
        {!!icon && iconPosition === 'end' && <Ionicons name={icon} size={17} color={fg} />}
      </Row>
    </Pressable>
  );
}

/** − value + control used for price, rate and each naap field. */
export function Stepper({
  value,
  onDec,
  onInc,
  width = 96,
}: {
  value: string;
  onDec: () => void;
  onInc: () => void;
  width?: number;
}) {
  const btn = (iconName: keyof typeof Ionicons.glyphMap, fn: () => void) => (
    <Pressable
      onPress={fn}
      hitSlop={6}
      style={({ pressed }) => ({
        width: adjust(38),
        height: adjust(38, 'height'),
        borderRadius: 12,
        backgroundColor: pressed ? color.goldBg : color.neutralBg,
        alignItems: 'center',
        justifyContent: 'center',
      })}>
      <Ionicons name={iconName} size={18} color={color.green} />
    </Pressable>
  );
  return (
    <Row gap={8}>
      {btn('remove', onDec)}
      <View style={{ minWidth: adjust(width), alignItems: 'center' }}>
        <Txt num size={17} weight="bold">
          {value}
        </Txt>
      </View>
      {btn('add', onInc)}
    </Row>
  );
}

export function Field({
  value,
  onChangeText,
  placeholder,
  onDark = false,
  numeric = false,
  clearable = true,
  style,
  multiline,
  ...rest
}: TextInputProps & { onDark?: boolean; numeric?: boolean; clearable?: boolean }) {
  const { isUr, textAlign } = useLang();
  const urdu = isUr && !numeric;
  const hasClear = clearable && !multiline && typeof value === 'string' && value.length > 0 && typeof onChangeText === 'function';

  return (
    <View style={{ position: 'relative', justifyContent: 'center' }}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={onDark ? color.onGreenFaint : color.faint}
        keyboardType={numeric ? 'number-pad' : 'default'}
        textAlignVertical={multiline ? 'top' : 'center'}
        multiline={multiline}
        style={[
          {
            backgroundColor: onDark ? color.overlayLight : color.surface,
            borderWidth: 1,
            borderColor: onDark ? color.goldBorderMid : color.border,
            borderRadius: radius.md,
            paddingRight: hasClear ? adjust(42) : urdu ? adjust(20) : adjust(16),
            paddingLeft: adjust(16),
            shadowColor: color.green,
            shadowOpacity: onDark ? 0 : 0.035,
            shadowRadius: 5,
            shadowOffset: { width: 0, height: 2 },
            paddingTop: urdu ? adjust(8, 'height') : 0,
            paddingBottom: urdu ? adjust(12, 'height') : 0,
            minHeight: multiline ? adjust(80, 'height') : urdu ? adjust(60, 'height') : adjust(56, 'height'),
            fontSize: numeric || !isUr ? adjust(16) : adjust(17.5),
            fontFamily: numeric || !isUr ? fonts.body : fonts.urduMedium,
            color: onDark ? color.cream : color.ink,
            textAlign: numeric ? 'left' : textAlign,
            writingDirection: isUr && !numeric ? 'rtl' : 'ltr',
            includeFontPadding: urdu,
          },
          style,
        ]}
        {...rest}
      />
      {hasClear && (
        <Pressable
          onPress={() => onChangeText?.('')}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Clear text"
          style={({ pressed }) => ({
            position: 'absolute',
            right: adjust(12),
            height: '100%',
            justifyContent: 'center',
            alignItems: 'center',
            opacity: pressed ? 0.6 : 0.85,
            zIndex: 10,
          })}>
          <Ionicons
            name="close-circle"
            size={20}
            color={onDark ? color.gold : color.muted}
          />
        </Pressable>
      )}
    </View>
  );
}

/** Field with a leading search icon — used by the customer/order search bars. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  onDark = false,
  onFocus,
  onBlur,
  autoFocus,
  ...rest
}: TextInputProps & {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  onDark?: boolean;
}) {
  const { isUr } = useLang();
  return (
    <View style={{ justifyContent: 'center' }}>
      <Field
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        onDark={onDark}
        onFocus={onFocus}
        onBlur={onBlur}
        autoFocus={autoFocus}
        style={{ [isUr ? 'paddingRight' : 'paddingLeft']: adjust(44) } as TextStyle}
        {...rest}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          justifyContent: 'center',
          alignItems: 'center',
          [isUr ? 'right' : 'left']: adjust(16),
        } as ViewStyle}>
        <Ionicons name="search" size={18} color={onDark ? color.gold : color.faint} />
      </View>
    </View>
  );
}

/** ---------- display ---------- */

export function StatusBadge({ label, status, overdue }: { label: string; status: number; overdue?: boolean }) {
  const s = statusStyle[status] ?? statusStyle[0];
  const { isUr } = useLang();
  return (
    <View
      style={{
        backgroundColor: overdue ? color.dangerBg : s.bg,
        borderRadius: radius.chip,
        paddingHorizontal: isUr ? adjust(14) : adjust(13),
        paddingTop: isUr ? adjust(6, 'height') : adjust(4, 'height'),
        paddingBottom: isUr ? adjust(10, 'height') : adjust(4, 'height'),
        alignSelf: 'center',
      }}>
      <Txt
        size={isUr ? 12 : 11.5}
        weight="bold"
        center
        lineHeight={isUr ? 26 : 15}
        colour={overdue ? color.danger : s.color}>
        {label}
      </Txt>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  sub,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  sub?: string;
}) {
  return (
    <Col gap={10} style={{ alignItems: 'center', paddingVertical: adjust(48, 'height'), paddingHorizontal: adjust(32) }}>
      <Ionicons name={icon} size={40} color={color.faint} />
      <Txt size={16} weight="bold" center>
        {title}
      </Txt>
      {!!sub && (
        <Txt size={13.5} colour={color.muted} center>
          {sub}
        </Txt>
      )}
    </Col>
  );
}

/** Horizontally scrolling chip strip that respects reading direction. */
export function ChipRow({ children, padded = 22 }: { children: React.ReactNode; padded?: number }) {
  const { isUr } = useLang();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{
        flexDirection: isUr ? 'row-reverse' : 'row',
        gap: adjust(8),
        paddingHorizontal: adjust(padded),
      }}>
      {children}
    </ScrollView>
  );
}

export { Cap, Txt };
