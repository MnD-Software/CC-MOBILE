import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { Text } from "@/components/ui/Typography";
import { tokens } from "@/theme/tokens";

export const schoolPartyPhoto = require("../../../assets/shops/pink-simba-school-birthday-party.jpg");

export function SimbaSlide({
  available = false,
  height = 260,
  onPress,
}: {
  available?: boolean;
  height?: number;
  onPress?: () => void;
}) {
  return (
    <Pressable
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : "image"}
      accessibilityLabel={
        !onPress
          ? "Pink Simba package carousel preview"
          : available
            ? "View Pink Simba package"
            : "Enquire about the Pink Simba package"
      }
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: height,
          borderRadius: height < 260 ? 20 : 28,
          overflow: "hidden",
          ...tokens.shadow.floating,
        },
        pressed && { opacity: 0.9 },
      ]}
    >
      <Image
        accessible={false}
        source={schoolPartyPhoto}
        contentFit="cover"
        contentPosition={{ left: "50%", top: "23%" }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["transparent", "rgba(33,4,23,0.14)", "rgba(33,4,23,0.9)"]}
        locations={[0, 0.48, 1]}
        style={{ flex: 1, padding: 16, justifyContent: "flex-end" }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text
              style={{
                fontSize: 10,
                fontWeight: "700",
                letterSpacing: 1.1,
                color: "#FFDE9A",
              }}
            >
              SCHOOL BIRTHDAY PARTY
            </Text>
            <Text
              style={{
                fontSize: height < 260 ? 20 : 24,
                lineHeight: height < 260 ? 25 : 31,
                fontWeight: "800",
                letterSpacing: -0.8,
                color: "#FFFFFF",
              }}
            >
              Pink Simba
            </Text>
          </View>
          <View
            style={{
              minHeight: 36,
              paddingHorizontal: 11,
              borderRadius: 22,
              backgroundColor: "#FFFFFF",
              alignItems: "center",
              flexDirection: "row",
              gap: 4,
            }}
          >
            <Text
              style={{
                color: "#821044",
                fontSize: 12,
                fontWeight: "700",
                flexShrink: 1,
              }}
            >
              {available ? "View package" : "Enquire now"}
            </Text>
            <Ionicons name="arrow-forward" size={15} color="#821044" />
          </View>
        </View>
      </LinearGradient>
    </Pressable>
  );
}
