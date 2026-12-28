import NewsCard from "@/components/NewsCard";
import { useHashtag } from "@/utils/HashtagContext";
import { useNews } from "@/utils/NewsContext";
import { ActivityIndicator, FlatList, Text, View } from "react-native";

export default function NewsScreen() {
  const { news, loading } = useNews();
  const { hashtag, isRoot } = useHashtag();

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#256D1B" />
      </View>
    );
  }

  return (
    <FlatList
      data={news}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => <NewsCard story={item} />}
      contentContainerStyle={{ paddingVertical: 12, flexGrow: 1 }}
      className="bg-gray-50"
      ListHeaderComponent={
        <View className="px-4 pb-2">
          <Text className="text-[22px] text-gray-900" style={{ fontFamily: "Nunito-Bold" }}>
            News
          </Text>
          <Text className="text-sm text-gray-400" style={{ fontFamily: "Nunito-Regular" }}>
            {isRoot ? "Across all localities" : `What you need to know in #${hashtag}`}
          </Text>
        </View>
      }
      ListEmptyComponent={
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-[15px] text-gray-500 text-center" style={{ fontFamily: "Nunito-Regular" }}>
            {isRoot ? "Nothing you need to know right now." : `Nothing you need to know right now in #${hashtag}.`}
          </Text>
        </View>
      }
    />
  );
}
