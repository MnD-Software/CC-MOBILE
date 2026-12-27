import { useRef, useState } from "react";
import { View, Pressable } from "react-native";
import { router, type Href } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "@/components/ui/Typography";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { useTheme } from "@/theme/ThemeProvider";
const tour = [
  [
    "calendar-outline",
    "Celebration Hub",
    "Save birthdays, set reminders and plan gifts.",
    "/moments",
  ],
  [
    "color-palette-outline",
    "Design together",
    "Try studio lighting or share a copy a friend can edit.",
    "/(tabs)/custom",
  ],
  [
    "gift-outline",
    "Choose when a gift arrives",
    "Send to a Club wallet now or pick a date in Kenya time.",
    "/loyalty?gifts=send",
  ],
  [
    "ribbon-outline",
    "Your Club goals",
    "Choose a challenge and see your next reward.",
    "/(tabs)/loyalty",
  ],
  [
    "bicycle-outline",
    "Follow your cake",
    "Check kitchen milestones and available rider updates.",
    "/(tabs)/orders",
  ],
  [
    "heart-outline",
    "Your favourites",
    "Reorder a favourite or update your flavours and budget.",
    "/for-you",
  ],
] as const;

export function WhatsNew() {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const target = useRef<Href | null>(null);
  return (
    <>
      <Button
        label="What's new in Cake City 2.5"
        variant="outline"
        onPress={() => setOpen(true)}
      />
      <BottomSheet
        visible={open}
        slideFromBottom
        title="New in Cake City 2.5"
        onClose={() => setOpen(false)}
        onClosed={() => {
          const to = target.current;
          target.current = null;
          if (to) router.push(to);
        }}
      >
        <View style={{ gap: 8 }}>
          {tour.map(([icon, label, body, link]) => (
            <Pressable
              accessibilityRole="button"
              key={label}
              onPress={() => {
                target.current = link;
                setOpen(false);
              }}
              style={({ pressed }) => ({
                backgroundColor: pressed
                  ? colors.brandLight
                  : colors.surfaceRaised,
                borderRadius: 18,
                padding: 13,
                gap: 12,
                alignItems: "center",
                flexDirection: "row",
              })}
            >
              <Ionicons name={icon} size={22} color={colors.brandStrong} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text
                  style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}
                >
                  {label}
                </Text>
                <Text
                  style={{ fontSize: 13, lineHeight: 18, color: colors.muted }}
                >
                  {body}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={15} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      </BottomSheet>
    </>
  );
}
