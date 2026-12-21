import { useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { membershipPalette } from "./member-card";
import type { clubMilestones } from "./milestones";

type Medal = ReturnType<typeof clubMilestones>[number];
const symbols = {
  bronze: "cafe",
  silver: "ice-cream",
  gold: "star",
  diamond: "diamond",
  platinum: "trophy",
} as const;

export function MedalSeal({
  tier,
  selected = false,
  earned,
}: {
  tier: string;
  selected?: boolean;
  earned?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const palette = membershipPalette(tier);
  const icon = symbols[tier.toLowerCase() as keyof typeof symbols] ?? "ribbon";
  return (
    <View
      style={{
        width: 50,
        height: 50,
        alignItems: "center",
        justifyContent: "center",
        transform: [{ translateY: selected ? -3 : 0 }],
      }}
    >
      {[0, 30, 60].map((angle) => (
        <View
          key={angle}
          style={{
            position: "absolute",
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: palette.gradient[1],
            transform: [{ rotate: `${angle}deg` }],
          }}
        />
      ))}
      <LinearGradient
        colors={palette.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={{
          width: 42,
          height: 42,
          borderRadius: 21,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 35,
            height: 35,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: palette.gradient[2],
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={icon} size={22} color={palette.ink} />
        </View>
      </LinearGradient>
      {earned !== undefined ? (
        <View
          style={{
            position: "absolute",
            right: -2,
            bottom: -2,
            width: 20,
            height: 20,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 2,
            borderColor: colors.surface,
            backgroundColor: earned ? colors.success : colors.surfaceRaised,
          }}
        >
          <Ionicons
            name={earned ? "checkmark" : "lock-closed"}
            size={earned ? 13 : 11}
            color={
              earned
                ? isDark
                  ? colors.background
                  : colors.white
                : colors.muted
            }
          />
        </View>
      ) : null}
    </View>
  );
}

export function CardMilestones({
  size = 25,
  levels,
  tier,
  ink,
  muted,
  surface,
}: {
  size?: number;
  levels: Medal[];
  tier: string;
  ink: string;
  muted: string;
  surface: string;
}) {
  const { fontScale } = useWindowDimensions();
  const [rowWidth, setRowWidth] = useState(0);
  if (!levels.length) return null;
  // Balance wrapped rows, so a fifth medal never ends up alone under four.
  const minWidth = 50 * Math.max(1, fontScale || 1);
  const capacity = rowWidth
    ? Math.max(1, Math.floor(rowWidth / minWidth))
    : levels.length;
  const columns = Math.ceil(
    levels.length / Math.ceil(levels.length / capacity),
  );
  return (
    <View
      testID="membership-milestones"
      style={badgeStyles.row}
      onLayout={({ nativeEvent }) => setRowWidth(nativeEvent.layout.width)}
    >
      {levels.map((level) => {
        const earned = level.remaining === 0;
        const current = level.name.toLowerCase() === tier.toLowerCase();
        const palette = membershipPalette(level.name);
        const symbol =
          symbols[level.name.toLowerCase() as keyof typeof symbols] ?? "ribbon";
        return (
          <View
            key={level.name}
            accessible
            accessibilityLabel={
              level.name +
              (current ? ", current tier" : earned ? ", unlocked" : ", locked")
            }
            style={[
              badgeStyles.item,
              {
                flexBasis: rowWidth ? Math.floor(rowWidth / columns) : minWidth,
              },
            ]}
          >
            <View
              style={[
                badgeStyles.rim,
                { width: size, height: size },
                current && { borderColor: ink },
              ]}
            >
              {earned || current ? (
                <LinearGradient
                  colors={[
                    palette.gradient[1],
                    palette.gradient[0],
                    palette.gradient[2],
                    palette.gradient[1],
                  ]}
                  locations={[0, 0.32, 0.58, 1]}
                  start={{ x: 0.12, y: 0 }}
                  end={{ x: 0.88, y: 1 }}
                  style={[
                    badgeStyles.coin,
                    {
                      width: size - 4,
                      height: size - 4,
                      borderColor: palette.accent,
                    },
                  ]}
                >
                  <View
                    style={[
                      badgeStyles.stamp,
                      {
                        width: size - 7,
                        height: size - 7,
                        borderColor: palette.ink + "52",
                      },
                    ]}
                  >
                    <Ionicons
                      name={symbol}
                      size={Math.round(size * 0.48)}
                      color={palette.ink}
                    />
                  </View>
                </LinearGradient>
              ) : (
                <View
                  style={[
                    badgeStyles.coin,
                    {
                      width: size - 4,
                      height: size - 4,
                      borderColor: muted + "60",
                      backgroundColor: ink + "0A",
                    },
                  ]}
                >
                  <Ionicons
                    name={symbol}
                    size={Math.round(size * 0.48)}
                    color={muted}
                    style={{ opacity: 0.68 }}
                  />
                </View>
              )}
              {current ? null : (
                <View
                  style={[
                    badgeStyles.status,
                    { backgroundColor: earned ? ink : muted },
                  ]}
                >
                  <Ionicons
                    name={earned ? "checkmark" : "lock-closed"}
                    size={earned ? 9 : 7}
                    color={surface}
                  />
                </View>
              )}
            </View>
            <Text
              style={[
                badgeStyles.label,
                {
                  fontWeight: current ? "800" : "500",
                  color: earned || current ? ink : muted,
                },
              ]}
            >
              {level.name}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const badgeStyles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  item: {
    flexGrow: 1,
    minWidth: 0,
    maxWidth: "100%",
    alignItems: "center",
    gap: 2,
  },
  rim: {
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  coin: {
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  stamp: {
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  status: {
    position: "absolute",
    right: -1,
    bottom: 0,
    width: 11,
    height: 11,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    alignSelf: "stretch",
    paddingHorizontal: 1,
    fontSize: 10,
    includeFontPadding: false,
    lineHeight: 14,
    textAlign: "center",
  },
});
