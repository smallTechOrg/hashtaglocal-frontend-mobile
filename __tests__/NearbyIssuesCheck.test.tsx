/**
 * NearbyIssuesCheck screen (SMA-221).
 *
 * The check must ask the server for issues around the user. It used to read only the issues the
 * Map tab had loaded, which are empty until the Map is opened (Chat is the first tab), so the
 * check skipped straight to the camera and duplicates got reported. These tests pin that down.
 *
 * The screen is also a Drawer screen: it stays mounted after the user leaves, so the check must run
 * again on every visit. It used to run once per app session, and a second visit after a "nothing
 * nearby" first visit froze on the spinner. The repeat-visit and timeout tests cover that.
 */
import NearbyIssuesCheck from "@/app/NearbyIssuesCheck";
import { getIssuesByLocation } from "@/api/IssueDetail";
import { IssueMarker } from "@/utils/IssuesContext";
import {
  getBestKnownLocation,
  getFastLocationWithProgressiveWatch,
} from "@/utils/LocationService";
import { log, recordError } from "@react-native-firebase/crashlytics";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

// ── Mocks ────────────────────────────────────────────────────
const mockReplace = jest.fn();
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));
// A fake navigator focus, so tests can leave the screen and come back to it the way the Drawer
// does: the component stays mounted, and only its focus effects re-run.
const mockNav = {
  focused: true,
  effects: new Map<() => void | (() => void), (() => void) | void>(),
  blur() {
    this.focused = false;
    this.effects.forEach((cleanup, effect) => {
      if (cleanup) cleanup();
      this.effects.set(effect, undefined);
    });
  },
  focus() {
    this.focused = true;
    this.effects.forEach((_cleanup, effect) => this.effects.set(effect, effect()));
  },
};
jest.mock("@react-navigation/native", () => {
  const React = require("react");
  return {
    useIsFocused: () => mockNav.focused,
    useFocusEffect: (effect: () => void | (() => void)) => {
      React.useEffect(() => {
        mockNav.effects.set(effect, mockNav.focused ? effect() : undefined);
        return () => {
          const cleanup = mockNav.effects.get(effect);
          if (cleanup) cleanup();
          mockNav.effects.delete(effect);
        };
      }, [effect]);
    },
  };
});
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@react-native-firebase/crashlytics", () => ({
  getCrashlytics: jest.fn(() => ({})),
  log: jest.fn(),
  recordError: jest.fn(),
}));
jest.mock("@react-native-firebase/perf", () => () => ({
  startTrace: jest.fn(async () => ({
    putAttribute: jest.fn(),
    putMetric: jest.fn(),
    stop: jest.fn(),
  })),
}));
jest.mock("@/utils/imagePerf", () => ({ startImageTrace: jest.fn(() => null) }));
jest.mock("@/utils/DistanceCheck", () => ({ ensureUserIsNearIssue: jest.fn() }));
jest.mock("@/api/IssueDetail", () => ({ getIssuesByLocation: jest.fn() }));

// The issues the Map tab has loaded into the shared list (empty = Map not opened yet).
let mockMapIssues: IssueMarker[] = [];
jest.mock("@/utils/IssuesContext", () => ({
  useIssues: () => ({ issues: mockMapIssues, setIssues: jest.fn(), thumbnailCache: {} }),
}));

// Keep the real distance maths; only the device location is faked.
jest.mock("@/utils/LocationService", () => ({
  ...jest.requireActual("@/utils/LocationService"),
  getBestKnownLocation: jest.fn(),
  getFastLocationWithProgressiveWatch: jest.fn(),
}));

// ── Helpers ──────────────────────────────────────────────────
const USER = { latitude: 12.9716, longitude: 77.5946, accuracy: 15, timestamp: 0 };
const metresNorth = (m: number) => USER.latitude + m / 111_320;
// An old, more accurate fix the app still remembers from 500 m away (e.g. the user's home).
const OLD_SPOT = { latitude: metresNorth(500), longitude: USER.longitude, accuracy: 10, timestamp: 0 };

function makeIssue(id: number, metresAway: number, description: string): IssueMarker {
  return {
    id,
    type: "pothole",
    description,
    created_at: new Date().toISOString(),
    status: "OPEN",
    location: { lat: metresNorth(metresAway), lng: USER.longitude },
  };
}

const mockedGetIssuesByLocation = getIssuesByLocation as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockNav.focused = true;
  mockNav.effects.clear();
  mockMapIssues = [];
  (getBestKnownLocation as jest.Mock).mockReturnValue(OLD_SPOT);
  (getFastLocationWithProgressiveWatch as jest.Mock).mockResolvedValue({
    success: true,
    location: USER,
    source: "gps",
  });
});

// ── Tests ────────────────────────────────────────────────────
describe("NearbyIssuesCheck", () => {
  it("shows a nearby issue even when the Map tab has not loaded any issues", async () => {
    mockMapIssues = [];
    mockedGetIssuesByLocation.mockResolvedValue([
      makeIssue(1, 20, "Big pothole outside the bakery"),
    ]);

    render(<NearbyIssuesCheck />);

    expect(await screen.findByText("Big pothole outside the bakery")).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("asks the server for issues around the user's location", async () => {
    mockedGetIssuesByLocation.mockResolvedValue([]);

    render(<NearbyIssuesCheck />);

    await waitFor(() =>
      expect(mockedGetIssuesByLocation).toHaveBeenCalledWith(USER.latitude, USER.longitude)
    );
  });

  it("goes straight to the camera when the server finds nothing within the radius", async () => {
    mockedGetIssuesByLocation.mockResolvedValue([makeIssue(1, 500, "Far away issue")]);

    render(<NearbyIssuesCheck />);

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/CameraCapture"));
    expect(screen.queryByText("Far away issue")).toBeNull();
  });

  it("falls back to the Map's issues when the server request fails", async () => {
    mockMapIssues = [makeIssue(2, 30, "Overflowing bin on the corner")];
    mockedGetIssuesByLocation.mockRejectedValue(new Error("Network request failed"));

    render(<NearbyIssuesCheck />);

    expect(await screen.findByText("Overflowing bin on the corner")).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("looks around where the user is now, not an old remembered location", async () => {
    // The pothole is 20 m from the user, 520 m from the old remembered spot.
    mockedGetIssuesByLocation.mockResolvedValue([makeIssue(4, 20, "Open manhole near the bus stop")]);

    render(<NearbyIssuesCheck />);

    expect(await screen.findByText("Open manhole near the bus stop")).toBeTruthy();
    expect(mockedGetIssuesByLocation).toHaveBeenCalledWith(USER.latitude, USER.longitude);
    expect(getBestKnownLocation).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("checks again when the user comes back after a visit that found nothing nearby", async () => {
    // First visit: nothing nearby, so the screen jumps to the camera.
    mockedGetIssuesByLocation.mockResolvedValueOnce([]);
    render(<NearbyIssuesCheck />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/CameraCapture"));

    // Leave and come back. The Drawer keeps the same screen mounted; it used to stay on
    // "Checking for nearby issues…" forever here, because the check had already run once.
    mockedGetIssuesByLocation.mockResolvedValueOnce([
      makeIssue(3, 40, "Broken streetlight by the park"),
    ]);
    act(() => mockNav.blur());
    act(() => mockNav.focus());

    expect(await screen.findByText("Broken streetlight by the park")).toBeTruthy();
    expect(mockedGetIssuesByLocation).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Checking for nearby issues…")).toBeNull();
  });

  it("lets the user skip the check while it is still running", async () => {
    let answerLate: (issues: IssueMarker[]) => void = () => {};
    mockedGetIssuesByLocation.mockReturnValue(
      new Promise<IssueMarker[]>((resolve) => {
        answerLate = resolve;
      })
    );

    render(<NearbyIssuesCheck />);
    expect(screen.getByText("Checking for nearby issues…")).toBeTruthy();

    fireEvent.press(screen.getByText("Skip, report a new issue"));
    expect(mockPush).toHaveBeenCalledWith("/CameraCapture");

    // The skip is counted in Crashlytics, with how long the user waited.
    expect(log).toHaveBeenCalledWith(
      expect.anything(),
      expect.stringMatching(/^NearbyIssuesCheck skipped by the user after \d+ ms$/)
    );
    expect(recordError).toHaveBeenCalledWith(
      expect.anything(),
      new Error("NearbyIssuesCheck skipped")
    );

    // Opening the camera takes focus away from this screen. When the server answers
    // "nothing nearby" afterwards, the old check must not open the camera a second time.
    act(() => mockNav.blur());
    await act(async () => answerLate([]));
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  describe("when the check takes too long", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("stops the spinner after 20 s, still lets the user report, and ignores a late answer", async () => {
      let answerLate: (issues: IssueMarker[]) => void = () => {};
      mockedGetIssuesByLocation.mockReturnValue(
        new Promise<IssueMarker[]>((resolve) => {
          answerLate = resolve;
        })
      );

      render(<NearbyIssuesCheck />);
      expect(screen.getByText("Checking for nearby issues…")).toBeTruthy();

      act(() => jest.advanceTimersByTime(19_999));
      expect(screen.getByText("Checking for nearby issues…")).toBeTruthy();

      act(() => jest.advanceTimersByTime(1));
      expect(screen.getByText("Checking for nearby issues is taking too long.")).toBeTruthy();
      expect(screen.getByText("Continue to Report New Issue")).toBeTruthy();

      // The server finally answers "nothing nearby": the user must stay on the error screen,
      // not be jumped to the camera behind their back.
      await act(async () => answerLate([]));
      expect(mockReplace).not.toHaveBeenCalled();
      expect(screen.getByText("Continue to Report New Issue")).toBeTruthy();
    });
  });
});
