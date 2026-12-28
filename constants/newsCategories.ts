const NEWS_CATEGORY_LABELS: Record<string, string> = {
  TRAFFIC: "Traffic",
  TRANSPORT: "Transport",
  POWER: "Power",
  WATER: "Water",
  WORKS: "Works",
  SERVICE: "Services",
  FESTIVAL: "Festivals",
  WEATHER: "Weather",
  SAFETY: "Safety",
};

/** The category in plain words; "Other" for one this version does not know. */
export const newsCategoryLabel = (category: string): string => NEWS_CATEGORY_LABELS[category] ?? "Other";
