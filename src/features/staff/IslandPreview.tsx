import { useState } from "react";
import { Image, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { useTheme } from "@/theme/ThemeProvider";

const phases = [
  ["Order confirmed", "Confirmed", "checkmark-circle", "#FF70B8"],
  ["In the kitchen", "In prep", "flame", "#FFC680"],
  ["Ready for dispatch", "Ready", "gift", "#FF70B8"],
  ["On the way", "En route", "bicycle", "#71D4FF"],
  ["Delivered", "Done", "checkmark-circle", "#65E5BE"],
] as const;

// Staff can walk through the layout in Expo Go without placing a live order.
export function IslandPreview() {
  const [index, setIndex] = useState(0);
  const [pickup, setPickup] = useState(false);
  const { colors } = useTheme();
  const stages = pickup
    ? [
        phases[0],
        phases[1],
        ["Ready for pickup", "Ready", "bag", "#FF70B8"] as const,
        ["Collected", "Done", "checkmark-circle", "#65E5BE"] as const,
      ]
    : phases;
  const [title, short, icon, tint] = stages[index];
  const next =
    pickup && index === 2
      ? "Collect your cake"
      : index === 2
        ? "On the way"
        : index === 3 && !pickup
          ? "Delivery"
          : stages[index + 1]?.[0];
  const badge = (size: number) => (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: index ? tint + "22" : "#AD0058",
        borderColor: tint,
        borderWidth: 1,
      }}
    >
      {index ? (
        <Ionicons name={icon} color={tint} size={size * 0.55} />
      ) : (
        <Image
          source={require("../../../assets/simba-chef.png")}
          resizeMode="contain"
          style={{ width: size - 2, height: size - 2 }}
        />
      )}
    </View>
  );
  return (
    <View style={{ gap: 12 }}>
      <Text style={{ fontSize: 12, color: colors.muted }}>
        Design preview · Sample order
      </Text>
      <View
        style={{
          borderRadius: 22,
          backgroundColor: "#030305",
          alignSelf: "center",
          flexDirection: "row",
          alignItems: "center",
          gap: 62,
          padding: 6,
          paddingRight: 12,
        }}
      >
        {badge(23)}
        <Text style={{ color: "white", fontSize: 11, fontWeight: "700" }}>
          {short}
        </Text>
      </View>
      <View
        style={{
          backgroundColor: "#030305",
          borderRadius: 28,
          padding: 16,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Ionicons name="checkmark-circle" size={15} color="#FF70B8" />
          <Text
            style={{
              flex: 1,
              color: "#FF70B8",
              fontWeight: "700",
              fontSize: 14,
            }}
          >
            Cake City
          </Text>
          <Text style={{ fontSize: 11, color: "#CBC7D1" }}>#CC001234</Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
          {badge(42)}
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: "white", fontWeight: "800", fontSize: 17 }}>
              {title}
            </Text>
            <Text style={{ color: "#CBC7D1", fontSize: 12 }}>
              {pickup ? "Pickup" : "Delivery"} · Updated 10:30
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 4 }}>
          {stages.map(([label], i) => (
            <View
              key={label}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 2,
                backgroundColor:
                  i < index ? "#65E5BE" : i === index ? tint : "#3A3842",
              }}
            />
          ))}
        </View>
        {next ? (
          <Text style={{ color: tint, fontWeight: "600", fontSize: 12 }}>
            Next · {next}
          </Text>
        ) : null}
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <Pressable
          accessibilityRole="button"
          style={{ paddingVertical: 10 }}
          onPress={() => {
            setIndex(0);
            setPickup(!pickup);
          }}
        >
          <Text
            style={{
              fontWeight: "700",
              fontSize: 13,
              color: colors.brandStrong,
            }}
          >
            {pickup ? "See delivery" : "See pickup"}
          </Text>
        </Pressable>
        <Button
          size="sm"
          label={next ? "Next stage" : "Replay"}
          onPress={() => setIndex((index + 1) % stages.length)}
        />
      </View>
    </View>
  );
}
