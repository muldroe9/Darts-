import { useEffect, useRef } from 'react';

/** Keeps the screen on while a match is open. Re-acquired when the tab comes back. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        if (document.visibilityState !== 'visible') return;
        const l = await navigator.wakeLock.request('screen');
        if (cancelled) l.release().catch(() => {});
        else lock = l;
      } catch {
        // Not allowed (battery saver, old browser): the match still works.
      }
    };
    acquire();
    const onVisible = () => {
      if (document.visibilityState === 'visible') acquire();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release().catch(() => {});
    };
  }, [active]);
}

/**
 * Whether the board has stood still for a moment since `key` last changed. A key hit twice by accident would
 * otherwise count for the next player as well.
 */
export function useCalm(key: unknown): (ms: number) => boolean {
  const seen = useRef({ key, at: -Infinity });
  if (seen.current.key !== key) seen.current = { key, at: performance.now() };
  return (ms) => performance.now() - seen.current.at >= ms;
}

export function buzz(pattern: number | number[] = 8) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Vibration is optional.
  }
}

/** iPhone or iPad, also an iPad that presents itself as a Mac. */
export function isIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Opened from the Home Screen as an app, not in a browser tab. */
export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Send the link of the app: through the share sheet where there is one, else to the clipboard. The link ends in
 * index.html on purpose: chat apps drop a dash or slash at the end of a link, and then it leads nowhere.
 */
export async function shareApp(): Promise<'shared' | 'copied' | 'cancelled' | { url: string }> {
  const url = new URL('index.html', window.location.href.split(/[?#]/)[0]).href;
  if (window.matchMedia('(pointer: coarse)').matches && 'share' in navigator) {
    try {
      await navigator.share({ title: 'OCHE', url });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return { url };
  }
}
