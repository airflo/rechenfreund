import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export type UpdateCheckStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'offline'
  | 'unsupported';

export interface AppUpdateState {
  needRefresh: boolean;
  offlineReady: boolean;
  checkStatus: UpdateCheckStatus;
  version: string;
  buildTime: string;
  isOnline: boolean;
  checkForUpdates: () => Promise<void>;
  applyUpdate: () => Promise<void>;
  dismissBanner: () => void;
  bannerDismissed: boolean;
}

/**
 * Manages PWA Service Worker lifecycle & safe app updates (without touching IndexedDB data).
 */
export function useAppUpdate(): AppUpdateState {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [checkStatus, setCheckStatus] = useState<UpdateCheckStatus>('idle');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      setCheckStatus('unsupported');
      return;
    }

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
        setBannerDismissed(false);
        setCheckStatus('available');
      },
      onOfflineReady() {
        setOfflineReady(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          registrationRef.current = registration;
        }
      },
    });

    updateSWRef.current = updateSW;

    // Gently check for a new version when returning to the app
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void registrationRef.current?.update().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const checkForUpdates = useCallback(async () => {
    if (!('serviceWorker' in navigator)) {
      setCheckStatus('unsupported');
      return;
    }
    if (!navigator.onLine) {
      setCheckStatus('offline');
      return;
    }

    setCheckStatus('checking');
    try {
      const reg =
        registrationRef.current ?? (await navigator.serviceWorker.getRegistration()) ?? null;
      if (!reg) {
        setCheckStatus('up-to-date');
        return;
      }
      registrationRef.current = reg;
      await reg.update();

      if (reg.waiting) {
        setNeedRefresh(true);
        setBannerDismissed(false);
        setCheckStatus('available');
      } else if (reg.installing) {
        const sw = reg.installing;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) {
            setNeedRefresh(true);
            setBannerDismissed(false);
            setCheckStatus('available');
          } else if (sw.state === 'redundant' || sw.state === 'activated') {
            setCheckStatus('up-to-date');
          }
        });
      } else {
        setCheckStatus('up-to-date');
      }
    } catch {
      setCheckStatus(navigator.onLine ? 'up-to-date' : 'offline');
    }
  }, []);

  const applyUpdate = useCallback(async () => {
    if (updateSWRef.current) {
      await updateSWRef.current(true);
    } else {
      window.location.reload();
    }
  }, []);

  return {
    needRefresh,
    offlineReady,
    checkStatus,
    version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0',
    buildTime: typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : '',
    isOnline,
    checkForUpdates,
    applyUpdate,
    dismissBanner: () => setBannerDismissed(true),
    bannerDismissed,
  };
}
