import { NewsStory } from "@/api/news";
import NewsCard from "@/components/NewsCard";
import { formatDateRange, formatPlainDate } from "@/utils/PlainDate";
import { NewsProvider, useNews } from "@/utils/NewsContext";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import { AppState, AppStateStatus, Text } from "react-native";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("@expo/vector-icons", () => ({ MaterialIcons: () => null }));

const mockFetchNews = jest.fn();
jest.mock("@/api/news", () => ({ fetchNews: (tag?: string) => mockFetchNews(tag) }));

let mockHashtag = { hashtag: "bengaluru", isRoot: false };
jest.mock("@/utils/HashtagContext", () => ({ useHashtag: () => mockHashtag }));

const story: NewsStory = {
  id: 1,
  headline: "Hebbal loop closed until 10 January",
  summary: "Use the service road to reach the airport.",
  category: "TRAFFIC",
  place: "Hebbal flyover",
  starts_on: "2020-01-03",
  ends_on: "2020-01-10",
  published_on: "2020-01-02",
  hashtags: ["#bengaluru", "#india"],
  sources: [{ name: "The City Paper", url: "https://example.com/hebbal" }],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockHashtag = { hashtag: "bengaluru", isRoot: false };
});

describe("NewsCard", () => {
  it("shows what, when, where and the source, and opens the source", () => {
    render(<NewsCard story={story} />);
    for (const text of ["Traffic", "3\u201310 Jan 2020", story.headline, story.summary, "Hebbal flyover"]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.getByText(/The City Paper, 2 Jan 2020/)).toBeTruthy();
    fireEvent.press(screen.getByText(story.headline));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith("https://example.com/hebbal");
  });

  it("never opens an address that is not a web page", () => {
    render(<NewsCard story={{ ...story, sources: [{ name: "Bad", url: "javascript:alert(1)" }] }} />);
    fireEvent.press(screen.getByText(story.headline));
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
    expect(screen.queryByText("Read more")).toBeNull();
  });

  it("shows a category it does not know as Other", () => {
    render(<NewsCard story={{ ...story, category: "SOMETHING_NEW" }} />);
    expect(screen.getByText("Other")).toBeTruthy();
  });
});

describe("NewsProvider", () => {
  const Probe = () => {
    const { news, loading, failed } = useNews();
    const empty = failed ? "failed" : "none";
    return <Text>{loading ? "loading" : news.map((n) => n.headline).join("|") || empty}</Text>;
  };
  const tree = () => (
    <NewsProvider>
      <Probe />
    </NewsProvider>
  );

  it("asks for the selected hashtag, and for every place on #india", async () => {
    mockFetchNews.mockResolvedValue([story]);
    const { rerender } = render(tree());
    await waitFor(() => expect(screen.getByText(story.headline)).toBeTruthy());
    expect(mockFetchNews).toHaveBeenLastCalledWith("bengaluru");
    mockHashtag = { hashtag: "india", isRoot: true };
    rerender(tree());
    await waitFor(() => expect(mockFetchNews).toHaveBeenLastCalledWith(undefined));
  });

  it("drops a slow answer for a hashtag the user has left", async () => {
    let answerOld: (s: NewsStory[]) => void = () => {};
    mockFetchNews.mockImplementationOnce(() => new Promise((resolve) => (answerOld = resolve)));
    const { rerender } = render(tree());
    mockFetchNews.mockResolvedValueOnce([{ ...story, headline: "Mysuru story" }]);
    mockHashtag = { hashtag: "mysuru", isRoot: false };
    rerender(tree());
    await waitFor(() => expect(screen.getByText("Mysuru story")).toBeTruthy());
    await act(async () => answerOld([story]));
    expect(screen.getByText("Mysuru story")).toBeTruthy();
  });

  it("says when the news did not load, and tries again by itself", async () => {
    jest.useFakeTimers();
    try {
      mockFetchNews.mockRejectedValueOnce(new Error("offline")).mockResolvedValue([story]);
      render(tree());
      await act(async () => {});
      expect(screen.getByText("failed")).toBeTruthy();
      await act(async () => jest.advanceTimersByTime(30_000));
      expect(screen.getByText(story.headline)).toBeTruthy();
      await act(async () => jest.advanceTimersByTime(120_000));
      expect(mockFetchNews).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it("waits longer after each failure", async () => {
    jest.useFakeTimers();
    try {
      mockFetchNews.mockRejectedValue(new Error("offline"));
      render(tree());
      await act(async () => {});
      for (const [wait, calls] of [[30_000, 2], [30_000, 2], [30_000, 3], [119_000, 3], [1_000, 4]]) {
        await act(async () => jest.advanceTimersByTime(wait));
        expect(mockFetchNews).toHaveBeenCalledTimes(calls);
      }
    } finally {
      jest.useRealTimers();
    }
  });

  describe("when the app comes back", () => {
    let change: (state: AppStateStatus) => void;
    let now: jest.SpyInstance;

    beforeEach(() => {
      now = jest.spyOn(Date, "now").mockReturnValue(0);
      jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
        change = listener;
        return { remove: jest.fn() };
      });
    });
    afterEach(() => jest.restoreAllMocks());

    const away = async (ms: number) => {
      await act(async () => change("background"));
      now.mockReturnValue(Date.now() + ms);
      await act(async () => change("active"));
    };

    it("loads the news again after a minute away, without a spinner", async () => {
      mockFetchNews.mockResolvedValueOnce([story]);
      render(tree());
      await act(async () => {});
      await away(59_000);
      expect(mockFetchNews).toHaveBeenCalledTimes(1);
      let answer: (s: NewsStory[]) => void = () => {};
      mockFetchNews.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
      await away(60_000);
      expect(screen.getByText(story.headline)).toBeTruthy();
      await act(async () => answer([{ ...story, headline: "Loop open again" }]));
      expect(screen.getByText("Loop open again")).toBeTruthy();
    });

    it("keeps the stories when that fails", async () => {
      mockFetchNews.mockResolvedValueOnce([story]).mockRejectedValue(new Error("offline"));
      render(tree());
      await act(async () => {});
      await away(60_000);
      expect(screen.getByText(story.headline)).toBeTruthy();
    });
  });
});

describe("plain dates", () => {
  const today = "2026-12-29";

  it.each([
    ["2026-12-29", "2026-12-29", "Today"],
    ["2026-12-31", "2027-01-01", "31 Dec \u2013 1 Jan"],
    ["2027-01-04", "2027-01-08", "4\u20138 Jan"],
    ["2026-12-01", "2027-03-21", "Until 21 Mar"],
    ["2027-01-05", null, "From 5 Jan"],
    ["2026-12-05", null, "Since 5 Dec"],
    [null, "2026-12-29", "Until today"],
    [null, null, ""],
  ])("%s to %s reads %s", (from, to, text) => {
    expect(formatDateRange(from, to, today)).toBe(text);
  });

  it("adds the year only when it is a year or more away", () => {
    expect(formatPlainDate("2027-06-05", today)).toBe("5 Jun");
    expect(formatPlainDate("2028-06-05", today)).toBe("5 Jun 2028");
  });
});
