/** A media item as the issue API sends it; only the fields used for ordering and display. */
export interface DatedMedia {
  url?: string;
  url_thumbnail?: string;
  /** Zone-less UTC from the backend; missing on very old rows. */
  created_at?: string;
}

function timeOf(media: DatedMedia): number {
  if (!media.created_at) return Number.NEGATIVE_INFINITY;
  const hasZone = /[zZ]|[+-]\d{2}:?\d{2}$/.test(media.created_at);
  const t = new Date(hasZone ? media.created_at : `${media.created_at}Z`).getTime();
  return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t;
}

/**
 * An issue's media, newest first (SMA-75), so cards and the detail page show the latest photo.
 * Items without a date go last; equal times keep the API's order.
 */
export function newestFirst<T extends DatedMedia>(media?: T[] | null): T[] {
  if (!media) return [];
  return media
    .map((item, index) => ({ item, index, time: timeOf(item) }))
    .sort((a, b) => (b.time === a.time ? a.index - b.index : b.time - a.time))
    .map(({ item }) => item);
}

/** The newest media item with something to show, for a card thumbnail. */
export function latestMedia<T extends DatedMedia>(media?: T[] | null): T | undefined {
  return newestFirst(media).find((m) => m.url_thumbnail || m.url);
}
