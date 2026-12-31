import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { getNativeNotifications } from "./notification-runtime";
import { asRide, reminders, type Ride } from "@/features/logistics/rider-guide";

const channelId = "cakecity-rides";
const preference = "cakecity.rider-alerts";
const prefix = "cc-ride:";
const rosterKey = preference + ".roster";
let queue = Promise.resolve();
function serial(task: () => Promise<void>) {
  const result = queue.then(task);
  queue = result.catch(() => undefined);
  return result;
}
export async function phoneAlertsOn(owner: string) {
  const n = getNativeNotifications();
  if (
    !n ||
    (await AsyncStorage.getItem(preference)) !== owner ||
    !(await n.getPermissionsAsync()).granted
  )
    return false;
  if (Platform.OS === "android") {
    const channel = await n.getNotificationChannelAsync(channelId);
    if (channel?.importance === n.AndroidImportance.NONE) return false;
  }
  return true;
}
export async function enablePhoneAlerts(owner: string) {
  const n = getNativeNotifications();
  if (!n) return false;
  if (Platform.OS === "android")
    await n.setNotificationChannelAsync(channelId, {
      name: "Rider dispatch",
      importance: n.AndroidImportance.HIGH,
      sound: "default",
      enableVibrate: true,
    });
  const current = await n.getPermissionsAsync();
  if (
    !current.granted &&
    (!current.canAskAgain || !(await n.requestPermissionsAsync()).granted)
  )
    return false;
  await AsyncStorage.setItem(preference, owner);
  return phoneAlertsOn(owner);
}

async function reconcile(owner: string, rides: Ride[]) {
  const n = getNativeNotifications();
  if (!n) return;
  const requested = reminders(rides, Date.now()).map((r) => ({
    ...r,
    identifier: prefix + owner + ":" + r.id + ":" + r.at + ":" + r.lead,
  }));
  const pending = (await n.getAllScheduledNotificationsAsync()).filter((i) =>
    i.identifier.startsWith(prefix),
  );
  for (const item of pending) {
    if (!requested.some((r) => r.identifier === item.identifier))
      await n.cancelScheduledNotificationAsync(item.identifier);
  }
  for (const r of requested) {
    if (pending.some((item) => item.identifier === r.identifier)) continue;
    await n.scheduleNotificationAsync({
      identifier: r.identifier,
      content: {
        title: r.lead
          ? "Delivery due in " + r.lead + " minutes"
          : "Delivery window ending",
        body: "When safely parked, check your stops and tell dispatch if delayed.",
        sound: "default",
        data: { workspace: "rider" },
      },
      trigger: {
        type: n.SchedulableTriggerInputTypes.DATE,
        date: new Date(r.at),
        channelId,
      },
    });
  }
}
export function disablePhoneAlerts(owner: string) {
  return serial(async () => {
    if ((await AsyncStorage.getItem(preference)) !== owner) return;
    await AsyncStorage.multiRemove([preference, rosterKey]);
    await reconcile(owner, []);
    const n = getNativeNotifications();
    if (n)
      for (const item of await n.getPresentedNotificationsAsync()) {
        if (item.request.identifier.startsWith(prefix))
          await n.dismissNotificationAsync(item.request.identifier);
      }
  });
}
export function syncPhoneAlerts(
  owner: string,
  rides: Ride[],
  background = false,
) {
  return serial(async () => {
    if (!(await phoneAlertsOn(owner))) return;
    const n = getNativeNotifications();
    if (!n) return;
    const previous = await AsyncStorage.getItem(rosterKey);
    const ids = rides.map((r) => r.id);
    const old: string[] = previous ? JSON.parse(previous) : [];
    if (
      background &&
      previous &&
      rides.some((r) => r.assigned && !old.includes(r.id))
    ) {
      await n.scheduleNotificationAsync({
        identifier: prefix + owner + ":dispatch",
        content: {
          title: "New trip assigned",
          body: "Open your trips when safely parked to review the route.",
          sound: "default",
          data: { workspace: "rider" },
        },
        trigger: Platform.OS === "android" ? { channelId } : null,
      });
    }
    await AsyncStorage.setItem(rosterKey, JSON.stringify(ids));
    await reconcile(owner, rides);
  });
}

// Reuse authorized on-trip callbacks. Never start tracking just to check the queue.
let nextPoll = 0;
export async function checkBackgroundDispatch(owner: string) {
  if (Date.now() < nextPoll || !(await phoneAlertsOn(owner))) return;
  nextPoll = Date.now() + 45000;
  const { riderApi, riderSession } = await import(
    "@/features/logistics/odoo-rider-api"
  );
  const [live, upcoming] = await Promise.all([
    riderApi.trips("live", false),
    riderApi.trips("upcoming", false),
  ]);
  if ((await riderSession())?.id !== owner) return;
  const unique = new Map([...upcoming, ...live].map((t) => [t.id, t]));
  await syncPhoneAlerts(
    owner,
    [...unique.values()].filter((t) => t.state !== "done").map(asRide),
    true,
  );
}
