export interface DeviceEnv {
  userAgent: string;
  maxTouchPoints: number;
  hasCoarsePointer: boolean;
  hasFinePointer: boolean;
}

const MOBILE_OR_TABLET_UA =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i;

/**
 * Pure detection helper for unit testing and runtime checks.
 * Returns true on iPhone, iPad (including iPadOS Macintosh desktop UA with touch),
 * Android phones/tablets, and coarse-pointer-only mobile devices.
 * Returns false on desktop/laptop PCs with a fine pointer (mouse/trackpad).
 */
export function isTouchMobileEnv(env: DeviceEnv): boolean {
  const isMobileUa = MOBILE_OR_TABLET_UA.test(env.userAgent);
  const isIpadOs = /Macintosh/i.test(env.userAgent) && env.maxTouchPoints > 1;
  if (isMobileUa || isIpadOs) {
    return true;
  }
  return env.hasCoarsePointer && !env.hasFinePointer;
}

export function detectTouchMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const hasCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasFinePointer = window.matchMedia?.('(pointer: fine)').matches ?? false;
  return isTouchMobileEnv({
    userAgent: navigator.userAgent || '',
    maxTouchPoints: navigator.maxTouchPoints || 0,
    hasCoarsePointer,
    hasFinePointer,
  });
}
