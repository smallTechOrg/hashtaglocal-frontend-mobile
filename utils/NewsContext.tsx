import { fetchNews, NewsStory } from "@/api/news";
import { useHashtag } from "@/utils/HashtagContext";
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

interface NewsContextType {
  /** The current stories for the selected hashtag, exactly as the backend sends them. */
  news: NewsStory[];
  loading: boolean;
  /** The last request failed and there is nothing to show. */
  failed: boolean;
  /** Loads again, with the loading state. */
  reload: () => void;
}

/** A quick look at another app is no reason to load again. */
const REFRESH_AFTER_MS = 60 * 1000;
/**
 * The tab is hidden without news, so after a failure nobody can ask for a new try. Each wait is
 * twice as long as the last, up to 16 minutes, so that the apps do not keep a backend down.
 */
const RETRY_AFTER_MS = 30 * 1000;
const MAX_DOUBLINGS = 5;

const NewsContext = createContext<NewsContextType | undefined>(undefined);

export function NewsProvider({ children }: { children: ReactNode }) {
  const { hashtag, isRoot } = useHashtag();
  const [news, setNews] = useState<NewsStory[]>([]);
  const [loading, setLoading] = useState(true);
  /** How many requests in a row have failed. */
  const [failures, setFailures] = useState(0);
  const latest = useRef(0);

  // Only the latest request counts, so a slow answer for a hashtag the user has left is dropped.
  const load = useCallback(() => {
    const request = ++latest.current;
    fetchNews(isRoot ? undefined : hashtag)
      .then((data) => {
        if (request !== latest.current) return;
        setNews(data);
        setFailures(0);
      })
      .catch(() => {
        if (request === latest.current) setFailures((n) => n + 1);
      })
      .finally(() => {
        if (request === latest.current) setLoading(false);
      });
  }, [hashtag, isRoot]);

  // Clears the list first, so one hashtag never shows the news of another.
  const reload = useCallback(() => {
    setNews([]);
    setFailures(0);
    setLoading(true);
    load();
  }, [load]);

  useEffect(reload, [reload]);

  // Phones keep the app open for days, while stories end and new ones come.
  useEffect(() => {
    let leftAt: number | null = null;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        leftAt = Date.now();
      } else if (state === "active" && leftAt !== null) {
        if (Date.now() - leftAt >= REFRESH_AFTER_MS) load();
        leftAt = null;
      }
    });
    return () => subscription.remove();
  }, [load]);

  useEffect(() => {
    if (failures === 0) return;
    const wait = RETRY_AFTER_MS * 2 ** Math.min(failures - 1, MAX_DOUBLINGS);
    const timer = setTimeout(load, wait);
    return () => clearTimeout(timer);
  }, [failures, load]);

  return (
    <NewsContext.Provider value={{ news, loading, failed: failures > 0 && news.length === 0, reload }}>
      {children}
    </NewsContext.Provider>
  );
}

export function useNews() {
  const context = useContext(NewsContext);
  if (context === undefined) {
    throw new Error("useNews must be used within a NewsProvider");
  }
  return context;
}
