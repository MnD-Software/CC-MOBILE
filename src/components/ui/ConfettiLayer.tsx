import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { Animated, View } from "react-native";
import { ConfettiBurst } from "./ConfettiBurst";

type Registration = { id: number; motion: Animated.Value };
const ConfettiLayer = createContext<
  ((motion: Animated.Value) => () => void) | null
>(null);

/** Keeps celebration particles out of scrolling/clipped order content. */
export function ConfettiLayerProvider({ children }: PropsWithChildren) {
  const [active, setActive] = useState<Registration | null>(null);
  const sequence = useRef(0);
  const register = useMemo(
    () => (motion: Animated.Value) => {
      const id = ++sequence.current;
      setActive({ id, motion });
      return () =>
        setActive((current) => (current?.id === id ? null : current));
    },
    [],
  );
  return (
    <ConfettiLayer.Provider value={register}>
      <View style={{ flex: 1 }}>
        {children}
        {active ? (
          <ConfettiBurst
            key={active.id}
            motion={active.motion}
            testID="payment-success-confetti"
          />
        ) : null}
      </View>
    </ConfettiLayer.Provider>
  );
}
export const useConfettiLayer = () => useContext(ConfettiLayer);
