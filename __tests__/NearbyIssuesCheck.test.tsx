/**
 * NearbyIssuesCheck screen (SMA-221).
 *
 * The check must ask the server for issues around the user. It used to read only the issues the
 * Map tab had loaded, which are empty until the Map is opened (Chat is the first tab), so the
 * check skipped straight to the camera and duplicates got reported. These tests pin that down.
 */
import NearbyIssuesCheck from "@/app/NearbyIssuesCheck";
import { getIssuesByLocation } from "@/api/IssueDetail";
import { IssueMarker } from "@/utils/IssuesContext";
import { getBestKnownLocation } from "@/utils/LocationService";
import { render, screen, waitFor } from "@testing-library/react-native";

// ── Mocks ────────────────────────────────────────────────────
const mockReplace = jest.fn();
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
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
const USER = { latitude: 12.9716, longitude: 77.5946, accuracy: 10 };
const metresNorth = (m: number) => USER.latitude + m / 111_320;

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
  mockMapIssues = [];
  (getBestKnownLocation as jest.Mock).mockReturnValue(USER);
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
});
