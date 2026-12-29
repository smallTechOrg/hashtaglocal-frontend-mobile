import { fetchBulletin, fetchBulletinForLocality } from "@/api/bulletin";
import { createFeedPost } from "@/api/Feed";
import BulletinOverlay from "@/components/bulletin/BulletinOverlay";
import { isQuizActive } from "@/components/bulletin/BulletinQuizSection";
import ChatBulletinCard from "@/components/chat/ChatBulletinCard";
import ChatIssueRefCard from "@/components/chat/ChatIssueRefCard";
import ChatLinkCard from "@/components/chat/ChatLinkCard";
import ChatMediaCard from "@/components/chat/ChatMediaCard";
import CustomText from "@/components/CustomText";
import { CreateFeedPostRequest, FeedPost } from "@/models/Feed";
import { useHashtag } from "@/utils/HashtagContext";
import { timeAgo } from "@/utils/FormatDate";
import {
  getBestKnownLocation,
  getFastLocationWithProgressiveWatch,
} from "@/utils/LocationService";
import { loadLatestBulletin } from "@/utils/latestBulletin";
import { useFeed } from "@/utils/useFeed";
import { useQuizAttempts } from "@/utils/useQuizAttempts";
import {
  BulletinOpenRequest,
  subscribeBulletinOpenRequest,
  takeBulletinOpenRequest,
} from "@/utils/pendingBulletin";
import { trackBulletinOpened } from "@/utils/analytics";
import { onNotificationNavigate } from "@/utils/notificationService";
import { useUser } from "@/utils/UserContext";
import { MaterialIcons } from "@expo/vector-icons";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useHeaderHeight } from "@react-navigation/elements";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const ACCENT = "#256d1b";

export default function ChatScreen() {
  const { user } = useUser();
  const loggedIn = Boolean(user);
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();

  // The selected hashtag is global (header dropdown) — shared across all tabs.
  const { hashtag, isRoot, setHashtag } = useHashtag();

  const { posts, loading, loadingMore, error, hasMore, loadMore, reload } = useFeed(hashtag, {
    aggregate: isRoot,
  });

  // A chat push tap sends a new `refresh` (and the post's hashtag): switch to that hashtag,
  // or reload if already on it, so the new message shows. Each refresh is handled once.
  const { hashtag: hashtagParam, refresh } = useLocalSearchParams<{
    hashtag?: string;
    refresh?: string;
  }>();
  const handledRefresh = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!refresh || handledRefresh.current === refresh) return;
    handledRefresh.current = refresh;
    const target = hashtagParam?.replace(/^#/, "").toLowerCase();
    if (target && target !== hashtag) {
      setHashtag(target);
    } else {
      reload();
    }
    router.setParams({ hashtag: undefined, refresh: undefined });
  }, [refresh, hashtagParam, hashtag, setHashtag, reload]);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [bulletinPost, setBulletinPost] = useState<FeedPost | null>(null);
  // Counts bulletin pushes being opened: only the newest one's fetch may open the overlay.
  const bulletinPushSeq = useRef(0);
  // A tapped push for anything but a bulletin goes elsewhere (an issue, the map, another city's
  // chat): close the overlay first, or that screen opens under it, and drop a bulletin still
  // loading, or it pops up over that screen. A bulletin push replaces the overlay.
  useEffect(
    () =>
      onNotificationNavigate((data) => {
        if (data.type === "BULLETIN") return;
        bulletinPushSeq.current += 1;
        setBulletinPost(null);
      }),
    [],
  );
  // Attempts learned since the feed loaded, so the card and the overlay don't offer a quiz twice.
  const { attempts, answered, remember, markAnswered } = useQuizAttempts(user?.username);
  // The quiz whose attempt is being looked up: it isn't offered until we know.
  const [checkingQuizId, setCheckingQuizId] = useState<number | null>(null);
  // Counts lookups: only the newest one may finish, so a double tap or a close drops older ones.
  const checkSeq = useRef(0);

  function closeBulletin() {
    checkSeq.current += 1;
    setCheckingQuizId(null);
    setBulletinPost(null);
  }

  // The feed holds the previous account's attempts: load it again for the new one.
  const feedUser = useRef(user?.username);
  useEffect(() => {
    if (feedUser.current === user?.username) return;
    feedUser.current = user?.username;
    checkSeq.current += 1;
    setCheckingQuizId(null);
    setBulletinPost(null);
    reload();
  }, [user?.username, reload]);

  function withAttempt(post: FeedPost): FeedPost {
    const quiz = post.bulletin?.quiz;
    const known = quiz ? attempts.get(quiz.id) : undefined;
    if (!post.bulletin || !quiz || !known) return post;
    return { ...post, bulletin: { ...post.bulletin, quiz: { ...quiz, attempt: known } } };
  }

  async function openBulletin(post: FeedPost) {
    const seq = ++checkSeq.current;
    if (post.bulletin_id != null) trackBulletinOpened(post.bulletin_id);
    const shown = withAttempt(post);
    const quiz = shown.bulletin?.quiz;
    setBulletinPost(shown);
    setCheckingQuizId(null);
    if (!quiz) return;
    if (quiz.attempt) {
      remember(quiz.id, quiz.attempt);
      return;
    }
    // A push's bulletin was fetched a moment ago; a feed card may be hours old.
    // Not while its timer is running: the lookup would hide the question and eat into the time.
    if (!loggedIn || post.id <= 0 || isQuizActive(quiz.id)) return;
    setCheckingQuizId(quiz.id);
    const latest = await loadLatestBulletin(post);
    if (seq !== checkSeq.current) return; // a newer open, a close or an account switch replaced it
    setCheckingQuizId(null);
    if (!latest?.quiz?.attempt) return;
    remember(latest.quiz.id, latest.quiz.attempt);
    // Only if this bulletin is still the one open.
    setBulletinPost((open) => (open?.id === post.id ? { ...post, bulletin: latest } : open));
  }

  // A bulletin push tap (SMA-113): switch to the push's locality and open its bulletin + quiz.
  // The bulletin is fetched by locality, so it opens even when its post isn't on the first page.
  const hashtagRef = useRef(hashtag);
  hashtagRef.current = hashtag;
  const openBulletinRef = useRef(openBulletin);
  openBulletinRef.current = openBulletin;
  useEffect(() => {
    let mounted = true;
    async function openFromPush(request: BulletinOpenRequest) {
      // Two pushes tapped in quick succession: the later one wins, whichever fetch ends first.
      const seq = ++bulletinPushSeq.current;
      const isCurrent = () => mounted && seq === bulletinPushSeq.current;
      const target = request.hashtag?.replace(/^#/, "").toLowerCase();
      if (target && target !== hashtagRef.current) setHashtag(target);
      try {
        const bulletin = request.localityId
          ? await fetchBulletinForLocality(request.localityId)
          : await fetchBulletin(target ?? hashtagRef.current);
        if (!isCurrent()) return;
        if (!bulletin) {
          Alert.alert("Bulletin not ready", "Today's bulletin for this area isn't out yet. Check again later.");
          return;
        }
        // Pushes from today's backend carry no hashtag: take the city from the bulletin itself.
        const bulletinTag = bulletin.hashtag?.replace(/^#/, "").toLowerCase();
        if (!target && bulletinTag && bulletinTag !== hashtagRef.current) setHashtag(bulletinTag);
        openBulletinRef.current({
          id: -bulletin.id,
          kind: "BULLETIN",
          status: "PUBLISHED",
          pinned: false,
          hashtag: bulletin.hashtag,
          bulletin_id: bulletin.id,
          bulletin,
        });
      } catch (e) {
        console.warn("[Chat] Couldn't open the bulletin from the push:", e);
        if (!isCurrent()) return;
        Alert.alert("Couldn't open the bulletin", "Check your connection and try again.");
      }
    }
    function handle() {
      const request = takeBulletinOpenRequest();
      if (request) openFromPush(request);
    }
    handle(); // a tap that came in before this screen mounted (cold start)
    const unsubscribe = subscribeBulletinOpenRequest(handle);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [setHashtag]);

  const data = useMemo(() => posts, [posts]);

  const submit = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    if (!loggedIn) {
      router.push("/login");
      return;
    }
    setPostError(null);
    setSending(true);
    try {
      let loc = getBestKnownLocation();
      if (!loc) {
        const res = await getFastLocationWithProgressiveWatch({ instantLoad: true });
        if (res.success) loc = res.location;
      }
      if (!loc) {
        setPostError("Location needed to post. Enable location and try again.");
        return;
      }
      const body: CreateFeedPostRequest = {
        kind: "TEXT",
        text: trimmed,
        lat: loc.latitude,
        lng: loc.longitude,
      };
      await createFeedPost(body);
      setText("");
      reload();
    } catch (e) {
      setPostError(e instanceof Error ? e.message : "Couldn't send. Try again.");
    } finally {
      setSending(false);
    }
  }, [text, sending, loggedIn, reload]);

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={headerHeight}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={ACCENT} />
            <CustomText style={styles.muted}>Loading chat…</CustomText>
          </View>
        ) : error ? (
          <View style={styles.center}>
            <CustomText style={styles.muted}>Couldn&apos;t load chat. {error}</CustomText>
            <TouchableOpacity onPress={reload} style={styles.retryBtn}>
              <CustomText style={styles.retryText}>Retry</CustomText>
            </TouchableOpacity>
          </View>
        ) : data.length === 0 ? (
          <View style={styles.center}>
            <CustomText style={styles.muted}>No messages yet. Say something.</CustomText>
          </View>
        ) : (
          <FlatList
            inverted
            data={data}
            keyExtractor={(p) => String(p.id)}
            renderItem={({ item }) => {
              const quiz = item.kind === "BULLETIN" ? item.bulletin?.quiz : null;
              const attempt = quiz ? (attempts.get(quiz.id) ?? quiz.attempt) : null;
              return (
                <ChatRow
                  post={item}
                  showTag={isRoot}
                  onOpenBulletin={openBulletin}
                  quizAttempted={attempt != null || (quiz != null && answered.has(quiz.id))}
                  quizCorrect={attempt?.is_correct ?? null}
                  quizTimedOut={attempt != null && attempt.selected_option_index === null}
                />
              );
            }}
            contentContainerStyle={styles.listContent}
            onEndReached={hasMore ? loadMore : undefined}
            onEndReachedThreshold={0.4}
            ListFooterComponent={
              loadingMore ? (
                <View style={styles.loadingMore}>
                  <ActivityIndicator size="small" color={ACCENT} />
                </View>
              ) : null
            }
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          />
        )}

        {/* Compose bar — hugs the keyboard / tab bar, no dead gap. */}
        <View style={styles.composeWrap}>
          {postError && <CustomText style={styles.postError}>{postError}</CustomText>}
          <View style={styles.composeRow}>
            <TextInput
              style={styles.input}
              placeholder={loggedIn ? `Message #${hashtag}…` : "Sign in to chat"}
              placeholderTextColor="#9aa3b0"
              value={text}
              onChangeText={setText}
              editable={!sending}
              multiline
              onFocus={() => {
                if (!loggedIn) router.push("/login");
              }}
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
              onPress={submit}
              disabled={!text.trim() || sending}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <MaterialIcons name="send" size={18} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {bulletinPost && (
        <BulletinOverlay
          post={bulletinPost}
          onClose={closeBulletin}
          headerHeight={headerHeight}
          tabBarHeight={tabBarHeight}
          onAttempted={remember}
          onAlreadyAnswered={markAnswered}
          checkingAttempt={
            checkingQuizId != null && checkingQuizId === bulletinPost.bulletin?.quiz?.id
          }
          loadPreviousAttempt={async () =>
            (await loadLatestBulletin(bulletinPost))?.quiz?.attempt ?? null
          }
        />
      )}
    </View>
  );
}

/** One message row. Greyed with an "under review" badge when it's the viewer's own not-yet-
 * published post (the API only returns such posts to their author). */
function ChatRow({
  post,
  showTag,
  onOpenBulletin,
  quizAttempted,
  quizCorrect,
  quizTimedOut,
}: {
  post: FeedPost;
  showTag?: boolean;
  onOpenBulletin?: (post: FeedPost) => void;
  quizAttempted?: boolean;
  quizCorrect?: boolean | null;
  quizTimedOut?: boolean;
}) {
  const isSystem = !post.author;
  const name = isSystem ? "#local" : post.author?.username ?? "member";
  const tag = post.hashtag?.replace(/^#/, "");
  const underReview = post.status !== "PUBLISHED";

  return (
    <View style={[styles.msg, underReview && styles.msgUnderReview]}>
      <View style={styles.msgHeader}>
        <CustomText style={[styles.author, isSystem && styles.authorSystem]} numberOfLines={1}>
          {name}
        </CustomText>
        {showTag && tag ? <CustomText style={styles.msgTag}>#{tag}</CustomText> : null}
        <CustomText style={styles.msgTime}>{timeAgo(post.created_at)}</CustomText>
        {underReview && <CustomText style={styles.reviewBadge}>under review</CustomText>}
      </View>
      <ChatBody post={post} onOpenBulletin={onOpenBulletin} quizAttempted={quizAttempted} quizCorrect={quizCorrect} quizTimedOut={quizTimedOut} />
    </View>
  );
}

/** Body by kind — rich cards for ISSUE_REF / LINK / MEDIA, summary line for EVENT_REF, text else. */
function ChatBody({
  post,
  onOpenBulletin,
  quizAttempted,
  quizCorrect,
  quizTimedOut,
}: {
  post: FeedPost;
  onOpenBulletin?: (post: FeedPost) => void;
  quizAttempted?: boolean;
  quizCorrect?: boolean | null;
  quizTimedOut?: boolean;
}) {
  switch (post.kind) {
    case "ISSUE_REF":
      return <ChatIssueRefCard issueId={post.issue_id} fallbackText={post.text} />;
    case "LINK":
      return <ChatLinkCard post={post} />;
    case "MEDIA":
      return <ChatMediaCard post={post} />;
    case "BULLETIN":
      return <ChatBulletinCard post={post} onOpen={onOpenBulletin ?? (() => {})} quizAttempted={quizAttempted} quizCorrect={quizCorrect} quizTimedOut={quizTimedOut} />;
    case "EVENT_REF":
      return (
        <View style={styles.eventRef}>
          <MaterialIcons name="event" size={15} color={ACCENT} />
          <CustomText style={styles.eventRefText}>{post.text ?? "Upcoming event"}</CustomText>
        </View>
      );
    default:
      return <CustomText style={styles.bodyText}>{post.text}</CustomText>;
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#ffffff" },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 },
  muted: { color: "#5b6573", textAlign: "center" },
  retryBtn: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: ACCENT,
  },
  retryText: { color: "#fff" },
  listContent: { paddingHorizontal: 12, paddingVertical: 8 },
  loadingMore: { paddingVertical: 12 },
  msg: { paddingVertical: 5 },
  msgUnderReview: { opacity: 0.55 },
  msgHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  author: { fontSize: 13, color: "#7c3aed", maxWidth: 140 },
  authorSystem: { color: "#0c8f5f" },
  msgTag: { fontSize: 11, color: "#0c8f5f" },
  msgTime: { fontSize: 11, color: "#9aa3b0" },
  reviewBadge: {
    fontSize: 9,
    color: "#b45309",
    backgroundColor: "rgba(245,158,11,0.16)",
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: "hidden",
  },
  bodyText: { fontSize: 14, color: "#0c1116", lineHeight: 20 },
  eventRef: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: "#f1f8f0",
    borderRadius: 10,
    alignSelf: "flex-start",
    marginTop: 2,
  },
  eventRefText: { fontSize: 13, color: "#0c1116" },
  composeWrap: {
    borderTopWidth: 1,
    borderTopColor: "#e7e9ee",
    backgroundColor: "#f6f7f9",
    paddingBottom: 8,
  },
  postError: { color: "#dc2626", fontSize: 12, paddingHorizontal: 12, paddingTop: 6 },
  composeRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 10,
    paddingTop: 8,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: 40,
    borderWidth: 1,
    borderColor: "#e7e9ee",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    fontFamily: "Nunito_400Regular",
    fontSize: 14,
    backgroundColor: "#fff",
    color: "#0c1116",
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ACCENT,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.45 },
});
