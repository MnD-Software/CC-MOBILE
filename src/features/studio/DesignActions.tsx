import { changedDetails } from "./design-copy";
import { shareDesign } from "./share-design";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Text } from "@/components/ui/Typography";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useTheme } from "@/theme/ThemeProvider";
import { legacyDetails, savedScene } from "./SavedCakePreview";
import { ModelScene } from "./ModelScene";
import { sceneHtml } from "./cake-scene";
import { shareCakePortrait } from "./share-cake-portrait";

const tabs = ["whole", "angle", "slice", "macro"] as const;

type Draft = Parameters<typeof savedScene>[0];

export function DesignActions({
  draft,
  inline = false,
  original,
}: {
  draft: Draft;
  inline?: boolean;
  original?: Parameters<typeof changedDetails>[0] | null;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const sendGift = useRef(false);
  const [touching, setTouching] = useState(false);
  const { customer } = useAuth();
  return (
    <>
      {inline ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bring my cake to life"
          hitSlop={5}
          onPress={() => setOpen(true)}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 30,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            borderRadius: 15,
            backgroundColor: colors.brandLight,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <Ionicons name="sparkles" size={14} color={colors.brandStrong} />
          <Text
            style={{
              flexShrink: 1,
              textAlign: "center",
              fontSize: 11,
              fontWeight: "700",
              color: colors.brandStrong,
            }}
          >
            Bring to life
          </Text>
        </Pressable>
      ) : (
        <Button
          label="Bring my cake to life"
          variant="outline"
          size="sm"
          onPress={() => setOpen(true)}
        />
      )}
      <BottomSheet
        visible={open}
        slideFromBottom
        scrollEnabled={!touching}
        title="Your cake portrait"
        onClose={() => {
          setTouching(false);
          setOpen(false);
        }}
        onClosed={() => {
          if (!sendGift.current) return;
          sendGift.current = false;
          router.push(customer ? "/loyalty?gifts=send" : "/sign-in");
        }}
      >
        {open ? (
          <Portrait
            original={original}
            key={JSON.stringify([draft.name, draft.selections, draft.message])}
            draft={draft}
            onTouch={setTouching}
            onGift={() => {
              sendGift.current = true;
              setOpen(false);
            }}
          />
        ) : null}
      </BottomSheet>
    </>
  );
}

function Portrait({
  original,
  draft,
  onGift,
  onTouch,
}: {
  draft: Draft;
  original?: Parameters<typeof changedDetails>[0] | null;
  onGift: () => void;
  onTouch: (down: boolean) => void;
}) {
  const { colors } = useTheme();
  const [lighting, setLighting] = useState<"daylight" | "golden" | "soft">(
    "daylight",
  );
  const [expanded, setExpanded] = useState(false);
  const changes = original ? changedDetails(original, draft) : [];
  const { width, fontScale } = useWindowDimensions();
  const stackActions = width < 380 || fontScale > 1.05 || Platform.OS === "web";
  const [captureRequest, setCaptureRequest] = useState(0);
  const [ready, setReady] = useState(false);

  const [error, setError] = useState(false);
  const [shot, setShot] = useState<"whole" | "angle" | "slice" | "macro">(
    "whole",
  );
  const reduceMotion = useReducedMotion();
  const [served, setServed] = useState(false);
  const inside = shot === "slice" || shot === "macro";
  const [attempt, setAttempt] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState(false);
  const locked = useRef(false);
  const legacy = !draft.selections.decor_names;
  const details = useQuery({
    queryKey: [
      "saved-cake-details",
      draft.selections.cake,
      draft.selections.variant,
      draft.selections.extras,
    ],
    queryFn: ({ signal }) => legacyDetails(draft, signal),
    enabled: legacy,
    retry: false,
    staleTime: 60000,
  });
  const base = useMemo(() => {
    if (legacy && !details.data) return null;
    const config = {
      ...savedScene(draft, ["#F0C4D7", "#A8D8E1"], details.data),
      portraitView: "whole" as const,
    };
    return { config, html: sceneHtml(config, false, true) };
  }, [draft, legacy, details.data]);
  const scene = useMemo(
    () =>
      base && {
        ...base,
        config: {
          ...base.config,
          slice: inside,
          served: shot === "slice" && served,
          reduceMotion,
          lighting,
          portraitView: shot,
        },
      },
    [base, inside, shot, served, reduceMotion, lighting],
  );
  const highlight = useRef(new Animated.Value(0)).current;
  const [trackWidth, setTrackWidth] = useState(0);
  useEffect(() => {
    const motion = Animated.timing(highlight, {
      toValue: tabs.indexOf(shot),
      duration: reduceMotion ? 0 : 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    motion.start();
    return () => motion.stop();
  }, [shot, highlight, reduceMotion]);
  useEffect(() => {
    if (ready || error) return;
    const timer = setTimeout(() => setError(true), 15000);
    return () => clearTimeout(timer);
  }, [attempt, error, ready]);
  const unavailable =
    error || (legacy && !details.data && (details.isPaused || details.isError));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishCapture = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(
    () => () => {
      finishCapture();
      locked.current = false;
      onTouch(false);
    },
    [finishCapture, onTouch],
  );
  const failCapture = useCallback(() => {
    finishCapture();
    locked.current = false;
    setSharing(false);
    setShareError(true);
  }, [finishCapture]);
  const receivePicture = useCallback(
    async (image: string) => {
      if (!locked.current || !timer.current) return;
      finishCapture();
      try {
        await shareCakePortrait(image);
      } catch {
        setShareError(true);
      } finally {
        locked.current = false;
        setSharing(false);
      }
    },
    [finishCapture],
  );
  function share() {
    if (locked.current) return;
    locked.current = true;
    setSharing(true);
    setShareError(false);
    timer.current = setTimeout(failCapture, 12000);
    setCaptureRequest((n) => n + 1);
  }
  return (
    <View
      style={{
        gap: 12,
        width: "100%",
        maxWidth: expanded ? 680 : 410,
        alignSelf: "center",
      }}
    >
      <View
        onTouchStart={() => onTouch(true)}
        onTouchEnd={(event) => {
          if (!event.nativeEvent.touches.length) onTouch(false);
        }}
        onTouchCancel={() => onTouch(false)}
        style={{
          width: "100%",
          maxWidth: expanded ? 680 : 410,
          alignSelf: "center",
          aspectRatio: expanded ? 0.81 : 1,
          overflow: "hidden",
          backgroundColor: colors.surfaceRaised,
          borderRadius: 20,
          justifyContent: "center",
        }}
      >
        {unavailable ? (
          <Text style={{ padding: 20, textAlign: "center", color: colors.ink }}>
            We couldn’t render this design. Your sketch is unchanged.
          </Text>
        ) : scene ? (
          <ModelScene
            key={attempt}
            html={scene.html}
            config={scene.config}
            onPreviewImage={receivePicture}
            captureRequest={captureRequest}
            onPortraitReady={() => setReady(true)}
            onCaptureFailed={failCapture}
            onUnavailable={() => {
              if (locked.current) failCapture();
              setError(true);
            }}
          />
        ) : null}
        {ready && !unavailable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              expanded ? "Restore portrait" : "Expand portrait"
            }
            onPress={() => setExpanded((v) => !v)}
            disabled={sharing}
            style={{
              position: "absolute",
              right: 10,
              top: 10,
              backgroundColor: "#281B29AA",
              borderRadius: 22,
              width: 42,
              height: 42,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Ionicons
              name={expanded ? "contract-outline" : "expand-outline"}
              size={19}
              color="#FFFFFF"
            />
          </Pressable>
        ) : null}
      </View>
      {ready && !unavailable ? (
        <>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {(
              [
                ["daylight", "Daylight", "#E3BDC9"],
                ["golden", "Golden", "#E99B45"],
                ["soft", "Soft", "#9EBFDC"],
              ] as const
            ).map(([mode, label, tint]) => (
              <Pressable
                key={mode}
                disabled={sharing}
                accessibilityRole="button"
                accessibilityLabel={label + " lighting"}
                accessibilityState={{ selected: lighting === mode }}
                onPress={() => {
                  setLighting(mode);
                  setCaptureRequest(0);
                  setShareError(false);
                }}
                style={{
                  flex: 1,
                  minHeight: 40,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  flexDirection: "row",
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor:
                    lighting === mode ? colors.brandStrong : colors.border,
                  backgroundColor:
                    lighting === mode ? colors.brandLight : colors.surface,
                }}
              >
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: tint,
                  }}
                />
                <Text
                  style={{
                    fontWeight: "600",
                    fontSize: 12,
                    color: lighting === mode ? colors.brandStrong : colors.ink,
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          <View
            onLayout={(e) =>
              setTrackWidth(Math.max(0, e.nativeEvent.layout.width - 6))
            }
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 3,
              borderRadius: 18,
              backgroundColor: colors.surfaceRaised,
            }}
          >
            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: 3,
                top: 3,
                bottom: 3,
                width: trackWidth / 4,
                borderRadius: 16,
                backgroundColor: colors.brandLight,
                borderWidth: 1,
                borderColor: colors.brandStrong,
                transform: [
                  { translateX: Animated.multiply(highlight, trackWidth / 4) },
                ],
              }}
            />
            {(
              [
                ["whole", "Whole cake"],
                ["angle", "45\u00b0"],
                ["slice", "Cut slice"],
                ["macro", "Close-up"],
              ] as const
            ).map(([id, label]) => (
              <Pressable
                key={id}
                accessibilityRole="tab"
                accessibilityState={{
                  selected: shot === id,
                  disabled: sharing,
                }}
                disabled={sharing}
                onPress={() => {
                  if (shot === id) return;
                  setShareError(false);
                  setCaptureRequest(0);
                  setServed(false);
                  setShot(id);
                }}
                style={{
                  flex: 1,
                  minHeight: 38,
                  paddingHorizontal: 2,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 16,
                  backgroundColor: "transparent",
                }}
              >
                <Text
                  style={{
                    textAlign: "center",
                    fontSize: 12,
                    fontWeight: "700",
                    color: shot === id ? colors.brandStrong : colors.ink,
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Ionicons
              name="swap-horizontal-outline"
              color={colors.brandStrong}
              size={17}
            />
            <Text
              style={{
                color: colors.muted,
                fontSize: 12,
                textAlign: "center",
                flexShrink: 1,
              }}
            >
              {shot === "slice"
                ? served
                  ? "Drag the slice to turn it"
                  : "Drag to see the layers"
                : inside
                  ? "Drag to turn or tilt. Layers are illustrative."
                  : "Drag down for the top \u00b7 Pinch to zoom"}
            </Text>
            {shot === "slice" ? (
              <Button
                size="sm"
                variant="secondary"
                label={served ? "Return slice" : "Serve slice"}
                disabled={sharing}
                onPress={() => {
                  setShareError(false);
                  setCaptureRequest(0);
                  setServed((v) => !v);
                }}
              />
            ) : null}
          </View>
          <View
            style={{ flexDirection: stackActions ? "column" : "row", gap: 10 }}
          >
            <Button
              label={
                Platform.OS === "web" ? "Download picture" : "Share picture"
              }
              icon={
                <Ionicons
                  name={
                    Platform.OS === "web" ? "download-outline" : "share-outline"
                  }
                  size={17}
                  color="#FFF"
                />
              }
              style={stackActions ? undefined : { flex: 1 }}
              loading={sharing}
              disabled={sharing}
              onPress={share}
            />
            <Button
              label="Send a gift card"
              variant="outline"
              style={stackActions ? undefined : { flex: 1 }}
              icon={
                <Ionicons
                  name="gift-outline"
                  color={colors.brandStrong}
                  size={16}
                />
              }
              disabled={sharing}
              onPress={onGift}
            />
          </View>
          {original ? (
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              {changes.length
                ? "Your changes · " + changes.join(", ")
                : "Matches the shared design"}
            </Text>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            label={original ? "Share my version" : "Share editable copy"}
            disabled={sharing}
            onPress={() => shareDesign(draft)}
          />
          {shareError ? (
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: colors.muted }}
            >
              Couldn’t share this angle. Please try again.
            </Text>
          ) : null}
        </>
      ) : unavailable ? (
        <Button
          label="Try again"
          onPress={() => {
            setReady(false);
            setCaptureRequest(0);
            setShot("whole");
            setError(false);
            setAttempt((n) => n + 1);
            if (legacy && !details.data) void details.refetch();
          }}
        />
      ) : (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: colors.muted, fontSize: 14 }}
        >
          Setting the lights and rendering your cake…
        </Text>
      )}
    </View>
  );
}
