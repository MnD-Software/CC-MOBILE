import { useDeviceTier } from "@/design/device-tier";
import { useEffect, useRef, useState } from "react";
import { Animated, Platform, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "@/components/ui/Typography";
import { useMotionAccessibilityPreference } from "@/design";

export function OrderMilestoneMarquee({
  labels,
  stage,
  active,
  backgroundColor,
}: {
  labels: string[];
  stage: number;
  active: boolean;
  backgroundColor: string;
}) {
  const { isResolved, reduceMotion: reduce } =
    useMotionAccessibilityPreference();
  const reduceMotion = useDeviceTier() === "lite" || reduce;
  const offset = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  useEffect(() => {
    offset.setValue(0);
    if (!isResolved || reduceMotion || !active || !width) return;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(1600),
        Animated.timing(offset, {
          toValue: -width,
          duration: width * 45,
          useNativeDriver: Platform.OS !== "web",
          isInteraction: false,
        }),
        Animated.timing(offset, {
          toValue: 0,
          duration: 0,
          useNativeDriver: Platform.OS !== "web",
          isInteraction: false,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [active, isResolved, reduceMotion, width, stage, offset]);
  const run = (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ flexDirection: "row", gap: 16, paddingRight: 16 }}
    >
      {labels.map((label, index) => {
        const complete = index < stage || stage === labels.length - 1;
        return (
          <View
            key={label}
            style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
          >
            <View
              style={{
                width: 5,
                height: 5,
                borderRadius: 3,
                backgroundColor: complete
                  ? "#86EFAC"
                  : index === stage
                    ? "#FFFFFF"
                    : "#AD7292",
              }}
            />
            <Text
              style={{
                color: complete
                  ? "#86EFAC"
                  : index === stage
                    ? "#FFFFFF"
                    : "#F5CBE2",
                fontWeight: complete || index === stage ? "800" : "500",
                fontSize: 11,
              }}
            >
              {complete ? `\u2713 ${label}` : label}
            </Text>
          </View>
        );
      })}
    </View>
  );
  return (
    <View
      accessibilityLabel={`Order milestones. Current stage: ${labels[stage]}`}
      style={{
        overflow: "hidden",
        backgroundColor,
        paddingHorizontal: 18,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: "rgba(255,255,255,0.15)",
      }}
    >
      {reduceMotion || !isResolved ? (
        <Text
          style={{
            color: stage === labels.length - 1 ? "#86EFAC" : "#FFFFFF",
            fontWeight: "700",
            fontSize: 12,
          }}
        >
          {labels[stage]}
        </Text>
      ) : (
        <Animated.View
          accessible={false}
          style={{
            flexDirection: "row",
            alignSelf: "flex-start",
            transform: [{ translateX: offset }],
          }}
        >
          {run}
          {run}
        </Animated.View>
      )}
      {!reduceMotion && isResolved ? (
        <>
          <LinearGradient
            pointerEvents="none"
            colors={[backgroundColor, `${backgroundColor}00`]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              position: "absolute",
              left: 0,
              top: 1,
              bottom: 0,
              width: 24,
            }}
          />
          <LinearGradient
            pointerEvents="none"
            colors={[`${backgroundColor}00`, backgroundColor]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              position: "absolute",
              right: 0,
              top: 1,
              bottom: 0,
              width: 24,
            }}
          />
        </>
      ) : null}
    </View>
  );
}
