import { useEffect, useState } from 'react';
import type { MotionLevel, MotionOverride } from '../types';

export interface MotionPreferenceState {
  level: MotionLevel;
  isTouch: boolean;
  isLite: boolean;
  isDocumentHidden: boolean;
}

export function useMotionPreference(
  override: MotionOverride = 'auto'
): MotionPreferenceState {
  const [osReduced, setOsReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [isTouch, setIsTouch] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return (
      window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768
    );
  });

  const [isDocumentHidden, setIsDocumentHidden] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.visibilityState === 'hidden';
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mqlMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mqlCoarse = window.matchMedia('(pointer: coarse)');

    const updateMotion = () => setOsReduced(mqlMotion.matches);
    const updateDevice = () =>
      setIsTouch(mqlCoarse.matches || window.innerWidth < 768);
    const updateVisibility = () =>
      setIsDocumentHidden(document.visibilityState === 'hidden');

    mqlMotion.addEventListener('change', updateMotion);
    mqlCoarse.addEventListener('change', updateDevice);
    window.addEventListener('resize', updateDevice);
    document.addEventListener('visibilitychange', updateVisibility);

    return () => {
      mqlMotion.removeEventListener('change', updateMotion);
      mqlCoarse.removeEventListener('change', updateDevice);
      window.removeEventListener('resize', updateDevice);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  let level: MotionLevel = 'full';
  if (override === 'off') {
    level = 'off';
  } else if (override === 'reduced' || osReduced) {
    level = 'reduced';
  }

  return {
    level,
    isTouch,
    isLite: isTouch || level !== 'full',
    isDocumentHidden,
  };
}
