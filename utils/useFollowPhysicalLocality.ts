import { fetchHashtagByCoords } from "@/api/Feed";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { AppState } from "react-native";
import { useHashtag } from "./HashtagContext";
import { getFreshLocation } from "./LocationService";

// The locality the user was physically in at the last check. Kept apart from the selected
// hashtag, so browsing another locality doesn't count as moving.
const STORAGE_KEY = "htl_physical_hashtag";

/**
 * Switches to the user's locality when they have physically moved to another one (SMA-256).
 * Checks when the app starts and each time it returns from the background. The first check only
 * records where the user is.
 */
export function useFollowPhysicalLocality() {
  const { setHashtag } = useHashtag();

  useEffect(() => {
    let cancelled = false;
    let checking = false;

    async function check() {
      if (checking) return;
      checking = true;
      try {
        const loc = await getFreshLocation();
        if (!loc) return;
        const current = await fetchHashtagByCoords(loc.latitude, loc.longitude);
        if (!current || cancelled) return;
        const previous = await AsyncStorage.getItem(STORAGE_KEY);
        if (current === previous || cancelled) return;
        await AsyncStorage.setItem(STORAGE_KEY, current);
        if (previous) setHashtag(current);
      } catch (e) {
        console.debug("Locality check failed:", e);
      } finally {
        checking = false;
      }
    }

    check();
    // Only a return from the background: iOS also goes "inactive" for dialogs and the app switcher.
    let wasBackgrounded = false;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        wasBackgrounded = true;
      } else if (state === "active" && wasBackgrounded) {
        wasBackgrounded = false;
        check();
      }
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [setHashtag]);
}
