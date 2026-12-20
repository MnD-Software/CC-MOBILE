import { View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import type { CakeSceneConfig } from "./cake-scene";

// A lightweight front view that still follows edits if the GPU cannot restart.
export function CakeElevation({ config }: { config: CakeSceneConfig }) {
  const { colors } = useTheme();
  const tiers = config.tiers;
  const round = config.shape === "round";
  const decoration = [
    config.flower ? "✿" : "",
    config.digits,
    config.topper,
    config.candleStyle && !config.digits ? "🕯" : "",
    config.balloons ? "🎈" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 6,
      }}
      accessibilityLabel={`Design sketch, ${config.shape}, ${tiers.length} tiers, ${config.message}`}
    >
      {decoration ? (
        <Text
          numberOfLines={1}
          style={{ fontSize: 13, color: colors.ink, fontWeight: "700" }}
        >
          {decoration}
        </Text>
      ) : null}
      <View
        style={{
          width: "56%",
          maxWidth: 250,
          height: "66%",
          maxHeight: 150,
          alignItems: "center",
          justifyContent: "flex-end",
        }}
      >
        {[...tiers].reverse().map((tier, i) => {
          const last = i === tiers.length - 1;
          return (
            <View
              key={i}
              style={{
                width: `${(100 * tier.w) / tiers[0].w}%`,
                height: `${100 / tiers.length}%`,
                maxHeight: 68,
                backgroundColor: tier.colour,
                borderRadius: round ? 14 : 4,
                overflow: "hidden",
                borderWidth: 0.6,
                borderColor: "#00000024",
                justifyContent: "center",
              }}
            >
              <LinearGradient
                colors={["#00000032", "#ffffff25", "#ffffff08", "#00000029"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: 0,
                  right: 0,
                }}
              />
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: "22%",
                  borderRadius: round ? 24 : 2,
                  backgroundColor: "#ffffff36",
                }}
              />
              {last && config.message ? (
                <Text
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={{
                    fontWeight: "700",
                    fontSize: 13,
                    textAlign: "center",
                    marginHorizontal: 6,
                    color: config.accent,
                    textShadowColor: "#00000059",
                    textShadowRadius: 2,
                  }}
                >
                  {config.message}
                </Text>
              ) : null}
              {config.border !== "clean" && (
                <View
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    borderBottomWidth: config.border === "ribbon" ? 6 : 4,
                    borderStyle:
                      config.border === "ribbon" ? "solid" : "dotted",
                    borderColor: config.accent,
                  }}
                />
              )}
            </View>
          );
        })}
      </View>
      <View
        style={{
          height: 4,
          borderRadius: 3,
          backgroundColor: colors.brandStrong,
          width: "62%",
          maxWidth: 275,
        }}
      />
    </View>
  );
}
