import { svgUri } from "../../components/ui/svg-uri";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppOpening, currentOpening } from "@/components/ui/app-opening";
import { Image } from "expo-image";
import { useReducedMotion } from "@/design/useReducedMotion";
import type { Valentine } from "./valentine-season";
import { mediaSource } from "./content";
import { ValentineFlowers } from "./ValentineFlowers";
const wine = "#730B29",
  rose = "#FFB6C7",
  paper = "#FFF5EC";
const serif = Platform.OS === "android" ? "serif" : "Georgia";
const photos: Record<string, number> = {
  "valentine-2027-love": require("../../../assets/signature/strawberry-gateau.avif"),
  "valentine-2027-friends": require("../../../assets/signature/blueberry-delight.avif"),
  "valentine-2027-me": require("../../../assets/signature/milk-chocolate.avif"),
};
const shape =
  "M200 264C174 231 23 174 23 91C23 3 139 -14 200 53C261 -14 377 3 377 91C377 174 226 231 200 264Z";
const frame = {
  uri: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280" width="1200" height="840">
 <path d="M0 0H400V280H0Z ${shape}" fill-rule="evenodd" fill="${wine}"/>
 <path d="${shape}" fill="none" stroke="#ffced2" stroke-width="5"/>
 <path d="${shape}" transform="translate(200 136) scale(1.044) translate(-200 -136)" stroke="#F9AABC" stroke-width="1.7" stroke-dasharray="2 6" stroke-linecap="round" fill="none"/>
 <path fill="#FFDBAE" d="M60 185Q60 211 79 211Q60 211 60 237Q60 211 41 211Q60 211 60 185M340 178Q340 197 355 197Q340 197 340 216Q340 197 325 197Q340 197 340 178M312 226Q312 238 321 238Q312 238 312 250Q312 238 303 238Q312 238 312 226"/>
 </svg>`),
};

export function ValentineSlide({
  entry,
  photo,
  onOpen,
}: {
  entry: Valentine;
  photo: string;
  onOpen: () => void;
}) {
  const creative = entry.story.creative;
  if (creative)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={entry.story.title + ". Explore cakes"}
        onPress={onOpen}
        style={({ pressed }) => [
          styles.slide,
          { backgroundColor: creative.ink, opacity: pressed ? 0.88 : 1 },
        ]}
      >
        <View
          style={{
            flexDirection: entry.story.variation === 1 ? "row-reverse" : "row",
            alignItems: "stretch",
          }}
        >
          <View
            style={{ flex: 1, padding: 16, gap: 10, justifyContent: "center" }}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: "700",
                color: creative.accent,
                letterSpacing: 1.2,
                textTransform: "uppercase",
              }}
            >
              {creative.name}
            </Text>
            <Text
              numberOfLines={4}
              style={{
                color: paper,
                fontFamily: serif,
                fontSize: 24,
                lineHeight: 27,
              }}
            >
              {entry.story.title}
            </Text>
            <Text
              style={{
                color: creative.accent,
                fontSize: 13,
                fontWeight: "600",
              }}
            >
              Shop cakes →
            </Text>
          </View>
          <View
            style={{
              width: "47%",
              minHeight: 188,
              overflow: "hidden",
              borderRadius: entry.story.variation === 2 ? 86 : 0,
            }}
          >
            <Image
              source={{ uri: photo }}
              accessible={false}
              contentFit="cover"
              style={StyleSheet.absoluteFill}
            />
          </View>
        </View>
      </Pressable>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={entry.story.title + ". Explore cakes"}
      onPress={onOpen}
      style={({ pressed }) => [styles.slide, pressed && { opacity: 0.88 }]}
    >
      <Image
        source={{ uri: photo }}
        accessible={false}
        cachePolicy="memory-disk"
        contentFit="cover"
        style={{ width: "100%", aspectRatio: 1.4 }}
      />
      <View style={styles.strip}>
        <Text style={styles.stripTitle}>
          Explore cakes for{" "}
          {entry.recipient === "Just me" ? "me" : entry.recipient.toLowerCase()}
        </Text>
        <Text style={styles.arrow}>→</Text>
      </View>
    </Pressable>
  );
}

type PickerProps = {
  entries: Valentine[];
  index: number;
  onSelect: (index: number) => void;
};
export function RecipientTabs({ entries, index, onSelect }: PickerProps) {
  if (entries.length < 2) return null;
  const creative = entries[0].story.creative;
  const color = creative?.ink ?? wine;
  return (
    <View
      style={[styles.tabs, creative && { backgroundColor: creative.accent }]}
    >
      {entries.map((e, i) => (
        <Pressable
          key={e.id}
          accessibilityRole="tab"
          accessibilityState={{ selected: index === i }}
          onPress={() => onSelect(i)}
          style={[styles.tab, index === i && { backgroundColor: color }]}
        >
          <Text style={[styles.label, { color: index === i ? paper : color }]}>
            {e.recipient}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function InvitationLink({
  onPress,
  entry,
}: {
  onPress: () => void;
  entry?: Valentine;
}) {
  const creative = entry?.story.creative;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.link,
        creative && { backgroundColor: creative.ink },
        pressed && { opacity: 0.8 },
      ]}
    >
      {(!creative || entry?.story.occasion === "valentines") && (
        <ValentineFlowers width={39} />
      )}
      <Text style={[styles.label, { color: paper, flex: 1 }]}>
        {creative?.name ?? "Valentine’s gift guide"}
      </Text>
      <Text
        style={{
          color: creative?.accent ?? rose,
          fontSize: 12,
          fontWeight: "600",
        }}
      >
        Explore →
      </Text>
    </Pressable>
  );
}

function Sparkles() {
  const reduced = useReducedMotion();
  const phase = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return;
    const drift = (toValue: number) =>
      Animated.timing(phase, {
        toValue,
        duration: 2050,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      });
    const loop = Animated.loop(Animated.sequence([drift(1), drift(0)]));
    loop.start();
    return () => loop.stop();
  }, [phase, reduced]);
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {[
        [-1, 7, 14],
        [1, 20, 22],
        [-1, 27, 10],
        [1, 4, 13],
      ].map(([direction, pos, size], i) => (
        <Animated.Text
          key={i}
          style={{
            position: "absolute",
            color: i % 2 ? rose : "#FFE4B7",
            fontSize: size,
            bottom: (pos + "%") as `${number}%`,
            [direction < 0 ? "left" : "right"]: i < 2 ? "24%" : "9%",
            transform: [
              {
                translateY: phase.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, direction * 8],
                }),
              },
              { rotate: direction * 18 + "deg" },
            ],
          }}
        >
          ♥
        </Animated.Text>
      ))}
    </View>
  );
}

export function InvitationCard({
  entries,
  index,
  onSelect,
  onClose,
  onShop,
}: { onClose: () => void; onShop: (id: string) => void } & PickerProps) {
  const current = entries[index] ?? entries[0];
  if (!current) return null;
  const creative = current.story.creative;
  if (creative)
    return (
      <View
        style={[
          styles.invitation,
          { backgroundColor: creative.ink, borderColor: creative.accent },
        ]}
      >
        <Image
          source={{ uri: mediaSource(current.story.image_url) }}
          contentFit="cover"
          accessible={false}
          style={{ width: "100%", aspectRatio: 1.35 }}
        />
        <Pressable
          accessibilityLabel="Close campaign"
          accessibilityRole="button"
          onPress={onClose}
          style={[
            styles.close,
            { top: 8, backgroundColor: creative.ink, borderRadius: 30 },
          ]}
        >
          <Text style={{ fontSize: 26, color: paper }}>×</Text>
        </Pressable>
        <View style={{ padding: 19, gap: 13 }}>
          <Text
            style={[
              styles.date,
              { textAlign: "center", color: creative.accent },
            ]}
          >
            {creative.name.toUpperCase()}
          </Text>
          <Text accessibilityRole="header" style={styles.head}>
            {current.story.title}
          </Text>
          {!!current.note && <Text style={styles.note}>{current.note}</Text>}
          <RecipientTabs entries={entries} index={index} onSelect={onSelect} />
          <Pressable
            accessibilityRole="button"
            onPress={() => onShop(current.id)}
            style={[styles.cta, { backgroundColor: creative.accent }]}
          >
            <Text
              style={{ color: creative.ink, fontWeight: "700", fontSize: 16 }}
            >
              Shop this collection →
            </Text>
          </Pressable>
        </View>
      </View>
    );
  return (
    <View style={styles.invitation}>
      <View style={styles.top}>
        <ValentineFlowers
          width={74}
          style={{ position: "absolute", left: -7, top: -3 }}
        />
        <Text style={styles.date}>CAKE CITY / 14 FEB</Text>
        <Pressable
          accessibilityLabel="Close Valentine’s invitation"
          accessibilityRole="button"
          onPress={onClose}
          style={styles.close}
        >
          <Text style={{ fontSize: 26, color: paper, lineHeight: 30 }}>×</Text>
        </Pressable>
      </View>
      <View
        style={{
          aspectRatio: 400 / 280,
          width: "100%",
          overflow: "hidden",
          backgroundColor: wine,
        }}
      >
        <Image
          source={photos[current.id]}
          accessible={false}
          contentFit="cover"
          contentPosition="center"
          transition={0}
          style={StyleSheet.absoluteFill}
        />
        <Image
          source={frame}
          contentFit="fill"
          transition={0}
          accessible={false}
          style={StyleSheet.absoluteFill}
        />
        <Sparkles />
      </View>
      <View style={{ paddingHorizontal: 18, paddingBottom: 21, gap: 13 }}>
        <Text accessibilityRole="header" style={styles.head}>
          {current.story.title}
        </Text>
        <Text style={styles.note}>{current.note}</Text>
        <RecipientTabs entries={entries} index={index} onSelect={onSelect} />
        <Pressable
          accessibilityRole="button"
          onPress={() => onShop(current.id)}
          style={({ pressed }) => [styles.cta, pressed && { opacity: 0.87 }]}
        >
          <Text style={{ color: wine, fontWeight: "700", fontSize: 16 }}>
            Shop this collection →
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
export function Invitation({
  entries,
  initial,
  onClose,
  onOpen,
}: {
  entries: Valentine[];
  initial: number;
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const [index, select] = useState(initial);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType={reduced ? "none" : "fade"}
      onRequestClose={onClose}
    >
      <View
        style={{ flex: 1, backgroundColor: "rgba(32,2,16,0.74)" }}
        accessibilityViewIsModal
      >
        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            alignItems: "center",
            paddingTop: insets.top + 12,
            paddingBottom: insets.bottom + 12,
          }}
        >
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={onClose}
          />
          <View style={{ width: Math.min(width - 28, 412) }}>
            <InvitationCard
              entries={entries}
              index={index}
              onSelect={select}
              onClose={onClose}
              onShop={(id) => {
                onClose();
                onOpen(id);
              }}
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

// Session-only. Closing the card or visiting another tab never counts as a launch.
let presented = 0;
export function useInvitation(eligible: boolean, active: boolean) {
  const opening = useAppOpening();
  const [showing, show] = useState(false);
  const open = () => {
    presented = currentOpening();
    show(true);
  };
  useEffect(() => {
    if (!active || !opening) {
      show(false);
      return;
    }
    if (!eligible || showing || presented === opening) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (
          currentOpening() !== opening ||
          presented === opening ||
          Keyboard.isVisible?.() ||
          TextInput.State?.currentlyFocusedInput?.()
        )
          return;
        open();
      }, 280);
    };
    schedule();
    const keyboard = Keyboard.addListener("keyboardDidHide", schedule);
    return () => {
      clearTimeout(timer);
      keyboard.remove();
    };
  }, [active, eligible, opening, showing]);
  return {
    showing: showing && active && opening > 0,
    open,
    close: () => show(false),
  };
}
const styles = StyleSheet.create({
  slide: { overflow: "hidden", borderRadius: 23, backgroundColor: wine },
  strip: {
    minHeight: 44,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stripTitle: { fontSize: 14, color: paper, fontWeight: "600", flex: 1 },
  arrow: { color: rose, fontSize: 24 },
  tabs: {
    borderRadius: 28,
    backgroundColor: "#FCE0E4",
    flexDirection: "row",
    padding: 3,
  },
  tab: {
    flex: 1,
    borderRadius: 25,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 13, fontWeight: "600", textAlign: "center" },
  link: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 10,
    minHeight: 44,
    borderRadius: 16,
    backgroundColor: wine,
    marginHorizontal: 14,
    marginBottom: 8,
    marginTop: 5,
  },
  invitation: {
    backgroundColor: wine,
    overflow: "hidden",
    borderRadius: 30,
    borderWidth: 1,
    borderColor: "#FFB4C7",
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
  },
  date: {
    color: "#FFCFD5",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2.4,
  },
  close: {
    position: "absolute",
    right: 6,
    top: 4,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  head: {
    fontFamily: serif,
    color: paper,
    fontSize: 36,
    textAlign: "center",
    letterSpacing: -1.3,
    fontStyle: "italic",
  },
  note: {
    fontSize: 15,
    lineHeight: 21,
    color: "#FFD5DD",
    textAlign: "center",
    marginTop: -6,
    marginBottom: 5,
  },
  cta: {
    borderRadius: 30,
    backgroundColor: paper,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 51,
  },
});
