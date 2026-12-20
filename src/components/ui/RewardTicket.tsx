import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { View } from "react-native";
import type { ReactNode } from "react";
import { Text } from "./Typography";

// The caller owns interaction and accessibility so a ticket can be a button or a checkbox.
export function RewardTicket({
  title,
  value,
  detail,
  action,
  notchColor,
  selected = false,
  compact = false,
  artwork,
}: {
  title: string;
  value: string;
  detail?: string;
  action: string;
  notchColor: string;
  selected?: boolean;
  compact?: boolean;
  artwork?: ReactNode;
}) {
  const seal = compact ? 46 : 60;
  return (
    <LinearGradient
      colors={["#40102E", "#70103E", "#991054"]}
      start={{ x: 0, y: 1 }}
      end={{ x: 1, y: 0 }}
      style={{
        flexDirection: "row",
        alignItems: "stretch",
        borderRadius: compact ? 15 : 20,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          flex: 1,
          minWidth: 0,
          paddingHorizontal: compact ? 13 : 16,
          paddingVertical: compact ? 10 : 12,
          gap: compact ? 2 : 3,
        }}
      >
        <Text
          style={{
            fontSize: compact ? 12 : 13,
            color: "#FFC5E2",
            fontWeight: "600",
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            fontSize: compact ? 20 : 25,
            lineHeight: compact ? 24 : 31,
            fontWeight: "700",
            color: "#FFFFFF",
            letterSpacing: -0.7,
          }}
        >
          {value}
        </Text>
        {detail ? (
          <Text
            style={{
              fontSize: compact ? 12 : 13,
              lineHeight: compact ? 16 : 18,
              color: "#FFE3F0",
            }}
          >
            {detail}
          </Text>
        ) : null}
        <View
          style={{
            alignSelf: "flex-start",
            flexDirection: "row",
            gap: 6,
            alignItems: "center",
            marginTop: compact ? 2 : 3,
          }}
        >
          <Text
            style={{
              fontSize: compact ? 13 : 14,
              fontWeight: "700",
              color: "#FFFFFF",
              flexShrink: 1,
            }}
          >
            {action}
          </Text>
          <Ionicons
            name={selected ? "remove-circle-outline" : "arrow-forward"}
            size={compact ? 15 : 17}
            color="#FFFFFF"
          />
        </View>
      </View>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: compact ? "23%" : "29%",
          minWidth: seal + 16,
          maxWidth: compact ? 82 : 116,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Keep the perforation out of Yoga's height calculation inside the scroll view. */}
        <View
          style={{
            position: "absolute",
            top: 14,
            bottom: 14,
            left: 0,
            borderLeftWidth: 1,
            borderStyle: "dashed",
            borderColor: "#FFFFFF70",
          }}
        />
        {(["top", "bottom"] as const).map((edge) => (
          <View
            key={edge}
            style={{
              position: "absolute",
              [edge]: -8,
              left: -8,
              width: 17,
              height: 17,
              borderRadius: 9,
              backgroundColor: notchColor,
            }}
          />
        ))}
        {artwork && !selected ? (
          artwork
        ) : (
          <View
            style={{
              width: seal,
              height: seal,
              borderRadius: seal / 2,
              alignItems: "center",
              justifyContent: "center",
              transform: [{ rotate: selected ? "0deg" : "-12deg" }],
              borderWidth: 1,
              borderColor: "#FFD6AB",
              backgroundColor: "#520D33",
            }}
          >
            <View
              style={{
                width: seal - 8,
                height: seal - 8,
                borderRadius: (seal - 8) / 2,
                borderWidth: 1,
                borderColor: "#FFCF974D",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons
                name={selected ? "checkmark-circle" : "gift"}
                size={compact ? 22 : 29}
                color="#FFD49B"
              />
            </View>
            <Ionicons
              name="sparkles"
              size={compact ? 14 : 19}
              color="#FFF1C7"
              style={{ position: "absolute", right: -2, top: -6 }}
            />
            <Ionicons
              name="star"
              size={10}
              color="#FFC1DB"
              style={{ position: "absolute", bottom: 1, left: 1 }}
            />
          </View>
        )}
      </View>
    </LinearGradient>
  );
}
