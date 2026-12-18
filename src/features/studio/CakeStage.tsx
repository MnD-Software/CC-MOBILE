import { useMemo, useRef, useState } from "react";
import {
  Pressable,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
  type TextInputInstance,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { useTheme } from "@/theme/ThemeProvider";
import { useMotionAccessibilityPreference } from "@/design/useReducedMotion";
import { useDeviceTier } from "@/design/device-tier";
import { ModelScene } from "./ModelScene";
import { cakeSceneConfig, sceneHtml, type CakeDesign } from "./cake-scene";
import { StageControl } from "./StageControl";
import { FlavourSearchButton } from "./FlavourSearchButton";
import { GlassSurface } from "@/components/storefront/GlassSurface";
import { useScreenActive } from "@/design/useScreenActive";
import { BottomSheet } from "@/components/ui/BottomSheet";

export function stageHeight(
  windowHeight: number,
  expanded: boolean,
  windowWidth = 430,
) {
  if (expanded) return Math.round(Math.min(420, windowHeight * 0.5));
  if (windowHeight < 640) return 112;
  if (windowWidth <= 380) return 132;
  return windowHeight < 700 ? 144 : 180;
}

/** Shape, tiers, icing and extras the studio passes through to the 3D cake. */
export type StageDesign = Pick<
  CakeDesign,
  | "shape"
  | "icing"
  | "border"
  | "tierColours"
  | "accent"
  | "candleStyle"
  | "digits"
  | "topper"
  | "flower"
  | "balloons"
>;

/**
 * The DIY preview is the live 3D illustration only (the owner removed the
 * "Real cake" photo option). The product photo is shown plainly only when
 * the phone cannot run 3D, so the stage is never left empty.
 */
export function CakeStage({
  image,
  name,
  colour,
  message,
  candles,
  sprinkles = false,
  sizeKg = null,
  price,
  design,
  caption,
  paused = false,
  writing = false,
  focusTarget,
  messageEditor,
  onFinishWriting,
  onSearch,
  onPreviewImage,
}: {
  image: string | null;
  name: string;
  colour: string;
  message: string;
  candles: boolean;
  sprinkles?: boolean;
  sizeKg?: number | null;
  price: string;
  design?: StageDesign;
  /** Real dimensions, e.g. "Ø 26 cm · serves 20". */
  caption?: string;
  /** Keep the scene mounted, but stop its motion while the customer types. */
  paused?: boolean;
  writing?: boolean;
  focusTarget?: "message" | "decor";
  messageEditor?: Pick<
    TextInputProps,
    "value" | "onChangeText" | "onFocus" | "onBlur" | "onSubmitEditing"
  >;
  onSearch?: () => void;
  onFinishWriting?: () => void;
  onPreviewImage?: (uri: string) => void;
}) {
  const { colors } = useTheme(),
    { height, width } = useWindowDimensions();
  const { reduceMotion } = useMotionAccessibilityPreference();
  const active = useScreenActive();
  const [slice, setSlice] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [guide, setGuide] = useState(false);
  const [topView, setTopView] = useState(false);
  const tier = useDeviceTier();
  const messageInput = useRef<TextInputInstance | null>(null);
  // Set when WebGL cannot start or the GPU drops it (common on budget phones).
  const [glFailed, setGlFailed] = useState(false);
  // Parents rebuild the design object each render; compare by value instead.
  const designKey = JSON.stringify(design ?? null);
  const config = useMemo(
    () =>
      cakeSceneConfig({
        ...design,
        colour,
        message,
        candles,
        sprinkles,
        flavour: name,
        sizeKg,
        slice: focusTarget ? false : slice,
        // The guide and top view belong to the enlarged preview only.
        guide: guide && expanded,
        view:
          focusTarget === "message"
            ? "message"
            : focusTarget === "decor"
              ? "front"
              : topView && expanded
                ? "top"
                : "orbit",
        reduceMotion: reduceMotion || !active || paused,
        backdrop: [colors.surface, colors.surfaceRaised],
        quality: tier,
      }),
    [
      designKey,
      colour,
      message,
      candles,
      sprinkles,
      name,
      sizeKg,
      slice,
      guide,
      topView,
      expanded,
      reduceMotion,
      active,
      paused,
      focusTarget,
      colors.surface,
      colors.surfaceRaised,
      tier,
    ],
  );
  // The document is created once per mount; later changes stream into it.
  // Each view (compact or enlarged) opens on the design as it is now, then
  // later changes stream in, so closing the sheet never replays the build.
  const html = useMemo(() => sceneHtml(config), [expanded]);
  const fallback = glFailed && image;
  const editor = (large: boolean) => {
    const h =
      messageEditor && !large
        ? Math.round(Math.min(300, height * 0.34))
        : stageHeight(height, large, width);
    return (
      <GlassSurface
        style={{
          marginTop: 8,
          borderRadius: 24,
          overflow: "hidden",
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surfaceRaised,
          shadowColor: "#51382D",
          shadowOpacity: 0.12,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
          elevation: 4,
          flex: writing ? 1 : undefined,
          minHeight: 0,
        }}
      >
        {large ? (
          <View
            style={{
              justifyContent: "center",
              paddingHorizontal: 12,
              minHeight: 44,
            }}
          >
            <Text
              numberOfLines={1}
              style={{ color: colors.ink, fontWeight: "800", fontSize: 12 }}
            >
              {name || "Your cake studio"}
            </Text>
          </View>
        ) : null}
        <View style={writing ? { flex: 1, minHeight: 72 } : { height: h }}>
          {fallback ? (
            <LoadingImage
              source={{ uri: image ?? "" }}
              contentFit="cover"
              style={{ width: "100%", height: "100%" }}
              accessibilityLabel={`Photo of ${name}`}
            />
          ) : (
            <ModelScene
              html={html}
              config={config}
              onPreviewImage={onPreviewImage}
              onUnavailable={() => setGlFailed(true)}
            />
          )}
          {onSearch && !large && !writing ? (
            <FlavourSearchButton onPress={onSearch} />
          ) : null}
          {messageEditor ? (
            <>
              <TextInput
                {...messageEditor}
                ref={messageInput}
                testID="diy-on-cake-message"
                accessibilityLabel="Message on your cake"
                accessibilityHint="Type to write directly on the cake. Use Done to close the keyboard."
                maxLength={32}
                disableFullscreenUI
                autoCorrect={false}
                autoCapitalize="sentences"
                returnKeyType="done"
                caretHidden
                selectionColor="transparent"
                underlineColorAndroid="transparent"
                style={{
                  position: "absolute",
                  width: 1,
                  height: 1,
                  bottom: 0,
                  left: 0,
                  color: "transparent",
                  backgroundColor: "transparent",
                  fontSize: 16,
                  padding: 0,
                }}
              />
              {!message || fallback ? (
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: 20,
                    right: 20,
                    top: "38%",
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      color: colors.ink,
                      backgroundColor: colors.surface,
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 14,
                      textAlign: "center",
                      fontWeight: "700",
                    }}
                  >
                    {message || "Use the pencil to write on your cake"}
                  </Text>
                </View>
              ) : null}
            </>
          ) : null}
          <View
            style={{
              position: "absolute",
              top: 4,
              right: 4,
              gap: 2,
              flexDirection: h < 160 || writing ? "row" : "column",
            }}
          >
            {!fallback ? (
              <StageControl
                icon="cut-outline"
                label="Show inside layers"
                active={slice && !focusTarget}
                onPress={() => {
                  onFinishWriting?.();
                  setSlice((v) => !v);
                }}
              />
            ) : null}
            {messageEditor && !large ? (
              <StageControl
                icon="pencil"
                label="Write on your cake"
                active={writing}
                role="button"
                onPress={() => {
                  setSlice(false);
                  messageInput.current?.focus();
                }}
              />
            ) : null}
            {!fallback && large ? (
              <>
                <StageControl
                  icon="resize-outline"
                  label="Show real size guide"
                  active={guide}
                  onPress={() => setGuide((v) => !v)}
                />
                <StageControl
                  icon="eye-outline"
                  label="View from the top"
                  active={topView}
                  onPress={() => setTopView((v) => !v)}
                />
              </>
            ) : null}
            <StageControl
              icon={large ? "contract-outline" : "expand-outline"}
              label={large ? "Shrink preview" : "Enlarge preview"}
              active={large}
              onPress={() => {
                onFinishWriting?.();
                setExpanded((v) => !v);
              }}
            />
          </View>
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 12,
            paddingVertical: writing ? 3 : 7,
            gap: 8,
          }}
        >
          <Text
            numberOfLines={1}
            style={{ color: colors.muted, fontSize: 10, flex: 1 }}
          >
            {messageEditor
              ? `${message.length}/32 · Pencil to write · Drag to turn`
              : fallback
                ? "3D isn't available on this phone · product photo"
                : slice
                  ? "Illustrative layers · drag to turn, pinch to zoom"
                  : caption
                    ? `${caption} · drag to turn`
                    : "Live 3D - drag to turn"}
          </Text>
          {!writing ? (
            <Text
              style={{
                color: colors.brandStrong,
                fontWeight: "800",
                fontSize: 12,
              }}
            >
              {price}
            </Text>
          ) : null}
        </View>
        {messageEditor && !writing && !large ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={message ? "Change message" : "Add your message"}
            onPress={() => {
              setSlice(false);
              messageInput.current?.focus();
            }}
            style={{
              minHeight: 44,
              marginHorizontal: 12,
              marginBottom: 10,
              borderRadius: 14,
              backgroundColor: colors.brandLight,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                color: colors.brandStrong,
                fontWeight: "800",
                fontSize: 13,
              }}
            >
              {message ? "Change message" : "Add your message"}
            </Text>
          </Pressable>
        ) : null}
      </GlassSurface>
    );
  };
  return (
    <>
      <View
        testID="diy-fixed-preview"
        style={writing ? { flex: 1, minHeight: 0 } : undefined}
        accessibilityLabel={
          name ? `Live cake preview: ${name}` : "Live cake preview"
        }
      >
        {expanded ? (
          <View style={{ height: stageHeight(height, false) + 38 }} />
        ) : (
          editor(false)
        )}
      </View>
      <BottomSheet
        visible={expanded}
        title="Your cake preview"
        onClose={() => setExpanded(false)}
      >
        {expanded ? editor(true) : null}
      </BottomSheet>
    </>
  );
}
