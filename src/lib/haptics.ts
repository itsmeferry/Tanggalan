/**
 * Tactile micro-haptics helper mapped to Android 17 VibrationEffect equivalents:
 * - dateCellTap: SegmentTick / CLOCK_TICK
 * - monthSwipe: SegmentFrequentTick
 * - confirm: CONFIRM
 * - longPress: LONG_PRESS
 */
export function triggerHaptic(
  type: 'tick' | 'swipe' | 'confirm' | 'longPress',
  enabled: boolean
): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    switch (type) {
      case 'tick':
        navigator.vibrate(8);
        break;
      case 'swipe':
        navigator.vibrate(14);
        break;
      case 'confirm':
        navigator.vibrate([12, 30, 18]);
        break;
      case 'longPress':
        navigator.vibrate(28);
        break;
    }
  } catch {
    // Ignore unsupported browsers
  }
}
