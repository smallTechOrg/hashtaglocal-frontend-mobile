import { Event, fetchEvents } from "@/api/events";
import { useHashtag } from "@/utils/HashtagContext";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";

interface EventsContextType {
  /**
   * Live events for the selected hashtag, soonest first, exactly as the backend sends them.
   * The backend already drops events that are over and those outside the locality, so screens
   * show this list as it is.
   */
  events: Event[];
  loading: boolean;
}

const EventsContext = createContext<EventsContextType | undefined>(undefined);

export function EventsProvider({ children }: { children: ReactNode }) {
  const { hashtag, isRoot } = useHashtag();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetched again whenever the selected hashtag changes. A slower answer for a hashtag the user
  // has already left is dropped, so it can't replace the newer list. The old list is cleared first,
  // so the map and the Events tab never show the previous hashtag's events while the new ones load.
  useEffect(() => {
    let current = true;
    setEvents([]);
    setLoading(true);
    fetchEvents(isRoot ? undefined : hashtag)
      .catch(() => [] as Event[])
      .then((data) => {
        if (current) setEvents(data);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [hashtag, isRoot]);

  return (
    <EventsContext.Provider value={{ events, loading }}>
      {children}
    </EventsContext.Provider>
  );
}

export function useEvents() {
  const context = useContext(EventsContext);
  if (context === undefined) {
    throw new Error("useEvents must be used within an EventsProvider");
  }
  return context;
}
