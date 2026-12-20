import { Linking, View } from "react-native";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { api, isApiError } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { Notice } from "@/components/ui/Commerce";
import { Disclosure } from "@/components/ui/Disclosure";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/theme/ThemeProvider";
import { money } from "@/features/commerce/contracts";

type StaffBenefit = { eligible: boolean; year: number; remaining_25: number };
type ClubWallet = { apple: boolean; google: boolean };
type ClubProgram = {
  stamps: {
    enabled: boolean;
    stamps: number;
    target: number;
    reward_minor: number;
  };
  bonus_windows: {
    name: string;
    starts_at: string;
    ends_at: string;
    multiplier: number;
  }[];
};

function StampCard({ stamps, target, reward_minor }: ClubProgram["stamps"]) {
  const { colors } = useTheme();
  const remaining = Math.max(0, target - stamps);
  return (
    <View
      style={{
        borderRadius: 17,
        shadowColor: "#211119",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 7,
        elevation: 2,
        padding: 16,
        gap: 10,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
        }}
      >
        <Text
          accessibilityRole="header"
          style={{ color: colors.ink, fontSize: 18, fontWeight: "700" }}
        >
          My stamps
        </Text>
        <Text
          style={{
            color: colors.accentStrong,
            fontSize: 14,
            fontWeight: "700",
          }}
        >
          {stamps} of {target}
        </Text>
      </View>
      {target > 0 && target <= 12 ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 9 }}
        >
          {Array.from({ length: target }, (_, index) => (
            <View
              key={index}
              style={{
                width: `${100 / (target > 6 ? Math.ceil(target / 2) : target)}%`,
                alignItems: "center",
              }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor:
                    index < stamps ? colors.brandLight : colors.surfaceRaised,
                  borderWidth: 1,
                  borderColor:
                    index < stamps ? colors.brandStrong : colors.borderStrong,
                  borderStyle: index < stamps ? "solid" : "dashed",
                  elevation: index < stamps ? 2 : 0,
                }}
              >
                <Ionicons
                  name={
                    index === target - 1
                      ? "gift"
                      : index < stamps
                        ? "ice-cream"
                        : "ellipse-outline"
                  }
                  size={index < stamps || index === target - 1 ? 18 : 8}
                  color={
                    index < stamps
                      ? colors.brandStrong
                      : index === target - 1
                        ? colors.accentStrong
                        : colors.muted
                  }
                />
              </View>
            </View>
          ))}
        </View>
      ) : null}
      <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink }}>
        {remaining
          ? `${remaining} more ${remaining === 1 ? "stamp" : "stamps"} for `
          : "You've collected all your stamps for "}
        {money(reward_minor / 100)} off at checkout.
      </Text>
    </View>
  );
}

// An older server may offer only some of these optional features.
function useClubExtra<T>(owner: string | undefined, path: string) {
  return useQuery({
    queryKey: ["club-extras", owner, path],
    enabled: !!owner,
    staleTime: 60000,
    queryFn: async ({ signal }) => {
      try {
        return await api.get<T>(path, { auth: true, signal });
      } catch (error) {
        if (isApiError(error) && error.status === 404) return null;
        throw error;
      }
    },
    retry: (count, error) =>
      count < 1 && (!isApiError(error) || !error.status || error.status >= 500),
  });
}

export function LoyaltyExtras() {
  const { colors } = useTheme();
  const { customer } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const staff = useClubExtra<StaffBenefit>(
    customer?.id,
    "/v1/account/staff-benefit",
  );
  const passes = useClubExtra<ClubWallet>(customer?.id, "/v1/club/wallet");
  const rewards = useClubExtra<ClubProgram>(customer?.id, "/v1/club/program");
  const failed = [staff, passes, rewards].filter((result) => result.isError);
  const benefit = staff.data,
    wallet = passes.data,
    program = rewards.data;
  if (
    !customer ||
    (!failed.length &&
      !benefit?.eligible &&
      !wallet?.apple &&
      !wallet?.google &&
      !program?.stamps.enabled &&
      !program?.bonus_windows.length)
  )
    return null;
  const add = async (provider: string) => {
    setBusy(true);
    setError("");
    try {
      const result = await api.post<{ url: string }>(
        `/v1/club/wallet/${provider}`,
        {},
        { auth: true },
      );
      await Linking.openURL(result.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 12 }}>
      {benefit?.eligible ? (
        <Disclosure title="Your staff cake benefit">
          <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 16 }}>
            {benefit.year}: {benefit.remaining_25} cakes remaining at 25% off.
            Further cakes receive 10% off.
          </Text>
          <Text style={{ color: colors.muted, lineHeight: 20 }}>
            Applied automatically at checkout. Delivery and extras are excluded.
            Choose either your staff benefit or a coupon. The allowance resets
            each January.
          </Text>
        </Disclosure>
      ) : null}
      {program?.stamps.enabled ? <StampCard {...program.stamps} /> : null}
      {program?.bonus_windows.map((w) => (
        <Notice
          key={w.starts_at}
          message={`${w.name}: ${w.multiplier}x Club points, ${new Date(w.starts_at).toLocaleString()} to ${new Date(w.ends_at).toLocaleString()}.`}
        />
      ))}
      {wallet?.apple ? (
        <Button
          label="Add to Apple Wallet"
          disabled={busy}
          onPress={() => void add("apple")}
        />
      ) : null}
      {wallet?.google ? (
        <Button
          label="Add to Google Wallet"
          disabled={busy}
          onPress={() => void add("google")}
        />
      ) : null}
      {failed.length ? (
        <Button
          label="Retry unavailable benefits"
          variant="outline"
          size="sm"
          loading={failed.some((result) => result.isFetching)}
          onPress={() => failed.forEach((result) => void result.refetch())}
        />
      ) : null}
      {error ? <Notice error message={error} /> : null}
    </View>
  );
}
