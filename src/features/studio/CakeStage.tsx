import { type ReactNode, useMemo, useRef, useState } from "react";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useToast } from "@/components/ui/Commerce";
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
  // Scale smoothly between a short phone and a Plus-size portrait viewport.
  const byWidth = Math.round(windowWidth * 0.42);
  const byHeight = Math.round(windowHeight * 0.25) - 30;
  return Math.max(112, Math.min(180, byWidth, byHeight));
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
  portraitAction,
  paused = false,
  writing = false,
  reviewHeight,
  previewLimit,
  focusTarget,
  messageEditor,
  onFinishWriting,
  history,
  onSearch,
  onPreviewImage,
  onInteracting,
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
  portraitAction?: ReactNode;
  /** Keep the scene mounted, but stop its motion while the customer types. */
  paused?: boolean;
  writing?: boolean;
  /** Match the build sheet snapshot while the scene is still being captured. */
  reviewHeight?: number;
  /** Reserve space for a scrollable list of choices on short phones. */
  previewLimit?: number;
  focusTarget?: "message" | "decor";
  messageEditor?: Pick<
    TextInputProps,
    "value" | "onChangeText" | "onFocus" | "onBlur" | "onSubmitEditing"
  >;
  history?: { undo?: () => void; redo?: () => void };
  onSearch?: () => void;
  onFinishWriting?: () => void;
  onPreviewImage?: (uri: string) => void;
  onInteracting?: (active: boolean) => void;
}) {
  const { colors, isDark } = useTheme(),
    { height, width } = useWindowDimensions();
  const { reduceMotion } = useMotionAccessibilityPreference();
  const active = useScreenActive();
  const [slice, setSlice] = useState(false);
  const [served, setServed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [camera, setCamera] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const toast = useToast();
  const cameraOpen =
    camera && expanded && active && permission?.granted === true;
  const [guide, setGuide] = useState(false);
  const [topView, setTopView] = useState(false);
  const tier = useDeviceTier();
  const compact = width < 390 || height < 740;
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
        slice: !focusTarget && !reviewHeight && slice,
        served: served && slice && !focusTarget && !reviewHeight,
        // The size guide needs the extra space in the enlarged preview.
        guide: guide && expanded && !served,
        view:
          focusTarget === "message"
            ? "message"
            : focusTarget === "decor"
              ? "front"
              : topView && !reviewHeight && (expanded || !messageEditor)
                ? "top"
                : "orbit",
        autoRotate: !reviewHeight && !writing,
        reduceMotion: reduceMotion || !active || paused,
        backdrop: isDark ? ["#493641", "#211E28"] : ["#FFFDF9", "#F4E3EB"],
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
      served,
      guide,
      topView,
      !!messageEditor,
      expanded,
      reduceMotion,
      active,
      paused,
      writing,
      focusTarget,
      isDark,
      reviewHeight,
      tier,
      attempt,
    ],
  );
  // The document is created once per mount; later changes stream into it.
  // Each view (compact or enlarged) opens on the design as it is now, then
  // later changes stream in, so closing the sheet never replays the build.
  const html = useMemo(
    () => sceneHtml(config, cameraOpen),
    [expanded, attempt, cameraOpen],
  );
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
    const h =
      reviewHeight ??
      Math.min(
        stageHeight(height, large, width),
        large ? Infinity : (previewLimit ?? Infinity),
      );
    const fitEditor = !large && (writing || !!messageEditor);
    const horizontalTools = h < (large ? 196 : 150) || writing;
    return (
      <GlassSurface
        style={{
          marginTop: reviewHeight ? 0 : compact ? 5 : 7,
          borderRadius: compact ? 16 : 19,
          overflow: "hidden",
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: config.backdrop[1],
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
              {cameraOpen
                ? "Camera preview · approximate scale"
                : name || "Your cake studio"}
            </Text>
          </View>
        ) : null}
        <View
          onTouchStart={() => onInteracting?.(true)}
          onTouchEnd={(event) => {
            if (!event.nativeEvent.touches.length) onInteracting?.(false);
          }}
          onTouchCancel={() => onInteracting?.(false)}
          style={
            fitEditor
              ? { flex: 1, minHeight: 0, overflow: "hidden" }
              : { height: h }
          }
        >
          {cameraOpen && !fallback ? (
            <CameraView
              facing="back"
              style={{ position: "absolute", inset: 0 }}
              onMountError={() => {
                setCamera(false);
                toast("Camera unavailable. Showing your studio preview.");
              }}
            />
          ) : null}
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
              key={attempt + "-" + cameraOpen}
              html={html}
              transparent={cameraOpen}
              config={config}
              onPreviewImage={cameraOpen ? undefined : remember}
              onUnavailable={() => {
                setCamera(false);
                setAttempt(attempt + 1);
              }}
            />
          )}
          {onSearch && !large && !writing && !reviewHeight ? (
            <FlavourSearchButton onPress={onSearch} />
          ) : null}
          {history && !large && !writing && !reviewHeight ? (
            <View
              style={{
                position: "absolute",
                left: 56,
                top: 7,
                flexDirection: "row",
                gap: 5,
              }}
            >
              {history.undo ? (
                <StageControl
                  role="button"
                  icon="arrow-undo-outline"
                  label="Undo design change"
                  onPress={history.undo}
                />
              ) : null}
              {history.redo ? (
                <StageControl
                  role="button"
                  icon="arrow-redo-outline"
                  label="Redo design change"
                  onPress={history.redo}
                />
              ) : null}
            </View>
          ) : null}
          {large && !fallback && !reviewHeight ? (
            <View style={{ position: "absolute", top: 6, left: 6 }}>
              <StageControl
                icon={cameraOpen ? "close" : "home-outline"}
                label={
                  cameraOpen
                    ? "Close camera preview"
                    : "Preview cake with camera"
                }
                active={cameraOpen}
                onPress={async () => {
                  if (cameraOpen) {
                    setCamera(false);
                    return;
                  }
                  try {
                    if (
                      permission?.granted ||
                      (await requestPermission()).granted
                    )
                      setCamera(true);
                    else
                      toast(
                        "Allow camera access to preview your cake in the room.",
                      );
                  } catch {
                    toast("Camera preview is unavailable on this device.");
                  }
                }}
              />
            </View>
          ) : null}
          <View
            style={{
              position: "absolute",
              display: reviewHeight ? "none" : "flex",
              top: 3,
              right: 3,
              flexDirection: horizontalTools ? "row" : "column",
            }}
          >
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 5,
                bottom: 5,
                left: 5,
                right: 5,
                borderRadius: 18,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                shadowColor: "#3C172B",
                shadowOffset: { width: 0, height: 2 },
                shadowRadius: 4,
                shadowOpacity: 0.07,
              }}
            />
            {!fallback ? (
              <StageControl
                grouped
                icon="cut-outline"
                label="Show inside layers"
                active={slice && !focusTarget}
                onPress={() => {
                  onFinishWriting?.();
                  setTopView(false);
                  setServed(false);
                  setSlice((v) => !v);
                }}
              />
            ) : null}
            {messageEditor && !large ? (
              <StageControl
                grouped
                icon="pencil"
                label="Write on your cake"
                active={writing}
                role="button"
                onPress={() => {
                  setSlice(false);
                  setServed(false);
                  messageInput.current?.focus();
                }}
              />
            ) : null}
            {!fallback && large ? (
              <StageControl
                grouped
                icon="resize-outline"
                label="Show real size guide"
                active={guide}
                onPress={() => {
                  setServed(false);
                  setGuide((v) => !v);
                }}
              />
            ) : null}
            {!fallback &&
            (large || (!messageEditor && (!horizontalTools || topView))) ? (
              <StageControl
                grouped
                icon={topView ? "cube-outline" : "eye-outline"}
                label="View from the top"
                active={topView}
                onPress={() => {
                  setSlice(false);
                  setServed(false);
                  setTopView((v) => !v);
                }}
              />
            ) : null}
            <StageControl
              grouped
              icon={large ? "contract-outline" : "expand-outline"}
              label={large ? "Shrink preview" : "Enlarge preview"}
              active={large}
              onPress={() => {
                onFinishWriting?.();
                setCamera(false);
                setExpanded((v) => !v);
              }}
            />
          </View>
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: compact ? 7 : 10,
            display: writing || reviewHeight ? "none" : "flex",
            paddingVertical: compact ? 3 : 5,
            backgroundColor: colors.surface,
            gap: compact ? 5 : 8,
          }}
        >
          {config.slice && !fallback ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                served ? "Return slice to cake" : "Serve slice on plate"
              }
              onPress={() => {
                setGuide(false);
                setServed((v) => !v);
              }}
              hitSlop={6}
              style={({ pressed }) => ({
                backgroundColor: colors.brandLight,
                borderRadius: 17,
                paddingHorizontal: 12,
                minHeight: 32,
                justifyContent: "center",
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text
                style={{
                  color: colors.brandStrong,
                  fontSize: 12,
                  fontWeight: "700",
                }}
              >
                {served ? "Return slice" : "Serve slice"}
              </Text>
            </Pressable>
          ) : (
            !fallback && (
              <View
                style={{
                  borderRadius: 12,
                  paddingHorizontal: 7,
                  paddingVertical: 4,
                  backgroundColor: colors.brandLight,
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    lineHeight: 13,
                    color: colors.brandStrong,
                    fontWeight: "800",
                  }}
                >
                  {config.view === "top" ? "Top" : "360°"}
                </Text>
              </View>
            )
          )}
          {portraitAction && !large && !fallback && !writing ? (
            portraitAction
          ) : (
            <Text
              numberOfLines={2}
              style={{
                color: colors.cocoa,
                fontSize: 11,
                lineHeight: 14,
                fontWeight: "500",
                flex: 1,
                minWidth: 0,
              }}
            >
              {fallback
                ? "Design preview · Tap refresh for 3D"
                : config.served
                  ? "Drag slice to turn"
                  : config.slice
                    ? ""
                    : messageEditor
                      ? "Drag to rotate"
                      : caption
                        ? caption
                        : "Drag to rotate · Pinch to zoom"}
            </Text>
          )}
          {!writing ? (
            <Text
              style={{
                color: colors.brandStrong,
                fontWeight: "800",
                fontSize: compact ? 12 : 13,
                maxWidth: "50%",
                fontVariant: ["tabular-nums"],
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
                  setServed(false);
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
          <View
            style={{
              height:
                Math.min(
                  stageHeight(height, false, width),
                  previewLimit ?? Infinity,
                ) + 38,
            }}
          />
        ) : (
          editor(false)
        )}
      </View>
      <BottomSheet
        visible={expanded}
        scrollable={false}
        title="Your cake preview"
        onClose={() => {
          onInteracting?.(false);
          setCamera(false);
          setExpanded(false);
        }}
      >
        {expanded ? editor(true) : null}
      </BottomSheet>
    </>
  );
}
