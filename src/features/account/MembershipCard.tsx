import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  Platform,
  View,
  PixelRatio,
  useWindowDimensions,
  StyleSheet,
  type LayoutChangeEvent,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { CardReflection } from "@/components/ui/CardReflection";
import { CardFiligree } from "./CardFiligree";
import { useTheme } from "@/theme/ThemeProvider";
import { useMotionAccessibilityPreference } from "@/design/useReducedMotion";
import { money } from "@/features/commerce/contracts";
import {
  memberBarcode,
  barcodeModules,
  barcodeBars,
  clubLayout,
  membershipCardPalette,
} from "./member-card";
import type { MilestoneProgress, clubMilestones } from "./milestones";
import { CardMilestones } from "./ClubJourney";
import { MilestoneProgressBar } from "./MilestoneProgressBar";

const logo = require("../../../assets/cake-city-logo.png");

function ClubCardHeader({
  ink,
  tier,
  rewards = 0,
  logoWidth = 68,
  countOnly = false,
  scan = false,
}: {
  logoWidth?: number;
  countOnly?: boolean;
  scan?: boolean;
  ink: string;
  tier: string;
  rewards?: number;
}) {
  // Equal side columns keep the engraving on the card's centre line for every tier.
  const compact = logoWidth < 60;
  const logoHeight = Math.round((logoWidth * 49) / 68);
  const edge = 1 / PixelRatio.get();
  const side = { flex: 1, minWidth: 0 };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      <View
        style={[side, { flexDirection: "row", alignItems: "center", gap: 4 }]}
      >
        <Ionicons name="ribbon" size={compact ? 14 : 16} color={ink} />
        <Text
          style={{
            includeFontPadding: false,
            color: ink,
            fontWeight: "700",
            fontSize: compact ? 11 : 12,
            flexShrink: 1,
          }}
        >
          {tier}
        </Text>
      </View>
      <View
        accessible
        accessibilityLabel="Cake City"
        pointerEvents="none"
        style={{ width: logoWidth, height: logoHeight, flexShrink: 0 }}
      >
        {[
          { tintColor: "#FFFFFF", opacity: 0.8, offset: edge },
          { tintColor: "#160D17", opacity: 0.55, offset: -edge },
          { tintColor: ink, opacity: 1, offset: 0 },
        ].map(({ tintColor, opacity, offset }) => (
          <Image
            key={offset}
            source={logo}
            accessible={false}
            contentFit="contain"
            cachePolicy="memory-disk"
            transition={0}
            tintColor={tintColor}
            style={{
              position: offset === 0 ? "relative" : "absolute",
              width: logoWidth,
              height: logoHeight,
              top: offset,
              opacity,
            }}
          />
        ))}
      </View>
      <View style={[side, { alignItems: "flex-end" }]}>
        {scan ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Ionicons name="scan-outline" size={15} color={ink} />
            <Text
              style={{
                includeFontPadding: false,
                color: ink,
                fontSize: 11,
                fontWeight: "600",
                flexShrink: 1,
                textAlign: "right",
              }}
            >
              Scan at the till
            </Text>
          </View>
        ) : (
          rewards > 0 && (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Ionicons
                name="gift-outline"
                size={compact ? 14 : 16}
                color={ink}
              />
              <Text
                style={{
                  includeFontPadding: false,
                  color: ink,
                  fontSize: compact ? 11 : 12,
                  fontWeight: "600",
                  flexShrink: 1,
                }}
              >
                {rewards}
                {countOnly ? "" : rewards === 1 ? " reward" : " rewards"}
              </Text>
            </View>
          )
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
  const { width, height, fontScale } = useWindowDimensions();
  const layout = clubLayout(width, height);
  const { compact, vertical: verticalPadding } = layout;
  const faceHeight = Math.max(
    layout.minHeight,
    faceHeights.front,
    faceHeights.back,
  );
  const [back, setBack] = useState(false);
  const [barcodeWidth, setBarcodeWidth] = useState(0);
  const turn = useRef(new Animated.Value(0)).current;
  const { reduceMotion: reduced } = useMotionAccessibilityPreference();
  const animation = useRef<Animated.CompositeAnimation | null>(null);
  const android = Platform.OS === "android";
  const [turning, setTurning] = useState(false);
  // Keep both native interpolation graphs attached across palette, layout
  // and flip state changes. Only the visible half of each turn is painted.
  const rotation = useMemo(
    () => ({
      front: {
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
      },
      back: {
        opacity: turn.interpolate({
          inputRange: [0, 0.5, 0.501, 1],
          outputRange: [0, 0, 1, 1],
        }),
        transform: [
          { perspective: 1200 },
          {
            rotateY: turn.interpolate({
              inputRange: [0, 1],
              outputRange: ["-180deg", "0deg"],
            }),
          },
        ],
      },
    }),
    [turn],
  );
  useEffect(() => {
    return () => {
      const running = animation.current;
      animation.current = null;
      running?.stop();
    };
  }, []);
  useEffect(() => {
    if (!revealToken) return;
    const running = animation.current;
    animation.current = null;
    running?.stop();
    setBack(false);
    setTurning(false);
    turn.setValue(0);
  }, [revealToken, turn]);
  const palette = membershipCardPalette(
    colourTier || tier,
    Platform.OS,
    highContrast,
  );
  const memberLabel =
    memberNumber && /^\d{8}$/.test(memberNumber)
      ? memberNumber.slice(0, 4) + " " + memberNumber.slice(4)
      : null;
  const code = useMemo(() => memberBarcode(id), [id]);
  const modules = useMemo(() => barcodeModules(code), [code]);
  const bars = useMemo(() => barcodeBars(modules), [modules]);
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
    // Finish each turn before accepting another tap.
    if (animation.current) return;
    const next = !back;
    setBack(next);
    if (reduced) {
      turn.setValue(next ? 1 : 0);
      return;
    }
    setTurning(true);
    const running = Animated.timing(turn, {
      toValue: next ? 1 : 0,
      duration: 480,
      easing: Easing.inOut(Easing.ease),
      isInteraction: false,
      useNativeDriver: Platform.OS !== "web",
    });
    animation.current = running;
    running.start(() => {
      if (animation.current !== running) return;
      animation.current = null;
      setTurning(false);
    });
  };
  const face = {
    borderRadius: compact ? 17 : 21,
    paddingHorizontal: layout.gutter,
    paddingVertical: verticalPadding,
    gap: 8,
    minHeight: faceHeight,
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: palette.gradient[1],
    borderTopColor: "#FFFFFFC2",
    borderBottomColor: palette.ink + "62",
  } as const;
  return (
    <View
      style={{
        alignSelf: "center",
        width: compact ? "98%" : "95%",
        maxWidth: 396,
      }}
    >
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
          borderRadius: face.borderRadius,
          ...(!android && {
            shadowColor: isDark ? "#000000" : "#301721",
            shadowOpacity: isDark ? 0.46 : 0.21,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 8 },
            ...(Platform.OS === "ios" &&
              isDark &&
              !highContrast &&
              !turning && {
                shadowColor: palette.gradient[1],
                shadowOpacity: 0.26,
                shadowRadius: 13,
                shadowOffset: { width: 0, height: 4 },
              }),
          }),
        }}
      >
        <Animated.View
          renderToHardwareTextureAndroid={turning}
          accessibilityElementsHidden={back}
          importantForAccessibility={back ? "no-hide-descendants" : "auto"}
          style={{
            borderRadius: face.borderRadius,
            backgroundColor: palette.gradient[1],
            backfaceVisibility: "hidden",
            // Explicitly hide the reverse face on every platform. Android's
            // backfaceVisibility alone can leave native gradient children visible.
            ...rotation.front,
          }}
        >
          <LinearGradient
            colors={palette.gradient}
            locations={palette.locations}
            dither
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: palette.locations.length > 3 ? 0.72 : 1 }}
            style={face}
          >
            {!highContrast && <CardFiligree />}
            {!highContrast && (
              <CardReflection
                active={!back && !turning}
                turn={turn}
                radius={face.borderRadius}
              />
            )}
            {!highContrast && (
              <LinearGradient
                pointerEvents="none"
                colors={["#FFFFFF00", "#FFFFFF50", "#FFFFFF00"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  position: "absolute",
                  left: 12,
                  right: 12,
                  top: 1,
                  height: 1,
                }}
              />
            )}
            <View
              testID="membership-front-content"
              onLayout={measureFace("front")}
              style={{
                gap: milestones.length ? (compact ? 3 : 5) : 8,
                flexShrink: 0,
                width: "100%",
              }}
            >
              <ClubCardHeader
                ink={palette.ink}
                tier={tier}
                rewards={rewards}
                logoWidth={layout.logoWidth}
                countOnly={compact || fontScale > 1.15 || rewards > 99}
              />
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
                    includeFontPadding: false,
                    color: palette.ink,
                    fontSize: layout.points,
                    maxWidth: "100%",
                    flexShrink: 1,
                    letterSpacing: -0.7,
                    lineHeight: layout.points + 5,
                    fontWeight: "700",
                  }}
                >
                  {points.toLocaleString()}{" "}
                  <Text
                    style={{
                      includeFontPadding: false,
                      fontSize: layout.detail,
                      letterSpacing: 0,
                      fontWeight: "600",
                    }}
                  >
                    pts
                  </Text>
                </Text>
                <Text
                  style={{
                    includeFontPadding: false,
                    color: palette.muted,
                    fontSize: layout.detail,
                    lineHeight: 17,
                    flexGrow: 1,
                    flexBasis: compact ? 84 : 104,
                    flexShrink: 1,
                    maxWidth: "100%",
                    textAlign: "right",
                  }}
                >
                  {money(points * pointValue)}
                </Text>
              </View>
              <View style={{ gap: compact ? 3 : 4 }}>
                <Text
                  style={{
                    includeFontPadding: false,
                    color: palette.ink,
                    fontSize: layout.detail,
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
                  size={layout.medal}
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
                  paddingTop: compact ? 4 : 6,
                }}
              >
                <Text
                  style={{
                    includeFontPadding: false,
                    color: palette.ink,
                    fontWeight: "600",
                    fontSize: layout.detail,
                    lineHeight: layout.detail + 4,
                    flexGrow: 1,
                    flexShrink: 1,
                    flexBasis: compact ? 98 : 120,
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
                      includeFontPadding: false,
                      color: palette.ink,
                      fontWeight: "600",
                      fontSize: layout.detail,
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
          renderToHardwareTextureAndroid={turning}
          accessibilityElementsHidden={!back}
          importantForAccessibility={!back ? "no-hide-descendants" : "auto"}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            borderRadius: face.borderRadius,
            backgroundColor: palette.gradient[1],
            backfaceVisibility: "hidden",
            ...rotation.back,
          }}
        >
          <LinearGradient
            colors={palette.gradient}
            locations={palette.locations}
            dither
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0.85 }}
            style={face}
          >
            {!highContrast && <CardFiligree />}
            {!highContrast && (
              <CardReflection
                active={back && !turning}
                turn={turn}
                radius={face.borderRadius}
              />
            )}
            <View
              testID="membership-back-content"
              onLayout={measureFace("back")}
              style={{ gap: compact ? 3 : 5, flexShrink: 0, width: "100%" }}
            >
              <ClubCardHeader
                ink={palette.ink}
                tier={tier + " Club"}
                logoWidth={Math.round(layout.logoWidth * 0.75)}
                scan
              />

              <View
                onLayout={(event) =>
                  setBarcodeWidth(event.nativeEvent.layout.width)
                }
                style={{
                  backgroundColor: "#FFFFFF",
                  paddingVertical: compact ? 5 : 7,
                  alignItems: "center",
                  borderRadius: 12,
                  marginVertical: compact ? 1 : 2,
                }}
              >
                <View
                  accessible={false}
                  style={{
                    width: moduleWidth * modules.length,
                    height: layout.barcodeHeight,
                  }}
                >
                  {moduleWidth > 0
                    ? bars.map((bar) => (
                        <View
                          key={bar.start}
                          style={{
                            position: "absolute",
                            top: 0,
                            bottom: 0,
                            left: bar.start * moduleWidth,
                            width: bar.length * moduleWidth,
                            backgroundColor: "#000000",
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
                      marginTop: compact ? 3 : 5,
                    }}
                  >
                    <Text
                      style={{
                        includeFontPadding: false,
                        color: "#5D5057",
                        fontSize: 11,
                        fontWeight: "600",
                      }}
                    >
                      Member
                    </Text>
                    <Text
                      style={{
                        includeFontPadding: false,
                        color: "#25191F",
                        fontSize: layout.detail + 1,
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
                    includeFontPadding: false,
                    flex: 1,
                    color: palette.ink,
                    fontWeight: "700",
                    fontSize: layout.detail + 1,
                  }}
                >
                  {name}
                </Text>
                <Ionicons name="sync-outline" size={16} color={palette.ink} />
                <Text
                  style={{
                    includeFontPadding: false,
                    color: palette.ink,
                    fontWeight: "700",
                    fontSize: layout.detail,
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
