import { useCallback, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Platform,
  type ScrollViewInstance,
  type TextInputProps,
} from "react-native";

type FocusEvent = Parameters<NonNullable<TextInputProps["onFocus"]>>[0];
type InputTarget = FocusEvent["target"];

/** Make room for typing without remounting the studio or losing a design. */
export function useStudioKeyboard(managedScroll = false) {
  const [editing, setEditing] = useState(false);
  const [field, setField] = useState("");
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const focused = useRef<InputTarget | null>(null);
  const insideScroll = useRef(true);
  const typing = useRef(false);
  const frame = useRef<number | null>(null);

  const reveal = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    // Wait for the folded preview and keyboard avoidance to finish laying out.
    frame.current = requestAnimationFrame(() => {
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        if (!typing.current || !focused.current || !insideScroll.current)
          return;
        if (Platform.OS === "web") {
          const element = focused.current as unknown as {
            scrollIntoView?: (options: { block: "nearest" }) => void;
          };
          element.scrollIntoView?.({ block: "nearest" });
        } else if (!managedScroll) {
          // Leave room for the fixed Done bar above the native keyboard.
          scrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(
            focused.current,
            72,
            true,
          );
        }
      });
    });
  }, [managedScroll]);

  const dismiss = useCallback(() => {
    if (Platform.OS === "web") {
      (focused.current as unknown as { blur?: () => void } | null)?.blur?.();
    }
    Keyboard.dismiss();
    typing.current = false;
    focused.current = null;
    setEditing(false);
  }, []);

  const onFocus = useCallback(
    (event: FocusEvent, label: string, scroll = true) => {
      focused.current = event.target;
      insideScroll.current = scroll;
      typing.current = true;
      setField(label);
      setEditing(true);
      reveal();
    },
    [reveal],
  );

  const onBlur = useCallback((event: FocusEvent) => {
    if (focused.current !== event.target) return;
    focused.current = null;
    // Keep Done mounted through blur, including a pointer press on web.
    // Native keyboard dismissal or the explicit Done action ends typing mode.
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => {
      if (!focused.current) return;
      typing.current = true;
      setEditing(true);
      reveal();
    });
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => {
        typing.current = false;
        setEditing(false);
        if (frame.current !== null) cancelAnimationFrame(frame.current);
        frame.current = null;
      },
    );
    return () => {
      show.remove();
      hide.remove();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [reveal]);

  return { editing, field, scrollRef, onFocus, onBlur, reveal, dismiss };
}
