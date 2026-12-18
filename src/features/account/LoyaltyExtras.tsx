import { Linking, View } from "react-native";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { api, isApiError } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { Notice } from "@/components/ui/Commerce";
import { Disclosure } from "@/components/ui/Disclosure";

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
          <Text>
            {benefit.year}: {benefit.remaining_25} cakes remaining at 25% off.
            Further cakes receive 10% off.
          </Text>
          <Text>
            Applied automatically at checkout. Delivery and extras are excluded.
            Choose either your staff benefit or a coupon. The allowance resets
            each January.
          </Text>
        </Disclosure>
      ) : null}
      {program?.stamps.enabled ? (
        <Notice
          message={`${program.stamps.stamps} of ${program.stamps.target} stamps toward your next KES ${program.stamps.reward_minor / 100} reward. Completed-card coupons appear at checkout.`}
        />
      ) : null}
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
