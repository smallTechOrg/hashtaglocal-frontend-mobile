import { apiRequest, getValidAccessToken } from "@/utils/apiClient";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

export type BannerKind = "UPDATE" | "INFO" | "WARNING" | "ALERT";

/** A message Ops shows at the top of the main tabs (written in Ops → Notification → In-app banners). */
export interface AppBanner {
  id: number;
  kind: BannerKind;
  title: string;
  message: string;
  /** True = show an Update button; it always opens the store page. */
  show_update_button: boolean;
  /** Text of the Update button (empty = "Update now"). */
  button_label: string | null;
  /** False = no close button; it stays until Ops turns it off. */
  dismissible: boolean;
  /** When this showing started. Turning a banner off and on again gives it a new one. */
  starts_at?: string | null;
}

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

/**
 * The banner to show now for this app version and platform, or null. Ops keeps only one banner
 * active at a time.
 */
export async function fetchActiveBanner(
  version: string | undefined,
  platform: string,
): Promise<AppBanner | null> {
  const params = new URLSearchParams({ platform });
  if (version) params.set("version", version);
  const response = await publicRequest(`${API_BASE_URL}/api/v1/banners/active?${params}`, {
    method: "GET",
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch the banner: ${response.status}`);
  }
  const json = await response.json();
  return json.data && typeof json.data.id === "number" ? json.data : null;
}

