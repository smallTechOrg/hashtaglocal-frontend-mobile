import { Bulletin, fetchBulletin, fetchBulletinForLocality } from "@/api/bulletin";
import { BulletinOpenRequest } from "./pendingBulletin";
import { checkPhysicalLocality } from "./useFollowPhysicalLocality";

const normalize = (hashtag?: string | null) => hashtag?.replace(/^#/, "").toLowerCase();

/**
 * The bulletin to open for a tapped bulletin push, and the hashtag to show it on. That is the
 * push's own bulletin, unless the user is now in another locality which has one: then that one, so
 * an old push tapped after travelling doesn't open the city they left.
 */
export async function bulletinForPush(
  request: BulletinOpenRequest,
  shownHashtag: string,
): Promise<{ bulletin: Bulletin | null; hashtag?: string }> {
  const target = normalize(request.hashtag);
  const [pushed, here] = await Promise.all([
    request.localityId
      ? fetchBulletinForLocality(request.localityId)
      : fetchBulletin(target ?? shownHashtag),
    checkPhysicalLocality(),
  ]);
  // Pushes from today's backend carry no hashtag: take the city from the bulletin itself.
  const pushedTag = target ?? normalize(pushed?.hashtag);

  if (here && pushedTag && here.hashtag !== pushedTag) {
    const local = await fetchBulletin(here.hashtag).catch(() => null);
    if (local) return { bulletin: local, hashtag: here.hashtag };
  }
  return { bulletin: pushed, hashtag: pushedTag };
}
