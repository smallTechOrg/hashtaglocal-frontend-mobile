import { apiRequest, getValidAccessToken } from "@/utils/apiClient";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

export type BannerKind = "UPDATE" | "INFO" | "WARNING" | "ALERT";

/** A message Ops shows at the top of the main tabs (written in Ops → Notification → In-app banners). */
export interface AppBanner {
  id: number;
  kind: BannerKind;
  title: string;
  message: string;
  button_label: string | null;
  /** Empty on an UPDATE banner = the app's store page. */
  button_url: string | null;
  /** False = no close button; it stays until Ops turns it off. */
  dismissible: boolean;
}

export type BannerEvent = "SEEN" | "DISMISSED" | "CLICKED";

/** Public calls; the token is attached when signed in, refreshed first (the server 401s an expired one). */
async function publicRequest(url: string, init: { method: string; body?: string }) {
  const token = await getValidAccessToken();
  return apiRequest(url, {
    ...init,
    skipAuth: true,
    timeout: 10_000,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

/** Banners to show now for this app version and platform, the one to show first first. */
export async function fetchActiveBanners(
  version: string | undefined,
  platform: string,
): Promise<AppBanner[]> {
  const params = new URLSearchParams({ platform });
  if (version) params.set("version", version);
  const response = await publicRequest(`${API_BASE_URL}/api/v1/banners/active?${params}`, {
    method: "GET",
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch banners: ${response.status}`);
  }
  const json = await response.json();
  return Array.isArray(json.data) ? json.data : [];
}

/** Tells Ops what the user did with a banner. Best effort: a failure is ignored. */
export async function sendBannerEvent(bannerId: number, event: BannerEvent): Promise<void> {
  try {
    await publicRequest(`${API_BASE_URL}/api/v1/banners/${bannerId}/event`, {
      method: "POST",
      body: JSON.stringify({ event }),
    });
  } catch {
    // not worth bothering the user about
  }
}
