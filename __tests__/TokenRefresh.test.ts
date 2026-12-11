import { RefreshRejectedError, refreshAuthToken } from "@/api/auth";
import { getValidAccessToken } from "@/utils/apiClient";
import { authEvents } from "@/utils/authEvents";
import { clearTokens, saveTokens } from "@/utils/tokenStorage";

// Only the refresh decision is under test: an expired access token, a live refresh token.
jest.mock("@/api/auth", () => {
  const actual = jest.requireActual("@/api/auth");
  return { ...actual, refreshAuthToken: jest.fn() };
});
jest.mock("@/utils/tokenStorage", () => ({
  getAccessToken: jest.fn(async () => "old-access"),
  getRefreshToken: jest.fn(async () => "refresh"),
  isAccessTokenExpired: jest.fn(async () => true),
  isRefreshTokenExpired: jest.fn(async () => false),
  saveTokens: jest.fn(),
  clearTokens: jest.fn(),
}));
jest.mock("@/utils/fcmCache", () => ({ clearCachedFCMToken: jest.fn() }));
jest.mock("@/utils/deviceId", () => ({ getDeviceId: jest.fn(async () => "device") }));
jest.mock("@/utils/authEvents", () => ({ authEvents: { emitSessionExpired: jest.fn() } }));

const refresh = refreshAuthToken as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe("refreshing an expired access token", () => {
  it("returns the new token", async () => {
    refresh.mockResolvedValue({
      data: {
        access_token: { value: "new-access", expiry: 2 },
        refresh_token: { value: "new-refresh", expiry: 3 },
      },
    });

    await expect(getValidAccessToken()).resolves.toBe("new-access");
    expect(saveTokens).toHaveBeenCalledWith("new-access", 2, "new-refresh", 3);
    expect(authEvents.emitSessionExpired).not.toHaveBeenCalled();
  });

  it("logs out when the server refuses the refresh token", async () => {
    refresh.mockRejectedValue(new RefreshRejectedError("Invalid refresh token", 401));

    await expect(getValidAccessToken()).resolves.toBeNull();
    expect(clearTokens).toHaveBeenCalled();
    expect(authEvents.emitSessionExpired).toHaveBeenCalled();
  });

  // The app back from the background with the radio still waking up: the user must stay logged in.
  it("keeps the session when the refresh can't reach the server", async () => {
    refresh.mockRejectedValue(new TypeError("Network request failed"));

    await expect(getValidAccessToken()).rejects.toThrow("Network request failed");
    expect(clearTokens).not.toHaveBeenCalled();
    expect(authEvents.emitSessionExpired).not.toHaveBeenCalled();
  });

  it("keeps the session on a server error", async () => {
    refresh.mockRejectedValue(new Error("Token refresh failed (503)"));

    await expect(getValidAccessToken()).rejects.toThrow("503");
    expect(clearTokens).not.toHaveBeenCalled();
    expect(authEvents.emitSessionExpired).not.toHaveBeenCalled();
  });
});
