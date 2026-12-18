import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { usePathname } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { useToast } from "@/components/ui/Commerce";
import { celebrationReminderDate } from "@/features/account/reminder-date";
import { getNativeNotifications } from "./notification-runtime";

const prefix = (owner: string) =>
  "cakecity.in-app-reminders:" + encodeURIComponent(owner) + ":";
const keyFor = (owner: string, id: string) =>
  prefix(owner) + encodeURIComponent(id);

function legacyTime(trigger: unknown) {
  if (!trigger || typeof trigger !== "object") return null;
  if ("dateComponents" in trigger) {
    const { year, month, day, hour, minute } = trigger.dateComponents as Record<
      string,
      number
    >;
    if (year && month && day)
      return new Date(year, month - 1, day, hour ?? 9, minute ?? 0).getTime();
  }
  if ("type" in trigger && trigger.type === "date") {
    const value = Number(
      "value" in trigger
        ? trigger.value
        : "date" in trigger
          ? trigger.date
          : NaN,
    );
    if (Number.isFinite(value) && value > 0)
      return value < 1e12 ? value * 1000 : value;
  }
  return null;
}

export function InAppCelebrationReminders() {
  const { customer, restoring } = useAuth();
  const owner = customer?.id;
  const path = usePathname();
  const paused = /checkout|payment|sign-in|custom/.test(path);
  const toast = useToast();
  const show = useRef(toast);
  show.current = toast;
  useEffect(() => {
    // Move existing Cake City reminders into the owning account's local calendar.
    const native = getNativeNotifications();
    if (!native) return;
    void native
      .getAllScheduledNotificationsAsync()
      .then((scheduled) =>
        Promise.all(
          scheduled
            .filter((item) => item.identifier.startsWith("cakecity-calendar:"))
            .map(async (item) => {
              const [, account, id] = item.identifier.split(":");
              const at = legacyTime(item.trigger);
              if (account && id && at) {
                const key = keyFor(account, id);
                if ((await AsyncStorage.getItem(key)) === null)
                  await AsyncStorage.setItem(key, String(at));
              }
              await native.cancelScheduledNotificationAsync(item.identifier);
            }),
        ),
      )
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (restoring || !owner || paused) return;
    let disposed = false;
    let running = false;
    async function check(account: string) {
      if (running || disposed || AppState.currentState !== "active") return;
      running = true;
      try {
        const keys = (await AsyncStorage.getAllKeys()).filter((key) =>
          key.startsWith(prefix(account)),
        );
        const due = await Promise.all(
          keys.map(async (key) => ({
            key,
            at: Number(await AsyncStorage.getItem(key)),
          })),
        );
        if (disposed || AppState.currentState !== "active") return;
        const ready = due.filter(({ at }) => at > 0 && at <= Date.now());
        if (ready.some(({ at }) => Date.now() - at < 7 * 86400000))
          show.current("A celebration is coming up. Check your Club calendar.");
        await Promise.all(ready.map(({ key }) => AsyncStorage.removeItem(key)));
      } catch {
        // The next foreground check retries if local storage is temporarily unavailable.
      } finally {
        running = false;
      }
    }
    const refresh = () => void check(owner);
    refresh();
    const timer = setInterval(refresh, 60000);
    const listener = AppState.addEventListener("change", refresh);
    return () => {
      disposed = true;
      clearInterval(timer);
      listener.remove();
    };
  }, [owner, restoring, paused]);
  return null;
}

export async function scheduleCelebrationReminder(
  owner: string,
  event: { id: string; month: number; day: number },
) {
  const date = celebrationReminderDate(event.month, event.day);
  await AsyncStorage.setItem(keyFor(owner, event.id), String(date.getTime()));
  return date;
}

export async function cancelCelebrationReminder(owner: string, id: string) {
  await AsyncStorage.removeItem(keyFor(owner, id));
}
