import { getAppVersion } from "@/utils/appVersion";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

export interface AuthTokens {
  access_token: {
    value: string;
    expiry: number;
  };
  refresh_token: {
    value: string;
    expiry: number;
  };
}

export interface RefreshTokenResponse {
  data: AuthTokens;
}

export interface GoogleAuthResponse {
  data: AuthTokens & {
    is_new_user: boolean;
  };
}

export interface AuthError {
  error: {
    errors: {
      type: string;
      message: string;
    }[];
    message: string;
  };
}

const TIME_OUT = 30000; // 30 seconds

// Function to refresh auth tokens using refresh token
/**
 * The server refused the refresh token (a 4xx from /auth/refresh): the session is over. Any other
 * failure (offline, timeout, a 5xx) is transient and says nothing about the session.
 */
export class RefreshRejectedError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "RefreshRejectedError";
  }
}

export async function refreshAuthToken(
  refreshToken: string,
  notificationToken?: string,
  deviceId?: string
): Promise<RefreshTokenResponse> {
  const url = `${API_BASE_URL}/auth/refresh`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIME_OUT);

  const body: Record<string, string> = { refresh_token: refreshToken };
  if (notificationToken) body.notification_token = notificationToken;
  if (deviceId) body.device_id = deviceId;
  const appVersion = getAppVersion();
  if (appVersion) body.app_version = appVersion;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: controller.signal,
  });

  clearTimeout(timeoutId);

  if (!response.ok) {
    const errorData: AuthError | null = await response.json().catch(() => null);
    console.log("Error data:", errorData);
    const message = errorData?.error?.message ?? `Token refresh failed (${response.status})`;
    if (response.status >= 400 && response.status < 500) {
      throw new RefreshRejectedError(message, response.status);
    }
    throw new Error(message);
  }

  return response.json();
}

// Start Google OAuth flow
export async function googleAuth(): Promise<GoogleAuthResponse> {
  const url = `${API_BASE_URL}/auth/google`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIME_OUT);

  const response = await fetch(url, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
    signal: controller.signal,
  });

  clearTimeout(timeoutId);

  if (!response.ok) {
    const errorData: AuthError = await response.json();
    throw new Error(errorData.error.message);
  }

  return response.json();
}
