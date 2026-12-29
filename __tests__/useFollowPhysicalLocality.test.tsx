/** SMA-256: follow the user to a new locality, without undoing their browsing. */
import { useFollowPhysicalLocality } from "@/utils/useFollowPhysicalLocality";
import { act, renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";

const mockSetHashtag = jest.fn();
let mockHere: string | null = "city1";
const mockStore = new Map<string, string>();

jest.mock("@/utils/HashtagContext", () => ({
  useHashtag: () => ({ setHashtag: mockSetHashtag }),
}));
jest.mock("@/utils/LocationService", () => ({
  getFreshLocation: jest.fn(async () => ({ latitude: 1, longitude: 2 })),
}));
jest.mock("@/api/Feed", () => ({ fetchHashtagByCoords: jest.fn(async () => mockHere) }));
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItem: jest.fn(async (key: string, value: string) => void mockStore.set(key, value)),
}));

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
  mockHere = "city1";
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
  await reopen();
  expect(mockSetHashtag).not.toHaveBeenCalled();
});

it("switches when the app returns in a new locality", async () => {
  await start();
  mockHere = "city2";
  await reopen();
  expect(mockSetHashtag).toHaveBeenCalledWith("city2");
});

it("switches on a fresh start in a new locality", async () => {
  mockStore.set("htl_physical_hashtag", "city1");
  mockHere = "city2";
  await start();
  expect(mockSetHashtag).toHaveBeenCalledWith("city2");
});

it("keeps the last known locality when the lookup fails", async () => {
  await start();
  mockHere = null;
  await reopen();
  mockHere = "city1";
  await reopen();
  expect(mockSetHashtag).not.toHaveBeenCalled();
});
