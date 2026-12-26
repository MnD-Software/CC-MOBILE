import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { svgUri } from "@/components/ui/svg-uri";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/ui/Typography";
import { ConfettiBurst } from "@/components/ui/ConfettiBurst";
import { GIFT_DURATION } from "@/components/ui/celebration-motion";
import { performHaptic } from "@/design/haptics";
import { useReducedMotion } from "@/design/useReducedMotion";
import { GiftArtwork, giftFinish } from "./GiftArtwork";

type Present = {
  code?: string;
  amount_minor: number;
  gift_sender?: string;
  gift_style?: string;
  gift_message?: string;
  description?: string;
};
type Props = {
  gift: Present;
  count: number;
  active: boolean;
  preview?: boolean;
  onHide: () => void;
  onRead: () => void;
};

const foil = ["#C38938", "#FFE7A2", "#FFF9D9", "#EDBB64", "#FFEAAC"] as const;
const platinum = [
  "#98A5BE",
  "#E2EBFE",
  "#FFFFFF",
  "#BED1E6",
  "#EEF5FF",
] as const;
const native = Platform.OS !== "web";
const ease = Easing.bezier(0.18, 0.81, 0.24, 1);
// One transparent layer keeps the foil arcs and pinlights off the animation thread.
const stageArt = {
  uri: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="440" height="900" viewBox="0 0 440 900">
<defs>
<radialGradient id="bloom"><stop stop-color="#ed9553" stop-opacity=".37"/><stop offset=".53" stop-color="#b54650" stop-opacity=".22"/><stop offset="1" stop-color="#6b2140" stop-opacity="0"/></radialGradient>
<linearGradient id="silk" x2="1" y2="0"><stop stop-color="#ffce75" stop-opacity=".04"/><stop offset=".43" stop-color="#f9c77c" stop-opacity=".32"/><stop offset="1" stop-color="#f78762" stop-opacity=".03"/></linearGradient>
</defs>
<ellipse cx="220" cy="438" rx="350" ry="380" fill="url(#bloom)"/>
<g fill="none" stroke="url(#silk)" stroke-width=".7">
${Array.from({ length: 7 }, (_, i) => `<path d="M-30 ${134 + i * 8} Q ${180 + i * 15} ${193 + i * 4} 470 ${16 - i * 10} M-30 ${850 + i * 12} Q ${186 - i * 12} ${654 + i * 6} 470 ${714 + i * 7}"/>`).join("")}
</g>
<g fill="#ffe5a9">
${Array.from({ length: 88 }, (_, i) => {
  const x = (i * 179 + 13) % 440,
    y = (i * 283 + 27) % 900;
  if (x > 48 && x < 392 && y > 246 && y < 686) return "";
  return i % 9 === 0
    ? `<path opacity=".81" transform="translate(${x} ${y}) scale(${0.48 + (i % 4) * 0.12})" d="M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9"/>`
    : `<circle cx="${x}" cy="${y}" r="${0.55 + (i % 3) * 0.34}" opacity="${0.22 + (i % 5) * 0.11}"/>`;
}).join("")}
</g></svg>`),
};
function timing(
  value: Animated.Value,
  toValue: number,
  duration: number,
  easing = ease,
) {
  return Animated.timing(value, {
    toValue,
    duration,
    easing,
    useNativeDriver: native,
    isInteraction: false,
  });
}

function Glint({ motion, width }: { motion: Animated.Value; width: number }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        ...StyleSheet.absoluteFill,
        transform: [
          {
            translateX: motion.interpolate({
              inputRange: [0, 1],
              outputRange: [-width, width],
            }),
          },
          { rotate: "23deg" },
        ],
      }}
    >
      <LinearGradient
        colors={[
          "#FFFDF000",
          "#FFF8D533",
          "#FFFFFFA8",
          "#FFF4BD22",
          "#FFFDF000",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          width: "36%",
          height: "240%",
          top: "-70%",
          alignSelf: "center",
        }}
      />
    </Animated.View>
  );
}

// The same folded gold envelope appears on Home and catches the card on exit.
function Envelope() {
  return (
    <LinearGradient
      colors={["#A46920", "#FFECB3", "#F9C766"]}
      style={styles.envelope}
    >
      <LinearGradient
        colors={["#AD6522", "#FFD97B", "#FFF2BD"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.flap}
      />
      <View style={styles.seal}>
        <Ionicons name="sparkles" size={10} color="#FFE9AD" />
      </View>
    </LinearGradient>
  );
}
// Opening and dismissal share the same folded envelope as the Home button.
const folds = {
  uri: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="560" height="344" viewBox="0 0 280 172">
    <defs>
      <linearGradient id="side" x2=".9" y2=".2"><stop stop-color="#fbca70"/><stop offset=".45" stop-color="#fff0ba"/><stop offset="1" stop-color="#cb8036"/></linearGradient>
      <linearGradient id="front" x2=".25" y2="1"><stop stop-color="#bc712a"/><stop offset=".38" stop-color="#ffe49a"/><stop offset="1" stop-color="#ffcf73"/></linearGradient>
    </defs>
    <path d="M0 0L140 106L280 0V172H0Z" fill="url(#side)"/>
    <path d="M0 165L125 74Q140 63 155 74L280 165V172H0Z" fill="url(#front)" stroke="#ffeabc" stroke-width="2"/>
  </svg>`),
};
const flapArt = {
  uri: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="560" height="216" viewBox="0 0 280 108">
    <defs><linearGradient id="flap" x2=".16" y2="1"><stop stop-color="#ffce6b"/><stop offset=".46" stop-color="#fff0b6"/><stop offset="1" stop-color="#d4943b"/></linearGradient></defs>
    <path d="M0 0H280L151 102Q140 111 129 102Z" fill="url(#flap)" stroke="#fff1c5" stroke-width="2"/>
    <path d="M14 3L131 94Q140 101 149 94L266 3" fill="none" stroke="#b27938" stroke-opacity=".6" stroke-dasharray="3 2"/>
  </svg>`),
};

function Unseal({ motion, width }: { motion: Animated.Value; width: number }) {
  const w = Math.min(width * 0.74, 260),
    h = (w * 172) / 280;
  const lift = (inputRange: number[], outputRange: number[]) =>
    motion.interpolate({ inputRange, outputRange });
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      style={{
        position: "absolute",
        alignSelf: "center",
        top: "50%",
        marginTop: -h / 2,
        width: w,
        height: h,
        opacity: lift([0, 0.12, 0.54, 0.76, 1], [0, 1, 1, 0, 0]),
        transform: [
          { translateY: lift([0, 0.2, 0.41, 0.76, 1], [32, 0, 0, 152, 152]) },
          { scale: lift([0, 0.18, 0.52, 0.76, 1], [0.68, 1, 1, 0.87, 0.87]) },
        ],
      }}
    >
      <View
        style={[
          StyleSheet.absoluteFill,
          { overflow: "hidden", borderRadius: 10, backgroundColor: "#843624" },
        ]}
      >
        <Image
          source={folds}
          accessible={false}
          style={StyleSheet.absoluteFill}
          contentFit="fill"
        />
      </View>
      <Animated.View
        style={{
          position: "absolute",
          width: w,
          height: (h * 108) / 172,
          transformOrigin: "center top",
          transform: [
            { perspective: 850 },
            {
              rotateX: motion.interpolate({
                inputRange: [0, 0.2, 0.48, 1],
                outputRange: ["0deg", "0deg", "178deg", "178deg"],
              }),
            },
          ],
          opacity: lift([0, 0.36, 0.48, 1], [1, 1, 0, 0]),
        }}
      >
        <Image
          source={flapArt}
          accessible={false}
          style={StyleSheet.absoluteFill}
          contentFit="fill"
        />
      </Animated.View>
      <Animated.View
        style={{
          position: "absolute",
          alignSelf: "center",
          top: h * 0.53 - 22,
          opacity: lift([0, 0.16, 0.29, 1], [1, 1, 0, 0]),
          transform: [{ scale: lift([0, 0.16, 0.29, 1], [1, 1, 1.35, 1.35]) }],
        }}
      >
        <LinearGradient
          colors={["#F02865", "#8B073E", "#5C052C"]}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 2,
            borderColor: "#FFEDAB",
          }}
        >
          <Ionicons name="sparkles" size={20} color="#FFE9AD" />
        </LinearGradient>
      </Animated.View>
    </Animated.View>
  );
}

export function GiftArrival({
  gift,
  count,
  active,
  onHide,
  onRead,
  preview = false,
}: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [show, setShow] = useState(false);
  const closing = useRef(false);
  const drift = useRef(new Animated.Value(0)).current;
  const shine = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const exit = useRef(new Animated.Value(0)).current;
  const lights = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const narrow = height - insets.top - insets.bottom < 645;
  const finish = giftFinish(gift.gift_style);
  const trim = finish.ribbon === "silver" ? platinum : foil;
  const cardWidth = Math.min(368, width - 44);
  const bottom = Math.max(102, insets.bottom + 84);
  const note =
    gift.gift_message ??
    (gift.description?.startsWith("Single use on cakes.")
      ? ""
      : gift.description);
  useEffect(() => {
    if (!active || reduced || show) return;
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          timing(drift, 1, 2050, Easing.inOut(Easing.sin)),
          timing(drift, 0, 2050, Easing.inOut(Easing.sin)),
        ]),
        Animated.sequence([
          timing(shine, 1, 1180, Easing.inOut(Easing.quad)),
          Animated.delay(2920),
        ]),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      drift.setValue(0);
      shine.setValue(0);
    };
  }, [active, reduced, show, drift, shine]);
  useEffect(
    () => () => {
      [reveal, exit, burst, lights].forEach((v) => v.stopAnimation());
    },
    [reveal, exit, burst, lights],
  );
  function open() {
    if (show || closing.current) return;
    [exit, lights, burst].forEach((v) => v.setValue(0));
    reveal.setValue(reduced ? 1 : 0);
    setShow(true);
  }
  function play() {
    if (closing.current || reduced) return;
    void performHaptic("success");
    Animated.parallel([
      timing(reveal, 1, 1130, Easing.linear),
      Animated.sequence([
        Animated.delay(730),
        timing(lights, 1, 1080, Easing.inOut(Easing.quad)),
      ]),
      timing(burst, 1, GIFT_DURATION, Easing.linear),
    ]).start();
  }
  function close() {
    if (closing.current) return;
    closing.current = true;
    timing(exit, 1, reduced ? 100 : 540, Easing.inOut(Easing.cubic)).start(
      ({ finished }) => {
        closing.current = false;
        if (!finished) return;
        burst.stopAnimation();
        setShow(false);
        onRead();
      },
    );
  }
  const opening = (from: number, to: number) =>
    reveal.interpolate({
      inputRange: [0.37, 0.59, 0.77, 1],
      outputRange: [from, from + (to - from) * 0.67, to, to],
      extrapolate: "clamp",
    });
  const leaving = (from: number, to: number) =>
    exit.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  return (
    <>
      <Animated.View
        testID="gift-arrival"
        style={[
          styles.dock,
          {
            bottom,
            opacity: show ? 0 : 1,
            transform: [
              {
                translateY: drift.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -4],
                }),
              },
            ],
          },
        ]}
        pointerEvents={show ? "none" : "auto"}
      >
        <LinearGradient
          colors={foil}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.3 }}
          style={styles.ticket}
        >
          <LinearGradient
            colors={["#5F092D", "#AD084D", "#700331"]}
            start={{ x: 0, y: 1 }}
            end={{ x: 1, y: 0 }}
            style={styles.inner}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                preview
                  ? "Open your gift preview"
                  : count > 1
                    ? "Open a gift, " + count + " waiting"
                    : "Open your gift"
              }
              onPress={open}
              style={({ pressed }) => [
                styles.trigger,
                { opacity: pressed ? 0.78 : 1 },
              ]}
            >
              <Envelope />
              <View>
                <Text maxFontSizeMultiplier={1.3} style={styles.kicker}>
                  {preview
                    ? "PREVIEW"
                    : count > 1
                      ? count + " GIFTS"
                      : "FOR YOU"}
                </Text>
                <Text maxFontSizeMultiplier={1.3} style={styles.open}>
                  Open gift
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                preview ? "Dismiss gift preview" : "Hide rewards from Home"
              }
              onPress={onHide}
              style={styles.hide}
            >
              <Ionicons
                name="close"
                color="#FFF0D0"
                size={17}
                style={styles.closeIcon}
              />
            </Pressable>
          </LinearGradient>
          <Glint motion={shine} width={200} />
        </LinearGradient>
        <Ionicons
          pointerEvents="none"
          name="sparkles"
          color="#D99927"
          size={18}
          style={{ position: "absolute", top: -8, left: 0 }}
        />
      </Animated.View>
      {show ? (
        <Modal
          visible
          transparent
          animationType="none"
          onRequestClose={close}
          onShow={play}
          statusBarTranslucent
        >
          <View style={styles.stage} accessibilityViewIsModal>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: Animated.multiply(
                    reveal.interpolate({
                      inputRange: [0, 0.16, 1],
                      outputRange: [0, 1, 1],
                    }),
                    leaving(1, 0),
                  ),
                },
              ]}
            >
              <LinearGradient
                colors={finish.theme.stage}
                style={StyleSheet.absoluteFill}
              />
              <Image
                source={stageArt}
                accessible={false}
                contentFit="fill"
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
            {!reduced && active ? (
              <Animated.View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { opacity: leaving(1, 0) }]}
              >
                <ConfettiBurst gift motion={burst} testID="gift-sparkles" />
              </Animated.View>
            ) : null}
            <ScrollView
              bounces={false}
              contentContainerStyle={{
                flexGrow: 1,
                alignItems: "center",
                justifyContent: "center",
                paddingTop: insets.top + (narrow ? 8 : 18),
                paddingBottom: insets.bottom + (narrow ? 10 : 20),
              }}
              showsVerticalScrollIndicator={false}
            >
              <Animated.View
                style={{
                  width: cardWidth,
                  alignItems: "center",
                  opacity: Animated.multiply(
                    opening(0, 1),
                    exit.interpolate({
                      inputRange: [0, 0.48, 0.84, 1],
                      outputRange: [1, 1, 0, 0],
                    }),
                  ),
                  transform: reduced
                    ? []
                    : [
                        {
                          translateY: leaving(0, Math.min(220, height * 0.28)),
                        },
                        { scale: leaving(1, 0.24) },
                      ],
                }}
              >
                {!narrow ? (
                  <View style={styles.crest}>
                    <View style={styles.rule} />
                    <Ionicons name="sparkles" size={19} color={trim[1]} />
                    <View style={styles.rule} />
                  </View>
                ) : null}
                <Text
                  accessibilityRole="header"
                  style={[styles.headline, { fontSize: narrow ? 24 : 30 }]}
                >
                  A gift for you
                </Text>
                <Animated.View
                  style={{
                    width: "100%",
                    marginTop: narrow ? 14 : 24,
                    marginBottom: narrow ? 10 : 18,
                    transform: reduced
                      ? []
                      : [
                          { perspective: 950 },
                          { translateY: opening(118, 0) },
                          {
                            rotateX: reveal.interpolate({
                              inputRange: [0, 0.37, 0.78, 1],
                              outputRange: ["-24deg", "-24deg", "0deg", "0deg"],
                            }),
                          },
                          { scale: opening(0.57, 1) },
                        ],
                  }}
                >
                  <LinearGradient
                    colors={trim}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0.95, y: 1 }}
                    style={styles.frame}
                  >
                    <GiftArtwork
                      amount={gift.amount_minor / 100}
                      design={gift.gift_style}
                    />
                    <Glint width={cardWidth} motion={lights} />
                  </LinearGradient>
                  <Animated.View
                    style={[
                      styles.letter,
                      {
                        opacity: reveal.interpolate({
                          inputRange: [0, 0.63, 0.87, 1],
                          outputRange: [0, 0, 1, 1],
                        }),
                        transform: [
                          {
                            translateY: reveal.interpolate({
                              inputRange: [0, 0.63, 0.85, 1],
                              outputRange: [-56, -56, -4, 0],
                            }),
                          },
                        ],
                      },
                      narrow && {
                        paddingHorizontal: 14,
                        paddingTop: 14,
                        paddingBottom: 3,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.message,
                        narrow && { fontSize: 15, lineHeight: 20 },
                      ]}
                    >
                      {note?.trim() || "A little joy, just for you."}
                    </Text>
                    {!preview && gift.gift_sender ? (
                      <Text
                        style={[
                          styles.signature,
                          { color: trim[1] },
                          narrow && { marginTop: 7 },
                        ]}
                      >
                        From {gift.gift_sender}
                      </Text>
                    ) : null}
                  </Animated.View>
                </Animated.View>
                <Text style={styles.caption}>
                  {preview
                    ? "Private preview · No charge or credit"
                    : gift.code?.startsWith("gift-demo-")
                      ? "Saved in Club · Test checkout only"
                      : "Saved in Club · Gift cards · Received"}
                </Text>
                <Pressable
                  style={({ pressed }) => ({
                    marginTop: narrow ? 10 : 20,
                    opacity: pressed ? 0.82 : 1,
                  })}
                  accessibilityRole="button"
                  onPress={close}
                >
                  <LinearGradient
                    colors={trim}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={styles.done}
                  >
                    <Text
                      style={{
                        fontWeight: "600",
                        fontSize: 14,
                        color: "#421629",
                      }}
                    >
                      Done
                    </Text>
                    <Ionicons name="checkmark" size={16} color="#421629" />
                  </LinearGradient>
                </Pressable>
              </Animated.View>
            </ScrollView>
            {!reduced ? <Unseal motion={reveal} width={cardWidth} /> : null}
            {!reduced ? (
              <>
                <Animated.View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: width / 2 - 21,
                    top: height / 2 - 14,
                    opacity: exit.interpolate({
                      inputRange: [0, 0.43, 0.67, 0.89, 1],
                      outputRange: [0, 0, 1, 1, 0],
                    }),
                    transform: [
                      { translateY: leaving(0, height / 2 - bottom - 20) },
                      { translateX: leaving(0, width / 2 - 84) },
                      { scale: leaving(2.6, 0.7) },
                      {
                        rotate: exit.interpolate({
                          inputRange: [0, 1],
                          outputRange: ["-12deg", "7deg"],
                        }),
                      },
                    ],
                  }}
                >
                  <Envelope />
                </Animated.View>
              </>
            ) : null}
          </View>
        </Modal>
      ) : null}
    </>
  );
}
const styles = StyleSheet.create({
  dock: {
    position: "absolute",
    right: 14,
    zIndex: 13,
    shadowColor: "#8D490B",
    shadowOpacity: 0.24,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 10,
    elevation: 6,
    borderRadius: 27,
  },
  ticket: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 27,
    overflow: "hidden",
    padding: 1.5,
  },
  inner: { flexDirection: "row", alignItems: "center", borderRadius: 26 },
  closeIcon: {
    backgroundColor: "#FFFFFF21",
    padding: 4,
    borderRadius: 13,
    overflow: "hidden",
  },
  trigger: {
    paddingLeft: 12,
    paddingVertical: 7,
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  kicker: {
    color: "#FFE1A2",
    fontSize: 9,
    letterSpacing: 1.15,
    fontWeight: "800",
  },
  open: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
  hide: {
    minWidth: 44,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  envelope: {
    width: 42,
    height: 29,
    borderRadius: 5,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#B9712A",
  },
  flap: {
    width: 34,
    height: 34,
    position: "absolute",
    top: -20,
    transform: [{ rotate: "45deg" }],
    borderRadius: 5,
    borderColor: "#A86128",
    borderWidth: 1,
  },
  seal: {
    width: 16,
    height: 16,
    backgroundColor: "#94143D",
    borderWidth: 1,
    borderColor: "#FFF3BB",
    borderRadius: 8,
    marginTop: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  stage: { flex: 1, justifyContent: "center" },
  crest: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  rule: { width: 40, height: 1, backgroundColor: "#FFDC9059" },
  headline: {
    textAlign: "center",
    color: "#FFF4DA",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontWeight: "500",
    letterSpacing: 0.25,
  },
  frame: { zIndex: 1, borderRadius: 16, overflow: "hidden", padding: 1 },
  letter: {
    paddingHorizontal: 15,
    paddingTop: 21,
    paddingBottom: 5,
  },
  message: {
    textAlign: "center",
    fontSize: 17,
    lineHeight: 25,
    color: "#FFFAF0",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontStyle: "italic",
  },
  signature: {
    fontSize: 13,
    color: "#FFDA8C",
    fontWeight: "700",
    textAlign: "center",
    marginTop: 9,
  },
  caption: {
    maxWidth: 330,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 17,
    color: "#ECD5DB",
  },
  done: {
    minWidth: 148,
    minHeight: 46,
    paddingHorizontal: 23,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    borderRadius: 26,
  },
});
