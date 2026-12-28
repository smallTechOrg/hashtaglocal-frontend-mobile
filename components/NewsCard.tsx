import { NewsStory } from "@/api/news";
import { newsCategoryLabel } from "@/constants/newsCategories";
import { formatDateRange, formatPlainDate } from "@/utils/PlainDate";
import { MaterialIcons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { TouchableOpacity, View } from "react-native";
import CustomText from "./CustomText";

/** One story: our own short summary, and a link to the source for the rest. */
export default function NewsCard({ story }: { story: NewsStory }) {
  const when = formatDateRange(story.starts_on, story.ends_on);
  const published = formatPlainDate(story.published_on);
  // The address comes from outside the app, so only a web page may be opened.
  const source = story.sources.find((s) => /^https?:\/\//i.test(s.url));

  return (
    <TouchableOpacity
      className="bg-white rounded-xl mx-4 my-2 p-3 gap-2 border border-gray-200"
      style={{ elevation: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2 }}
      activeOpacity={0.8}
      disabled={!source}
      accessibilityRole={source ? "link" : undefined}
      onPress={() => source && WebBrowser.openBrowserAsync(source.url)}
    >
      <View className="flex-row items-center justify-between gap-2">
        <View className="px-2.5 py-1 rounded-md bg-orange-700">
          <CustomText className="text-white text-xs font-bold">{newsCategoryLabel(story.category)}</CustomText>
        </View>
        {when !== "" && (
          <View className="flex-row items-center gap-1">
            <MaterialIcons name="event" size={13} color="#256D1B" />
            <CustomText className="text-xs text-gray-500">{when}</CustomText>
          </View>
        )}
      </View>

      <CustomText className="text-base text-gray-900 font-bold">{story.headline}</CustomText>
      <CustomText className="text-sm text-gray-600">{story.summary}</CustomText>

      {story.place && (
        <View className="flex-row items-start gap-1">
          <MaterialIcons name="location-on" size={13} color="#256D1B" style={{ marginTop: 1 }} />
          <CustomText className="text-xs text-gray-500 flex-1">{story.place}</CustomText>
        </View>
      )}

      {source && (
        <View className="flex-row items-center justify-between gap-2 mt-0.5">
          <CustomText className="text-xs text-gray-500 flex-1" numberOfLines={1}>
            {source.name}
            {published !== "" && `, ${published}`}
          </CustomText>
          <View className="flex-row items-center gap-1">
            <CustomText className="text-xs text-blue-500">Read more</CustomText>
            <MaterialIcons name="open-in-new" size={12} color="#3b82f6" />
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
}
