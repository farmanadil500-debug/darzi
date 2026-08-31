import { useEffect, useState } from 'react';
import { Dimensions, PixelRatio, type ScaledSize } from 'react-native';

// Based on iPhone 14 Pro Max (reference screen size)
const REFERENCE_WIDTH = 430;
const REFERENCE_HEIGHT = 932;

/**
 * A tablet is roughly twice as wide as the reference phone, so scaling straight
 * off the screen width would make everything comically large; a 320pt phone
 * would shrink 12pt text down to 9pt. Clamping the raw ratio keeps both ends
 * of the range usable.
 */
const MIN_SCALE = 0.8;
const MAX_SCALE = 1.4;

/**
 * How much of the raw scale to actually apply.
 * 0 = never scale (fixed size), 1 = scale linearly with the screen.
 * 0.5 keeps sizes proportional without letting small phones collapse — the
 * "moderate scale" behaviour.
 */
const DEFAULT_FACTOR = 0.5;

/** Short side of a tablet in dp (Material's breakpoint). */
const TABLET_BREAKPOINT = 600;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

// Live screen state. Recomputed on rotation / split-screen / foldable resize so
// that anything calling adjust() after the change gets the new numbers.
let screen = Dimensions.get('window');
let widthScale = 1;
let heightScale = 1;

function recompute(next: ScaledSize) {
  screen = next;
  // Measure against the short/long side rather than raw width/height: rotating
  // the device must not double every font size.
  const shortSide = Math.min(next.width, next.height);
  const longSide = Math.max(next.width, next.height);
  widthScale = clamp(shortSide / REFERENCE_WIDTH, MIN_SCALE, MAX_SCALE);
  heightScale = clamp(longSide / REFERENCE_HEIGHT, MIN_SCALE, MAX_SCALE);
}

recompute(screen);
Dimensions.addEventListener('change', ({ window }) => recompute(window));

/** Snapshot taken at startup. Use useResponsive() when you need live values. */
export const SCREEN_WIDTH = screen.width;
export const SCREEN_HEIGHT = screen.height;

/** Current window size, orientation and device class (always up to date). */
export function screenInfo() {
  const isLandscape = screen.width > screen.height;
  return {
    width: screen.width,
    height: screen.height,
    isLandscape,
    isTablet: Math.min(screen.width, screen.height) >= TABLET_BREAKPOINT,
    isSmallDevice: Math.min(screen.width, screen.height) < 360,
  };
}

/**
 * Adjust a value (font size, margin, padding, radius…) for the current screen.
 *
 * The size is scaled towards the device/reference ratio but only by `factor`,
 * so a 16pt font lands at ~15pt on a small Android phone and ~19pt on a tablet
 * instead of 13pt / 30pt. On the reference device it returns the size unchanged.
 *
 * @param size    Value designed against the 430x932 reference screen.
 * @param basedOn Scale off the screen width (default) or its height — use
 *                'height' for vertical rhythm: row heights, sheet offsets, gaps.
 * @param factor  0 = keep the size fixed, 1 = scale linearly. Defaults to 0.5.
 */
export function adjust(
  size: number,
  basedOn: 'width' | 'height' = 'width',
  factor: number = DEFAULT_FACTOR,
) {
  const scale = basedOn === 'height' ? heightScale : widthScale;
  const newSize = size + (size * scale - size) * clamp(factor, 0, 1);
  // Snap to the device pixel grid so borders and hairlines stay crisp.
  return PixelRatio.roundToNearestPixel(newSize);
}

/** Linear scale — no dampening. For values that must track the screen exactly. */
export const scale = (size: number) => adjust(size, 'width', 1);
export const verticalScale = (size: number) => adjust(size, 'height', 1);

/** Percentage of the current window width / height, e.g. wp(90) for a card. */
export const wp = (percent: number) =>
  PixelRatio.roundToNearestPixel((screen.width * percent) / 100);
export const hp = (percent: number) =>
  PixelRatio.roundToNearestPixel((screen.height * percent) / 100);

/**
 * Re-renders the component on rotation, split-screen and foldable resizes, and
 * hands back the live measurements. Values baked into a module-level StyleSheet
 * are computed once at import, so reach for this in any screen that has to
 * react to the size changing rather than just to the device it launched on.
 */
export function useResponsive() {
  const [, setSize] = useState(screen);

  useEffect(() => {
    const sub = Dimensions.addEventListener('change', ({ window }) => {
      recompute(window);
      setSize(window);
    });
    return () => sub.remove();
  }, []);

  return { ...screenInfo(), adjust, scale, verticalScale, wp, hp };
}
