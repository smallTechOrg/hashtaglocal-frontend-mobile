import { router } from "expo-router";

import { parseNotificationData } from "@/models/NotificationData";
import { navigateFromNotification, onNotificationNavigate } from "@/utils/notificationService";
import { takeBulletinOpenRequest } from "@/utils/pendingBulletin";

// notificationService pulls in native Firebase / Notifee modules; only the routing is under test.
jest.mock("@react-native-firebase/app", () => ({ getApp: jest.fn() }));
jest.mock("@react-native-firebase/messaging", () => ({
  AuthorizationStatus: { AUTHORIZED: 1, PROVISIONAL: 2 },
  getInitialNotification: jest.fn(),
  getMessaging: jest.fn(),
  getToken: jest.fn(),
  isDeviceRegisteredForRemoteMessages: jest.fn(),
  onMessage: jest.fn(),
  onNotificationOpenedApp: jest.fn(),
  onTokenRefresh: jest.fn(),
  registerDeviceForRemoteMessages: jest.fn(),
  requestPermission: jest.fn(),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));
jest.mock("@/utils/analytics", () => ({ trackNotificationOpened: jest.fn() }));
jest.mock("@/utils/apiClient", () => ({ apiPost: jest.fn(), apiRequest: jest.fn() }));
jest.mock("@/utils/fcmCache", () => ({
  clearCachedFCMToken: jest.fn(),
  getCachedFCMToken: jest.fn(),
  setCachedFCMToken: jest.fn(),
}));
jest.mock("@/utils/notificationBannerService", () => ({ showNotificationBanner: jest.fn() }));
jest.mock("@/utils/notificationTray", () => ({
  consumeNotifeeInitialNotification: jest.fn(),
  postToSystemTray: jest.fn(),
  setupNotifeeForegroundHandler: jest.fn(),
}));

const push = router.push as jest.Mock;
const navigate = router.navigate as jest.Mock;

// what the app does with a tapped push: parse the raw FCM data, then route it
const route = (raw: unknown) => navigateFromNotification(parseNotificationData(raw));

describe("routing a tapped push", () => {
  beforeEach(() => {
    push.mockClear();
    navigate.mockClear();
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("opens the push's locality bulletin in the chat, not the last-browsed city (SMA-113)", () => {
    // the payload the backend sends for the daily bulletin push
    route({
      type: "BULLETIN",
      bulletinId: "7",
      localityId: "3",
      hashtag: "koramangala",
      date: "2026-10-31",
      notificationLogId: "42",
    });

    expect(navigate).toHaveBeenCalledWith("/");
    expect(push).not.toHaveBeenCalled();
    // the chat takes the request from the store, so a cold start can't lose it
    expect(takeBulletinOpenRequest()).toEqual({
      hashtag: "koramangala",
      localityId: "3",
      bulletinId: "7",
    });
    expect(takeBulletinOpenRequest()).toBeNull();
  });

  it("still opens the bulletin from an older push without a hashtag", () => {
    route({ type: "BULLETIN", localityId: "3", date: "" });

    expect(navigate).toHaveBeenCalledWith("/");
    expect(takeBulletinOpenRequest()).toEqual({ localityId: "3" });
  });

  it("still routes the existing notification types", () => {
    route({ type: "CHAT" });
    expect(push).toHaveBeenLastCalledWith({
      pathname: "/",
      params: { refresh: expect.any(String) },
    });

    route({ type: "BROADCAST" });
    expect(push).toHaveBeenLastCalledWith("/(tabs)/map");

    route({ type: "ISSUE_DETAIL", issueId: "456" });
    expect(push).toHaveBeenLastCalledWith({ pathname: "/issueDetail", params: { id: "456" } });
  });

  it("opens the chat for the post's locality for a CHAT notification", () => {
    // the payload the backend sends for a chat post push
    route({
      type: "CHAT",
      feedPostId: "11",
      kind: "TEXT",
      localityId: "3",
      hashtag: "koramangala",
      notificationLogId: "42",
    });

    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith({
      pathname: "/",
      params: { hashtag: "koramangala", refresh: expect.any(String) },
    });
  });

  it("sends a new refresh value on every chat tap, so an open chat reloads", () => {
    const nowSpy = jest.spyOn(Date, "now");
    nowSpy.mockReturnValueOnce(1000).mockReturnValueOnce(2000);

    route({ type: "CHAT", hashtag: "koramangala" });
    route({ type: "CHAT", hashtag: "koramangala" });

    expect(push).toHaveBeenNthCalledWith(1, {
      pathname: "/",
      params: { hashtag: "koramangala", refresh: "1000" },
    });
    expect(push).toHaveBeenNthCalledWith(2, {
      pathname: "/",
      params: { hashtag: "koramangala", refresh: "2000" },
    });
    nowSpy.mockRestore();
  });

  it("opens the issue detail page for a locality issue push", () => {
    // the payload the backend sends for "New issue in …" / "Issue resolved in …"
    route({
      type: "ISSUE_DETAIL",
      issueId: "456",
      status: "RESOLVED",
      feedPostId: "12",
      localityId: "3",
      hashtag: "koramangala",
      notificationLogId: "43",
    });

    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith({ pathname: "/issueDetail", params: { id: "456" } });
  });

  it("does nothing for an ISSUE_DETAIL notification without an issueId", () => {
    route({ type: "ISSUE_DETAIL" });

    expect(push).not.toHaveBeenCalled();
  });

  it("does nothing for an unknown type or missing data", () => {
    route({ type: "SOMETHING_NEW" });
    // never sent by the backend, so not routed
    route({ type: "ISSUE_UPDATE", issueId: "456" });
    route({ type: "QUIZ" });
    route({});
    route(undefined);

    expect(push).not.toHaveBeenCalled();
  });
});

// The chat closes its bulletin overlay on a non-bulletin tap, so the push's screen isn't opened under it.
describe("subscribers to a tapped push", () => {
  it("hear about it before it navigates, until they unsubscribe", () => {
    const heard: string[] = [];
    const push = router.push as jest.Mock;
    push.mockClear();
    const unsubscribe = onNotificationNavigate((data) => {
      heard.push(data.type);
      expect(push).not.toHaveBeenCalled(); // not yet navigated
    });

    navigateFromNotification(parseNotificationData({ type: "BROADCAST" }));
    unsubscribe();
    navigateFromNotification(parseNotificationData({ type: "BROADCAST" }));

    expect(heard).toEqual(["BROADCAST"]);
    expect(push).toHaveBeenCalledTimes(2);
  });
});
