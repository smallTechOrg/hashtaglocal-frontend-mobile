import { fetchHashtagByCoords } from "@/api/Feed";
import { apiGet } from "@/utils/apiClient";
import { getAccessToken } from "@/utils/tokenStorage";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { AppState } from "react-native";
import { useHashtag } from "./HashtagContext";
import { calculateHaversineDistance, getFreshLocation } from "./LocationService";

// Where the user physically was at the last check: the locality and the point. Kept apart from
// the selected hashtag, so browsing another locality doesn't count as moving.
const STORAGE_KEY = "htl_physical_locality";

interface PhysicalLocality {
  hashtag: string;
  latitude: number;
  longitude: number;
  accuracy?: number | null;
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

// The backend sends a locality's notifications to the users whose saved location is in it, and
// loading the profile with coordinates saves them. False when that didn't happen.
async function saveLocation(latitude: number, longitude: number): Promise<boolean> {
  if (!(await getAccessToken())) return true; // logged out: login sends the location
  const response = await apiGet(
    `${process.env.EXPO_PUBLIC_API_BASE_URL}/account/profile?lat=${latitude}&lng=${longitude}`,
  );
  return response.ok;
}

export interface PhysicalCheck {
  /** The locality the user is physically in, without '#'. */
  hashtag: string;
  /** True when this check found they had moved there from another one. */
  moved: boolean;
}

async function runCheck(): Promise<PhysicalCheck | null> {
  try {
    const loc = await getFreshLocation();
    if (!loc) return null;
    const current = await fetchHashtagByCoords(loc.latitude, loc.longitude);
    if (!current) return null;
    const last = await readLast();

    const here: PhysicalLocality = {
      hashtag: current,
      latitude: loc.latitude,
      longitude: loc.longitude,
      accuracy: loc.accuracy,
    };
    const moved =
      last !== null &&
      current !== last.hashtag &&
      calculateHaversineDistance(last.latitude, last.longitude, loc.latitude, loc.longitude) >=
        Math.max(loc.accuracy ?? 0, last.accuracy ?? 0);
    // A different locality within GPS error of the last point is noise: keep the last one.
    if (last && current !== last.hashtag && !moved) return { hashtag: last.hashtag, moved };
    // Not recorded unless saved, so the next check tries again.
    if (moved && !(await saveLocation(loc.latitude, loc.longitude))) return null;

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(here));
    return { hashtag: current, moved };
  } catch (e) {
    console.debug("Locality check failed:", e);
    return null;
  }
}

let running: Promise<PhysicalCheck | null> | null = null;

/**
 * Where the user physically is now, or null if that couldn't be found. Callers that ask while a
 * check is running share its answer, so they can't disagree about whether the user has moved.
 *
 * The first check only records where the user is. A move is also saved on the backend, so
 * notifications follow. Near a locality boundary the readings fall on either side, so a new
 * locality only counts once the user has moved further than the readings could be off; in the same
 * locality the point just follows them.
 */
export function checkPhysicalLocality(): Promise<PhysicalCheck | null> {
  running ??= runCheck().finally(() => {
    running = null;
  });
  return running;
}

/**
 * Switches to the user's locality when they have physically moved to another one (SMA-256).
 * Checks when the app starts and each time it returns from the background.
 */
export function useFollowPhysicalLocality() {
  const { setHashtag } = useHashtag();

  useEffect(() => {
    let cancelled = false;

    async function check() {
      const here = await checkPhysicalLocality();
      if (here?.moved && !cancelled) setHashtag(here.hashtag);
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
