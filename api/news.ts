import { apiGet } from "@/utils/apiClient";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

export interface NewsSource {
  name: string;
  url: string;
}

/** One story. Dates are plain days (YYYY-MM-DD). */
export interface NewsStory {
  id: number;
  headline: string;
  summary: string;
  category: string;
  place: string | null;
  starts_on: string | null;
  ends_on: string | null;
  published_on: string | null;
  /** The story's own hashtag first, then "#india". */
  hashtags: string[];
  /** The first is the main one. */
  sources: NewsSource[];
}

interface NewsResponse {
  data: {
    news: NewsStory[];
  };
}

/**
 * The current stories, in the order the backend sends them. With a hashtag, only stories about that
 * place; without one (or #india), every place.
 */
export async function fetchNews(hashtag?: string): Promise<NewsStory[]> {
  const tag = hashtag?.trim().replace(/^#/, "");
  const url = tag
    ? `${API_BASE_URL}/api/v1/news?hashtag=${encodeURIComponent(tag)}`
    : `${API_BASE_URL}/api/v1/news`;

  const response = await apiGet(url, { skipAuth: true });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to fetch news: ${response.status} - ${errorText}`);
  }

  const data: NewsResponse | null = await response.json();
  if (!Array.isArray(data?.data?.news)) {
    throw new Error("Failed to fetch news: the answer has no list");
  }
  return data.data.news;
}
