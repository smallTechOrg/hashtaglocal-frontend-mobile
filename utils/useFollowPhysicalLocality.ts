import { fetchHashtagByCoords } from "@/api/Feed";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { AppState } from "react-native";
import { useHashtag } from "./HashtagContext";
import { calculateHaversineDistance, getFreshLocation } from "./LocationService";

// Where the user physically was at the last check: the locality and the point. Kept apart from
// the selected hashtag, so browsing another locality doesn't count as moving.
const STORAGE_KEY = "htl_physical_locality";

// A reading less accurate than this can land on the wrong side of a locality boundary: skip it.
export const MAX_ACCURACY_M = 200;

// A new locality counts only this far from the last point. Near a boundary, readings wobble by a
// few hundred metres across it; switching on each one would undo the user's browsing every time
// the app reopens. Real travel to another locality is always further than this.
export const MIN_MOVE_M = 1000;

interface PhysicalLocality {
  hashtag: string;
  latitude: number;
  longitude: number;
}

async function readLast(): Promise<PhysicalLocality | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed &&
      typeof parsed.hashtag === "string" &&
      typeof parsed.latitude === "number" &&
      typeof parsed.longitude === "number"
      ? parsed
      : null;
  } catch {
    return null;
  }
}

/**
 * Switches to the user's locality when they have physically moved to another one (SMA-256).
 * Checks when the app starts and each time it returns from the background. The first check only
 * records where the user is.
 *
 * Near a locality boundary the readings fall on either side, so a new locality only counts once
 * the user is at least MIN_MOVE_M from the last point; in the same locality the point just follows
 * them. Readings less accurate than MAX_ACCURACY_M are skipped.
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
        if (!loc || (loc.accuracy !== null && loc.accuracy > MAX_ACCURACY_M)) return;
        const current = await fetchHashtagByCoords(loc.latitude, loc.longitude);
        if (!current || cancelled) return;
        const last = await readLast();
        if (cancelled) return;

        const here: PhysicalLocality = {
          hashtag: current,
          latitude: loc.latitude,
          longitude: loc.longitude,
        };
        const moved =
          last !== null &&
          current !== last.hashtag &&
          calculateHaversineDistance(last.latitude, last.longitude, loc.latitude, loc.longitude) >=
            MIN_MOVE_M;
        // A different locality close to the last point is boundary noise: keep the last one.
        if (last && current !== last.hashtag && !moved) return;

        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(here));
        if (moved && !cancelled) setHashtag(current);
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
