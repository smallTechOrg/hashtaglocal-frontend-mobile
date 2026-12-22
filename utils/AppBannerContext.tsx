import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { AppBanner, fetchActiveBanner } from "@/api/banners";
import { getAppVersion } from "@/utils/appVersion";

/** Showings the user closed (banner id + start): a closed showing stays closed. */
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

/**
 * One showing of a banner. Ops turning a banner off and on again gives it a new start, so a phone
 * that closed the earlier showing shows the banner again.
 */
function showingKey(b: AppBanner): string {
  return `${b.id}@${b.starts_at ?? ""}`;
}

async function readKeys(key: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    const keys = raw ? JSON.parse(raw) : [];
    return Array.isArray(keys) ? keys.filter((k) => typeof k === "string") : [];
  } catch {
    return [];
  }
}

function writeKeys(key: string, keys: string[]) {
  AsyncStorage.setItem(key, JSON.stringify(keys)).catch(() => {});
}

/**
 * Loads the in-app banner once for the whole app: at launch and whenever the app comes back to the
 * foreground. Ops keeps only one banner active at a time. The tabs' AppBanner component reads it
 * from here.
 */
export function AppBannerProvider({ children }: { children: React.ReactNode }) {
  const [banners, setBanners] = useState<AppBanner[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const loading = useRef(false);

  const refresh = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      const active = await fetchActiveBanner(getAppVersion(), Platform.OS);
      const fresh = active ? [active] : [];
      setBanners(fresh);
      // Forget showings that are no longer live, so the list doesn't grow forever.
      const live = new Set(fresh.map(showingKey));
      setDismissed((prev) => {
        const kept = prev.filter((k) => live.has(k));
        if (kept.length !== prev.length) writeKeys(DISMISSED_KEY, kept);
        return kept;
      });
    } catch {
      // Offline or server trouble: keep what we have (nothing is saved between launches).
    } finally {
      loading.current = false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const closedKeys = await readKeys(DISMISSED_KEY);
      if (cancelled) return;
      setDismissed(closedKeys);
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
      const k = showingKey(banner);
      if (prev.includes(k)) return prev;
      const next = [...prev, k];
      writeKeys(DISMISSED_KEY, next);
      return next;
    });
  }, []);

  const current = useMemo(
    // A banner users can't close is never in the dismissed list, even if Ops changed it later.
    () => banners.find((b) => !b.dismissible || !dismissed.includes(showingKey(b))) ?? null,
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
