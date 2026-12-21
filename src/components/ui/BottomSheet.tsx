import { TypingScrollView } from "./TypingScrollView";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  KeyboardAvoidingView,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { Text } from "./Typography";
import { useMotionAccessibilityPreference } from "@/design/useReducedMotion";
import { menuPlacement, type MenuOrigin } from "./menu-placement";

const SheetDepth = createContext(0);
export type { MenuOrigin } from "./menu-placement";

export function BottomSheet({
  visible,
  title,
  onClose,
  onClosed,
  children,
  footer,
  scrollable = true,
  origin,
  compactMenu = false,
  slideFromBottom = false,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  onClosed?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  scrollable?: boolean;
  origin?: MenuOrigin;
  compactMenu?: boolean;
  slideFromBottom?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [panelHeight, setPanelHeight] = useState(0);
  const floating =
    compactMenu && !slideFromBottom
      ? menuPlacement(width, height, insets, panelHeight, origin)
      : null;
  const { colors } = useTheme();
  const { reduceMotion, isResolved } = useMotionAccessibilityPreference();
  const measurePanel = slideFromBottom || !!origin;
  const ready = !measurePanel || (panelHeight > 0 && isResolved);
  const closed = useRef(onClosed);
  closed.current = onClosed;
  const depth = useContext(SheetDepth);
  const content = useRef({ children, title, footer });
  if (visible) content.current = { children, title, footer };
  const [present, setPresent] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible && !present) return;
    if (visible) setPresent(true);
    if (visible && !ready) return;
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: reduceMotion
        ? 0
        : visible
          ? slideFromBottom
            ? 220
            : 185
          : slideFromBottom
            ? 145
            : 110,
      easing: !visible
        ? slideFromBottom
          ? Easing.in(Easing.cubic)
          : Easing.out(Easing.quad)
        : slideFromBottom
          ? Easing.bezier(0.22, 0.78, 0.2, 1)
          : Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (finished && !visible) {
        setPresent(false);
        closed.current?.();
      }
    });
    return () => animation.stop();
  }, [visible, reduceMotion, progress, ready, slideFromBottom]);
  const anchored = visible && origin && !reduceMotion && !slideFromBottom;
  const fromX = anchored
    ? origin.x - (floating ? floating.left + floating.width / 2 : width / 2)
    : 0;
  const fromY = anchored
    ? origin.y -
      (floating ? floating.top + panelHeight / 2 : height - panelHeight / 2)
    : 0;
  const distance = floating ? 0.8 : 0.22;
  // Keep the same measured path when a slide reverses mid-animation.
  const travel = reduceMotion
    ? 0
    : slideFromBottom
      ? panelHeight
      : anchored
        ? fromY * distance
        : floating
          ? 0
          : 28;
  const maxPanelPercent = Math.min(
    94,
    Math.floor((100 * (height - insets.top - 8)) / Math.max(height, 1)),
  );
  return (
    <SheetDepth.Provider value={depth + 1}>
      <Modal
        visible={present}
        transparent
        animationType="none"
        onRequestClose={onClose}
        onAccessibilityEscape={onClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: "transparent",
          }}
        >
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: depth ? "transparent" : colors.scrim,
              opacity: progress,
            }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Close ${title}`}
            onPress={onClose}
            style={{ flex: 1 }}
          />
          <Animated.View
            accessibilityViewIsModal
            pointerEvents={visible ? "auto" : "none"}
            onLayout={
              measurePanel
                ? (event) => setPanelHeight(event.nativeEvent.layout.height)
                : undefined
            }
            style={{
              maxHeight: `${maxPanelPercent}%`,
              width: "100%",
              maxWidth: 700,
              alignSelf: "center",
              borderTopLeftRadius: Platform.OS === "android" ? 28 : 20,
              borderTopRightRadius: Platform.OS === "android" ? 28 : 20,
              backgroundColor: colors.surface,
              paddingTop: 8,
              paddingBottom: Math.max(16, insets.bottom),
              ...(floating
                ? {
                    position: "absolute" as const,
                    ...floating,
                    borderRadius: 22,
                    paddingBottom: 16,
                  }
                : {}),
              overflow: "hidden",
              opacity: slideFromBottom ? (ready ? 1 : 0) : progress,
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [fromX * distance, 0],
                  }),
                },
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [travel, 0],
                  }),
                },
                {
                  scale: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [anchored ? 1 - distance : 1, 1],
                  }),
                },
              ],
            }}
          >
            <View
              style={{
                alignSelf: "center",
                width: 38,
                height: 4,
                borderRadius: 4,
                backgroundColor: colors.border,
                marginBottom: 4,
              }}
            />
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 18,
                paddingBottom: 6,
                gap: 12,
              }}
            >
              <Text
                accessibilityRole="header"
                style={{
                  flex: 1,
                  fontSize: Platform.OS === "android" ? 20 : 17,
                  fontWeight: Platform.OS === "android" ? "500" : "600",
                  fontFamily: Platform.OS === "ios" ? "System" : undefined,
                  color: colors.ink,
                }}
              >
                {content.current.title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Dismiss ${title}`}
                onPress={onClose}
                android_ripple={
                  Platform.OS === "android"
                    ? { color: "#00000014", borderless: true }
                    : undefined
                }
                style={{
                  minHeight: Platform.OS === "android" ? 48 : 44,
                  minWidth: Platform.OS === "android" ? 48 : 44,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 22,
                  backgroundColor:
                    Platform.OS === "ios" ? colors.background : "transparent",
                }}
              >
                <Ionicons name="close" size={20} color={colors.muted} />
              </Pressable>
            </View>
            {scrollable ? (
              <TypingScrollView
                nestedScrollEnabled
                style={{ flexGrow: 0, flexShrink: 1 }}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  paddingHorizontal: 18,
                  paddingBottom: 12,
                  gap: 10,
                }}
              >
                {content.current.children}
              </TypingScrollView>
            ) : (
              <View
                style={{
                  paddingHorizontal: 18,
                  paddingBottom: 12,
                  gap: 12,
                  flexShrink: 1,
                }}
              >
                {content.current.children}
              </View>
            )}
            {content.current.footer ? (
              <View
                style={{
                  paddingTop: 10,
                  paddingHorizontal: 18,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                }}
              >
                {content.current.footer}
              </View>
            ) : null}
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>
    </SheetDepth.Provider>
  );
}
