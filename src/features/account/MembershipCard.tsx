import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Image,
  Pressable,
  View,
  PixelRatio,
  StyleSheet,
  type LayoutChangeEvent,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { CardReflection } from "@/components/ui/CardReflection";
import { CardFiligree } from "./CardFiligree";
import { useTheme } from "@/theme/ThemeProvider";
import { useReducedMotion } from "@/design/useReducedMotion";
import { money } from "@/features/commerce/contracts";
import {
  memberBarcode,
  barcodeModules,
  membershipPalette,
} from "./member-card";
import type { MilestoneProgress, clubMilestones } from "./milestones";
import { CardMilestones } from "./ClubJourney";
import { MilestoneProgressBar } from "./MilestoneProgressBar";

const logo = require("../../../assets/cake-city-logo.png");

function ClubCardHeader({
  ink,
  tier,
  rewards,
}: {
  ink: string;
  tier: string;
  rewards: number;
}) {
  // Equal side columns keep the engraving on the card's centre line for every tier.
  const edge = 1 / PixelRatio.get();
  const side = { flex: 1, minWidth: 0 };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      <View
        style={[side, { flexDirection: "row", alignItems: "center", gap: 4 }]}
      >
        <Ionicons name="ribbon" size={16} color={ink} />
        <Text
          style={{ color: ink, fontWeight: "700", fontSize: 13, flexShrink: 1 }}
        >
          {tier}
        </Text>
      </View>
      <View
        accessible
        accessibilityLabel="Cake City"
        pointerEvents="none"
        style={{ width: 68, height: 49 }}
      >
        {[
          { tintColor: "#FFFFFF", opacity: 0.8, offset: edge },
          { tintColor: "#160D17", opacity: 0.55, offset: -edge },
          { tintColor: ink, opacity: 0.85, offset: 0 },
        ].map(({ tintColor, opacity, offset }) => (
          <Image
            key={offset}
            source={logo}
            accessible={false}
            resizeMode="contain"
            fadeDuration={0}
            style={{
              position: "absolute",
              width: 68,
              height: 49,
              top: offset,
              tintColor,
              opacity,
            }}
          />
        ))}
      </View>
      <View style={[side, { alignItems: "flex-end" }]}>
        {rewards > 0 && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Ionicons name="gift-outline" size={16} color={ink} />
            <Text
              style={{
                color: ink,
                fontSize: 12,
                fontWeight: "600",
                flexShrink: 1,
              }}
            >
              {rewards} {rewards === 1 ? "reward" : "rewards"}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

export function MembershipCard({
  id,
  memberNumber,
  name,
  tier,
  colourTier,
  points,
  pointValue,
  rewards,
  milestones = [],
  progress,
  revealToken,
  minimumRedemption = 100,
}: {
  id: string;
  memberNumber?: string;
  name: string;
  tier: string;
  colourTier?: string;
  points: number;
  pointValue: number;
  rewards: number;
  milestones?: ReturnType<typeof clubMilestones>;
  progress?: MilestoneProgress;
  revealToken?: string;
  minimumRedemption?: number;
}) {
  const { highContrast, isDark } = useTheme();
  const [faceHeights, setFaceHeights] = useState({ front: 0, back: 0 });
  const faceHeight = Math.max(200, faceHeights.front, faceHeights.back);
  const verticalPadding = 9;
  const [back, setBack] = useState(false);
  const [barcodeWidth, setBarcodeWidth] = useState(0);
  const turn = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!revealToken) return;
    setBack(false);
    turn.stopAnimation();
    turn.setValue(0);
  }, [revealToken, turn]);
  const palette = membershipPalette(colourTier || tier);
  const memberLabel =
    memberNumber && /^\d{8}$/.test(memberNumber)
      ? memberNumber.slice(0, 4) + " " + memberNumber.slice(4)
      : null;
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
  const measureFace =
    (side: "front" | "back") => (event: LayoutChangeEvent) => {
      // Measure natural content, never the surface whose minHeight this updates.
      // Include the surface's padding and border; snapshot before event recycling.
      const height = event.nativeEvent.layout.height;
      if (!Number.isFinite(height) || height <= 0) return;
      const measuredHeight = Math.ceil(height) + 2 * (verticalPadding + 1);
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
    paddingHorizontal: 14,
    paddingVertical: verticalPadding,
    gap: 8,
    minHeight: faceHeight,
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: palette.gradient[1],
    borderTopColor: "#FFFFFF90",
    borderBottomColor: palette.ink + "44",
  } as const;
  return (
    <View style={{ alignSelf: "center", width: "95%", maxWidth: 404 }}>
      <Pressable
        onPress={flip}
        accessibilityRole="button"
        accessibilityLabel={
          back
            ? "Show membership points"
            : "Flip membership card to show branch barcode"
        }
        accessibilityHint="Tap to turn your membership card"
        accessibilityValue={
          back
            ? {
                text: memberLabel
                  ? "Member " + memberLabel
                  : "Scan at the till",
              }
            : {
                text: [
                  tier,
                  points + " points",
                  money(points * pointValue),
                  rewards
                    ? rewards + (rewards === 1 ? " reward" : " rewards")
                    : undefined,
                  progress?.next,
                  ...milestones.map(
                    (level) =>
                      level.name + (level.remaining ? " locked" : " unlocked"),
                  ),
                ]
                  .filter(Boolean)
                  .join(". "),
              }
        }
        style={{
          minHeight: faceHeight,
          borderRadius: 21,
          shadowColor: isDark ? "#000000" : "#301721",
          shadowOpacity: isDark ? 0.46 : 0.21,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 8 },
          elevation: 7,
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
            {!highContrast && <CardFiligree />}
            <CardReflection active={!back} />
            <View
              testID="membership-front-content"
              onLayout={measureFace("front")}
              style={{
                gap: milestones.length ? 5 : 9,
                flexShrink: 0,
                width: "100%",
              }}
            >
              <ClubCardHeader ink={palette.ink} tier={tier} rewards={rewards} />
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  flexWrap: "wrap",
                  columnGap: 10,
                  rowGap: 2,
                }}
              >
                <Text
                  style={{
                    color: palette.ink,
                    fontSize: 26,
                    maxWidth: "100%",
                    flexShrink: 1,
                    letterSpacing: -0.7,
                    lineHeight: 31,
                    fontWeight: "700",
                  }}
                >
                  {points.toLocaleString()}{" "}
                  <Text
                    style={{
                      fontSize: 15,
                      letterSpacing: 0,
                      fontWeight: "600",
                    }}
                  >
                    pts
                  </Text>
                </Text>
                <Text
                  style={{
                    color: palette.muted,
                    fontSize: 12,
                    lineHeight: 17,
                    flexGrow: 1,
                    flexBasis: 112,
                    flexShrink: 1,
                    maxWidth: "100%",
                    textAlign: "right",
                  }}
                >
                  {money(points * pointValue)}
                </Text>
              </View>
              <View style={{ gap: 4 }}>
                <Text
                  style={{
                    color: palette.ink,
                    fontSize: 13,
                    fontWeight: "600",
                  }}
                >
                  {progress
                    ? progress.next
                    : points >= minimumRedemption
                      ? "Reward threshold reached"
                      : minimumRedemption - points + " pts to next reward"}
                </Text>
                <MilestoneProgressBar
                  current={
                    progress?.current ?? Math.min(minimumRedemption, points)
                  }
                  total={progress?.total ?? minimumRedemption}
                  label={
                    progress
                      ? (progress.unit === "KES"
                          ? "Qualifying spend in KES to "
                          : "Purchases to ") + progress.target
                      : "Progress to your next reward"
                  }
                  color={palette.accent}
                  trackColor={palette.ink + "26"}
                  active={!back}
                  stops={
                    progress ? milestones.map((level) => level.target) : []
                  }
                />
                <CardMilestones
                  levels={milestones}
                  tier={tier}
                  ink={palette.ink}
                  muted={palette.muted}
                  surface={palette.gradient[0]}
                />
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderColor: palette.muted + "52",
                  paddingTop: 6,
                }}
              >
                <Text
                  style={{
                    color: palette.ink,
                    fontWeight: "600",
                    fontSize: 14,
                    lineHeight: 20,
                    flexGrow: 1,
                    flexShrink: 1,
                    flexBasis: 120,
                    maxWidth: "100%",
                  }}
                >
                  {name}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    marginLeft: "auto",
                    maxWidth: "100%",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Ionicons name="sync-outline" size={17} color={palette.ink} />
                  <Text
                    style={{
                      color: palette.ink,
                      fontWeight: "600",
                      fontSize: 12,
                      flexShrink: 1,
                    }}
                  >
                    Flip card
                  </Text>
                </View>
              </View>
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
          <LinearGradient
            colors={palette.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0.85 }}
            style={face}
          >
            {!highContrast && <CardFiligree />}
            <View
              testID="membership-back-content"
              onLayout={measureFace("back")}
              style={{ gap: 6, flexShrink: 0, width: "100%" }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    flexShrink: 1,
                  }}
                >
                  <Ionicons name="ribbon" size={17} color={palette.ink} />
                  <Text
                    numberOfLines={1}
                    style={{
                      color: palette.ink,
                      fontWeight: "700",
                      fontSize: 15,
                      flexShrink: 1,
                    }}
                  >
                    {tier} Club
                  </Text>
                </View>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
                >
                  <Ionicons name="scan-outline" size={16} color={palette.ink} />
                  <Text
                    style={{
                      color: palette.ink,
                      fontSize: 12,
                      fontWeight: "600",
                    }}
                  >
                    Scan at the till
                  </Text>
                </View>
              </View>

              <View
                onLayout={(event) =>
                  setBarcodeWidth(event.nativeEvent.layout.width)
                }
                style={{
                  backgroundColor: "#FFFFFF",
                  paddingVertical: 9,
                  alignItems: "center",
                  borderRadius: 12,
                  marginVertical: 4,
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
                {memberLabel ? (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 9,
                      marginTop: 8,
                    }}
                  >
                    <Text
                      style={{
                        color: "#5D5057",
                        fontSize: 11,
                        fontWeight: "600",
                      }}
                    >
                      Member
                    </Text>
                    <Text
                      style={{
                        color: "#25191F",
                        fontSize: 14,
                        fontWeight: "700",
                        fontVariant: ["tabular-nums"],
                        letterSpacing: 1.4,
                      }}
                    >
                      {memberLabel}
                    </Text>
                  </View>
                ) : null}
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 7,
                  paddingTop: 4,
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    flex: 1,
                    color: palette.ink,
                    fontWeight: "700",
                    fontSize: 14,
                  }}
                >
                  {name}
                </Text>
                <Ionicons name="sync-outline" size={16} color={palette.ink} />
                <Text
                  style={{
                    color: palette.ink,
                    fontWeight: "700",
                    fontSize: 12,
                  }}
                >
                  Flip card
                </Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>
      </Pressable>
    </View>
  );
}
