import { useMemo, useRef, useState } from "react";
import {
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
  type TextInputInstance,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { CakeElevation } from "./CakeElevation";
import { searchHeight, searchStyles } from "@/components/ui/search-styles";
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

/** Keep the customer's design visible even when a WebView loses its renderer. */
export function CakeStage({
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
  reviewHeight,
  focusTarget,
  messageEditor,
  onFinishWriting,
  onSearch,
  onPreviewImage,
}: {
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
  /** Match the build sheet snapshot while the scene is still being captured. */
  reviewHeight?: number;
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
  const [attempt, setAttempt] = useState(0);
  const capture = useRef<{ key: string; uri: string } | null>(null);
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
        quality: attempt ? "lite" : tier,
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
      attempt,
    ],
  );
  // The document is created once per mount; later changes stream into it.
  // Each view (compact or enlarged) opens on the design as it is now, then
  // later changes stream in, so closing the sheet never replays the build.
  const html = useMemo(() => sceneHtml(config), [expanded, attempt]);
  const fingerprint = JSON.stringify([
    designKey,
    name,
    colour,
    message,
    candles,
    sprinkles,
    sizeKg,
  ]);
  const remember = useMemo(
    () => (uri: string) => {
      capture.current = { key: fingerprint, uri };
      onPreviewImage?.(uri);
    },
    [fingerprint, onPreviewImage],
  );
  const fallback = attempt >= 2;
  const still =
    capture.current?.key === fingerprint ? capture.current.uri : null;
  const editor = (large: boolean) => {
    const h = reviewHeight ?? stageHeight(height, large, width);
    const fitEditor = !large && (writing || !!messageEditor);
    return (
      <GlassSurface
        style={{
          marginTop: reviewHeight ? 0 : 8,
          borderRadius: 24,
          overflow: "hidden",
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surfaceRaised,
          flex: fitEditor ? 1 : undefined,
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
        <View
          style={
            fitEditor
              ? { flex: 1, minHeight: 0, overflow: "hidden" }
              : { height: h }
          }
        >
          {fallback ? (
            <>
              {still ? (
                <LoadingImage
                  source={{ uri: still }}
                  contentFit="contain"
                  style={{ width: "100%", height: "100%" }}
                  accessibilityLabel="Your cake design"
                />
              ) : (
                <CakeElevation config={config} />
              )}
              <View style={{ position: "absolute", bottom: 6, right: 8 }}>
                <StageControl
                  role="button"
                  icon="refresh-outline"
                  label="Retry 3D preview"
                  onPress={() => setAttempt(0)}
                />
              </View>
            </>
          ) : (
            <ModelScene
              key={attempt}
              html={html}
              config={config}
              onPreviewImage={remember}
              onUnavailable={() => setAttempt(attempt + 1)}
            />
          )}
          {onSearch && !large && !writing && !reviewHeight ? (
            <FlavourSearchButton onPress={onSearch} />
          ) : null}
          <View
            style={{
              position: "absolute",
              display: reviewHeight ? "none" : "flex",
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
            display: writing || reviewHeight ? "none" : "flex",
            paddingVertical: 8,
            backgroundColor: colors.surface,
            gap: 8,
          }}
        >
          <Text
            numberOfLines={1}
            style={{ color: colors.muted, fontSize: 11, flex: 1 }}
          >
            {fallback
              ? "Design preview · Tap refresh for 3D"
              : messageEditor
                ? "Drag to rotate"
                : slice
                  ? "Illustrative layers · drag to turn, pinch to zoom"
                  : caption
                    ? `${caption} · drag to turn`
                    : "Drag to rotate · Pinch to zoom"}
          </Text>
          {!writing ? (
            <Text
              style={{
                color: colors.brandStrong,
                fontWeight: "800",
                fontSize: 13,
                flexShrink: 1,
              }}
            >
              {price}
            </Text>
          ) : null}
        </View>
        {messageEditor && !large ? (
          <View
            style={{
              paddingHorizontal: 10,
              paddingBottom: 8,
              backgroundColor: colors.surface,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                backgroundColor: colors.surfaceRaised,
                ...searchStyles.frame,
                borderWidth: writing ? 1 : searchStyles.frame.borderWidth,
                borderColor: writing ? colors.brandStrong : colors.border,
                paddingHorizontal: 12,
              }}
            >
              <TextInput
                {...messageEditor}
                ref={messageInput}
                testID="diy-on-cake-message"
                accessibilityLabel="Message on your cake"
                accessibilityHint="The preview updates as you type. Use Done to close the keyboard."
                placeholder="Write your cake message"
                placeholderTextColor={colors.muted}
                onFocus={(event) => {
                  setSlice(false);
                  messageEditor.onFocus?.(event);
                }}
                maxLength={32}
                disableFullscreenUI
                autoCorrect={false}
                autoCapitalize="sentences"
                returnKeyType="done"
                selectionColor={colors.brandStrong}
                cursorColor={colors.brandStrong}
                underlineColorAndroid="transparent"
                style={{
                  flex: 1,
                  minWidth: 0,
                  minHeight: searchHeight,
                  color: colors.ink,
                  fontSize: 16,
                  paddingVertical: 8,
                  paddingHorizontal: 0,
                }}
              />
              <Text
                style={{
                  color: colors.muted,
                  fontSize: 12,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {message.length}/32
              </Text>
            </View>
          </View>
        ) : null}
      </GlassSurface>
    );
  };
  return (
    <>
      <View
        testID="diy-fixed-preview"
        style={writing || messageEditor ? { flex: 1, minHeight: 0 } : undefined}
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
