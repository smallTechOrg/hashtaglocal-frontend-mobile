import { MaterialIcons } from "@expo/vector-icons";
import { Linking, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { BannerKind } from "@/api/banners";
import { useAppBanner } from "@/utils/AppBannerContext";

const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.smalltech.hashtaglocal";
const APP_STORE_URL = "https://apps.apple.com/in/app/local/id6766214107";

/** Each kind's colours and icon (the same as the Ops preview). */
const LOOK: Record<
  BannerKind,
  { bg: string; border: string; accent: string; icon: keyof typeof MaterialIcons.glyphMap }
> = {
  UPDATE: { bg: "#eff6ff", border: "#bfdbfe", accent: "#2563eb", icon: "system-update" },
  INFO: { bg: "#f0fdf4", border: "#bbf7d0", accent: "#16a34a", icon: "campaign" },
  WARNING: { bg: "#fffbeb", border: "#fde68a", accent: "#d97706", icon: "schedule" },
  ALERT: { bg: "#fef2f2", border: "#fecaca", accent: "#dc2626", icon: "error-outline" },
};

const STORE_URL = Platform.OS === "ios" ? APP_STORE_URL : PLAY_STORE_URL;

/**
 * The in-app banner Ops is showing right now, under the header of the main tabs. Renders nothing
 * when there is none.
 */
export default function AppBanner() {
  const { current, dismiss } = useAppBanner();

  if (!current) return null;

  const look = LOOK[current.kind] ?? LOOK.INFO;
  // The Update button always opens the store page.
  const hasButton = current.show_update_button;
  const label = current.button_label || "Update now";

  function onPress() {
    Linking.openURL(STORE_URL).catch(() => {});
  }

  return (
    <View
      style={[styles.card, { backgroundColor: look.bg, borderColor: look.border }]}
      accessibilityRole={current.kind === "ALERT" ? "alert" : undefined}
    >
      <MaterialIcons name={look.icon} size={22} color={look.accent} style={styles.icon} />
      <View style={styles.body}>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.message}>{current.message}</Text>
        {hasButton && (
          // A static style (not a function of `pressed`): NativeWind can drop the background of a
          // function style on Android, which left the label white on white.
          <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.85}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: look.accent }]}
          >
            <Text style={styles.buttonText}>{label}</Text>
          </TouchableOpacity>
        )}
      </View>
      {current.dismissible && (
        <Pressable
          onPress={() => dismiss(current)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={styles.close}
        >
          <MaterialIcons name="close" size={18} color="#6b7280" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginHorizontal: 12,
    marginTop: 10,
    // It floats over the screen, so a shadow sets it apart from what is under it.
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  icon: { marginTop: 1, marginRight: 10 },
  body: { flex: 1 },
  title: { fontFamily: "Nunito_700Bold", fontSize: 15, color: "#111827" },
  message: {
    fontFamily: "Nunito-Regular",
    fontSize: 13,
    lineHeight: 18,
    color: "#374151",
    marginTop: 2,
  },
  button: {
    alignSelf: "flex-start",
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  buttonText: { fontFamily: "Nunito_700Bold", fontSize: 13, color: "#ffffff" },
  close: { marginLeft: 8, padding: 2 },
});
