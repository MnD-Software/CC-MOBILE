import { upcomingDates } from "../celebrations/upcoming";
import {
  scheduleCelebrationReminder,
  cancelCelebrationReminder,
} from "@/native/celebration-reminders";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { performHaptic } from "@/design/haptics";
import { randomUUID } from "expo-crypto";
import { useCallback, useEffect, useRef, useState } from "react";
import { Share, View, Pressable } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "@/components/ui/Typography";
import { api, isApiError } from "@/api/client";
import { z } from "zod";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Disclosure } from "@/components/ui/Disclosure";
import { Notice, Section } from "@/components/ui/Commerce";
import { money } from "@/features/commerce/contracts";
import { saveCouponCode } from "@/features/commerce/coupon-wallet";
import { useTheme } from "@/theme/ThemeProvider";
import { clubApi, type Celebration } from "./club-api";
import { ClubWelcome } from "./ClubWelcome";
import { MembershipCard } from "./MembershipCard";
import { ClubTransactions } from "./ClubTransactions";
import { OccasionDateField } from "@/components/ui/OccasionDateField";
import { SuccessBurst } from "@/components/ui/Delight";
import { router, useFocusEffect } from "expo-router";
import { clubMilestones, milestoneProgress } from "./milestones";
import { ClubRewardTicket } from "./ClubRewardTicket";
import { ClubTools } from "./ClubTools";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { LoadingBar } from "@/components/ui/LoadingBar";
import { NumberWheel } from "@/components/ui/NumberWheel";
import { useCardColour } from "./ClubAppearance";
import { trackCommerceEvent } from "@/observability/commerce-events";

function PointRule({
  icon,
  title,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  children: import("react").ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
      <View
        style={{
          borderRadius: 18,
          backgroundColor: colors.surfaceRaised,
          padding: 8,
        }}
      >
        <Ionicons name={icon} size={19} color={colors.brandStrong} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontSize: 15, fontWeight: "700", color: colors.ink }}>
          {title}
        </Text>
        <Text style={{ fontSize: 13, lineHeight: 19, color: colors.muted }}>
          {children}
        </Text>
      </View>
    </View>
  );
}

export function ClubMembership({
  walletScope,
  compact = false,
  couponWallet,
  quickActions,
  revealToken,
}: {
  walletScope: string;
  compact?: boolean;
  quickActions?: import("react").ReactNode;
  couponWallet?: import("react").ReactNode;
  revealToken?: string;
}) {
  const { customer } = useAuth();
  const { colors, isDark } = useTheme();
  const client = useQueryClient();
  const key = ["club", customer?.id, null];
  const identity = useRef({ scope: customer?.id, key: randomUUID() });
  if (identity.current.scope !== customer?.id)
    identity.current = { scope: customer?.id, key: randomUUID() };
  const [notice, setNotice] = useState("");
  const [celebrationTrigger, setCelebrationTrigger] = useState(0);
  const previousPoints = useRef<{ owner: string; points: number } | null>(null);
  const [transactionsOpen, setTransactionsOpen] = useState(false);
  const [reviewReward, setReviewReward] = useState(false);
  const [rewardPoints, setRewardPoints] = useState(100);
  const redemptionAttempt = useRef<{ points: number; key: string } | null>(
    null,
  );
  const [panel, setPanel] = useState<"perks" | "celebrations" | null>(null);
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => clubApi.overview(signal),
    enabled: !!customer,
    retry: false,
    staleTime: 60_000,
  });
  const cardColour = useCardColour(query.data?.tier);
  useFocusEffect(
    useCallback(() => {
      if (customer && query.isStale) void query.refetch();
    }, [customer?.id, query.refetch]),
  );
  const redeem = useMutation({
    mutationFn: ({
      points,
      requestKey,
    }: {
      points: number;
      requestKey: string;
    }) => clubApi.redeem(points, requestKey),
    onSuccess: async (result) => {
      // Never put another member's code into the current wallet after a switch.
      if (identity.current.scope !== customer?.id) return;
      if (result.code) await saveCouponCode(walletScope, result.code);
      if (identity.current.scope !== customer?.id) return;
      if (result.code) {
        void performHaptic("success");
        setCelebrationTrigger((value) => value + 1);
        trackCommerceEvent("reward_redeemed");
      }
      setNotice(
        result.code
          ? "Reward saved to your coupon wallet. Checkout verifies eligibility."
          : "Points reserved. Retry this pending reward to finish issuing your coupon.",
      );
      identity.current.key = randomUUID();
      await client.invalidateQueries({ queryKey: key });
    },
    onError: (error) => {
      // A definitive validation rejection may be corrected. An ambiguous network
      // result must retain both the amount and key until the same request succeeds.
      if (
        isApiError(error) &&
        error.status &&
        error.status >= 400 &&
        error.status < 500
      )
        redemptionAttempt.current = null;
    },
  });
  const data = query.data;
  const minimumPoints = data?.rules.minimum_redemption ?? 100;
  const maximumPoints = Math.min(500, data?.points ?? 0);
  const selectedPoints =
    redemptionAttempt.current?.points ??
    Math.max(minimumPoints, Math.min(maximumPoints, rewardPoints));
  const milestones = clubMilestones(data?.journey, data?.purchase_progress);
  const progress = milestoneProgress(data?.purchase_progress, milestones);
  useEffect(() => {
    if (!customer || !data) return;
    const previous = previousPoints.current;
    if (previous?.owner === customer.id && data.points > previous.points) {
      setCelebrationTrigger((value) => value + 1);
      setNotice(
        `You've earned ${data.points - previous.points} Club points. A little closer to your next treat!`,
      );
    }
    previousPoints.current = { owner: customer.id, points: data.points };
  }, [customer?.id, data?.points]);
  const couponValue = selectedPoints * (data?.rules.point_value_kes ?? 0);
  const blockedReason = !data
    ? ""
    : data.coupons.some((c) => c.status === "pending")
      ? "Finish your pending reward before choosing another."
      : data.review_required
        ? "Rewards are paused while we review a refund."
        : data.debt > 0
          ? `Your next ${data.debt} points will cover a refund before you can redeem again.`
          : !data.redemption_available
            ? "Rewards are temporarily unavailable. Your balance is saved."
            : "";
  const canChoose =
    !!redemptionAttempt.current ||
    (!blockedReason && maximumPoints >= minimumPoints);
  function openReward() {
    if (!canChoose || redeem.isPending) return;
    setNotice("");
    setRewardPoints(maximumPoints);
    setReviewReward(true);
  }
  if (!customer)
    return (
      <Notice message="Sign in to see your Club membership and save celebrations across devices." />
    );
  return (
    <View testID="club-membership" style={{ gap: compact ? 7 : 9 }}>
      {!data && <ClubWelcome name={customer.first_name} />}
      {data ? (
        <>
          <ClubWelcome name={customer.first_name} perched />
          <MembershipCard
            milestones={milestones}
            progress={progress}
            revealToken={revealToken}
            id={data.member_id}
            memberNumber={data.member_number}
            name={
              [customer.first_name, customer.last_name]
                .filter(Boolean)
                .join(" ") || "Club member"
            }
            tier={data.tier}
            colourTier={cardColour.tier}
            points={data.points}
            minimumRedemption={data.rules.minimum_redemption}
            pointValue={data.rules.point_value_kes}
            rewards={
              data.coupons.filter((coupon) => coupon.status === "issued").length
            }
          />
        </>
      ) : null}
      {quickActions}
      {!data ? <ClubTools couponWallet={couponWallet} /> : null}
      {query.isPending ? <LoadingBar label="Loading membership" /> : null}
      {query.isError ? (
        <>
          <Notice
            error
            message={
              query.error instanceof Error
                ? query.error.message
                : "Membership could not be loaded. Please retry."
            }
          />
          <Button
            variant="outline"
            label="Retry membership"
            onPress={() => void query.refetch()}
          />
        </>
      ) : null}
      {data ? (
        <>
          <SuccessBurst trigger={celebrationTrigger} />
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              paddingVertical: compact ? 4 : 5,
              marginTop: 2,
              marginBottom: 3,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: compact ? 17 : 20,
              borderTopColor: isDark ? "#FFFFFF30" : "#FFFFFF",
              borderBottomWidth: 2,
              shadowColor: isDark ? "#000000" : "#432035",
              shadowOffset: { width: 0, height: 5 },
              shadowOpacity: isDark ? 0.32 : 0.095,
              shadowRadius: 10,
              elevation: 4,
            }}
          >
            {(
              [
                {
                  id: "history",
                  title: "View Club transactions",
                  short: "History",
                  icon: "receipt",
                },
                {
                  id: "perks",
                  title: "Member perks",
                  short: "Perks",
                  icon: "gift",
                },
                {
                  id: "celebrations",
                  title: "My celebrations",
                  short: "Celebrations",
                  icon: "calendar",
                },
              ] as const
            ).map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                accessibilityState={{
                  expanded:
                    item.id === "history"
                      ? transactionsOpen
                      : panel === item.id,
                }}
                onPress={() =>
                  item.id === "history"
                    ? setTransactionsOpen(true)
                    : setPanel(item.id)
                }
                style={({ pressed }) => ({
                  flex: 1,
                  gap: 2,
                  minHeight: 44,
                  alignItems: "center",
                  transform: [{ scale: pressed ? 0.94 : 1 }],
                })}
              >
                <View
                  style={{
                    width: compact ? 30 : 33,
                    height: compact ? 26 : 29,
                    borderRadius: 10,
                    borderTopWidth: 1,
                    borderTopColor: isDark ? "#FFFFFF29" : "#FFFFFFB5",
                    borderBottomWidth: 2,
                    borderBottomColor: isDark ? "#00000057" : "#37112414",
                    shadowColor: "#210E18",
                    shadowOffset: { width: 0, height: 3 },
                    shadowOpacity: isDark ? 0.35 : 0.1,
                    shadowRadius: 4,
                    elevation: 2,
                    transform: [
                      { rotate: item.id === "perks" ? "5deg" : "-5deg" },
                    ],
                    backgroundColor:
                      item.id === "history"
                        ? colors.accentLight
                        : item.id === "perks"
                          ? colors.brandLight
                          : colors.sunshineLight,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name={item.icon}
                    size={compact ? 15 : 17}
                    color={
                      item.id === "history"
                        ? colors.accentStrong
                        : item.id === "perks"
                          ? colors.brandStrong
                          : colors.sunshineStrong
                    }
                  />
                </View>
                <Text
                  style={{
                    fontSize: compact ? 11 : 12,
                    fontWeight: "600",
                    color: colors.ink,
                    textAlign: "center",
                  }}
                >
                  {item.short}
                </Text>
              </Pressable>
            ))}
          </View>
          <ClubRewardTicket
            compact={compact}
            remaining={Math.max(0, minimumPoints - data.points)}
            value={
              (data.points >= minimumPoints ? maximumPoints : minimumPoints) *
              data.rules.point_value_kes
            }
            paused={
              !data.redemption_available ||
              data.review_required ||
              data.debt > 0 ||
              data.coupons.some((c) => c.status === "pending")
            }
            onPress={() =>
              canChoose ? openReward() : router.push("/(tabs)/shop")
            }
          />
          {transactionsOpen ? (
            <ClubTransactions
              key={customer.id}
              onClose={() => setTransactionsOpen(false)}
            />
          ) : null}
          {!data.journey?.milestones.length &&
          !data.purchase_progress?.milestones?.length &&
          !progress &&
          data.next_tier ? (
            <Text style={{ color: colors.muted, fontSize: 14 }}>
              {money(data.next_tier.spend_required_kes)} qualifying spend to{" "}
              {data.next_tier.name}
            </Text>
          ) : null}
          <BottomSheet
            visible={!!panel}
            title={panel === "perks" ? "Member perks" : "My celebrations"}
            onClose={() => setPanel(null)}
          >
            {panel === "perks" ? (
              <MembershipBenefits />
            ) : panel === "celebrations" ? (
              <Celebrations />
            ) : null}
          </BottomSheet>
          <ClubTools
            couponWallet={couponWallet}
            pointsAction={
              canChoose ? (
                <Button
                  label="Choose points to use"
                  loading={redeem.isPending}
                  onPress={openReward}
                />
              ) : null
            }
            reward={
              reviewReward
                ? {
                    onClose: () => !redeem.isPending && setReviewReward(false),
                    footer: (
                      <Button
                        label={`${redemptionAttempt.current && redeem.isError ? "Retry" : "Use"} ${selectedPoints} ${selectedPoints === 1 ? "point" : "points"}`}
                        loading={redeem.isPending}
                        disabled={!redemptionAttempt.current && !canChoose}
                        onPress={() => {
                          if (
                            !redemptionAttempt.current ||
                            redemptionAttempt.current.points !== selectedPoints
                          ) {
                            redemptionAttempt.current = {
                              points: selectedPoints,
                              key: randomUUID(),
                            };
                          }
                          redeem.mutate(
                            {
                              points: selectedPoints,
                              requestKey: redemptionAttempt.current.key,
                            },
                            {
                              onSuccess: () => {
                                redemptionAttempt.current = null;
                                setReviewReward(false);
                              },
                            },
                          );
                        }}
                      />
                    ),
                    body: (
                      <>
                        <View
                          style={{
                            backgroundColor: colors.brandLight,
                            borderRadius: 20,
                            padding: 16,
                            gap: 4,
                          }}
                        >
                          <Text
                            style={{
                              color: colors.brandStrong,
                              fontSize: 13,
                              fontWeight: "700",
                            }}
                          >
                            Coupon value
                          </Text>
                          <Text
                            accessibilityLiveRegion="polite"
                            style={{
                              color: colors.ink,
                              fontSize: 28,
                              fontWeight: "800",
                            }}
                          >
                            {money(couponValue)} off
                          </Text>
                          <Text style={{ color: colors.ink, fontSize: 13 }}>
                            On orders from{" "}
                            {money(
                              couponValue * data.rules.minimum_order_multiple,
                            )}
                          </Text>
                        </View>
                        {maximumPoints > minimumPoints &&
                        !redemptionAttempt.current ? (
                          <NumberWheel
                            minimum={minimumPoints}
                            maximum={maximumPoints}
                            value={selectedPoints}
                            onChange={setRewardPoints}
                            label="points"
                            disabled={
                              redeem.isPending || !!redemptionAttempt.current
                            }
                          />
                        ) : (
                          <Text
                            style={{
                              color: colors.ink,
                              textAlign: "center",
                              fontWeight: "700",
                            }}
                          >
                            {selectedPoints}{" "}
                            {selectedPoints === 1 ? "point" : "points"}
                          </Text>
                        )}
                        <Text
                          style={{
                            color: colors.muted,
                            textAlign: "center",
                            fontSize: 13,
                          }}
                        >
                          {data.points} available ·{" "}
                          {Math.max(0, data.points - selectedPoints)} left after
                        </Text>
                        <Text
                          style={{
                            color: colors.muted,
                            fontSize: 13,
                            lineHeight: 19,
                          }}
                        >
                          Confirm to save this coupon to My coupons. It’s valid
                          for 90 days. Use one coupon per order.
                        </Text>
                        {blockedReason && !redemptionAttempt.current ? (
                          <Notice message={blockedReason} />
                        ) : null}
                        {redeem.isError ? (
                          <Notice error message={redeem.error.message} />
                        ) : null}
                      </>
                    ),
                  }
                : undefined
            }
          >
            <View
              style={{
                backgroundColor: colors.brandLight,
                borderRadius: 20,
                padding: 16,
                gap: 6,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Ionicons
                  name="sparkles"
                  size={18}
                  color={colors.brandStrong}
                />
                <Text
                  style={{
                    color: colors.brandStrong,
                    fontSize: 13,
                    fontWeight: "700",
                  }}
                >
                  Available balance
                </Text>
              </View>
              <Text
                style={{ color: colors.ink, fontSize: 27, fontWeight: "800" }}
              >
                {data.points.toLocaleString("en-KE")}{" "}
                {data.points === 1 ? "point" : "points"}
              </Text>
              <Text style={{ color: colors.ink, fontSize: 13, lineHeight: 18 }}>
                {data.points < minimumPoints
                  ? `${minimumPoints - data.points} more to unlock ${money(minimumPoints * data.rules.point_value_kes)} off`
                  : `Up to ${money(maximumPoints * data.rules.point_value_kes)} off your order`}
              </Text>
            </View>
            <PointRule icon="bag-handle-outline" title="Earn points">
              {data.purchase_progress
                ? "Verified test purchases count towards your next milestone."
                : `Earn 1 point for every ${money(data.rules.earn_spend_kes)} of qualifying spend.`}{" "}
              Points expire after {data.rules.expiry_days} days.
            </PointRule>
            <PointRule icon="ticket-outline" title="Turn points into a coupon">
              Each point is worth {money(data.rules.point_value_kes)}. Start
              with {minimumPoints} {minimumPoints === 1 ? "point" : "points"} on
              orders from{" "}
              {money(
                minimumPoints *
                  data.rules.point_value_kes *
                  data.rules.minimum_order_multiple,
              )}
              . The minimum order changes with the coupon value.
            </PointRule>
            {blockedReason ? <Notice message={blockedReason} /> : null}
            {notice ? <Notice message={notice} /> : null}
            {redeem.isError ? (
              <Notice error message={redeem.error.message} />
            ) : null}
            {data.coupons
              .filter((c) => c.status === "pending")
              .map((c) => (
                <Button
                  key={c.id}
                  variant="outline"
                  label={`Finish pending ${c.points}-point reward`}
                  disabled={redeem.isPending}
                  onPress={() =>
                    redeem.mutate({
                      points: c.points,
                      requestKey: c.request_key,
                    })
                  }
                />
              ))}
          </ClubTools>
        </>
      ) : null}
      {redeem.isError ? (
        <Notice
          error
          message="Reward could not be confirmed. Retry with the same request; points will not be spent twice."
        />
      ) : null}
      {notice ? <Notice message={notice} /> : null}
    </View>
  );
}

export function Celebrations({ hub = false }: { hub?: boolean } = {}) {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const client = useQueryClient();
  const key = ["celebrations", customer?.id];
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Celebration | null>(null);
  const [managed, setManaged] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [date, setDate] = useState<Date | null>(null);
  const [occasion, setOccasion] = useState<Celebration["occasion"]>("birthday");
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => clubApi.celebrations(signal),
    enabled: !!customer,
    retry: false,
  });
  const reset = () => {
    setFormOpen(false);
    setEditing(null);
    setNotes("");
    setName("");
    setDate(null);
    setOccasion("birthday");
  };
  const save = useMutation({
    mutationFn: async () => {
      if (!date || !name.trim())
        throw Error("Add a name and celebration date.");
      const body = {
        name: name.trim(),
        month: date.getMonth() + 1,
        day: date.getDate(),
        occasion,
        notes: notes.trim(),
      };
      const result = editing
        ? await clubApi.updateCelebration(editing.id, body)
        : await clubApi.saveCelebration(body);
      let reminderCancelled = true;
      if (editing && customer) {
        await cancelCelebrationReminder(customer.id, editing.id).catch(() => {
          reminderCancelled = false;
        });
      }
      return { record: result, reminderCancelled };
    },
    onSuccess: async (result) => {
      setNotice(
        !result.reminderCancelled
          ? "Date saved, but the old reminder could not be cancelled. Try cancelling it again in Manage."
          : editing
            ? "Celebration updated. Set a fresh reminder for the new date."
            : "A lovely date to look forward to. Celebration saved.",
      );
      reset();
      await Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({
          queryKey: ["club", customer?.id, "challenge-highlights"],
        }),
      ]);
    },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      if (customer) await cancelCelebrationReminder(customer.id, id);
      await clubApi.deleteCelebration(id);
    },
    onSuccess: async () => {
      setManaged(null);
      await Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({
          queryKey: ["club", customer?.id, "challenge-highlights"],
        }),
      ]);
    },
  });
  const agenda = hub ? upcomingDates(query.data ?? []) : [];
  const next = (item: Celebration) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const build = (year: number) =>
      new Date(
        year,
        item.month - 1,
        Math.min(item.day, new Date(year, item.month, 0).getDate()),
      );
    let result = build(today.getFullYear());
    if (result < today) result = build(today.getFullYear() + 1);
    return result;
  };
  return (
    <View style={{ gap: 20 }}>
      {hub ? (
        <View
          style={{
            backgroundColor: colors.brandLight,
            borderRadius: 22,
            padding: 16,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <Ionicons
              name="calendar-outline"
              color={colors.brandStrong}
              size={26}
            />
            <View style={{ flex: 1, gap: 3 }}>
              <Text
                style={{
                  color: colors.brandStrong,
                  fontSize: 12,
                  fontWeight: "700",
                }}
              >
                {agenda.length
                  ? "Up next · " + agenda[0].dayLabel
                  : "Your calendar"}
              </Text>
              <Text
                style={{ fontSize: 19, fontWeight: "800", color: colors.ink }}
              >
                {agenda.length
                  ? agenda[0].name + " · " + agenda[0].dateLabel
                  : "Plan a special day"}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
            <Button
              size="sm"
              label="Plan a cake"
              onPress={() => router.push("/celebration-builder")}
            />
            <Button
              size="sm"
              label="Order again"
              variant="outline"
              onPress={() => router.push("/for-you?tab=usual")}
            />
            <Button
              size="sm"
              label="Gift cards"
              variant="outline"
              onPress={() => router.push("/loyalty?gifts=open")}
            />
          </View>
        </View>
      ) : (
        <View
          style={{
            padding: 22,
            borderRadius: 24,
            backgroundColor: colors.brandLight,
            gap: 10,
          }}
        >
          <Ionicons
            name="calendar-outline"
            color={colors.brandStrong}
            size={28}
          />
          <Text style={{ color: colors.ink, fontSize: 23, fontWeight: "800" }}>
            Make room for happy dates.
          </Text>
          <Text style={{ color: colors.muted, lineHeight: 22 }}>
            Birthdays, anniversaries and your favourite people. Saved to your
            account, ready for the next celebration.
          </Text>
        </View>
      )}
      {query.isPending ? (
        <Notice message="Loading your dates…" />
      ) : query.isError ? (
        <>
          <Notice error message="Your dates could not load." />
          <Button
            variant="outline"
            label="Retry calendar"
            onPress={() => void query.refetch()}
          />
        </>
      ) : !query.data?.length && !formOpen ? (
        <Text style={{ color: colors.muted, lineHeight: 22 }}>
          Your first special date starts here. Add someone worth celebrating.
        </Text>
      ) : null}
      {!formOpen
        ? (hub
            ? agenda
            : [...(query.data ?? [])].sort(
                (a, b) => next(a).getTime() - next(b).getTime(),
              )
          ).map((item, index) => (
            <View
              key={item.id}
              style={{
                padding: 18,
                borderRadius: 22,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                gap: 14,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  gap: 14,
                  alignItems: "center",
                }}
              >
                <View
                  style={{
                    width: 58,
                    paddingVertical: 10,
                    borderRadius: 18,
                    backgroundColor: colors.brandLight,
                    alignItems: "center",
                    gap: 3,
                  }}
                >
                  <Text
                    style={{
                      color: colors.brandStrong,
                      fontSize: 10,
                      fontWeight: "800",
                    }}
                  >
                    {new Date(2000, item.month - 1, item.day)
                      .toLocaleDateString("en-KE", { month: "short" })
                      .toUpperCase()}
                  </Text>
                  <Text
                    style={{
                      color: colors.ink,
                      fontSize: 25,
                      fontWeight: "800",
                    }}
                  >
                    {item.day}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: 5 }}>
                  <Text
                    style={{
                      color: colors.ink,
                      fontSize: 17,
                      fontWeight: "800",
                    }}
                  >
                    {item.name}
                  </Text>
                  {item.notes ? (
                    <Text style={{ fontSize: 13, color: colors.muted }}>
                      {item.notes}
                    </Text>
                  ) : null}
                  <Text
                    style={{
                      color: colors.muted,
                      fontSize: 12,
                      textTransform: "capitalize",
                    }}
                  >
                    {item.occasion} ·{" "}
                    {hub
                      ? agenda[index].dayLabel
                      : next(item).toLocaleDateString("en-KE", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {hub ? (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      label="Find cake"
                      onPress={() =>
                        router.push({
                          pathname: "/celebration-builder",
                          params: {
                            name: item.name,
                            occasion: item.occasion,
                            date: agenda[index].planAt,
                          },
                        })
                      }
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      label={
                        agenda[index].giftAt ? "Schedule gift" : "Send gift"
                      }
                      onPress={() => {
                        const planned = upcomingDates([item])[0];
                        if (
                          !planned ||
                          planned.planAt !== agenda[index].planAt ||
                          Boolean(planned.giftAt) !==
                            Boolean(agenda[index].giftAt)
                        ) {
                          setNotice(
                            "The date has changed. Check the time before sending.",
                          );
                          return;
                        }
                        router.push({
                          pathname: "/loyalty",
                          params: {
                            gifts: "send",
                            giftAt: planned.giftAt,
                            occasion: item.occasion,
                          },
                        });
                      }}
                    />
                  </>
                ) : null}
                <Button
                  label="Remind me"
                  size="sm"
                  variant="outline"
                  style={{ flex: 1, minWidth: 110 }}
                  onPress={() => {
                    if (customer)
                      void scheduleCelebrationReminder(customer.id, item)
                        .then((day) =>
                          setNotice(
                            `Reminder set for ${day.toLocaleDateString("en-KE", { month: "short", day: "numeric" })} in the app.`,
                          ),
                        )
                        .catch((e) =>
                          setNotice(
                            e instanceof Error
                              ? e.message
                              : "Could not set a reminder.",
                          ),
                        );
                  }}
                />
                <Button
                  label="Manage"
                  size="sm"
                  variant="ghost"
                  onPress={() =>
                    setManaged(managed === item.id ? null : item.id)
                  }
                />
              </View>
              {managed === item.id ? (
                <View
                  style={{
                    gap: 10,
                    paddingTop: 8,
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                  }}
                >
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                  >
                    <Button
                      label="Edit date"
                      variant="outline"
                      size="sm"
                      onPress={() => {
                        setEditing(item);
                        setNotes(item.notes);
                        setName(item.name);
                        setOccasion(item.occasion);
                        setDate(new Date(2000, item.month - 1, item.day));
                        setFormOpen(true);
                      }}
                    />
                    <Button
                      label="Cancel reminder"
                      variant="ghost"
                      size="sm"
                      onPress={() => {
                        if (customer)
                          void cancelCelebrationReminder(customer.id, item.id)
                            .then(() =>
                              setNotice("Reminder cancelled in the app."),
                            )
                            .catch(() =>
                              setNotice(
                                "Could not cancel the reminder. Please try again.",
                              ),
                            );
                      }}
                    />
                  </View>
                  <Button
                    label={`Remove ${item.name}`}
                    variant="ghost"
                    disabled={remove.isPending}
                    onPress={() => remove.mutate(item.id)}
                  />
                </View>
              ) : null}
            </View>
          ))
        : null}
      {notice ? <Notice message={notice} /> : null}
      {!formOpen ? (
        <Button
          label="Add a celebration"
          icon={<Ionicons name="add" color={colors.onAction} size={20} />}
          onPress={() => {
            reset();
            setFormOpen(true);
          }}
        />
      ) : (
        <View
          style={{
            padding: 18,
            borderRadius: 24,
            backgroundColor: colors.surfaceRaised,
            gap: 16,
          }}
        >
          <Text style={{ color: colors.ink, fontSize: 20, fontWeight: "800" }}>
            {editing ? "A little change of date" : "Who are we celebrating?"}
          </Text>
          <Input
            label="Their name"
            value={name}
            onChangeText={setName}
            maxLength={100}
          />
          <Input
            label="Relationship and favourite flavours"
            placeholder="Sister, vanilla and strawberry"
            value={notes}
            onChangeText={setNotes}
            maxLength={400}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {(["birthday", "anniversary", "other"] as const).map((value) => (
              <Button
                key={value}
                label={value[0].toUpperCase() + value.slice(1)}
                size="sm"
                variant={occasion === value ? "primary" : "outline"}
                onPress={() => setOccasion(value)}
              />
            ))}
          </View>
          <OccasionDateField
            label="Month & day"
            value={date}
            onChange={setDate}
          />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button
              label="Save date"
              loading={save.isPending}
              disabled={!name.trim() || !date || save.isPending}
              style={{ flex: 1 }}
              onPress={() => save.mutate()}
            />
            <Button
              label="Cancel"
              variant="outline"
              disabled={save.isPending}
              onPress={reset}
            />
          </View>
        </View>
      )}
      <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 18 }}>
        Reminders appear when you open Cake City on this device. If you edit a
        date, set a new reminder after saving.
      </Text>
      {save.isError ? (
        <Notice
          error
          message={
            save.error instanceof Error
              ? save.error.message
              : "Could not save this date."
          }
        />
      ) : null}
      {remove.isError ? (
        <Notice
          error
          message="Could not remove this celebration. Please try again."
        />
      ) : null}
    </View>
  );
}

function MembershipBenefits() {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const client = useQueryClient();
  const key = ["club-benefits", customer?.id];
  const [code, setCode] = useState("");
  const [date, setDate] = useState<Date | null>(null);
  const [notice, setNotice] = useState("");
  const schema = z.object({
    referral_code: z.string(),
    referral_status: z.string().nullable(),
    referrals_completed: z.number().int(),
    referral_points: z.number().int(),
    referral_minimum_kes: z.number(),
    referral_annual_limit: z.number().int(),
    birthday: z
      .object({ month: z.number().int(), day: z.number().int() })
      .nullable(),
    birthday_claimed: z.boolean(),
  });
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) =>
      schema.parse(await api.get("/v1/club/benefits", { auth: true, signal })),
    enabled: !!customer,
    retry: false,
  });
  const change = useMutation({
    mutationFn: ({
      path,
      body,
      method = "post",
    }: {
      path: string;
      body: unknown;
      method?: "post" | "put";
    }) => api[method](path, body, { auth: true }),
    onSuccess: async () => {
      setNotice(
        "Membership updated. Your latest balance and benefits have been refreshed.",
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: ["club", customer?.id] }),
      ]);
    },
  });
  const data = query.data;
  const today = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const birthdayToday =
    !!data?.birthday &&
    data.birthday.month === today.getUTCMonth() + 1 &&
    Math.min(
      data.birthday.day,
      new Date(
        Date.UTC(today.getUTCFullYear(), data.birthday.month, 0),
      ).getUTCDate(),
    ) === today.getUTCDate();
  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 8 }}>
        <Text style={{ color: colors.ink, fontSize: 24, fontWeight: "800" }}>
          Little extras. Lovely rewards.
        </Text>
        <Text style={{ color: colors.muted, lineHeight: 22 }}>
          A thank-you for celebrating with us, and sharing the joy.
        </Text>
      </View>
      {query.isPending ? (
        <Notice message="Opening your member perks?" />
      ) : query.isError ? (
        <>
          <Notice error message="Your perks could not load." />
          <Button
            label="Retry perks"
            variant="outline"
            onPress={() => void query.refetch()}
          />
        </>
      ) : null}
      {data ? (
        <>
          <View
            style={{
              padding: 22,
              borderRadius: 26,
              backgroundColor: colors.brandLight,
              gap: 16,
            }}
          >
            <View
              style={{ flexDirection: "row", gap: 12, alignItems: "center" }}
            >
              <Ionicons
                name="people-outline"
                size={28}
                color={colors.brandStrong}
              />
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={{ color: colors.ink, fontSize: 19, fontWeight: "800" }}
                >
                  Bring a friend
                </Text>
                <Text style={{ color: colors.brandStrong, fontWeight: "800" }}>
                  {data.referral_points} points for a qualifying referral
                </Text>
              </View>
            </View>
            <Text style={{ color: colors.muted, lineHeight: 21 }}>
              Share your invite. When their first qualifying order is confirmed,
              you earn a little extra joy.
            </Text>
            <View
              style={{
                padding: 14,
                borderRadius: 16,
                borderWidth: 1,
                borderStyle: "dashed",
                borderColor: colors.borderStrong,
                backgroundColor: colors.surface,
              }}
            >
              <Text
                style={{
                  color: colors.muted,
                  fontSize: 10,
                  fontWeight: "800",
                  letterSpacing: 1,
                  marginBottom: 6,
                }}
              >
                YOUR INVITE CODE
              </Text>
              <Text
                selectable
                style={{
                  color: colors.ink,
                  fontWeight: "700",
                  fontSize: data.referral_code.length <= 10 ? 20 : 13,
                  letterSpacing: data.referral_code.length <= 10 ? 1.6 : 0,
                  lineHeight: 25,
                }}
              >
                {data.referral_code.length <= 10
                  ? data.referral_code
                  : "Share your invite below"}
              </Text>
            </View>
            <Button
              label="Share my invite"
              icon={
                <Ionicons
                  name="share-outline"
                  color={colors.onAction}
                  size={18}
                />
              }
              onPress={() => {
                void Share.share({
                  message: `Join me at Cake City Club! Use invite code ${data.referral_code} before your first order.`,
                }).catch(() => setNotice("Sharing is unavailable in the app."));
              }}
            />
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {data.referrals_completed} completed referrals
            </Text>
            <Disclosure title="How referral rewards work">
              <Text style={{ color: colors.ink, lineHeight: 23 }}>
                Your friend's first verified order must be at least{" "}
                {money(data.referral_minimum_kes)}. They need to enter your code
                before their first qualifying order. Up to{" "}
                {data.referral_annual_limit} qualifying referrals per year;
                refunded orders reverse the reward.
              </Text>
            </Disclosure>
          </View>
          <View
            style={{
              padding: 22,
              borderRadius: 26,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surfaceRaised,
              gap: 16,
            }}
          >
            <View
              style={{ flexDirection: "row", gap: 12, alignItems: "center" }}
            >
              <Ionicons
                name="gift-outline"
                size={28}
                color={colors.brandStrong}
              />
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={{ color: colors.ink, fontSize: 19, fontWeight: "800" }}
                >
                  A birthday treat
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  50–150 points, depending on your Club tier
                </Text>
              </View>
            </View>
            {data.birthday ? (
              <>
                <Text
                  style={{ color: colors.ink, fontSize: 20, fontWeight: "700" }}
                >
                  {new Date(
                    2000,
                    data.birthday.month - 1,
                    data.birthday.day,
                  ).toLocaleDateString("en-KE", {
                    month: "long",
                    day: "numeric",
                  })}
                </Text>
                <Text
                  style={{
                    color: data.birthday_claimed
                      ? colors.success
                      : colors.muted,
                    lineHeight: 21,
                  }}
                >
                  {data.birthday_claimed
                    ? "Birthday treat received. Here's to another lovely year."
                    : birthdayToday
                      ? "It's your day. Check your birthday reward below."
                      : "Your treat opens on your saved birthday."}
                </Text>
                {birthdayToday && !data.birthday_claimed ? (
                  <Button
                    label="Claim birthday points"
                    loading={change.isPending}
                    disabled={change.isPending}
                    onPress={() =>
                      change.mutate({
                        path: "/v1/club/birthday/claim",
                        body: {},
                      })
                    }
                  />
                ) : null}
              </>
            ) : (
              <>
                <Text style={{ color: colors.muted, lineHeight: 21 }}>
                  Save your birthday so we can keep your yearly treat ready.
                </Text>
                <OccasionDateField
                  label="My birthday"
                  value={date}
                  onChange={setDate}
                />
                <Button
                  label="Save my birthday"
                  disabled={!date || change.isPending}
                  loading={change.isPending}
                  onPress={() =>
                    change.mutate({
                      path: "/v1/club/birthday",
                      method: "put",
                      body: {
                        month: date!.getMonth() + 1,
                        day: date!.getDate(),
                      },
                    })
                  }
                />
              </>
            )}
            <Disclosure title="Birthday benefit details">
              <Text style={{ color: colors.ink, lineHeight: 23 }}>
                Silver earns 50 points, Gold 75, Diamond 100 and Platinum 150.
                Awarded once a year on your saved birthday after 30 days of
                membership and {money(2000)} qualifying spend. You can also
                claim here if your automatic benefit is still pending. Contact
                support to correct a saved birthday.
              </Text>
            </Disclosure>
          </View>
          {!data.referral_status ? (
            <Disclosure title="Have an invite from a friend?">
              <Input
                label="Their referral code"
                value={code}
                onChangeText={setCode}
                maxLength={80}
              />
              <Button
                label="Apply invite"
                disabled={!code.trim() || change.isPending}
                loading={change.isPending}
                onPress={() =>
                  change.mutate({
                    path: "/v1/club/referrals",
                    body: { code: code.trim() },
                  })
                }
              />
            </Disclosure>
          ) : (
            <Text style={{ color: colors.muted }}>
              Your referral: {data.referral_status}
            </Text>
          )}
        </>
      ) : null}
      {change.isError ? (
        <Notice
          error
          message={
            change.error instanceof Error
              ? change.error.message
              : "Could not update your membership."
          }
        />
      ) : null}
      {notice ? <Notice message={notice} /> : null}
    </View>
  );
}
