/**
 * A bulletin a push tap asked to open (SMA-113). The tap handler stores it here and the chat
 * screen opens it, on mount or right away if it is already mounted. Going through a store, not
 * route params, means a cold start can't lose it: even if the navigation races the redirect to
 * the tabs, the chat (the first tab) still finds the request when it mounts.
 */
export interface BulletinOpenRequest {
  /** The push's locality hashtag, without '#' (older pushes don't carry it). */
  hashtag?: string;
  localityId?: string;
  bulletinId?: string;
}

let pending: BulletinOpenRequest | null = null;
const listeners = new Set<() => void>();

export function requestBulletinOpen(request: BulletinOpenRequest): void {
  pending = request;
  listeners.forEach((listener) => listener());
}

/** Returns the pending request once, then clears it. */
export function takeBulletinOpenRequest(): BulletinOpenRequest | null {
  const request = pending;
  pending = null;
  return request;
}

export function subscribeBulletinOpenRequest(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
