import { Linking, View } from "react-native";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { api } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { Notice } from "@/components/ui/Commerce";
import { Disclosure } from "@/components/ui/Disclosure";

export function LoyaltyExtras() {
  const { customer } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["club-extras", customer?.id],
    enabled: !!customer,
    queryFn: async () => {
      const [benefit, wallet, program] = await Promise.all([
        api.get<{ eligible: boolean; year: number; remaining_25: number }>(
          "/v1/account/staff-benefit",
          { auth: true },
        ),
        api.get<{ apple: boolean; google: boolean }>("/v1/club/wallet", {
          auth: true,
        }),
        api.get<{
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
        }>("/v1/club/program", { auth: true }),
      ]);
      return { benefit, wallet, program };
    },
    retry: false,
  });
  if (!customer || !query.data)
    return query.isError ? (
      <Notice message="Additional Club benefits could not load. Please retry." />
    ) : null;
  const { benefit, wallet, program } = query.data;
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
      {benefit.eligible ? (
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
      {program.stamps.enabled ? (
        <Notice
          message={`${program.stamps.stamps} of ${program.stamps.target} stamps toward your next KES ${program.stamps.reward_minor / 100} reward. Completed-card coupons appear at checkout.`}
        />
      ) : null}
      {program.bonus_windows.map((w) => (
        <Notice
          key={w.starts_at}
          message={`${w.name}: ${w.multiplier}x Club points, ${new Date(w.starts_at).toLocaleString()} to ${new Date(w.ends_at).toLocaleString()}.`}
        />
      ))}
      {wallet.apple ? (
        <Button
          label="Add to Apple Wallet"
          disabled={busy}
          onPress={() => void add("apple")}
        />
      ) : null}
      {wallet.google ? (
        <Button
          label="Add to Google Wallet"
          disabled={busy}
          onPress={() => void add("google")}
        />
      ) : null}
      {error ? <Notice error message={error} /> : null}
    </View>
  );
}
