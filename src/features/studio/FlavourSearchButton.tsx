import { SearchIcon } from "@/components/ui/SearchIcon";
import { Pressable } from "react-native";
import { performHaptic } from "@/design/haptics";
import { useReducedMotion } from "@/design/useReducedMotion";

export function FlavourSearchButton({ onPress }: { onPress: () => void }) {
  const reduced = useReducedMotion();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Search cake flavours"
      accessibilityHint="Opens the flavour search field"
      onPress={() => {
        void performHaptic("press");
        onPress();
      }}
      style={({ pressed }) => ({
        position: "absolute",
        left: 6,
        top: 6,
        zIndex: 4,
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.86 : 1,
        transform:
          pressed && !reduced
            ? [{ scale: 0.92 }, { rotate: "-9deg" }]
            : undefined,
        shadowColor: "#8B1758",
        shadowOpacity: 0.19,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 3 },
      })}
    >
      <SearchIcon size={44} />
    </Pressable>
  );
}
