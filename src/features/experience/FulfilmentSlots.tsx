import { isNairobiToday } from "../commerce/preparation";
import { View, Pressable } from "react-native";
import { RequestedTime } from "@/features/commerce/RequestedTime";
import {
  validRequestTime,
  requestTimeLabel,
} from "@/features/commerce/preparation";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { Text } from "@/components/ui/Typography";
import { Disclosure } from "@/components/ui/Disclosure";
import { Feedback } from "@/components/ui/Commerce";

export type Slot = {
  waitlist_status?: string | null;
  full: boolean;
  booking_closed: boolean;
  id: string;
  label: string;
  starts_at: string;
  ends_at: string;
  cutoff_at: string;
  fulfilment: "pickup" | "delivery";
  remaining: number;
  capacity: number;
  revision: number;
  enabled: boolean;
};
export function FulfilmentSlots({
  fulfilment,
  value,
  onChange,
  requestedAt,
  onRequest,
  custom = false,
  todayOnly = false,
}: {
  fulfilment: "pickup" | "delivery";
  value: string;
  onChange: (id: string) => void;
  requestedAt: string;
  onRequest: (time: string) => void;
  custom?: boolean;
  todayOnly?: boolean;
}) {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const [waitBusy, setWaitBusy] = useState("");
  const [waitError, setWaitError] = useState("");
  async function notify(slot: Slot) {
    if (waitBusy) return;
    setWaitBusy(slot.id);
    setWaitError("");
    try {
      await api.put(
        `/v1/experience/slots/${slot.id}/waitlist`,
        { enabled: slot.waitlist_status !== "waiting" },
        { auth: true },
      );
      await query.refetch();
    } catch (error) {
      setWaitError(error instanceof Error ? error.message : "Please retry.");
    } finally {
      setWaitBusy("");
    }
  }
  const query = useQuery({
    queryKey: ["fulfilment-slots", customer?.id, fulfilment],
    queryFn: () =>
      api.get<Slot[]>(`/v1/experience/slots?fulfilment=${fulfilment}`, {
        auth: true,
      }),
    enabled: !!customer,
    staleTime: 15000,
    refetchInterval: 30000,
  });
  const hasWindows = !!query.data?.length;
  const selected = query.data?.find((slot) => slot.id === value);
  const expired =
    !!selected &&
    (selected.full ||
      selected.booking_closed ||
      !validRequestTime(selected.starts_at, custom));
  useEffect(() => {
    if (!query.data) return;
    if (value && (!selected || expired)) onChange("");
    if (hasWindows && requestedAt) onRequest("");
  }, [
    query.data,
    selected,
    expired,
    hasWindows,
    value,
    requestedAt,
    onChange,
    onRequest,
  ]);
  if (query.isPending) return <Feedback loading />;
  if (query.isError)
    return (
      <Feedback error={query.error} onRetry={() => void query.refetch()} />
    );
  if (!hasWindows)
    return (
      <RequestedTime
        label={fulfilment === "pickup" ? "Pickup time" : "Delivery time"}
        value={requestedAt}
        onChange={onRequest}
        custom={custom}
      />
    );
  const availableDates = query.data?.filter(
    (s) => !todayOnly || isNairobiToday(s.starts_at),
  );
  if (
    todayOnly &&
    !availableDates?.some(
      (s) =>
        s.enabled &&
        !s.full &&
        !s.booking_closed &&
        Date.parse(s.cutoff_at) > Date.now() &&
        validRequestTime(s.starts_at, custom),
    )
  )
    return (
      <Text style={{ color: colors.muted }}>
        No times left today for {fulfilment}. Try another date.
      </Text>
    );
  return (
    <Disclosure
      title={
        selected
          ? `${selected.label} · ${requestTimeLabel(new Date(selected.starts_at))}`
          : fulfilment === "pickup"
            ? "Choose pickup date & time"
            : "Choose delivery date & time"
      }
    >
      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
          {custom ? "Custom cakes need at least 24 hours to prepare. " : ""}
          Times are in Nairobi time. Your place is reserved when your order is
          created.
        </Text>
        {waitError ? (
          <Text style={{ color: colors.error }}>{waitError}</Text>
        ) : null}
        {availableDates?.map((s) => {
          const early = !validRequestTime(s.starts_at, custom);
          const disabled = early || s.full || s.booking_closed;
          return (
            <View key={s.id} style={{ gap: 4 }}>
              <Pressable
                accessibilityRole="radio"
                disabled={disabled}
                accessibilityState={{
                  checked: value === s.id,
                  disabled,
                }}
                onPress={() => onChange(s.id)}
                style={{
                  padding: 16,
                  gap: 6,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor:
                    value === s.id ? colors.brandStrong : colors.border,
                  backgroundColor:
                    value === s.id ? colors.brandLight : colors.surface,
                }}
              >
                <Text style={{ color: colors.ink, fontWeight: "800" }}>
                  {s.label}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  {new Date(s.starts_at).toLocaleDateString("en-KE", {
                    timeZone: "Africa/Nairobi",
                  })}{" "}
                  ·{" "}
                  {new Date(s.starts_at).toLocaleTimeString("en-KE", {
                    timeZone: "Africa/Nairobi",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  –
                  {new Date(s.ends_at).toLocaleTimeString("en-KE", {
                    timeZone: "Africa/Nairobi",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
                <Text
                  style={{
                    color: disabled ? colors.error : colors.success,
                    fontSize: 12,
                    fontWeight: "800",
                  }}
                >
                  {early
                    ? custom
                      ? "Less than 24 hours away"
                      : "This time has passed"
                    : s.full
                      ? "Full - choose another window"
                      : s.booking_closed
                        ? "Booking closed"
                        : `${s.remaining} places available`}
                </Text>
              </Pressable>
              {!early && s.full && !s.booking_closed ? (
                <Button
                  size="sm"
                  variant="ghost"
                  label={
                    s.waitlist_status === "waiting"
                      ? "Notification requested · cancel"
                      : "Notify me if a place opens"
                  }
                  disabled={!!waitBusy}
                  loading={waitBusy === s.id}
                  onPress={() => void notify(s)}
                />
              ) : null}
            </View>
          );
        })}
      </View>
    </Disclosure>
  );
}
