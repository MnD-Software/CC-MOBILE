import { randomUUID } from "expo-crypto";
import { z } from "zod";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import {
  getStorageItem,
  setStorageItem,
  deleteStorageItem,
} from "@/auth/secure-storage";

// The supplied contract labels test.cakecity.co.ke LIVE. Never infer an environment from its name.
const configured =
  process.env.EXPO_PUBLIC_LOCAL_REVIEW === "1" ||
  process.env.EXPO_PUBLIC_ODOO_RIDER_DISABLED === "1"
    ? ""
    : (process.env.EXPO_PUBLIC_ODOO_RIDER_API_URL?.trim().replace(/\/+$/, "") ??
      "");
export const odooRiderEnabled = !!configured;
export const odooRiderReadOnly =
  __DEV__ && process.env.EXPO_PUBLIC_ODOO_RIDER_READ_ONLY === "1";
const previewProxy =
  __DEV__ && Platform.OS === "web" && odooRiderReadOnly
    ? (process.env.EXPO_PUBLIC_ODOO_RIDER_PREVIEW_PROXY?.trim().replace(
        /\/+$/,
        "",
      ) ?? "")
    : "";
const database = process.env.EXPO_PUBLIC_ODOO_RIDER_DATABASE?.trim() ?? "";
const KEY = "cakecity.odoo-rider-session";
const sessionSchema = z.object({
  api_key: z.string().min(1),
  expires_at: z.string(),
  name: z.string(),
  origin: z.string(),
  id: z.string(),
  portraitOwner: z.string().optional(),
});
export type RiderSession = z.infer<typeof sessionSchema>;
const choice = z.object({ code: z.string(), label: z.string() });
export const profileSchema = z.object({
  rider: z
    .object({
      name: z.string(),
      type: z.string(),
      phone: z.string().optional(),
      vehicle: z.string().optional(),
    })
    .passthrough(),
  choices: z.object({
    fail_kinds: z.array(choice),
    ask_kinds: z.array(choice),
    cash_methods: z.array(choice),
  }),
});
export const stopSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  kind_label: z.string(),
  state: z.enum(["planned", "en_route", "done", "failed"]),
  destination: z.string(),
  items: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  contacts: z
    .array(
      z.object({
        role: z.string(),
        name: z.string(),
        phone: z.string(),
        tel: z.union([z.string(), z.boolean()]).optional(),
      }),
    )
    .optional(),
  note: z.union([z.string(), z.boolean()]).optional(),
  cash_to_collect: z.number().optional(),
  pay_amount: z.number(),
  quoted_km: z.number(),
  actual_km: z.number(),
  claim_km: z.number(),
  review_state: z.string(),
});
export const tripSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  state: z.enum(["sent", "started", "done"]),
  date: z.string(),
  origin: z.string().nullable(),
  slot: z.string().nullable(),
  accepted: z.boolean(),
  stop_count: z.number(),
  done_count: z.number(),
  km_travelled: z.number(),
  pay_total: z.number(),
  directions_url: z.string().nullable(),
  gps_interval_seconds: z.number().default(30),
  proof_of_delivery: z.enum(["none", "signature", "photo", "either", "both"]),
  stops: z.array(stopSchema).optional(),
  not_ready_stop_ids: z.array(z.number()).default([]),
  requests: z
    .array(
      z.object({
        id: z.number(),
        kind_label: z.string(),
        state_label: z.string(),
        note: z.string(),
        resolution: z.string(),
      }),
    )
    .default([]),
});
export type OdooTrip = z.infer<typeof tripSchema>;
export type OdooStop = z.infer<typeof stopSchema>;
export type RiderProfile = z.infer<typeof profileSchema>;

export class RiderApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function riderSession(): Promise<RiderSession | null> {
  const raw = await getStorageItem(KEY);
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    await deleteStorageItem(KEY);
    return null;
  }
  const result = sessionSchema.safeParse(parsed);
  if (
    !result.success ||
    result.data.origin !== configured + "|" + database ||
    !Number.isFinite(
      Date.parse(result.data.expires_at.replace(" ", "T") + "Z"),
    ) ||
    Date.parse(result.data.expires_at.replace(" ", "T") + "Z") <= Date.now()
  ) {
    await deleteStorageItem(KEY);
    return null;
  }
  return result.data;
}
export async function clearRiderSession() {
  await deleteStorageItem(KEY);
}

export async function riderRequest(
  path: string,
  body?: unknown,
  anonymous = false,
): Promise<unknown> {
  if (
    odooRiderReadOnly &&
    body !== undefined &&
    !["/login", "/logout"].includes(path)
  )
    throw new Error(
      "This local preview allows sign-in and viewing only. Trip changes and GPS uploads are disabled.",
    );
  if (!/^https:\/\/[^/?#]+\/cake\/api\/rider\/v1$/.test(configured))
    throw new Error("Configure the Odoo rider HTTPS API before signing in.");
  const session = anonymous ? null : await riderSession();
  if (!anonymous && !session)
    throw new RiderApiError(401, "Sign in to your Odoo rider account.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch((previewProxy || configured) + path, {
      method: body === undefined ? "GET" : "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(session ? { Authorization: "Bearer " + session.api_key } : {}),
        ...(database ? { "X-Odoo-Database": database } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json().catch(() => ({}));
    if ([401, 403].includes(response.status)) await clearRiderSession();
    if (!response.ok || data.ok !== true)
      throw new RiderApiError(
        response.status,
        typeof data.error === "string"
          ? data.error
          : `Rider service returned ${response.status}. Please retry.`,
      );
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function signInRider(login: string, password: string) {
  const data = z
    .object({
      api_key: z.string(),
      expires_at: z.string(),
      rider: z.object({
        name: z.string(),
        id: z.union([z.string(), z.number()]).nullish(),
      }),
    })
    .parse(
      await riderRequest(
        "/login",
        { login: login.trim(), password, device: Platform.OS + " Cake City" },
        true,
      ),
    );
  const session = {
    api_key: data.api_key,
    expires_at: data.expires_at,
    name: data.rider.name,
    origin: configured + "|" + database,
    portraitOwner:
      data.rider.id != null
        ? "id:" + data.rider.id
        : "login:" + login.trim().toLowerCase(),
    id: randomUUID(),
  };
  if (Platform.OS === "web") await setStorageItem(KEY, JSON.stringify(session));
  else
    await SecureStore.setItemAsync(KEY, JSON.stringify(session), {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  return session;
}
export const riderApi = {
  me: async () => profileSchema.parse(await riderRequest("/me")),
  trips: async (scope = "live") => {
    const trips = z
      .object({ trips: z.array(tripSchema) })
      .parse(await riderRequest("/trips?scope=" + scope)).trips;
    // The documented list omits stops; dispatch quotes exist only in trip detail.
    // Limit concurrent reads and retain the list if an individual detail fails.
    let cursor = 0;
    await Promise.all(
      Array.from({ length: Math.min(4, trips.length) }, async () => {
        while (cursor < trips.length) {
          const index = cursor++;
          if (trips[index].stops?.length === trips[index].stop_count) continue;
          try {
            trips[index] = z
              .object({ trip: tripSchema })
              .parse(await riderRequest(`/trips/${trips[index].id}`)).trip;
          } catch (error) {
            if (
              error instanceof RiderApiError &&
              [401, 403].includes(error.status)
            )
              throw error;
          }
        }
      }),
    );
    return trips;
  },
  trip: async (id: number) =>
    z.object({ trip: tripSchema }).parse(await riderRequest(`/trips/${id}`))
      .trip,
  action: async (path: string, body: unknown = {}) =>
    z
      .object({ trip: tripSchema, message: z.string().optional() })
      .parse(await riderRequest(path, body)),
  earnings: async (from: string, to: string) =>
    z
      .object({
        total: z.number(),
        paid: z.number(),
        pending: z.number(),
        under_review: z.number(),
        stops: z.array(
          z.object({
            date: z.string(),
            trip: z.string(),
            area: z.string(),
            km_paid: z.number(),
            pay: z.number(),
            paid: z.boolean(),
            review_state: z.string(),
          }),
        ),
      })
      .parse(
        await riderRequest(
          `/earnings?date_from=${encodeURIComponent(from)}&date_to=${encodeURIComponent(to)}`,
        ),
      ),
};
