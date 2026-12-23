import { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { Text } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { ui, useToast } from "@/components/ui/Commerce";
import { orderActivityState } from "./order-activity-state";
import {
  type OrderActivitySnapshot,
  androidOrderTrackingAvailable,
  startAndroidOrderTracking,
  stopAndroidOrderTracking,
  syncAndroidOrderTracking,
} from "./order-tracking-notification";

export function OrderActivityControl({
  snapshot,
}: {
  snapshot: OrderActivitySnapshot | null;
}) {
  const [activityId, setActivityId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const activeId = useRef<string | null>(null);
  const mounted = useRef(true);
  const toast = useToast();
  const available =
    Platform.OS === "android" && androidOrderTrackingAvailable();
  const id = snapshot?.id;
  const number = snapshot?.number;
  const status = snapshot?.status;
  const checkedAt = snapshot?.checkedAt;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (!activeId.current) return;
      void stopAndroidOrderTracking(activeId.current).catch(() => undefined);
    };
  }, []);
  useEffect(() => {
    if (!activityId || !id || !number || !status || !checkedAt) return;
    let cancelled = false;
    void syncAndroidOrderTracking(activityId, { id, number, status, checkedAt })
      .then((active) => {
        if (!cancelled && !active) {
          activeId.current = null;
          setActivityId(null);
        }
      })
      .catch(() => {
        // Keep the last server snapshot with its original stale date. Do not
        // promote the order or claim a refresh after a native update failure.
      });
    return () => {
      cancelled = true;
    };
  }, [activityId, checkedAt, id, number, status]);

  if (Platform.OS !== "android") return null;
  const title = "Your order, at a glance";
  const description =
    "Keep the latest verified order status in your notification shade. It refreshes while this order screen is open, and always shows when Cake City last confirmed it.";
  const startLabel = "Show in notifications";
  const stopLabel = "Stop notification tracking";
  return (
    <View style={[ui.panel, { gap: 10 }]}>
      <Text style={ui.heading}>{title}</Text>
      <Text style={ui.body}>{description}</Text>
      {available ? (
        <Button
          variant="outline"
          loading={busy}
          label={activityId ? stopLabel : startLabel}
          disabled={
            busy ||
            (!activityId &&
              (!snapshot ||
                !!orderActivityState(snapshot.status)?.terminal ||
                !orderActivityState(snapshot.status)))
          }
          onPress={async () => {
            setBusy(true);
            try {
              if (activityId) {
                await stopAndroidOrderTracking(activityId);
                activeId.current = null;
                setActivityId(null);
              } else if (snapshot) {
                const next = await startAndroidOrderTracking(snapshot);
                if (!mounted.current) {
                  if (next) {
                    await stopAndroidOrderTracking(next);
                  }
                  return;
                }
                activeId.current = next;
                setActivityId(next);
                if (!next)
                  toast("Order tracking cannot be enabled for this order.");
              }
            } catch (cause) {
              if (mounted.current)
                toast(
                  cause instanceof Error
                    ? cause.message
                    : "Could not show order tracking. Check Android notification settings.",
                );
            } finally {
              if (mounted.current) setBusy(false);
            }
          }}
        />
      ) : null}
    </View>
  );
}
