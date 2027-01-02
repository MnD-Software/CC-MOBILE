import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { isRunningInExpoGo } from "expo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, Platform } from "react-native";
import {
  riderQueueKey,
  riderRequest,
  riderSession,
  RiderApiError,
  odooRiderReadOnly,
} from "@/features/logistics/odoo-rider-api";

const TASK = "cakecity-odoo-rider-location";
const ACTIVE = "cakecity.odoo-active-trip";
type Active = { id: number; owner: string };
type Point = {
  lat: number;
  lng: number;
  accuracy?: number;
  speed?: number;
  ts: number;
};
let flight = Promise.resolve();
let foregroundSubscription: Location.LocationSubscription | null = null;
export const odooForegroundPreview = () =>
  __DEV__ && isRunningInExpoGo() && Platform.OS !== "web";
const queueKey = (id: number) => riderQueueKey("gps", id);
export async function stopOdooLocation(tripId?: number) {
  if (tripId !== undefined) {
    const raw = await AsyncStorage.getItem(ACTIVE);
    if (!raw || (JSON.parse(raw) as Active).id !== tripId) return;
  }
  foregroundSubscription?.remove();
  foregroundSubscription = null;
  await AsyncStorage.removeItem(ACTIVE);
  if (
    Platform.OS !== "web" &&
    !isRunningInExpoGo() &&
    (await Location.hasStartedLocationUpdatesAsync(TASK))
  )
    await Location.stopLocationUpdatesAsync(TASK);
}
export async function clearOdooTripData(id: number) {
  await AsyncStorage.multiRemove([queueKey(id), riderQueueKey("proof", id)]);
}
async function flush(id: number) {
  const raw = await AsyncStorage.getItem(queueKey(id));
  const points: Point[] = raw ? JSON.parse(raw) : [];
  while (points.length) {
    const batch = points.slice(0, 500);
    try {
      await riderRequest(`/trips/${id}/locations`, { points: batch });
    } catch (error) {
      if (
        error instanceof RiderApiError &&
        [400, 401, 403, 404].includes(error.status)
      ) {
        await stopOdooLocation();
        if (error.status === 404) await clearOdooTripData(id);
      }
      throw error;
    }
    points.splice(0, batch.length);
    await AsyncStorage.setItem(queueKey(id), JSON.stringify(points));
  }
}
export async function flushOdooLocations(id: number) {
  const job = flight.catch(() => undefined).then(() => flush(id));
  flight = job.catch(() => undefined);
  return job;
}
export async function prepareOdooLocation() {
  if (odooRiderReadOnly)
    throw new Error("GPS uploads are disabled in the local rider review.");
  if (isRunningInExpoGo() && !odooForegroundPreview())
    throw new Error(
      "Start trip requires the installed Cake City app with background location. Expo Go supports sign-in and viewing trips, but cannot run this tracking. Install a Cake City development or TestFlight build to continue.",
    );
  if (
    Platform.OS === "web" ||
    (!odooForegroundPreview() && !(await TaskManager.isAvailableAsync()))
  )
    throw new Error(
      "Background trip tracking requires an installed Cake City app.",
    );
  let foreground, background;
  try {
    foreground = await Location.requestForegroundPermissionsAsync();
    if (foreground.granted && !odooForegroundPreview())
      background = await Location.requestBackgroundPermissionsAsync();
  } catch (error) {
    if (
      Platform.OS === "ios" &&
      /NSLocation|Info[.]plist/i.test(
        error instanceof Error ? error.message : String(error),
      )
    )
      throw new Error(
        "Location permissions are missing from this app build. Install the updated Cake City build, then allow location access. Reloading Expo cannot update iPhone permissions.",
      );
    throw error;
  }
  if (!foreground.granted || (!odooForegroundPreview() && !background?.granted))
    throw new Error(
      odooForegroundPreview()
        ? "Allow location while using the app to start this test trip."
        : "Allow foreground and background location to track your trip.",
    );
  if (!(await Location.hasServicesEnabledAsync()))
    throw new Error("Turn on location services before starting your trip.");
}
export async function startOdooLocation(id: number, interval = 30) {
  await prepareOdooLocation();
  const session = await riderSession();
  if (!session) throw new Error("Sign in again.");
  await stopOdooLocation();
  await AsyncStorage.setItem(ACTIVE, JSON.stringify({ id, owner: session.id }));
  try {
    if (odooForegroundPreview()) {
      foregroundSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: Math.max(10, interval) * 1000,
          distanceInterval: 10,
        },
        (fix) => {
          void recordLocations([fix]).catch(() => undefined);
        },
      );
      return;
    }
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: Math.max(10, interval) * 1000,
      distanceInterval: 10,
      deferredUpdatesInterval: Math.max(10, interval) * 1000,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: "Cake City rider trip",
        notificationBody:
          "Recording your active trip for dispatch and distance review.",
        killServiceOnDestroy: true,
      },
    });
  } catch (error) {
    await stopOdooLocation();
    throw error;
  }
}
async function recordLocations(locations: Location.LocationObject[]) {
  if (odooRiderReadOnly) {
    await stopOdooLocation();
    return;
  }
  if (!locations.length) return;
  flight = flight
    .catch(() => undefined)
    .then(async () => {
      const raw = await AsyncStorage.getItem(ACTIVE);
      const active: Active | null = raw ? JSON.parse(raw) : null;
      const session = await riderSession();
      if (!active || !session || active.owner !== session.id) {
        await stopOdooLocation();
        return;
      }
      const key = queueKey(active.id);
      const queue: Point[] = JSON.parse(
        (await AsyncStorage.getItem(key)) ?? "[]",
      );
      for (const fix of locations)
        queue.push({
          lat: fix.coords.latitude,
          lng: fix.coords.longitude,
          ...(fix.coords.accuracy == null
            ? {}
            : { accuracy: fix.coords.accuracy }),
          ...(fix.coords.speed == null ? {} : { speed: fix.coords.speed }),
          ts: fix.timestamp,
        });
      queue.sort((a, b) => a.ts - b.ts);
      await AsyncStorage.setItem(key, JSON.stringify(queue));
      await flush(active.id).catch(() => undefined);
    });
  return flight;
}
if (Platform.OS !== "web" && !TaskManager.isTaskDefined(TASK))
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
    TASK,
    async ({ data, error }) => {
      if (!error && data?.locations?.length) {
        await recordLocations(data.locations);
        if (AppState?.currentState === "background") {
          try {
            const raw = await AsyncStorage.getItem(ACTIVE);
            if (raw)
              await (
                await import("./rider-alerts")
              ).checkBackgroundDispatch((JSON.parse(raw) as Active).owner);
          } catch {
            // Dispatch checks are independent of uploading GPS fixes.
          }
        }
      }
    },
  );
