/**
 * Events soonest first, without changing the list passed in. The API returned events in no
 * particular order, so later events showed above sooner ones (SMA-233). Events whose start
 * time can't be read go last; id breaks ties so the order is stable.
 */
export function sortBySoonest<T extends { id: number; start_time: string }>(events: T[]): T[] {
  const startOf = (e: T) => {
    const t = new Date(e.start_time).getTime();
    return Number.isNaN(t) ? Number.POSITIVE_INFINITY : t;
  };
  return [...events].sort((a, b) => startOf(a) - startOf(b) || a.id - b.id);
}
