import { useEffect, useRef, useState } from "react";
import { AppState, Linking, Pressable, View } from "react-native";
import * as Haptics from "expo-haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import { RiderText as Text, useRiderColors } from "./RiderUI";
import { getNativeNotifications } from "@/native/notification-runtime";
import {
  disablePhoneAlerts,
  enablePhoneAlerts,
  phoneAlertsOn,
  syncPhoneAlerts,
} from "@/native/rider-alerts";
import { rideSignals, type Ride } from "./rider-guide";

export function useRideAlerts(
  owner: string,
  rides: Ride[] | undefined,
  active: boolean,
  readOnly = false,
  complete = true,
) {
  const [now, setNow] = useState(Date.now);
  const [enabled, setEnabled] = useState(false);
  const [problem, setProblem] = useState("");
  const [pending, setPending] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const announced = useRef(new Set<string>());
  const c = useRiderColors();
  const available = !readOnly && !!getNativeNotifications();
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [active]);
  useEffect(() => {
    if (!active || !available) return;
    let live = true;
    void phoneAlertsOn(owner)
      .then((value) => {
        if (live) {
          setEnabled(value);
          if (value) setProblem("");
        }
      })
      .catch(() => {
        if (live) setProblem("Couldn’t check phone alerts. Try again.");
      });
    return () => {
      live = false;
    };
  }, [owner, active, available]);
  const signals = rideSignals(rides ?? [], now);
  const next = signals.find((item) => !seen.includes(item.key));
  const signalKey = signals.map((s) => s.key).join("|");
  useEffect(() => {
    if (!active || !rides) return;
    const current = new Set(signals.map((s) => s.key));
    const incoming = signals.filter((s) => !announced.current.has(s.key));
    announced.current = complete
      ? current
      : new Set([...announced.current, ...current]);
    if (complete)
      setSeen((old) =>
        old.some((k) => !current.has(k))
          ? old.filter((k) => current.has(k))
          : old,
      );
    if (!incoming.length || AppState.currentState === "background") return;
    void Haptics.notificationAsync(
      incoming[0].priority === 3
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Warning,
    ).catch(() => undefined);
  }, [active, signalKey, !!rides, complete]);
  const roster =
    rides && JSON.stringify(rides.map((r) => [r.id, r.due, r.assigned]));
  useEffect(() => {
    if (!active || !enabled || !rides || !available || !complete) return;
    void syncPhoneAlerts(owner, rides).catch(() =>
      setProblem("Couldn’t save reminders. Check phone settings."),
    );
  }, [owner, active, enabled, available, roster, complete]);
  async function toggle() {
    if (pending) return;
    setPending(true);
    try {
      setProblem("");
      if (enabled) {
        await disablePhoneAlerts(owner);
        setEnabled(false);
      } else if (await enablePhoneAlerts(owner)) setEnabled(true);
      else setProblem("Allow Cake City notifications in phone settings.");
    } catch {
      setProblem("Check notification settings and try again.");
    } finally {
      setPending(false);
    }
  }
  const controls = available ? (
    <View>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel="Phone alerts for trips"
        accessibilityState={{ checked: enabled, disabled: pending }}
        disabled={pending}
        onPress={() => void toggle()}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 9,
          minHeight: 46,
        }}
      >
        <Ionicons
          name={enabled ? "notifications" : "notifications-outline"}
          color={c.action}
          size={18}
        />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: "600", fontSize: 14 }}>
            Trip reminders
          </Text>
          <Text style={{ color: c.secondary, fontSize: 12, lineHeight: 16 }}>
            15 min, 5 min and when due
          </Text>
        </View>
        <View
          style={{
            borderRadius: 16,
            paddingVertical: 4,
            paddingHorizontal: 12,
            backgroundColor: enabled ? c.successLight : c.quiet,
          }}
        >
          <Text
            style={{
              color: enabled ? c.success : c.secondary,
              fontSize: 13,
              fontWeight: "700",
            }}
          >
            {pending ? "…" : enabled ? "On" : "Turn on"}
          </Text>
        </View>
      </Pressable>
      {problem ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => void Linking.openSettings().catch(() => undefined)}
        >
          <Text style={{ color: c.warning, fontSize: 13 }}>
            {problem} Open settings
          </Text>
        </Pressable>
      ) : null}
    </View>
  ) : null;
  function banner(open?: (id: string) => void) {
    if (!next) return null;
    const color =
      next.priority === 3
        ? c.action
        : next.priority === 0
          ? c.error
          : c.warning;
    const dismiss = () => setSeen((list) => [...list, next.key]);
    return (
      <View
        style={{
          backgroundColor:
            next.priority === 3
              ? c.surfaceTint
              : next.priority === 0
                ? c.errorLight
                : c.warningLight,
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 14,
          gap: 9,
        }}
      >
        <Ionicons
          name={next.priority === 3 ? "notifications" : "time-outline"}
          color={color}
          size={21}
        />
        <Pressable
          disabled={!open}
          accessibilityRole={open ? "button" : "alert"}
          accessibilityLiveRegion="polite"
          style={{ flex: 1, paddingVertical: 9 }}
          onPress={() => {
            dismiss();
            open?.(next.ride.id);
          }}
        >
          <Text style={{ fontWeight: "800", color, fontSize: 14 }}>
            {next.title} · {next.ride.name}
          </Text>
          <Text style={{ color: c.title, fontSize: 13, lineHeight: 18 }}>
            {open
              ? "View trip"
              : next.priority === 3
                ? "Check Active or Upcoming when parked"
                : "If delayed, update dispatch when parked"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss this alert"
          style={{
            width: 44,
            height: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
          onPress={dismiss}
        >
          <Ionicons name="close" color={c.title} size={19} />
        </Pressable>
      </View>
    );
  }
  return { now, banner, controls };
}
