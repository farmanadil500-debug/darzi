import React from 'react';
import { Platform, Text, type TextProps, type TextStyle } from 'react-native';

import { useLang } from '../i18n/LangProvider';
import { color, fonts } from '../theme/tokens';
import { adjust } from '../utils/adjust';

export type TxtWeight = 'regular' | 'bold' | 'heavy';

type Props = TextProps & {
  size?: number;
  weight?: TxtWeight;
  /** Display face (Bricolage / Nastaliq-bold) for screen titles */
  head?: boolean;
  /**
   * Force the Latin UI face regardless of language. The design does this for
   * every number, price and phone — Nastaliq renders digits poorly inline.
   */
  num?: boolean;
  colour?: string;
  center?: boolean;
  /** Override the language-derived alignment (e.g. for a right-aligned amount) */
  align?: TextStyle['textAlign'];
  /** Override the calculated line height (useful for single-line badges/chips) */
  lineHeight?: number;
};

export function Txt({
  size = 14,
  weight = 'regular',
  head = false,
  num = false,
  colour = color.ink,
  center = false,
  align,
  lineHeight,
  style,
  children,
  ...rest
}: Props) {
  const { isUr, textAlign } = useLang();

  let fontFamily: string;
  const fontSize = adjust(size);

  if (num || !isUr) {
    if (head && !num) fontFamily = fonts.head;
    else if (weight === 'heavy') fontFamily = fonts.bodyHeavy;
    else if (weight === 'bold') fontFamily = fonts.bodyBold;
    else fontFamily = fonts.body;
  } else {
    if (head) fontFamily = fonts.urduBold;
    else if (weight === 'heavy') fontFamily = fonts.urduBold;
    else if (weight === 'bold') fontFamily = fonts.urduSemiBold;
    else fontFamily = fonts.urduMedium;
  }

  // Check if text is centered either via prop, align, or style
  const styleObj = (Array.isArray(style) ? Object.assign({}, ...style) : style) as TextStyle | undefined;
  const isCentered = center || align === 'center' || styleObj?.textAlign === 'center';
  const hasPaddingRightOverride = styleObj?.paddingRight !== undefined || styleObj?.padding !== undefined;
  const hasPaddingBottomOverride = styleObj?.paddingBottom !== undefined || styleObj?.padding !== undefined;
  const hasPaddingTopOverride = styleObj?.paddingTop !== undefined || styleObj?.padding !== undefined;

  const isUrduText = isUr && !num;

  // Urdu Nastaliq has deep descenders (ے, ی, ں, ڑ, م, etc.) that need adequate vertical breathing space.
  // We ensure ample lineHeight and generous padding so glyphs are 100% visible and never clipped at the bottom.
  const resolvedLineHeight =
    lineHeight !== undefined
      ? (isUrduText ? Math.max(adjust(lineHeight, 'height'), Math.round(fontSize * (head ? 2.0 : 2.2))) : adjust(lineHeight, 'height'))
      : (isUrduText ? Math.max(Math.round(fontSize * (isCentered ? 2.1 : 2.3)), head ? adjust(36, 'height') : adjust(24, 'height')) : undefined);

  return (
    <Text
      allowFontScaling
      style={[
        {
          fontFamily,
          fontSize,
          ...(resolvedLineHeight !== undefined ? { lineHeight: resolvedLineHeight } : {}),
          color: colour,
          textAlign: isCentered ? 'center' : (align ?? textAlign),
          writingDirection: isUrduText ? 'rtl' : 'ltr',
          // On Android, includeFontPadding: false clips the bottom/top of Nastaliq fonts. Keeping it true for Urdu fixes clipping.
          includeFontPadding: isUrduText,
          ...(isUrduText && !hasPaddingBottomOverride ? { paddingBottom: head ? adjust(8, 'height') : adjust(6, 'height') } : {}),
          ...(isUrduText && !hasPaddingTopOverride ? { paddingTop: head ? adjust(4, 'height') : adjust(2, 'height') } : {}),
          ...(isUrduText && !isCentered && !hasPaddingRightOverride ? { paddingRight: adjust(6) } : {}),
        },
        style,
      ]}
      {...rest}>
      {children}
    </Text>
  );
}

/** Small gold all-caps section label used throughout the design. */
export function Cap({
  children,
  colour = color.gold,
  style,
  ...rest
}: Omit<Props, 'size' | 'weight'>) {
  const { capSpacing, isUr } = useLang();
  return (
    <Txt
      size={isUr ? adjust(12.5) : adjust(11)}
      weight="bold"
      colour={colour}
      lineHeight={isUr ? adjust(26, 'height') : undefined}
      style={[{ letterSpacing: isUr ? 0 : capSpacing }, style]}
      {...rest}>
      {children}
    </Txt>
  );
}
