import { RefreshRejectedError, refreshAuthToken } from "@/api/auth";

// Which answers from /auth/refresh end the session (the backend answers an unusable refresh token
// with 401) and which only mean "try again later".
jest.mock("@/utils/appVersion", () => ({ getAppVersion: () => "1.0.0" }));

function answer(status: number, body: unknown = { error: { message: `status ${status}` } }) {
  globalThis.fetch = jest.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

describe("a failed token refresh", () => {
  it.each([400, 401, 403])("ends the session on %i", async (status) => {
    answer(status);
    await expect(refreshAuthToken("refresh")).rejects.toBeInstanceOf(RefreshRejectedError);
  });

  it.each([408, 429, 500, 502, 503, 504])("is only transient on %i", async (status) => {
    answer(status);
    const error = await refreshAuthToken("refresh").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(RefreshRejectedError);
  });

  it("is only transient when the server can't be reached", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError("Network request failed");
    }) as unknown as typeof fetch;
    const error = await refreshAuthToken("refresh").catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(RefreshRejectedError);
  });

  it("keeps the server's reason, and copes with a body that isn't JSON", async () => {
    answer(401, { error: { message: "Session is inactive" } });
    await expect(refreshAuthToken("refresh")).rejects.toThrow("Session is inactive");

    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 401,
      json: async () => {
        throw new SyntaxError("Unexpected token <");
      },
    })) as unknown as typeof fetch;
    await expect(refreshAuthToken("refresh")).rejects.toThrow("Token refresh failed (401)");
  });
});
