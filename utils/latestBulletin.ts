import { Bulletin, fetchBulletinForLocality } from "@/api/bulletin";
import { fetchFeedPost } from "@/api/Feed";
import { FeedPost } from "@/models/Feed";

/**
 * The bulletin of a chat post as the server has it now, with the viewer's quiz attempt. The copy
 * in the feed is as old as the last load, so the quiz may have been answered since (SMA-240).
 * Returns null when it can't be loaded.
 */
export async function loadLatestBulletin(post: FeedPost): Promise<Bulletin | null> {
  const shown = post.bulletin;
  if (!shown) return null;
  try {
    // A bulletin opened from a push has no feed post (negative id): ask by its locality.
    const latest =
      post.id > 0
        ? (await fetchFeedPost(post.id))?.bulletin
        : await fetchBulletinForLocality(String(shown.locality_id));
    return latest?.id === shown.id ? latest : null;
  } catch (e) {
    console.warn("[Chat] Couldn't refresh the bulletin:", e);
    return null;
  }
}
