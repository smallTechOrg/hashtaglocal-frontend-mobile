import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { AppBanner, fetchActiveBanner } from "@/api/banners";
import { getAppVersion } from "@/utils/appVersion";

/** The last banner the server sent (as a list of 0 or 1), shown at launch until the fresh one arrives. */
const CACHE_KEY = "appBanners.cache";
/** Ids the user closed: a closed banner stays closed. */
const DISMISSED_KEY = "appBanners.dismissed";

interface AppBannerContextValue {
  /** The active banner, unless the user closed it; otherwise null. */
  current: AppBanner | null;
  dismiss: (banner: AppBanner) => void;
}

const AppBannerContext = createContext<AppBannerContextValue>({
  current: null,
  dismiss: () => {},
});

async function readIds(key: string): Promise<number[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    const ids = raw ? JSON.parse(raw) : [];
    return Array.isArray(ids) ? ids.filter((n) => typeof n === "number") : [];
  } catch {
    return [];
  }
}

function writeIds(key: string, ids: number[]) {
  AsyncStorage.setItem(key, JSON.stringify(ids)).catch(() => {});
}

/**
 * Loads the in-app banner once for the whole app: at launch and whenever the app comes back to the
 * foreground. Ops keeps only one banner active at a time. The tabs' AppBanner component reads it
 * from here.
 */
export function AppBannerProvider({ children }: { children: React.ReactNode }) {
  const [banners, setBanners] = useState<AppBanner[]>([]);
  const [dismissed, setDismissed] = useState<number[]>([]);
  const loading = useRef(false);

  const refresh = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      const active = await fetchActiveBanner(getAppVersion(), Platform.OS);
      const fresh = active ? [active] : [];
      setBanners(fresh);
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(fresh)).catch(() => {});
      // Forget ids of banners that are no longer live, so the list doesn't grow forever.
      const live = new Set(fresh.map((b) => b.id));
      setDismissed((prev) => {
        const kept = prev.filter((id) => live.has(id));
        if (kept.length !== prev.length) writeIds(DISMISSED_KEY, kept);
        return kept;
      });
    } catch {
      // Offline or server trouble: keep what we have.
    } finally {
      loading.current = false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [cached, closedIds] = await Promise.all([
        AsyncStorage.getItem(CACHE_KEY).catch(() => null),
        readIds(DISMISSED_KEY),
      ]);
      if (cancelled) return;
      setDismissed(closedIds);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) setBanners(parsed);
        } catch {
          // ignore a broken cache
        }
      }
      refresh();
    })();

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [refresh]);

  const dismiss = useCallback((banner: AppBanner) => {
    if (!banner.dismissible) return;
    setDismissed((prev) => {
      if (prev.includes(banner.id)) return prev;
      const next = [...prev, banner.id];
      writeIds(DISMISSED_KEY, next);
      return next;
    });
  }, []);

  const current = useMemo(
    // A banner users can't close is never in the dismissed list, even if Ops changed it later.
    () => banners.find((b) => !b.dismissible || !dismissed.includes(b.id)) ?? null,
    [banners, dismissed],
  );

  const value = useMemo(
    () => ({ current, dismiss }),
    [current, dismiss],
  );

  return <AppBannerContext.Provider value={value}>{children}</AppBannerContext.Provider>;
}

export function useAppBanner() {
  return useContext(AppBannerContext);
}
