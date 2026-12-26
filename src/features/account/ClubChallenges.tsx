import { useState } from "react";
import { View, Pressable } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/theme/ThemeProvider";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Text } from "@/components/ui/Typography";
import { env } from "@/config/env";
import { ClubHighlights } from "../experience/ReviewFeatures";
import { Celebrations } from "./ClubMembership";
import { clubApi } from "./club-api";

export function ClubChallenges({ owner }: { owner: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [shopping, setShopping] = useState(false);
  // Reuse the member's real Club and calendar records. The optional review
  // service must never be required to open the panel or see a saved date.
  const member = useQuery({
    queryKey: ["club", owner, null],
    enabled: open && !env.reviewCheckout,
    queryFn: ({ signal }) => clubApi.overview(signal),
    staleTime: 60000,
    retry: false,
  });
  const dates = useQuery({
    queryKey: ["celebrations", owner],
    enabled: open,
    retry: false,
    networkMode: "always",
    queryFn: ({ signal }) => clubApi.celebrations(signal),
  });
  const count =
    member.data?.purchase_progress?.purchases ??
    member.data?.journey?.purchase_count;
  const target = member.data?.purchase_progress?.next_tier;
  const next = member.data?.next_tier;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Club challenges"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          flexBasis: 134,
          flexGrow: 1,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          minHeight: 60,
          paddingHorizontal: 9,
          paddingVertical: 7,
          backgroundColor: pressed ? colors.surfaceRaised : colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 15,
        })}
      >
        <View
          style={{
            backgroundColor: "#FFEDC9",
            borderRadius: 10,
            width: 31,
            height: 31,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="trophy" color="#9A5107" size={18} />
        </View>
        <Text
          style={{
            flex: 1,
            color: colors.ink,
            fontSize: 14,
            fontWeight: "700",
          }}
        >
          Challenges
        </Text>
        <Ionicons name="chevron-forward" size={14} color={colors.muted} />
      </Pressable>
      <BottomSheet
        title={calendar ? "My celebrations" : "Club challenges"}
        visible={open}
        slideFromBottom
        onClose={() => setOpen(false)}
        onClosed={() => {
          setCalendar(false);
          if (shopping) {
            setShopping(false);
            router.push("/(tabs)/shop");
          }
        }}
      >
        {open && calendar ? (
          <View style={{ gap: 8 }}>
            <Button
              variant="ghost"
              size="sm"
              label="Back to challenges"
              onPress={() => setCalendar(false)}
            />
            <Celebrations />
          </View>
        ) : open ? (
          <View style={{ gap: 12 }}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <Ionicons
                name="calendar-outline"
                size={21}
                color={colors.brandStrong}
              />
              <Text style={{ fontSize: 16, fontWeight: "800", flex: 1 }}>
                Remember their day
              </Text>
              {dates.data ? (
                <Text style={{ color: colors.brandStrong, fontWeight: "700" }}>
                  {Number(dates.data.some((d) => d.occasion === "birthday")) +
                    Number(
                      dates.data.some((d) => d.occasion === "anniversary"),
                    )}{" "}
                  / 2
                </Text>
              ) : null}
            </View>
            {dates.data
              ? (["birthday", "anniversary"] as const).map((kind) => {
                  const saved = dates.data.some((d) => d.occasion === kind);
                  return (
                    <View
                      key={kind}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <Ionicons
                        name={saved ? "checkmark-circle" : "ellipse-outline"}
                        size={17}
                        color={saved ? colors.brandStrong : colors.muted}
                      />
                      <Text style={{ fontSize: 14, flex: 1 }}>
                        {kind === "birthday"
                          ? "Save a birthday"
                          : "Save an anniversary"}
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.muted }}>
                        {saved ? "Saved" : "To do"}
                      </Text>
                    </View>
                  );
                })
              : null}
            {dates.isError || dates.isPaused ? (
              <Button
                label="Retry celebration dates"
                size="sm"
                variant="ghost"
                onPress={() => void dates.refetch()}
              />
            ) : !dates.data ? (
              <Text>Checking saved dates…</Text>
            ) : null}
            <Button
              size="sm"
              label="My celebrations"
              onPress={() => setCalendar(true)}
            />
            {count != null && dates.data ? (
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 16, fontWeight: "800" }}>
                  Your badges
                </Text>
                <View
                  style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}
                >
                  {(
                    [
                      ["First order", "ribbon", count >= 1],
                      ["Regular", "star", count >= 3],
                      [
                        "Planner",
                        "calendar",
                        dates.data.some((d) => d.occasion === "birthday") &&
                          dates.data.some((d) => d.occasion === "anniversary"),
                      ],
                    ] as const
                  ).map(([name, icon, earned]) => (
                    <View
                      key={name}
                      accessible
                      accessibilityLabel={
                        name + (earned ? ", earned" : ", locked")
                      }
                      style={{
                        flexGrow: 1,
                        flexBasis: 80,
                        borderRadius: 16,
                        padding: 10,
                        gap: 5,
                        alignItems: "center",
                        backgroundColor: earned
                          ? colors.brandLight
                          : colors.surfaceRaised,
                      }}
                    >
                      <Ionicons
                        name={earned ? icon : "lock-closed-outline"}
                        size={19}
                        color={earned ? colors.brandStrong : colors.muted}
                      />
                      <Text
                        style={{
                          fontWeight: "700",
                          fontSize: 12,
                          color: earned ? colors.brandStrong : colors.muted,
                        }}
                      >
                        {name}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.muted }}>
                        {earned
                          ? "Earned"
                          : name === "Regular"
                            ? count + " / 3"
                            : name === "Planner"
                              ? "Both dates"
                              : "1 order"}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
            {env.reviewCheckout ? (
              <ClubHighlights owner={owner} />
            ) : (
              <>
                <View style={{ height: 1, backgroundColor: colors.border }} />
                <Text style={{ fontWeight: "800", fontSize: 16 }}>
                  Your Club journey
                </Text>
                {member.data ? (
                  <Text
                    style={{
                      color: colors.muted,
                      fontSize: 14,
                      lineHeight: 20,
                    }}
                  >
                    {member.data.tier} · {member.data.points} points
                    {count != null
                      ? " · " + count + " qualifying purchases"
                      : ""}
                    {target
                      ? "\n" +
                        target.purchases_remaining +
                        " more to reach " +
                        target.name
                      : next
                        ? "\nNext tier · " + next.name
                        : ""}
                  </Text>
                ) : member.isError || member.isPaused ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    label="Retry Club progress"
                    onPress={() => void member.refetch()}
                  />
                ) : (
                  <Text>Checking membership…</Text>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  label="Explore cakes"
                  onPress={() => {
                    setShopping(true);
                    setOpen(false);
                  }}
                />
              </>
            )}
          </View>
        ) : null}
      </BottomSheet>
    </>
  );
}
