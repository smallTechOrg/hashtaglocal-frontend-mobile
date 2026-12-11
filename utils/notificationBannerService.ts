import { NotificationData } from '@/models/NotificationData';

export type BannerConfig = {
  title: string;
  body: string;
  /** Parsed push data; undefined if the push carried nothing the app can open. */
  data?: NotificationData;
  trayNotificationId?: string;
};

type BannerListener = (config: BannerConfig) => void;

// A stack: the banner mounted last shows the push. A banner inside a Modal (which Android draws
// in its own window, over the root banner) takes over while it's open; the root one is back
// when it closes.
const _listeners: BannerListener[] = [];

/** Registers a banner; returns the function that unregisters it. */
export function addNotificationBannerListener(fn: BannerListener): () => void {
  _listeners.push(fn);
  return () => {
    const i = _listeners.lastIndexOf(fn);
    if (i !== -1) _listeners.splice(i, 1);
  };
}

export function showNotificationBanner(config: BannerConfig) {
  _listeners[_listeners.length - 1]?.(config);
}
