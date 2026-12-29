/** SMA-256: follow the user to a new locality, without undoing their browsing. */
import { useFollowPhysicalLocality } from "@/utils/useFollowPhysicalLocality";
import { act, renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";

const mockSetHashtag = jest.fn();
let mockHere: string | null = "city1";
// About 111 m per 0.001 degree of latitude.
const BASE = { latitude: 18.52, longitude: 73.85 };
let mockLoc: { latitude: number; longitude: number; accuracy: number | null } | null;
const mockStore = new Map<string, string>();

jest.mock("@/utils/HashtagContext", () => ({
  useHashtag: () => ({ setHashtag: mockSetHashtag }),
}));
jest.mock("@/utils/LocationService", () => ({
  getFreshLocation: jest.fn(async () => mockLoc),
  calculateHaversineDistance: (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const a =
      Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lon2 - lon1) / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  },
}));
jest.mock("@/api/Feed", () => ({ fetchHashtagByCoords: jest.fn(async () => mockHere) }));
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItem: jest.fn(async (key: string, value: string) => void mockStore.set(key, value)),
}));

/** Puts the user `metresNorth` of BASE, in `hashtag`. */
function at(hashtag: string | null, metresNorth: number, accuracy: number | null = 20) {
  mockHere = hashtag;
  mockLoc = { latitude: BASE.latitude + metresNorth / 111_000, longitude: BASE.longitude, accuracy };
}

let onAppState: (state: string) => void;
const flush = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
async function reopen() {
  act(() => onAppState("background"));
  act(() => onAppState("active"));
  await flush();
}

beforeEach(() => {
  mockSetHashtag.mockReset();
  mockStore.clear();
  at("city1", 0);
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    onAppState = listener as (state: string) => void;
    return { remove: jest.fn() } as any;
  });
});

async function start() {
  renderHook(() => useFollowPhysicalLocality());
  await flush();
}

it("only records the locality on the first check", async () => {
  await start();
  expect(mockSetHashtag).not.toHaveBeenCalled();
});

it("leaves the selection alone while the user stays in the same locality", async () => {
  await start();
  at("city1", 300);
  await reopen();
  expect(mockSetHashtag).not.toHaveBeenCalled();
});

it("switches when the app returns in a new locality", async () => {
  await start();
  at("city2", 5000);
  await reopen();
  expect(mockSetHashtag).toHaveBeenCalledWith("city2");
});

it("switches on a fresh start in a new locality", async () => {
  mockStore.set("htl_physical_locality", JSON.stringify({ hashtag: "city1", ...BASE }));
  at("city2", 5000);
  await start();
  expect(mockSetHashtag).toHaveBeenCalledWith("city2");
});

it("keeps the last known locality when the lookup fails", async () => {
  await start();
  at(null, 0);
  await reopen();
  at("city1", 0);
  await reopen();
  expect(mockSetHashtag).not.toHaveBeenCalled();
});

it("does not flip between two localities when readings wobble across their boundary", async () => {
  await start(); // city1, right at the boundary
  for (const [hashtag, metres] of [
    ["city2", 150],
    ["city1", -50],
    ["city2", 250],
    ["city1", 0],
    ["city2", 400],
  ] as const) {
    at(hashtag, metres);
    await reopen();
  }
  expect(mockSetHashtag).not.toHaveBeenCalled();
});

it("switches once the user is a kilometre past the last point, which follows them", async () => {
  await start();
  at("city1", 800); // still city1: the last point moves here
  await reopen();
  at("city2", 1500); // 700 m from the last point
  await reopen();
  expect(mockSetHashtag).not.toHaveBeenCalled();
  at("city2", 1900); // 1.1 km from it
  await reopen();
  expect(mockSetHashtag).toHaveBeenCalledTimes(1);
  expect(mockSetHashtag).toHaveBeenCalledWith("city2");
});

it("does not switch back on a wobble after moving", async () => {
  await start();
  at("city2", 5000);
  await reopen();
  at("city1", 4900); // back across the boundary by 100 m
  await reopen();
  expect(mockSetHashtag.mock.calls).toEqual([["city2"]]);
});

it("skips a reading too rough to place on either side of a boundary", async () => {
  await start();
  at("city2", 5000, 1500);
  await reopen();
  expect(mockSetHashtag).not.toHaveBeenCalled();
  at("city2", 5000, 30);
  await reopen();
  expect(mockSetHashtag).toHaveBeenCalledWith("city2");
});

it("accepts a reading without an accuracy", async () => {
  await start();
  at("city2", 5000, null);
  await reopen();
  expect(mockSetHashtag).toHaveBeenCalledWith("city2");
});
