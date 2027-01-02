import { randomUUID } from "expo-crypto";
import { z } from "zod";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import {
  getStorageItem,
  setStorageItem,
  deleteStorageItem,
} from "@/auth/secure-storage";

const productionRiderApi = "https://ccos.cakecity.co.ke/cake/api/rider/v1";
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
// CCOS selects its database by host. Never forward a local test database override.
const database =
  configured === productionRiderApi
    ? ""
    : (process.env.EXPO_PUBLIC_ODOO_RIDER_DATABASE?.trim() ?? "");
const origin = configured + "|" + database;

// Trip numbers can be reused on different Odoo databases.
export function riderQueueKey(kind: "proof" | "gps", id: number) {
  return "cakecity.odoo-" + kind + "." + encodeURIComponent(origin) + "." + id;
}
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
// Odoo can return false for unset Char fields and null for optional relations.
// Keep identifiers, credentials, choices and workflow states strictly validated.
const empty = z.union([z.literal(false), z.null()]);
const optionalText = z
  .union([z.string(), empty])
  .transform((v) => (typeof v === "string" ? v : ""))
  .default("");
const phoneText = z
  .union([optionalText, z.number().int().nonnegative()])
  .transform(String)
  .default("");
const optionalNumber = z
  .union([z.number(), empty])
  .transform((v) => (typeof v === "number" ? v : undefined))
  .optional();

export const profileSchema = z.object({
  rider: z
    .object({
      name: z.string(),
      type: z.string(),
      phone: phoneText,
      vehicle: optionalText,
      paid_per_trip: z.boolean().nullish(),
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
  destination: optionalText,
  items: optionalText,
  lat: optionalNumber,
  lng: optionalNumber,
  contacts: z
    .array(
      z.object({
        role: optionalText,
        name: optionalText,
        phone: phoneText,
        tel: z.union([z.string(), z.boolean()]).nullish(),
      }),
    )
    .nullish(),
  note: optionalText,
  cash_to_collect: optionalNumber,
  pay_amount: optionalNumber,
  quoted_km: z.number(),
  actual_km: z.number(),
  claim_km: z.number(),
  review_state: optionalText,
});
export const tripSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  state: z.enum(["sent", "started", "done"]),
  date: z.string(),
  origin: optionalText,
  slot: optionalText,
  accepted: z.boolean(),
  stop_count: z.number(),
  done_count: z.number(),
  km_travelled: z.number(),
  pay_total: optionalNumber,
  directions_url: optionalText,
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
        note: optionalText,
        resolution: optionalText,
      }),
    )
    .default([]),
});
export type OdooTrip = z.infer<typeof tripSchema>;
export type OdooStop = z.infer<typeof stopSchema>;
export type RiderProfile = z.infer<typeof profileSchema>;

// "own" can be a paid Cake City rider too. Never infer eligibility from a fare.
export function showsTripPay(profile?: RiderProfile) {
  const rider = profile?.rider;
  return (
    rider?.paid_per_trip === true && /^(own|courier)$/i.test(rider.type.trim())
  );
}

export class RiderApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function readResponse<T extends z.ZodType>(
  schema: T,
  data: unknown,
): z.output<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    if (__DEV__)
      console.info(
        "Unexpected rider fields",
        result.error.issues.map((issue) => issue.path.join(".")),
      );
    throw new RiderApiError(
      502,
      "Some dispatch details could not be read. Refresh and try again. If this continues, contact dispatch.",
    );
  }
  return result.data;
}

// Odoo returns UTC database timestamps or ISO strings with an explicit zone.
function validExpiry(value: string) {
  const iso = value.trim().replace(" ", "T");
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:?\d\d)?$/i.test(
      iso,
    )
  )
    return false;
  return (
    Date.parse(/(?:Z|[+-]\d\d:?\d\d)$/i.test(iso) ? iso : iso + "Z") >
    Date.now()
  );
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
    result.data.origin !== origin ||
    !validExpiry(result.data.expires_at)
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
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(session ? { Authorization: "Bearer " + session.api_key } : {}),
        ...(database ? { "X-Odoo-Database": database } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json().catch(() => null);
    if (
      !anonymous &&
      (response.status === 401 ||
        (response.status === 403 && data?.ok === false))
    )
      await clearRiderSession();
    if (anonymous && path === "/login") {
      if (response.status === 429)
        throw new RiderApiError(
          429,
          "Too many sign-in attempts. Wait a moment before trying again.",
        );
      if (!data || response.status >= 500)
        throw new RiderApiError(
          503,
          "CCOS could not complete sign-in. Please retry in a moment.",
        );
      if (response.status === 401)
        throw new RiderApiError(
          401,
          "CCOS could not verify those details. Use Rider sign in with your exact CCOS login and password, or ask dispatch to check your account.",
        );
      if (response.status === 403)
        throw new RiderApiError(
          403,
          "CCOS denied rider access. Ask dispatch to check your rider permissions.",
        );
    }
    if (!response.ok || data?.ok !== true)
      throw new RiderApiError(
        response.status,
        typeof data?.error === "string"
          ? data.error
          : `Rider service returned ${response.status}. Please retry.`,
      );
    return data;
  } catch (error) {
    if (anonymous && path === "/login" && !(error instanceof RiderApiError))
      throw new RiderApiError(
        503,
        "Could not reach CCOS. Check your connection and try again.",
      );
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function signInRider(login: string, password: string) {
  const data = readResponse(
    z.object({
      api_key: z.string().min(1),
      expires_at: z.string().refine(validExpiry),
      rider: z.object({
        name: z.string(),
        id: z.union([z.string(), z.number()]).nullish(),
      }),
    }),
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
    origin,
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
  me: async () => readResponse(profileSchema, await riderRequest("/me")),
  trips: async (scope = "live", includeDetails = true) => {
    const trips = readResponse(
      z.object({ trips: z.array(tripSchema) }),
      await riderRequest("/trips?scope=" + scope),
    ).trips;
    if (!includeDetails) return trips;
    // The documented list omits stops; dispatch quotes exist only in trip detail.
    // Limit concurrent reads and retain the list if an individual detail fails.
    let cursor = 0;
    await Promise.all(
      Array.from({ length: Math.min(4, trips.length) }, async () => {
        while (cursor < trips.length) {
          const index = cursor++;
          if (trips[index].stops?.length === trips[index].stop_count) continue;
          try {
            trips[index] = readResponse(
              z.object({ trip: tripSchema }),
              await riderRequest(`/trips/${trips[index].id}`),
            ).trip;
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
    readResponse(
      z.object({ trip: tripSchema }),
      await riderRequest(`/trips/${id}`),
    ).trip,
  action: async (path: string, body: unknown = {}) =>
    readResponse(
      z.object({ trip: tripSchema, message: optionalText }),
      await riderRequest(path, body),
    ),
  earnings: async (from: string, to: string) =>
    readResponse(
      z.object({
        total: z.number(),
        paid: z.number(),
        pending: z.number(),
        under_review: z.number(),
        stops: z.array(
          z.object({
            date: z.string(),
            trip: z.string(),
            area: optionalText,
            km_paid: z.number(),
            pay: z.number(),
            paid: z.boolean(),
            review_state: optionalText,
          }),
        ),
      }),
      await riderRequest(
        `/earnings?date_from=${encodeURIComponent(from)}&date_to=${encodeURIComponent(to)}`,
      ),
    ),
};
