// app/(tabs)/_layout.tsx
import HashtagHeaderTitle from '@/components/chat/HashtagHeaderTitle';
import AppBanner from '@/components/AppBanner';
import KarmaBadge from '@/components/KarmaBadge';
import { useEvents } from '@/utils/EventsContext';
import { useNews } from '@/utils/NewsContext';
import { useUser } from '@/utils/UserContext';
import { MaterialIcons } from '@expo/vector-icons';
import { DrawerToggleButton } from '@react-navigation/drawer';
import { Tabs } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

/**
 * Tabs that show the in-app banner under their header (not the hidden Bulletin and Report). The
 * banner floats over the top of the screen, so the screen doesn't move down when it appears.
 */
const BANNER_TABS = new Set(['index', 'map', 'issues', 'events', 'news']);

export default function TabsLayout() {
  const { user } = useUser();
  const { events } = useEvents();
  // The backend sends only live events for the selected hashtag, so any event means the tab shows.
  // The list is emptied while a hashtag loads, so the tab appears only once its events arrive.
  const hasEvents = events.length > 0;
  // The News tab follows the same rule.
  const { news } = useNews();
  const hasNews = news.length > 0;

  // Memoize options to prevent unnecessary re-renders
  const mapOptions = useMemo(() => ({
    title: user?.hashtag || 'Map',
    headerTitleStyle: {
      fontFamily: "Nunito-Regular",
    },
    headerLeft: () => <DrawerToggleButton />,
    headerRight: () => <KarmaBadge />,
    tabBarLabel: 'Map',
    tabBarLabelStyle: {
      fontFamily: "Nunito-Regular",
    },
    tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => (
      <MaterialIcons
        name={focused ? 'map' : 'map'}
        color={color}
        size={24}
      />
    ),
  }), [user?.hashtag]);

  // Tab bar order follows the order of the screens below. `index` (Chat) is the screen the app opens on.
  return (
    <Tabs
      // The in-app banner from Ops floats over the top of the main tabs, under the header.
      screenLayout={({ children, route }) =>
        BANNER_TABS.has(route.name) ? (
          <View style={{ flex: 1 }}>
            {children}
            <View
              pointerEvents="box-none"
              style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1000, elevation: 1000 }}
            >
              <AppBanner />
            </View>
          </View>
        ) : (
          children
        )
      }
      screenOptions={{
        headerShown: true,
        // Global hashtag selector lives in the header title — shared across all tabs.
        headerTitle: () => <HashtagHeaderTitle />,
        headerTitleAlign: 'left',
        tabBarLabelStyle: {
          fontFamily: "Nunito-Regular",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Chat',
          headerTitleStyle: {
            fontFamily: "Nunito-Regular",
          },
          headerLeft: () => <DrawerToggleButton />,
          headerRight: () => <KarmaBadge />,
          tabBarLabel: 'Chat',
          tabBarLabelStyle: {
            fontFamily: "Nunito-Regular",
          },
          tabBarIcon: ({ color, focused }) => (
            <MaterialIcons
              name={focused ? 'chat' : 'chat-bubble-outline'}
              color={color}
              size={24}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={mapOptions}
      />
      <Tabs.Screen
        name="issues"
        options={{
          title: 'Issues',
          headerTitleStyle: {
            fontFamily: "Nunito-Regular",
          },
          headerLeft: () => <DrawerToggleButton />,
          headerRight: () => <KarmaBadge />,
          tabBarLabel: 'Issues',
          tabBarLabelStyle: {
            fontFamily: "Nunito-Regular",
          },
          tabBarIcon: ({ color, focused }) => (
            <MaterialIcons
              name={focused ? 'format-list-bulleted' : 'format-list-bulleted'}
              color={color}
              size={24}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          href: hasEvents ? undefined : null,
          title: 'Events',
          headerTitleStyle: {
            fontFamily: "Nunito-Regular",
          },
          headerLeft: () => <DrawerToggleButton />,
          headerRight: () => <KarmaBadge />,
          tabBarLabel: 'Events',
          tabBarLabelStyle: {
            fontFamily: "Nunito-Regular",
          },
          tabBarIcon: ({ color, focused }) => (
            <MaterialIcons
              name={focused ? 'event' : 'event'}
              color={color}
              size={24}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="news"
        options={{
          href: hasNews ? undefined : null,
          title: 'News',
          headerTitleStyle: {
            fontFamily: "Nunito-Regular",
          },
          headerLeft: () => <DrawerToggleButton />,
          headerRight: () => <KarmaBadge />,
          tabBarLabel: 'News',
          tabBarLabelStyle: {
            fontFamily: "Nunito-Regular",
          },
          tabBarIcon: ({ color }) => <MaterialIcons name="newspaper" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="bulletin"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="report"
        options={{
          href: null,
          title: "Report",
          headerTitleStyle: {
            fontFamily: "Nunito-Regular",
          },
        }}
      />
    </Tabs>
  );
}
