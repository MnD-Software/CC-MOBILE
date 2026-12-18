import { useScreenActive } from "@/design/useScreenActive";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  View,
  PixelRatio,
  StyleSheet,
  type LayoutChangeEvent,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { useReducedMotion } from "@/design/useReducedMotion";
import { money } from "@/features/commerce/contracts";
import {
  memberBarcode,
  barcodeModules,
  membershipPalette,
} from "./member-card";
import type { MilestoneProgress } from "./milestones";
import { MilestoneProgressBar } from "./MilestoneProgressBar";

export function MembershipCard({
  id,
  name,
  tier,
  colourTier,
  points,
  pointValue,
  rewards,
  progress,
  revealToken,
  minimumRedemption = 100,
}: {
  id: string;
  name: string;
  tier: string;
  colourTier?: string;
  points: number;
  pointValue: number;
  rewards: number;
  progress?: MilestoneProgress;
  revealToken?: string;
  minimumRedemption?: number;
}) {
  const [faceHeights, setFaceHeights] = useState({ front: 266, back: 266 });
  const faceHeight = Math.max(266, faceHeights.front, faceHeights.back);
  const shine = useRef(new Animated.Value(0)).current;
  const [back, setBack] = useState(false);
  const [barcodeWidth, setBarcodeWidth] = useState(0);
  const turn = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  const active = useScreenActive();
  useEffect(() => {
    if (!revealToken) return;
    setBack(false);
    turn.stopAnimation();
    turn.setValue(0);
  }, [revealToken, turn]);
  const palette = membershipPalette(colourTier || tier);
  const code = useMemo(() => memberBarcode(id), [id]);
  const modules = useMemo(() => barcodeModules(code), [code]);
  const scale = PixelRatio.get();
  const modulePixels = Math.max(
    1,
    Math.floor((barcodeWidth * scale) / modules.length),
  );
  const moduleWidth =
    barcodeWidth > 0
      ? Math.min(modulePixels / scale, barcodeWidth / modules.length)
      : 0;
  useEffect(() => {
    shine.setValue(0);
    if (reduced || back || !active) return;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(2400),
        Animated.timing(shine, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.delay(7000),
        Animated.timing(shine, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [back, reduced, shine, active]);
  const measureFace =
    (side: "front" | "back") => (event: LayoutChangeEvent) => {
      // Measure natural content, never the surface whose minHeight this updates.
      // Include the surface's padding and border; snapshot before event recycling.
      const measuredHeight = Math.ceil(event.nativeEvent.layout.height) + 42;
      if (!Number.isFinite(measuredHeight) || measuredHeight <= 42) return;
      setFaceHeights((heights) =>
        heights[side] === measuredHeight
          ? heights
          : { ...heights, [side]: measuredHeight },
      );
    };
  const flip = () => {
    const next = !back;
    setBack(next);
    turn.stopAnimation();
    Animated.timing(turn, {
      toValue: next ? 1 : 0,
      duration: reduced ? 0 : 480,
      useNativeDriver: true,
    }).start();
  };
  const face = {
    borderRadius: 21,
    padding: 20,
    gap: 8,
    minHeight: faceHeight,
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.65)",
  } as const;
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        onPress={flip}
        accessibilityRole="button"
        accessibilityLabel={
          back
            ? "Show membership points"
            : "Flip membership card to show branch barcode"
        }
        accessibilityHint="Tap to turn your membership card"
        style={{
          minHeight: faceHeight,
          borderRadius: 21,
          shadowColor: "#21131B",
          shadowOpacity: 0.13,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 7 },
          elevation: 4,
        }}
      >
        <Animated.View
          renderToHardwareTextureAndroid
          needsOffscreenAlphaCompositing
          accessibilityElementsHidden={back}
          importantForAccessibility={back ? "no-hide-descendants" : "auto"}
          style={{
            backfaceVisibility: "hidden",
            // Explicitly hide the reverse face on every platform. Android's
            // backfaceVisibility alone can leave native gradient children visible.
            opacity: turn.interpolate({
              inputRange: [0, 0.499, 0.5, 1],
              outputRange: [1, 1, 0, 0],
            }),
            transform: [
              { perspective: 1200 },
              {
                rotateY: turn.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", "180deg"],
                }),
              },
            ],
          }}
        >
          <LinearGradient
            colors={palette.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={face}
          >
            <View
              pointerEvents="none"
              accessible={false}
              style={StyleSheet.absoluteFill}
            >
              <LinearGradient
                colors={[
                  palette.ink === "#FFFFFF"
                    ? "rgba(255,255,255,0.14)"
                    : "rgba(255,255,255,0.50)",
                  "rgba(255,255,255,0.05)",
                  "rgba(0,0,0,0.12)",
                ]}
                locations={[0, 0.45, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0.8, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              {Array.from({ length: 7 }, (_, i) => (
                <View
                  key={i}
                  style={{
                    position: "absolute",
                    width: 226 + i * 16,
                    height: 226 + i * 16,
                    borderRadius: 113 + i * 8,
                    right: -137 - i * 8,
                    top: -41 - i * 8,
                    borderColor: palette.ink,
                    borderWidth: 1,
                    opacity: 0.075,
                  }}
                />
              ))}
            </View>
            <View
              testID="membership-front-content"
              onLayout={measureFace("front")}
              style={{ gap: 16 }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    color: palette.ink,
                    fontSize: 12,
                    letterSpacing: 1.4,
                    fontWeight: "700",
                  }}
                >
                  CAKE CITY CLUB
                </Text>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
                >
                  <Ionicons
                    name="ribbon-outline"
                    size={18}
                    color={palette.accent}
                  />
                  <Text
                    style={{
                      color: palette.ink,
                      fontWeight: "700",
                      fontSize: 14,
                    }}
                  >
                    {tier}
                  </Text>
                </View>
              </View>
              <View style={{ gap: 2 }}>
                <Text
                  style={{
                    color: palette.ink,
                    fontSize: 40,
                    letterSpacing: -1,
                    lineHeight: 46,
                    fontWeight: "700",
                  }}
                >
                  {points.toLocaleString()}{" "}
                  <Text
                    style={{
                      fontSize: 17,
                      letterSpacing: 0,
                      fontWeight: "600",
                    }}
                  >
                    {points === 1 ? "point" : "points"}
                  </Text>
                </Text>
                <Text
                  style={{ color: palette.muted, fontSize: 13, lineHeight: 18 }}
                >
                  {money(points * pointValue)} in points
                  {rewards
                    ? "  \u00b7  " +
                      rewards +
                      (rewards === 1 ? " reward" : " rewards")
                    : ""}
                </Text>
              </View>
              <View style={{ gap: 8 }}>
                <Text
                  style={{
                    color: palette.ink,
                    fontSize: 13,
                    fontWeight: "500",
                  }}
                >
                  {progress
                    ? progress.current +
                      " of " +
                      progress.total +
                      " purchases to " +
                      progress.target
                    : points >= minimumRedemption
                      ? "Reward threshold reached"
                      : minimumRedemption -
                        points +
                        " points to your next reward"}
                </Text>
                <MilestoneProgressBar
                  current={
                    progress?.current ?? Math.min(minimumRedemption, points)
                  }
                  total={progress?.total ?? minimumRedemption}
                  label={
                    progress
                      ? "Purchases to " + progress.target
                      : "Progress to your next reward"
                  }
                  color={palette.accent}
                  trackColor="rgba(100,110,125,0.22)"
                  height={5}
                />
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderColor: palette.muted + "52",
                  paddingTop: 13,
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    color: palette.ink,
                    fontWeight: "600",
                    fontSize: 14,
                    flex: 1,
                  }}
                >
                  {name}
                </Text>
                <Ionicons
                  name="barcode-outline"
                  size={22}
                  color={palette.ink}
                />
                <Text
                  style={{
                    color: palette.ink,
                    fontWeight: "600",
                    fontSize: 12,
                  }}
                >
                  Show code
                </Text>
              </View>
            </View>
            <View
              pointerEvents="none"
              accessible={false}
              style={StyleSheet.absoluteFill}
            >
              {!reduced && !back ? (
                <Animated.View
                  style={{
                    position: "absolute",
                    top: -100,
                    bottom: -100,
                    width: 120,
                    transform: [
                      {
                        translateX: shine.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-240, 700],
                        }),
                      },
                      { rotate: "22deg" },
                    ],
                  }}
                >
                  <LinearGradient
                    colors={[
                      "rgba(255,255,255,0)",
                      palette.ink === "#FFFFFF"
                        ? "rgba(255,255,255,0.25)"
                        : "rgba(255,255,255,0.52)",
                      "rgba(255,255,255,0)",
                    ]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ flex: 1 }}
                  />
                </Animated.View>
              ) : null}
              <View
                style={{
                  position: "absolute",
                  top: 1,
                  left: 20,
                  right: 20,
                  height: 1,
                  backgroundColor: "rgba(255,255,255,0.65)",
                }}
              />
            </View>
          </LinearGradient>
        </Animated.View>
        <Animated.View
          renderToHardwareTextureAndroid
          needsOffscreenAlphaCompositing
          accessibilityElementsHidden={!back}
          importantForAccessibility={!back ? "no-hide-descendants" : "auto"}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            backfaceVisibility: "hidden",
            opacity: turn.interpolate({
              inputRange: [0, 0.5, 0.501, 1],
              outputRange: [0, 0, 1, 1],
            }),
            transform: [
              { perspective: 1200 },
              {
                rotateY: turn.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["180deg", "360deg"],
                }),
              },
            ],
          }}
        >
          <LinearGradient colors={palette.gradient} style={face}>
            <View
              testID="membership-back-content"
              onLayout={measureFace("back")}
              style={{ gap: 8 }}
            >
              <Text
                style={{ color: palette.ink, fontSize: 20, fontWeight: "700" }}
              >
                Your Club pass
              </Text>

              <View
                onLayout={(event) =>
                  setBarcodeWidth(event.nativeEvent.layout.width)
                }
                style={{
                  backgroundColor: "#FFFFFF",
                  paddingVertical: 12,
                  alignItems: "center",
                  borderRadius: 12,
                  marginVertical: 8,
                }}
              >
                <View
                  accessible={false}
                  style={{ flexDirection: "row", height: 78 }}
                >
                  {moduleWidth > 0
                    ? Array.from(modules, (bit, index) => (
                        <View
                          key={index}
                          style={{
                            width: moduleWidth,
                            height: 78,
                            backgroundColor:
                              bit === "1" ? "#000000" : "#FFFFFF",
                          }}
                        />
                      ))
                    : null}
                </View>
                <Text style={{ color: "#222222", fontSize: 10, marginTop: 8 }}>
                  {code}
                </Text>
              </View>
              <Text
                style={{ color: palette.ink, fontWeight: "700", fontSize: 13 }}
              >
                {name} / {tier}
              </Text>
              <Text style={{ color: palette.accent, fontSize: 12 }}>
                Tap to flip back
              </Text>
            </View>
          </LinearGradient>
        </Animated.View>
      </Pressable>
    </View>
  );
}
