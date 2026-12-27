import { useEffect, useRef, useState } from "react";
import { View, Pressable } from "react-native";
import { router, type Href } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { Text } from "@/components/ui/Typography";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { getStorageItem, setStorageItem } from "@/auth/secure-storage";
import { useTheme } from "@/theme/ThemeProvider";
import { clubApi } from "../account/club-api";
import { upcomingDates } from "../celebrations/upcoming";
import { plainText, type StoreProduct } from "./contracts";
import { appMedia } from "./app-media";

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

export function HomeHighlights({
  owner,
  active,
  pick,
  planned,
  onPick,
}: {
  owner: string;
  active: boolean;
  pick?: StoreProduct;
  planned: boolean;
  onPick: (p: StoreProduct) => void;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(true);
  const opened = useRef(false);
  const [now, setNow] = useState(Date.now);
  const target = useRef<Href | null>(null);
  const key = "welcome.2.5." + owner;
  useEffect(() => {
    let alive = true;
    void getStorageItem(key)
      .then((v) => {
        if (alive && !opened.current) setSeen(v === "seen");
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [key]);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, [active]);
  const dates = useQuery({
    queryKey: ["celebrations", owner],
    queryFn: ({ signal }) => clubApi.celebrations(signal),
    enabled: active,
    staleTime: 60000,
    retry: false,
  });
  const upcoming = upcomingDates(dates.data ?? [], now)[0];
  const event = upcoming && upcoming.days <= 30 ? upcoming : null;
  const cake = !event && pick?.images[0]?.src ? pick : null;
  const title = event
    ? event.name + " · " + event.dateLabel
    : cake
      ? plainText(cake.name)
      : "Celebration Hub";
  const detail = event
    ? event.dayLabel +
      " · " +
      (event.occasion === "other" ? "Celebration" : event.occasion)
    : cake
      ? planned
        ? "Fits your plan"
        : "Picked for you"
      : upcoming
        ? "Next · " + upcoming.dateLabel
        : "Dates, gifts & reminders";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title + ", " + detail}
        onPress={() => (cake ? onPick(cake) : router.push("/moments"))}
        style={({ pressed }) => ({
          opacity: pressed ? 0.7 : 1,
          flex: 1,
          flexDirection: "row",
          gap: 9,
          alignItems: "center",
          minHeight: 50,
        })}
      >
        {cake ? (
          <LoadingImage
            source={{ uri: appMedia(cake.images[0].src) }}
            style={{ height: 40, width: 40, borderRadius: 13 }}
            contentFit="cover"
          />
        ) : (
          <View
            style={{
              width: 40,
              height: 40,
              backgroundColor: colors.brandLight,
              borderRadius: 14,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons
              name={event ? "gift-outline" : "calendar-outline"}
              size={20}
              color={colors.brandStrong}
            />
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            numberOfLines={1}
            style={{
              color: colors.brandStrong,
              fontWeight: "700",
              fontSize: 11,
            }}
          >
            {detail}
          </Text>
          <Text
            numberOfLines={1}
            style={{ color: colors.ink, fontWeight: "700", fontSize: 14 }}
          >
            {title}
          </Text>
        </View>
        <Ionicons name="chevron-forward" color={colors.muted} size={14} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="What's new in Cake City 2.5"
        onPress={() => {
          setOpen(true);
          opened.current = true;
          setSeen(true);
          void setStorageItem(key, "seen").catch(() => {});
        }}
        hitSlop={4}
        style={{
          borderWidth: 1,
          borderRadius: 20,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          flexDirection: "row",
          alignItems: "center",
          gap: 5,
          paddingHorizontal: 11,
          minHeight: 38,
        }}
      >
        <Ionicons name="sparkles" size={14} color={colors.brandStrong} />
        <Text style={{ color: colors.ink, fontSize: 12, fontWeight: "700" }}>
          What’s new
        </Text>
        {!seen ? (
          <View
            style={{
              borderRadius: 4,
              width: 7,
              height: 7,
              backgroundColor: colors.brandStrong,
            }}
          />
        ) : null}
      </Pressable>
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
    </View>
  );
}
