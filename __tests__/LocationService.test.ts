/**
 * LocationService: how old a remembered location may be (SMA-221).
 *
 * The app remembers its most accurate location fix. A less accurate one replaces it only once it
 * is over 40 s old, so a remembered spot doesn't outlive a trip (SMA-256). The Nearby Issues check must not search around a spot the user has
 * walked away from, so getFastLocationWithProgressiveWatch reuses the remembered fix only while
 * it is under 40 s old and otherwise takes a fresh reading.
 */
import * as Location from "expo-location";

jest.mock("expo-location", () => ({
  Accuracy: { Lowest: 1, Low: 2, Balanced: 3, High: 4, Highest: 6 },
  getForegroundPermissionsAsync: jest.fn(async () => ({ status: "granted", canAskAgain: true })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: "granted", canAskAgain: true })),
  getCurrentPositionAsync: jest.fn(),
  watchPositionAsync: jest.fn(async () => ({ remove: jest.fn() })),
}));

const HOME = { latitude: 12.9716, longitude: 77.5946 };
// About 500 m north of HOME.
const PARK = { latitude: 12.9716 + 500 / 111_320, longitude: 77.5946 };

const position = (spot: { latitude: number; longitude: number }, accuracy: number) => ({
  coords: { ...spot, accuracy },
  timestamp: Date.now(),
});

let LocationService: typeof import("@/utils/LocationService");

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-12-16T10:00:00Z"));
  // A fresh copy of the module each time, so no remembered location leaks between tests.
  jest.isolateModules(() => {
    LocationService = require("@/utils/LocationService");
  });
  (Location.getCurrentPositionAsync as jest.Mock).mockReset();
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

const options = { instantLoad: true, accuracyThresholdMeters: 100, timeoutMs: 8_000 };

describe("getFastLocationWithProgressiveWatch", () => {
  it("takes a fresh reading once the remembered location is over 40 s old", async () => {
    // At home: a very accurate 10 m fix, which the app remembers.
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValueOnce(position(HOME, 10));
    const atHome = await LocationService.getFastLocationWithProgressiveWatch(options);
    expect(atHome.success && atHome.location.latitude).toBe(HOME.latitude);

    // The user walks 500 m to the park, where GPS is less accurate (15 m). It still replaces the
    // remembered location, which is too old to trust.
    jest.setSystemTime(Date.now() + 41_000);
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValueOnce(position(PARK, 15));

    const atPark = await LocationService.getFastLocationWithProgressiveWatch(options);

    expect(LocationService.getBestKnownLocation()?.latitude).toBe(PARK.latitude);
    expect(atPark.success && atPark.location.latitude).toBe(PARK.latitude);
    expect(atPark.success && atPark.source).toBe("gps");
  });

  it("reuses the remembered location while it is under 40 s old", async () => {
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValueOnce(position(HOME, 10));
    await LocationService.getFastLocationWithProgressiveWatch(options);

    jest.setSystemTime(Date.now() + 39_000);
    const again = await LocationService.getFastLocationWithProgressiveWatch(options);

    expect(again.success && again.source).toBe("cache");
    expect(again.success && again.location.latitude).toBe(HOME.latitude);
    expect(Location.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
  });
});

describe("getFreshLocation", () => {
  it("reads the GPS again even while the remembered location is new", async () => {
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValueOnce(position(HOME, 10));
    await LocationService.getFreshLocation();
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValueOnce(position(PARK, 15));

    const fresh = await LocationService.getFreshLocation();

    expect(fresh?.latitude).toBe(PARK.latitude);
    // Under 40 s old, so the more accurate fix is still the remembered one.
    expect(LocationService.getBestKnownLocation()?.latitude).toBe(HOME.latitude);
  });

  it("returns null without permission, and does not ask for it", async () => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: "denied",
      canAskAgain: true,
    });

    expect(await LocationService.getFreshLocation()).toBeNull();
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  });
});
