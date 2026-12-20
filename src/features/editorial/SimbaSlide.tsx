import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { PinkSimba } from "@/features/account/PinkSimba";
import { Text } from "@/components/ui/Typography";
import { tokens } from "@/theme/tokens";

export function SimbaSlide({
  active,
  available = false,
  onPress,
}: {
  active: boolean;
  available?: boolean;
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
          minHeight: 260,
          borderRadius: 28,
          overflow: "hidden",
          ...tokens.shadow.floating,
        },
        pressed && { opacity: 0.9 },
      ]}
    >
      <LinearGradient
        colors={["#711341", "#A30B57", "#E22F82"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.6 }}
        style={{
          flex: 1,
          minHeight: 260,
          padding: 20,
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: 246,
            height: 246,
            borderRadius: 123,
            backgroundColor: "#FFB5D1",
            right: -94,
            bottom: -42,
          }}
        />
        <View
          pointerEvents="none"
          style={{ position: "absolute", right: -18, bottom: 0 }}
        >
          <PinkSimba size={162} animate={active} />
        </View>
        <View style={{ maxWidth: "63%", alignItems: "flex-start", gap: 10 }}>
          <Text
            style={{
              fontSize: 10,
              fontWeight: "700",
              letterSpacing: 1.1,
              color: "#FFDE9A",
            }}
          >
            SCHOOL BIRTHDAYS
          </Text>
          <Text
            style={{
              fontSize: 24,
              lineHeight: 31,
              fontWeight: "800",
              letterSpacing: -0.8,
              color: "#FFFFFF",
            }}
          >
            Pink Simba{"\n"}package
          </Text>
          <View
            style={{
              marginTop: 8,
              minHeight: 44,
              paddingHorizontal: 13,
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
                fontSize: 13,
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
