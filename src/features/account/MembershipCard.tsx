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
    borderRadius: 26,
    padding: 20,
    gap: 8,
    minHeight: faceHeight,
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
          borderRadius: 26,
          shadowColor: "#21131B",
          shadowOpacity: 0.32,
          shadowRadius: 22,
          shadowOffset: { width: 0, height: 13 },
          elevation: 10,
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
              <View
                style={{
                  position: "absolute",
                  width: 340,
                  height: 340,
                  right: -150,
                  top: -210,
                  borderRadius: 170,
                  borderWidth: 28,
                  borderColor: "rgba(255,255,255,0.18)",
                  transform: [{ scaleX: 1.5 }, { rotate: "-25deg" }],
                }}
              />
              <View
                style={{
                  position: "absolute",
                  left: 2,
                  right: 2,
                  top: 2,
                  bottom: 2,
                  borderRadius: 24,
                  borderWidth: 1,
                  borderTopColor: "rgba(255,255,255,0.9)",
                  borderLeftColor: "rgba(255,255,255,0.6)",
                  borderRightColor: "rgba(0,0,0,0.10)",
                  borderBottomColor: "rgba(0,0,0,0.22)",
                }}
              />
            </View>
            <View
              testID="membership-front-content"
              onLayout={measureFace("front")}
              style={{ gap: 8 }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    color: palette.ink,
                    fontSize: 12,
                    letterSpacing: 1.5,
                    fontWeight: "700",
                  }}
                >
                  CAKE CITY CLUB
                </Text>
                <Ionicons name="diamond" size={25} color={palette.accent} />
              </View>
              <Text
                style={{ color: palette.ink, fontSize: 22, fontWeight: "700" }}
              >
                {tier} membership
              </Text>
              <Text
                style={{
                  color: palette.ink,
                  fontSize: 32,
                  lineHeight: 39,
                  fontWeight: "800",
                }}
              >
                {points.toLocaleString()}{" "}
                <Text style={{ fontSize: 16 }}>
                  {points === 1 ? "point" : "points"}
                </Text>
              </Text>
              <Text style={{ color: palette.muted, fontSize: 12 }}>
                {progress
                  ? `${progress.current} of ${progress.total} purchases to ${progress.target}`
                  : points >= minimumRedemption
                    ? "Your next reward is ready to explore"
                    : `${minimumRedemption - points} ${minimumRedemption - points === 1 ? "point" : "points"} to your next reward`}
              </Text>
              <MilestoneProgressBar
                current={
                  progress?.current ?? Math.min(minimumRedemption, points)
                }
                total={progress?.total ?? minimumRedemption}
                label={
                  progress
                    ? `${progress.current} of ${progress.total} purchases to ${progress.target}`
                    : "Progress to your next reward"
                }
                color={palette.accent}
                trackColor="rgba(100,110,125,0.22)"
              />
              {progress ? (
                <Text style={{ color: palette.muted, fontSize: 12 }}>
                  {progress.next}
                </Text>
              ) : null}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  gap: 12,
                  marginTop: 4,
                }}
              >
                <Text style={{ color: palette.ink, fontSize: 12 }}>
                  Points value {money(points * pointValue)}
                </Text>
                <Text style={{ color: palette.ink, fontSize: 12 }}>
                  {rewards} issued rewards
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{ color: palette.ink, fontWeight: "700", flex: 1 }}
                >
                  {name}
                </Text>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
                >
                  <Text style={{ color: palette.muted, fontSize: 11 }}>
                    Tap to flip
                  </Text>
                  <Ionicons
                    name="sync-outline"
                    size={18}
                    color={palette.accent}
                  />
                </View>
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
              <Text style={{ color: palette.muted, fontSize: 12 }}>
                Your membership, ready at the counter.
              </Text>
              <View
                onLayout={(event) =>
                  setBarcodeWidth(event.nativeEvent.layout.width)
                }
                style={{
                  backgroundColor: "#FFFFFF",
                  paddingVertical: 16,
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
