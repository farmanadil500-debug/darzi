/**
 * Design tokens lifted verbatim from `Darzi App.dc.html`.
 * Every hex here appears in the source design — do not invent new ones.
 */

import { adjust } from './responsive';

export const color = {
  /** Deep green — headers, dark screens, primary fills */
  green: '#0F3D33',
  /** Gold — accents, CTAs, active chips */
  gold: '#C19A3F',
  /** Darker gold — headings on light, "ready" text */
  goldDeep: '#B98A2F',

  /** App background */
  cream: '#F7F4EC',
  /** Page backdrop outside the device frame */
  sand: '#E9E4D8',
  surface: '#FFFFFF',

  ink: '#1C1B17',
  muted: '#7A7264',
  faint: '#B5AD9C',
  border: '#E7E1D2',

  danger: '#A63D2A',
  dangerBg: '#F6E7E2',
  dangerBorder: '#E8C9C0',

  greenBg: '#EDF2EE',
  goldBg: '#F5EDDC',
  neutralBg: '#F1EBDC',

  /** Muted text on the deep-green screens */
  onGreenMuted: '#A8BDB4',
  onGreenFaint: '#7E9A90',
  onGreenBody: '#D7CDB8',

  overlayLight: 'rgba(255,255,255,0.08)',
  overlayDivider: 'rgba(255,255,255,0.14)',
  goldBorderSoft: 'rgba(193,154,63,0.35)',
  goldBorderMid: 'rgba(193,154,63,0.5)',
  goldWash: 'rgba(193,154,63,0.15)',
} as const;

/** STATUS_STYLE from the design — indexed by order status 0..4 */
export const statusStyle = [
  { bg: color.neutralBg, color: color.muted, rail: color.faint },
  { bg: color.dangerBg, color: color.danger, rail: color.danger },
  { bg: color.greenBg, color: color.green, rail: color.green },
  { bg: color.goldBg, color: color.goldDeep, rail: color.gold },
  { bg: color.greenBg, color: color.green, rail: color.green },
] as const;

export const radius = {
  chip: 999,
  sm: adjust(10),
  md: adjust(14),
  lg: adjust(18),
  xl: adjust(22),
  sheet: adjust(26),
} as const;

export const space = {
  xs: adjust(4),
  sm: adjust(8),
  md: adjust(12),
  lg: adjust(16),
  xl: adjust(22),
  xxl: adjust(28),
} as const;

/** Shared type rhythm keeps dense operational screens easy to scan. */
export const type = {
  caption: adjust(11),
  body: adjust(14),
  bodyLarge: adjust(16),
  title: adjust(26),
  display: adjust(34),
} as const;

export const fonts = {
  /** Latin display face — screen titles */
  head: 'BricolageGrotesque_700Bold',
  /** Latin UI face */
  body: 'Karla_400Regular',
  bodyBold: 'Karla_700Bold',
  bodyHeavy: 'Karla_800ExtraBold',
  /** Urdu — used for both display and body when lang is `ur` */
  urdu: 'NotoNastaliqUrdu_400Regular',
  urduMedium: 'NotoNastaliqUrdu_500Medium',
  urduSemiBold: 'NotoNastaliqUrdu_600SemiBold',
  urduBold: 'NotoNastaliqUrdu_700Bold',
} as const;

/**
 * Nastaliq needs far more vertical room than Latin. The design compensates with
 * large line-heights on Urdu text (`line-height: 1.8`–`2.1`); mirror that here.
 */
export const lineHeightScale = { en: 1.4, ur: 2.1 } as const;

export const shadow = {
  card: {
    shadowColor: '#1C1B17',
    shadowOpacity: 0.05,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  sheet: {
    shadowColor: '#1C1B17',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
} as const;
