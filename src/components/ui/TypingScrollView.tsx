import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type Ref,
} from "react";
import {
  Keyboard,
  View,
  Platform,
  ScrollView,
  type ScrollViewInstance,
  type ViewProps,
} from "react-native";
import { typingOffset, keyboardOverlap } from "./typing-offset";

type Target = Parameters<NonNullable<ViewProps["onFocusCapture"]>>[0]["target"];
type Props = Omit<ComponentProps<typeof ScrollView>, "ref"> & {
  ref?: Ref<ScrollViewInstance>;
};

/** Measure the actual viewport so a fixed header or sheet footer never covers the field. */
export function TypingScrollView({ ref, children, ...props }: Props) {
  const scroll = useRef<ScrollViewInstance | null>(null);
  const field = useRef<Target | null>(null);
  const position = useRef(0);
  const [covered, setCovered] = useState(0);
  const frame = useRef<number | undefined>(undefined);
  const attach = useCallback(
    (node: ScrollViewInstance | null) => {
      scroll.current = node;
      if (typeof ref === "function") return ref(node);
      if (ref) ref.current = node;
    },
    [ref],
  );
  const reveal = useCallback(() => {
    if (!field.current) return;
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined;
      const target = field.current;
      const view = scroll.current;
      if (!view || !target) return;
      if (Platform.OS === "web") {
        const input = target as unknown as HTMLElement;
        const viewport = window.visualViewport;
        // React Native Web returns a DOM node here, while native returns a tag.
        const container: unknown = view.getScrollableNode();
        if (!(container instanceof HTMLElement)) return;
        if (!input.getBoundingClientRect || !container?.getBoundingClientRect)
          return;
        const bounds = container.getBoundingClientRect();
        const rect = input.getBoundingClientRect();
        const bottom = viewport
          ? viewport.offsetTop + viewport.height
          : window.innerHeight;
        setCovered(keyboardOverlap(bounds.top, bounds.height, bottom));
        const offset = typingOffset(
          container.scrollTop,
          bounds.top,
          bounds.height,
          rect.top,
          rect.height,
          bottom,
        );
        if (Math.abs(offset - container.scrollTop) > 1)
          view.scrollTo({ y: offset, animated: false });
        return;
      }
      view.measureInWindow((_, top, _w, height) => {
        if (field.current !== target || scroll.current !== view || !height)
          return;
        // Add travel only for the portion still obscured after OS resize / iOS avoidance.
        setCovered(keyboardOverlap(top, height, Keyboard.metrics()?.screenY));
        if (typeof target === "number") {
          view.scrollResponderScrollNativeHandleToKeyboard(target, 28, true);
          return;
        }
        target.measureInWindow((_x, y, _width, h) => {
          if (
            field.current !== target ||
            scroll.current !== view ||
            !height ||
            !h
          )
            return;
          const offset = typingOffset(
            position.current,
            top,
            height,
            y,
            h,
            Keyboard.metrics()?.screenY,
          );
          if (Math.abs(offset - position.current) > 1)
            view.scrollTo({ y: offset, animated: false });
        });
      });
    });
  }, []);
  useEffect(() => {
    if (Platform.OS === "web") {
      const viewport = window.visualViewport;
      viewport?.addEventListener("resize", reveal);
      return () => {
        viewport?.removeEventListener("resize", reveal);
        if (frame.current !== undefined) cancelAnimationFrame(frame.current);
      };
    }
    const hide = Keyboard.addListener("keyboardDidHide", () => setCovered(0));
    const show = Keyboard.addListener("keyboardDidShow", reveal);
    const resize =
      Platform.OS === "ios"
        ? Keyboard.addListener("keyboardDidChangeFrame", reveal)
        : null;
    return () => {
      hide.remove();
      show.remove();
      resize?.remove();
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
  }, [reveal]);
  return (
    <ScrollView
      directionalLockEnabled
      {...props}
      ref={attach}
      // Only screens driving an effect need frame-by-frame JS events. Save
      // the exact resting position for keyboard avoidance after a fling.
      scrollEventThrottle={
        props.scrollEventThrottle ?? (props.onScroll ? 16 : 80)
      }
      onScrollEndDrag={(e) => {
        position.current = e.nativeEvent.contentOffset.y;
        props.onScrollEndDrag?.(e);
      }}
      onMomentumScrollEnd={(e) => {
        position.current = e.nativeEvent.contentOffset.y;
        props.onMomentumScrollEnd?.(e);
      }}
      onScroll={(e) => {
        position.current = e.nativeEvent.contentOffset.y;
        props.onScroll?.(e);
      }}
      onFocusCapture={(e) => {
        field.current = e.target;
        reveal();
        props.onFocusCapture?.(e);
      }}
      onBlurCapture={(e) => {
        if (field.current === e.target) {
          field.current = null;
          setCovered(0);
        }
        props.onBlurCapture?.(e);
      }}
      onLayout={(e) => {
        reveal();
        props.onLayout?.(e);
      }}
      onContentSizeChange={(w, h) => {
        reveal();
        props.onContentSizeChange?.(w, h);
      }}
    >
      {children}
      {covered > 0 ? (
        <View pointerEvents="none" style={{ height: covered }} />
      ) : null}
    </ScrollView>
  );
}
