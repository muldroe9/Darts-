import { useEffect, useState } from 'react';

/** When this version was built, shown in Profiel so you can see which one runs. */
export const BUILD = new Date(__BUILD_TIME__).toLocaleString('nl-NL', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Keeps the installed app up to date. It looks for a new version on start, each time the app comes back
 * to the front (an iPhone often resumes a Home Screen app instead of starting it) and every half hour.
 * The new version takes over at once; the page reloads to it as soon as `safe` is true, so never in the
 * middle of a game. A game in progress is saved and opens again after the reload anyway.
 */
export function useAppUpdate(safe: boolean) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
    const sw = navigator.serviceWorker;
    // The very first install also takes control; that is no new version.
    const had = !!sw.controller;
    const onChange = () => had && setReady(true);
    sw.addEventListener('controllerchange', onChange);
    let reg: ServiceWorkerRegistration | null = null;
    const check = () => {
      if (document.visibilityState === 'visible') reg?.update().catch(() => {});
    };
    sw.register('./sw.js', { scope: './' })
      .then((r) => {
        reg = r;
        // A version left waiting by an older build: let it take over.
        r.waiting?.postMessage({ type: 'SKIP_WAITING' });
        check();
      })
      .catch(() => {});
    document.addEventListener('visibilitychange', check);
    const timer = window.setInterval(check, 30 * 60 * 1000);
    return () => {
      sw.removeEventListener('controllerchange', onChange);
      document.removeEventListener('visibilitychange', check);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (ready && safe) window.location.reload();
  }, [ready, safe]);
}
