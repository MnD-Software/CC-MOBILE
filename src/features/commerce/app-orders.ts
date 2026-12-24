import { deliveryFeedbackSchema } from "@/features/logistics/delivery-feedback";
import { z } from "zod";
import { api } from "@/api/client";

export const appOrderSchema = z.object({
  reference: z.string(),
  order_number: z.string().optional(),
  tax_invoice: z
    .object({ buyer_pin: z.string(), state: z.string() })
    .nullable()
    .optional(),
  channel: z.literal("app"),
  payment_test: z.boolean().default(false),
  review_checkout: z.boolean().default(false),
  due_now_minor: z.number().optional(),
  received_at: z.string().nullable().optional(),
  fulfilment: z.enum(["pickup", "delivery"]).optional(),
  can_rate: z.boolean().optional(),
  environment: z.enum(["live", "sandbox"]),
  payment_account: z.string(),
  status: z.string(),
  payment_state: z.string(),
  total_minor: z.number().int(),
  currency: z.literal("KES"),
  created_at: z.string(),
  items: z
    .array(
      z.object({
        product_id: z.number().nullable(),
        slug: z.string(),
        name: z.string(),
        quantity: z.number(),
        size: z.string(),
        image: z.string().nullable().optional(),
      }),
    )
    .optional(),
  paid_at: z.string().nullable(),
  estimated_arrival_at: z.string().nullish(),
  eta_valid_until: z.string().nullish(),
  payment_url: z.string().nullable().optional(),
  tracking_id: z.string().nullable().optional(),
  dispatch: z
    .object({ rider_name: z.string(), rider_phone: z.string() })
    .optional(),
  events: z
    .array(z.object({ kind: z.string(), created_at: z.string() }))
    .optional(),
  deliveries: z
    .array(
      z.object({
        id: z.string(),
        status: z.string(),
        service_type: z.string(),
        rider: z
          .object({ name: z.string(), phone: z.string(), role: z.string() })
          .nullable()
          .optional(),
        feedback: deliveryFeedbackSchema.nullable().optional(),
        scheduled_at: z.string().nullable(),
        slot: z.string(),
        destination_matches_checkout: z.boolean().default(false),
        position: z
          .object({
            latitude: z.number(),
            longitude: z.number(),
            accuracy: z.number(),
            recorded_at: z.string(),
            stale: z.boolean(),
          })
          .nullable()
          .optional(),
        events: z
          .array(z.object({ status: z.string(), at: z.string() }))
          .default([]),
      }),
    )
    .optional(),
  snapshot: z
    .object({
      lines: z.array(
        z.object({
          product_id: z.number(),
          sku_id: z.number(),
          slug: z.string(),
          name: z.string(),
          image: z.string().nullable().optional(),
          quantity: z.number(),
          unit_minor: z.number(),
          line_minor: z.number(),
          selection: z.record(z.string(), z.unknown()),
        }),
      ),
      subtotal_minor: z.number(),
      delivery_minor: z.number(),
      discount_minor: z.number(),
      staff_benefit: z
        .object({
          cakes_25: z.number(),
          cakes_10: z.number(),
          year: z.number(),
          discount_minor: z.number(),
        })
        .nullable()
        .optional(),
      tax_minor: z.number(),
      prices_include_tax: z.boolean().optional(),
      pickup_instructions: z.string().optional(),
      pickup_branch: z
        .object({ name: z.string(), address: z.string() })
        .optional(),
      fulfilment_window: z
        .object({
          id: z.string(),
          label: z.string(),
          starts_at: z.string(),
          ends_at: z.string(),
          revision: z.number(),
        })
        .optional(),
      route: z
        .object({
          origin_name: z.string(),
          origin_address: z.string(),
          destination_name: z.string(),
          destination_address: z.string(),
          destination: z.object({
            latitude: z.number(),
            longitude: z.number(),
          }),
          distance_meters: z.number(),
          fee_minor: z.number(),
          rate: z.string(),
        })
        .nullable()
        .optional(),
      checkout: z.record(z.string(), z.unknown()),
    })
    .optional(),
});
export type AppOrder = z.infer<typeof appOrderSchema>;
export const appOrders = {
  async page(
    cursor?: number,
    filters: {
      scope?: "active" | "past";
      from_date?: string;
      to_date?: string;
      cake?: string;
      awaiting_receipt?: boolean;
    } = {},
  ) {
    const params = new URLSearchParams({ limit: "5" });
    if (cursor !== undefined) params.set("before", String(cursor));
    for (const [key, value] of Object.entries(filters))
      if (value) params.set(key, String(value));
    return z
      .object({
        data: z.array(appOrderSchema),
        next_cursor: z.number().nullable(),
      })
      .parse(
        await api.get(
          `/v1/app-orders${params.toString() ? `?${params.toString()}` : ""}`,
          {
            auth: true,
          },
        ),
      );
  },
  async list() {
    return z
      .object({
        data: z.array(appOrderSchema),
        next_cursor: z.number().nullable(),
      })
      .parse(await api.get("/v1/app-orders", { auth: true }));
  },
  async receipt(reference: string) {
    return appOrderSchema.parse(
      await api.get(`/v1/app-orders/${encodeURIComponent(reference)}/receipt`, {
        auth: true,
      }),
    );
  },
  async detail(reference: string) {
    return appOrderSchema.parse(
      await api.get(`/v1/app-orders/${encodeURIComponent(reference)}`, {
        auth: true,
      }),
    );
  },
  async verify(reference: string) {
    return appOrderSchema.parse(
      await api.post(
        `/v1/payments/pesapal/orders/${encodeURIComponent(reference)}/verify`,
        {},
        { auth: true, timeoutMs: 60_000 },
      ),
    );
  },
  async start(reference: string) {
    return appOrderSchema.parse(
      await api.post(
        `/v1/payments/pesapal/orders/${encodeURIComponent(reference)}/start`,
        {},
        { auth: true, timeoutMs: 120_000 },
      ),
    );
  },
};
