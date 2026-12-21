import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { View, Pressable, StyleSheet } from "react-native";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";

const sets = {
  bakery: [
    "#502918",
    "#FFF0D9",
    require("../../../assets/signature/milky-caramel.avif"),
  ],
  brand: [
    "#622040",
    "#FFE3EF",
    require("../../../assets/signature/strawberry-gateau.avif"),
  ],
  people: [
    "#23463C",
    "#D4F7E9",
    require("../../../assets/signature/fresh-fruit.avif"),
  ],
  numbers: [
    "#232F58",
    "#DFEAFF",
    require("../../../assets/signature/blueberry-delight.avif"),
  ],
  service: [
    "#4F345E",
    "#F0E0FA",
    require("../../../assets/signature/cone-truffle.avif"),
  ],
  route: [
    "#16434C",
    "#CDEFF8",
    require("../../../assets/signature/passion.avif"),
  ],
} as const;
const tools: Record<
  string,
  [keyof typeof sets, keyof typeof Ionicons.glyphMap, string]
> = {
  overview: ["bakery", "grid-outline", "Your workspace"],
  experience: [
    "service",
    "calendar-outline",
    "Plan capacity and manage bookings",
  ],
  "service-desk": [
    "service",
    "headset-outline",
    "Follow up on requests and assisted orders",
  ],
  marketing: ["brand", "megaphone-outline", "Campaigns, offers and audiences"],
  campaigns: ["brand", "images-outline", "Stories and product photography"],
  promotions: [
    "brand",
    "pricetag-outline",
    "Set discounts and redemption limits",
  ],
  earnings: ["numbers", "wallet-outline", "Check trips and settlements"],
  corporate: ["people", "business-outline", "Manage accounts and quotations"],
  kitchen: ["bakery", "restaurant-outline", "Plan bakes and handovers"],
  dispatch: ["route", "navigate-outline", "Assign and track deliveries"],
  riders: ["route", "people-outline", "Manage delivery accounts"],
  rider: ["route", "bicycle-outline", "Your assigned deliveries"],
  sales: ["numbers", "stats-chart-outline", "Sales, reversals and top cakes"],
  orders: ["bakery", "receipt-outline", "Review orders and fulfilment"],
  reviews: ["service", "star-outline", "Read customer feedback"],
  products: ["bakery", "cube-outline", "Manage cakes, stock and pricing"],
  payments: ["numbers", "card-outline", "Check payment status"],
  club: ["people", "ribbon-outline", "Members and rewards"],
  delivery: ["route", "map-outline", "Pickup, delivery and checkout settings"],
  enquiries: ["service", "chatbubbles-outline", "Respond to customer requests"],
  issues: ["numbers", "alert-circle-outline", "Investigate exceptions"],
  team: [
    "people",
    "people-circle-outline",
    "Accounts and annual cake allowances",
  ],
  compliance: [
    "numbers",
    "shield-checkmark-outline",
    "Manage privacy and tax requests",
  ],
  audit: ["numbers", "time-outline", "Review recorded changes"],
};
export function WorkspaceArt({
  id,
  title,
  caption,
}: {
  id: string;
  title?: string;
  caption?: string;
}) {
  const [kind, icon, description] = tools[id] ?? tools.overview;
  const [ink, tint, photo] = sets[kind];
  return (
    <View
      style={{
        overflow: "hidden",
        borderRadius: 20,
        backgroundColor: ink,
        minHeight: title ? 116 : 82,
        justifyContent: "center",
      }}
    >
      <Image
        source={photo}
        accessible={false}
        contentFit="cover"
        transition={0}
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          bottom: 0,
          width: "48%",
        }}
      />
      <LinearGradient
        colors={[ink, ink, ink + "00"]}
        locations={[0, 0.52, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={{ padding: 16, width: "74%", gap: 5 }}>
        <View style={{ flexDirection: "row", gap: 7, alignItems: "center" }}>
          <Ionicons name={icon} color={tint} size={16} />
          <Text
            style={{
              fontSize: 10,
              fontWeight: "800",
              letterSpacing: 1.4,
              color: tint,
            }}
          >
            CAKE CITY
          </Text>
        </View>
        <Text
          style={{
            color: "white",
            fontWeight: "800",
            fontSize: title ? 22 : 15,
            lineHeight: title ? 27 : 20,
          }}
        >
          {title ?? description}
        </Text>
        {caption ? (
          <Text style={{ fontSize: 11, lineHeight: 16, color: tint }}>
            {caption}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function WorkspaceTool({
  id,
  label,
  onPress,
}: {
  id: string;
  label: string;
  onPress: () => void;
}) {
  const { colors, isDark } = useTheme();
  const [kind, icon] = tools[id] ?? tools.overview;
  const [ink, tint] = sets[kind];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexBasis: "45%",
        minWidth: 130,
        flexGrow: 1,
        borderRadius: 16,
        padding: 12,
        gap: 9,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
        opacity: pressed ? 0.78 : 1,
      })}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View
          style={{
            padding: 8,
            borderRadius: 11,
            backgroundColor: isDark ? ink : tint,
          }}
        >
          <Ionicons size={19} color={isDark ? tint : ink} name={icon} />
        </View>
        <Ionicons name="arrow-forward" size={15} color={colors.muted} />
      </View>
      <Text
        style={{
          color: colors.ink,
          fontSize: 13,
          fontWeight: "700",
          lineHeight: 18,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
