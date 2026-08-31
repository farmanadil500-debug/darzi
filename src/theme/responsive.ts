import { Dimensions, PixelRatio, useWindowDimensions } from 'react-native';

export const SCREEN_WIDTH = Dimensions.get('window').width;
export const SCREEN_HEIGHT = Dimensions.get('window').height;

// Based on iPhone 14 Pro Max (reference screen size)
const REFERENCE_WIDTH = 430;
const REFERENCE_HEIGHT = 932;

const scaleWidth = SCREEN_WIDTH / REFERENCE_WIDTH;
const scaleHeight = SCREEN_HEIGHT / REFERENCE_HEIGHT;

// Function to adjust values (e.g., font sizes, margins, paddings)
// It scales the given size based on the screen width, ensuring responsiveness.
export function adjust(size: number, basedOn: 'width' | 'height' = 'width') {
  const newSize = basedOn === 'height' ? size * scaleHeight : size * scaleWidth;
  return Math.round(PixelRatio.roundToNearestPixel(newSize));
}

/**
 * Responsive Design System for Darzi App.
 * Intelligently scales layout, spacing, typography, and controls across
 * Small (<360px), Medium (360-399px), and Large (400px+) Android screens.
 */

export interface ResponsiveMetrics {
  width: number;
  height: number;
  isSmall: boolean;
  isMedium: boolean;
  isLarge: boolean;
  isShort: boolean;
  adjust: (size: number, basedOn?: 'width' | 'height') => number;
  scale: <T>(small: T, medium: T, large: T) => T;
  vscale: <T>(short: T, normal: T) => T;
  rFont: (baseSize: number) => number;
  screenPad: number;
  cardPad: number;
  gapSm: number;
  gapMd: number;
  gapLg: number;
  btnHeight: number;
  stepperWidth: number;
  headerTitleSize: number;
  statNumSize: number;
  inputHeight: number;
}

export function getResponsiveMetrics(width: number, height: number): ResponsiveMetrics {
  const isSmall = width < 360;
  const isMedium = width >= 360 && width < 400;
  const isLarge = width >= 400;
  const isShort = height < 700;

  const scale = <T>(small: T, medium: T, large: T): T => {
    if (isSmall) return small;
    if (isMedium) return medium;
    return large;
  };

  const vscale = <T>(short: T, normal: T): T => {
    return isShort ? short : normal;
  };

  const rFont = (baseSize: number): number => {
    return adjust(baseSize, 'width');
  };

  return {
    width,
    height,
    isSmall,
    isMedium,
    isLarge,
    isShort,
    adjust,
    scale,
    vscale,
    rFont,
    screenPad: adjust(18, 'width'),
    cardPad: adjust(14, 'width'),
    gapSm: adjust(8, 'width'),
    gapMd: adjust(10, 'width'),
    gapLg: adjust(14, 'width'),
    btnHeight: adjust(50, 'height'),
    stepperWidth: adjust(86, 'width'),
    headerTitleSize: adjust(24, 'width'),
    statNumSize: adjust(22, 'width'),
    inputHeight: adjust(54, 'height'),
  };
}

/** React hook to consume responsive metrics in components */
export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();
  return getResponsiveMetrics(width, height);
}
