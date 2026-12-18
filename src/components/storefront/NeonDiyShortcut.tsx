import { Platform, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, usePathname } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { Text } from "@/components/ui/Typography";

export function NeonDiyShortcut() {
  const { customer } = useAuth();
  const path = usePathname();
  const { colors } = useTheme();
  if (customer?.role !== "customer") return null;
  const inStudio = path.endsWith("/custom");
  const android = Platform.OS === "android";
  return (
    <Pressable
      testID="header-diy-shortcut"
      accessibilityRole="button"
      accessibilityLabel={
        inStudio ? "DIY cake studio, current page" : "Open DIY cake studio"
      }
      accessibilityHint="Design your cake in 3D"
      accessibilityState={{ selected: inStudio }}
      onPress={() => {
        if (!inStudio) router.navigate("/custom");
      }}
      style={({ pressed }) => ({
        minHeight: android ? 48 : 44,
        justifyContent: "center",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 5,
          paddingHorizontal: 11,
          paddingVertical: 8,
          borderRadius: android ? 12 : 20,
          backgroundColor: colors.brandLight,
        }}
      >
        <Ionicons
          name="color-palette-outline"
          size={18}
          color={colors.brandStrong}
        />
        <Text
          style={{ fontSize: 14, fontWeight: "700", color: colors.brandStrong }}
        >
          DIY
        </Text>
      </View>
    </Pressable>
  );
}
