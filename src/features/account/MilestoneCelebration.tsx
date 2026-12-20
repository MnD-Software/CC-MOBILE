import { useConfettiLayer } from "@/components/ui/ConfettiLayer";
import { CELEBRATION_DURATION } from "@/components/ui/celebration-motion";
import { MedalSeal } from "./ClubJourney";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { LinearGradient } from "expo-linear-gradient";
import { router, usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { useMotionAccessibilityPreference } from "@/design/useReducedMotion";
import { purchaseTestOrigin } from "@/features/purchase-test/client";
import { usePurchasePreview } from "@/features/purchase-test/usePurchasePreview";
import { useTheme } from "@/theme/ThemeProvider";
import { clubApi } from "./club-api";
import { membershipPalette } from "./member-card";
import { MilestoneTracker } from "./milestones";

type Celebration = {
  tier: string;
  owner: string;
  id: string;
  kind?: string;
  points?: number;
  reference?: string;
};

/** Lives above navigation so a confirmed milestone follows the member between screens. */
export function MilestoneCelebrationObserver() {
  const pathname = usePathname();
  const client = useQueryClient();
  const origin = purchaseTestOrigin();
  const { customer } = useAuth();
  const preview = usePurchasePreview();
  const live = useQuery({
    queryKey: ["club", customer?.id, origin],
    queryFn: ({ signal }) => clubApi.overview(signal),
    enabled: !origin && Boolean(customer),
    staleTime: 60_000,
    retry: false,
    refetchInterval: 20_000,
  });
  const tracker = useRef(new MilestoneTracker());
  const owner = origin
    ? preview.data
      ? `${origin}:${customer?.id ?? "guest"}:${preview.data.history.at(-1)?.id ?? "new"}`
      : null
    : customer && live.data
      ? customer.id
      : null;
  const tier = origin ? preview.data?.membership.tier : live.data?.tier;
  const [queued, setQueued] = useState<Celebration | null>(null);
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const sequence = useRef(0);
  const dismissed = useRef(new Set<string>());
  const saving = useRef(false);
  const [pending, setPending] = useState(false);
  const [ackError, setAckError] = useState("");
  useEffect(() => {
    if (!origin && live.data?.celebrations && owner) {
      const next = live.data.celebrations.find(
        (event) =>
          !dismissed.current.has(event.id) && event.id !== celebration?.id,
      );
      if (next && !celebration) setQueued({ ...next, owner });
      return;
    }
    const achieved = tracker.current.update(
      owner && tier ? { owner, tier } : null,
    );
    if (achieved && owner)
      setQueued({
        tier: achieved,
        owner,
        id: `${++sequence.current}-${achieved}`,
      });
  }, [owner, tier, live.data?.celebrations, celebration?.id, origin]);
  useEffect(() => {
    if (celebration && celebration.owner !== owner) setCelebration(null);
    if (!queued) return;
    if (queued.owner !== owner) {
      setQueued(null);
      return;
    }
    const timer = setTimeout(() => {
      setCelebration(queued);
      setQueued(null);
    }, 1500);
    return () => clearTimeout(timer);
  }, [owner, pathname, queued, celebration]);
  async function acknowledge(view = false) {
    if (!celebration || saving.current) return;
    setAckError("");
    if (celebration.kind) {
      saving.current = true;
      setPending(true);
      try {
        await api.post(
          `/v1/club/celebrations/${encodeURIComponent(celebration.id)}/ack`,
          {},
          { auth: true },
        );
      } catch {
        setAckError("Your celebration could not be saved. Please try again.");
        return;
      } finally {
        saving.current = false;
        setPending(false);
      }
      dismissed.current.add(celebration.id);
      void client.invalidateQueries({ queryKey: ["club"] });
    }
    const id = celebration.id;
    setCelebration(null);
    if (view)
      router.navigate({
        pathname: "/(tabs)/loyalty",
        params: { milestone: id },
      });
  }
  return celebration ? (
    <MilestoneCelebration
      key={celebration.id}
      tier={celebration.tier}
      first={celebration.kind === "first_points"}
      points={celebration.points}
      pending={pending}
      error={ackError}
      onClose={() => void acknowledge()}
      onView={() => void acknowledge(true)}
    />
  ) : null;
}

export function MilestoneCelebration({
  tier,
  onClose,
  onView,
  first = false,
  pending = false,
  points,
  error,
}: {
  tier: string;
  onClose: () => void;
  onView: () => void;
  first?: boolean;
  pending?: boolean;
  points?: number;
  error?: string;
}) {
  const { colors } = useTheme();
  const palette = membershipPalette(tier);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { reduceMotion: reduce, isResolved } =
    useMotionAccessibilityPreference();
  const register = useConfettiLayer();
  const motion = useRef(new Animated.Value(0)).current;
  const title = first
    ? points
      ? `+${points} Club ${points === 1 ? "point" : "points"}`
      : "Your first points!"
    : `${tier} unlocked!`;
  const subtitle = first
    ? "Your first points are in. See what you can earn next."
    : "Your new card is ready to flip.";
  const bottom = height < 500 ? insets.bottom + 10 : insets.bottom + 92;
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${title}. ${subtitle}`);
  }, [title, subtitle]);
  useEffect(() => {
    if (!isResolved || reduce) return;
    motion.setValue(0);
    const unregister = register?.(motion);
    const animation = Animated.timing(motion, {
      toValue: 1,
      duration: CELEBRATION_DURATION,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (finished) unregister?.();
    });
    return () => {
      animation.stop();
      unregister?.();
    };
  }, [reduce, isResolved, motion, register]);
  if (!isResolved) return null;
  return (
    <View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 30 }]}
    >
      <Animated.View
        testID="milestone-prompt"
        accessibilityLiveRegion="polite"
        style={{
          position: "absolute",
          bottom,
          width: Math.min(390, width - 32),
          maxHeight: height - bottom - insets.top - 12,
          alignSelf: "center",
          borderRadius: 28,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          shadowColor: "#21131B",
          shadowOpacity: 0.2,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 9 },
          elevation: 16,
          opacity: reduce
            ? 1
            : motion.interpolate({
                inputRange: [0, 0.055, 1],
                outputRange: [0, 1, 1],
              }),
          transform: reduce
            ? []
            : [
                {
                  translateY: motion.interpolate({
                    inputRange: [0, 0.035, 0.085, 1],
                    outputRange: [26, 6, 0, 0],
                  }),
                },
                {
                  scale: motion.interpolate({
                    inputRange: [0, 0.065, 0.105, 1],
                    outputRange: [0.95, 1.012, 1, 1],
                  }),
                },
              ],
        }}
      >
        <ScrollView
          bounces={false}
          style={{ borderRadius: 28 }}
          contentContainerStyle={{ padding: 18, gap: 14 }}
        >
          <View style={{ alignItems: "center", gap: 6 }}>
            <View
              style={{
                height: 90,
                width: 132,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {[-1, 1].map((side) => (
                <LinearGradient
                  key={side}
                  colors={palette.gradient}
                  style={{
                    position: "absolute",
                    width: 18,
                    height: 42,
                    top: 45,
                    borderBottomLeftRadius: 4,
                    borderBottomRightRadius: 4,
                    transform: [
                      { translateX: side * 13 },
                      { rotate: `${-side * 21}deg` },
                    ],
                  }}
                />
              ))}
              <View
                style={{ transform: [{ translateY: -7 }, { scale: 1.36 }] }}
              >
                <MedalSeal tier={tier} />
              </View>
              <Ionicons
                name="sparkles"
                size={21}
                color={colors.brandStrong}
                style={{ position: "absolute", top: 9, right: 5 }}
              />
              <Ionicons
                name="star"
                size={13}
                color={colors.accentStrong}
                style={{ position: "absolute", bottom: 20, left: 4 }}
              />
              <Ionicons
                name="sparkles"
                size={14}
                color={colors.sunshineStrong}
                style={{ position: "absolute", top: 15, left: 12 }}
              />
            </View>
            <Text
              style={{
                color: colors.brandStrong,
                fontSize: 11,
                fontWeight: "700",
                letterSpacing: 1.6,
              }}
            >
              CAKE CITY CLUB
            </Text>
            <Text
              accessibilityRole="header"
              style={{
                color: colors.ink,
                fontSize: 25,
                fontWeight: "700",
                letterSpacing: -0.6,
                textAlign: "center",
              }}
            >
              {title}
            </Text>
            <Text
              style={{
                color: colors.muted,
                fontSize: 14,
                lineHeight: 20,
                maxWidth: 260,
                textAlign: "center",
              }}
            >
              {subtitle}
            </Text>
          </View>
          {error ? (
            <Text
              accessibilityRole="alert"
              style={{ color: colors.error, textAlign: "center" }}
            >
              {error}
            </Text>
          ) : null}
          <Button
            loading={pending}
            disabled={pending}
            label={first ? "Reveal my Club card" : "View new card"}
            onPress={onView}
          />
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss milestone celebration"
          disabled={pending}
          onPress={onClose}
          style={({ pressed }) => ({
            position: "absolute",
            top: 7,
            right: 7,
            width: 44,
            height: 44,
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.55 : 1,
          })}
        >
          <Ionicons name="close-circle" color={colors.muted} size={25} />
        </Pressable>
      </Animated.View>
    </View>
  );
}
