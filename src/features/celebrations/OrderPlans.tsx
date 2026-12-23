import { useState } from "react";
import { Share, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { env } from "@/config/env";
import { Button } from "@/components/ui/Button";
import { Disclosure } from "@/components/ui/Disclosure";
import { Chip, Notice } from "@/components/ui/Commerce";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { OrderDateField } from "@/features/commerce/OrderDateField";

const frequencies = {
  once: "Once",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
};
type Frequency = keyof typeof frequencies;
type Plan = {
  reference: string;
  name: string;
  start: string;
  next: string;
  frequency: Frequency;
};
const path = (reference: string) =>
  "/v1/experience/orders/" + encodeURIComponent(reference);
const auth = { auth: true };
function usePlans() {
  const { customer } = useAuth();
  return useQuery({
    queryKey: ["repeat-plans", customer?.id],
    enabled: !!customer,
    queryFn: ({ signal }) =>
      api.get<Plan[]>("/v1/experience/plans", { ...auth, signal }),
    retry: false,
  });
}
function useSchedule() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({
      reference,
      start,
      frequency,
    }: {
      reference: string;
      start?: string;
      frequency?: Frequency;
    }) =>
      start
        ? api.put<unknown>(
            path(reference) + "/plan",
            { start, frequency },
            auth,
          )
        : api.delete<unknown>(path(reference) + "/plan", auth),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["repeat-plans"] }),
  });
}
const formatDate = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export function ScheduleOrder({ reference }: { reference: string }) {
  const { colors } = useTheme();
  const plans = usePlans();
  const existing = plans.data?.find((p) => p.reference === reference);
  const [start, setStart] = useState("");
  const [frequency, setFrequency] = useState<Frequency>();
  const save = useSchedule();
  const selected = frequency ?? existing?.frequency ?? "monthly";
  const tomorrow = new Date(Date.now() + 27 * 3600000);
  const minimum = new Date(
    tomorrow.getUTCFullYear(),
    tomorrow.getUTCMonth(),
    tomorrow.getUTCDate(),
  );
  return (
    <Disclosure title="Plan another order">
      <Text style={{ color: colors.muted }}>
        Get an in-app reminder to review this order at current prices. You
        choose when to pay.
      </Text>
      <OrderDateField
        label="Remind me"
        minimumDate={minimum}
        value={start || existing?.next || ""}
        onChange={setStart}
      />
      <View style={{ flexDirection: "row", gap: 5, flexWrap: "wrap" }}>
        {(Object.keys(frequencies) as Frequency[]).map((key) => (
          <Chip
            key={key}
            compact
            selected={selected === key}
            label={frequencies[key]}
            onPress={() => setFrequency(key)}
          />
        ))}
      </View>
      <Button
        size="sm"
        loading={save.isPending}
        disabled={save.isPending || !(start || existing)}
        label={existing ? "Update reminder" : "Save reminder"}
        onPress={() =>
          save.mutate({
            reference,
            start: start || existing?.next,
            frequency: selected,
          })
        }
      />
      {existing ? (
        <Button
          size="sm"
          variant="ghost"
          disabled={save.isPending}
          label="Cancel reminder"
          onPress={() => save.mutate({ reference })}
        />
      ) : null}
      {save.isError ? (
        <Notice error message={save.error.message} />
      ) : save.isSuccess ? (
        <Notice
          message={existing ? "Saved in My usual." : "Reminder cancelled."}
        />
      ) : null}
    </Disclosure>
  );
}
export function PlannedOrders({
  again,
  busy,
}: {
  again: (reference: string) => void;
  busy: boolean;
}) {
  const plans = usePlans();
  const save = useSchedule();
  const { colors } = useTheme();
  if (plans.isError)
    return (
      <Button
        variant="ghost"
        size="sm"
        label="Retry order reminders"
        onPress={() => void plans.refetch()}
      />
    );
  if (!plans.data?.length) return null;
  return (
    <View style={{ gap: 9 }}>
      <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 16 }}>
        Planned orders
      </Text>
      {plans.data.map((p) => (
        <View
          key={p.reference}
          style={{
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 18,
            padding: 12,
            gap: 6,
          }}
        >
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {frequencies[p.frequency]} · {formatDate(p.next)}
          </Text>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>{p.name}</Text>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Button
              size="sm"
              label="Review in bag"
              disabled={busy}
              onPress={() => again(p.reference)}
            />
            <Button
              size="sm"
              variant="ghost"
              label="Cancel reminder"
              disabled={save.isPending}
              onPress={() => save.mutate({ reference: p.reference })}
            />
          </View>
        </View>
      ))}
      {save.isError ? <Notice error message={save.error.message} /> : null}
    </View>
  );
}
export function SurpriseLink({ reference }: { reference: string }) {
  const { colors } = useTheme();
  const share = useMutation({
    mutationFn: async (action: "share" | "stop") => {
      const url = path(reference) + "/surprise";
      if (action === "stop") {
        await api.delete(url, auth);
        return "Link disabled.";
      }
      const result = await api.post<{ path: string }>(url, {}, auth);
      const link = env.apiUrl + result.path;
      await Share.share({ message: "A Cake City surprise for you ❤️ " + link });
      return "Anyone with this link can open your gift message for seven days.";
    },
  });
  return (
    <Disclosure title="Send a surprise">
      <Text style={{ color: colors.muted }}>
        Anyone with the link can see your gift message for seven days. Prices
        and delivery details stay private. A new link replaces the previous one.
      </Text>
      <Button
        size="sm"
        label="Share a new link"
        disabled={share.isPending}
        onPress={() => share.mutate("share")}
      />
      <Button
        size="sm"
        variant="ghost"
        label="Disable link"
        disabled={share.isPending}
        onPress={() => share.mutate("stop")}
      />
      {share.error ? (
        <Notice error message={share.error.message} />
      ) : share.data ? (
        <Notice message={share.data} />
      ) : null}
    </Disclosure>
  );
}
