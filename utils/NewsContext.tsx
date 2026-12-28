import { fetchNews, NewsStory } from "@/api/news";
import { useHashtag } from "@/utils/HashtagContext";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";

interface NewsContextType {
  /** The current stories for the selected hashtag, exactly as the backend sends them. */
  news: NewsStory[];
  loading: boolean;
}

const NewsContext = createContext<NewsContextType | undefined>(undefined);

export function NewsProvider({ children }: { children: ReactNode }) {
  const { hashtag, isRoot } = useHashtag();
  const [news, setNews] = useState<NewsStory[]>([]);
  const [loading, setLoading] = useState(true);

  // Same rules as EventsContext: the list is cleared when the hashtag changes, and a slower answer
  // for a hashtag the user has already left is dropped.
  useEffect(() => {
    let current = true;
    setNews([]);
    setLoading(true);
    fetchNews(isRoot ? undefined : hashtag)
      .catch(() => [] as NewsStory[])
      .then((data) => {
        if (current) setNews(data);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [hashtag, isRoot]);

  return <NewsContext.Provider value={{ news, loading }}>{children}</NewsContext.Provider>;
}

export function useNews() {
  const context = useContext(NewsContext);
  if (context === undefined) {
    throw new Error("useNews must be used within a NewsProvider");
  }
  return context;
}
