export function triggerHaptic(
  enabled: boolean,
  pattern: 'tick' | 'milestone' = 'tick'
): void {
  if (!enabled || typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      if (pattern === 'tick') {
        navigator.vibrate(10);
      } else {
        navigator.vibrate([12, 40, 18]);
      }
    }
  } catch {
    // ignore unsupported environments
  }
}
