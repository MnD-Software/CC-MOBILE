import { deliveryFeedbackSchema } from "./delivery-feedback";
import { z } from "zod";
import { api } from "@/api/client";

export const tripSchema = z.object({
  id: z.string(),
  reference: z.string(),
  status: z.string(),
  revision: z.number().int(),
  plant: z.string(),
  service_type: z.string(),
  destination: z.string(),
  destination_point: z
    .object({ latitude: z.number(), longitude: z.number() })
    .nullable()
    .optional(),
  expected_payout_minor: z.number().nullable().optional(),
  recipient: z.string(),
  phone: z.string(),
  rider_id: z.string().nullable(),
  rider_name: z.string().nullable(),
  pickup: z
    .object({
      stage: z.string(),
      location: z.string(),
      contact: z.string(),
      ready: z.boolean(),
    })
    .nullish(),
  delivery_due_at: z.string().nullish(),
  scheduled_at: z.string().nullable(),
  slot: z.string(),
  payment_test: z.boolean(),
  review_checkout: z.boolean().optional(),
  delivery_notes: z.string().optional(),
  feedback: deliveryFeedbackSchema.nullable().optional(),
  items: z.array(
    z.object({
      sku_id: z.number(),
      quantity: z.number(),
      name: z.string().optional(),
      selection: z.record(z.string(), z.unknown()).optional(),
    }),
  ),
});
export type Trip = z.infer<typeof tripSchema>;
export const workSchema = z.object({
  reference: z.string(),
  status: z.string(),
  plant: z.string().nullable(),
  assigned_to: z.string().nullable(),
  attention: z.string(),
  fulfilment: z.string(),
  timing: z.string().optional(),
  payment_test: z.boolean(),
  review_checkout: z.boolean().optional(),
  /** Present only when a team member sent a design proof; production waits for "approved". */
  design: z
    .object({ state: z.string(), revision: z.number() })
    .nullable()
    .optional(),
  items: z.array(
    z.object({
      name: z.string(),
      quantity: z.number(),
      sku_id: z.number().optional(),
      image: z.string().nullable().optional(),
      selection: z.record(z.string(), z.unknown()).optional(),
    }),
  ),
});
export type WorkOrder = z.infer<typeof workSchema>;
const privateGet = (path: string, signal?: AbortSignal) =>
  api.get(path, { auth: true, signal });
export const logisticsApi = {
  shareLocation: (
    id: string,
    point: {
      latitude: number;
      longitude: number;
      accuracy: number;
      recorded_at: string;
    },
  ) =>
    api.put(`/v1/rider/tasks/${encodeURIComponent(id)}/location`, point, {
      auth: true,
    }),
  stopLocation: (id: string) =>
    api.delete(`/v1/rider/tasks/${encodeURIComponent(id)}/location`, {
      auth: true,
    }),
  locations: async (signal?: AbortSignal) =>
    z
      .array(z.object({ id: z.string(), name: z.string() }))
      .parse(await privateGet("/v1/kitchen/locations", signal)),
  riderTasks: async (signal?: AbortSignal) =>
    tripSchema.array().parse(await privateGet("/v1/rider/tasks", signal)),
  tasks: async (signal?: AbortSignal) =>
    tripSchema.array().parse(await privateGet("/v1/logistics/tasks", signal)),
  orders: async (kitchen: boolean, signal?: AbortSignal) =>
    workSchema
      .array()
      .parse(
        await privateGet(
          kitchen ? "/v1/kitchen/orders" : "/v1/logistics/orders",
          signal,
        ),
      ),
  riders: async (signal?: AbortSignal) =>
    z
      .array(z.object({ id: z.string(), name: z.string(), role: z.string() }))
      .parse(await privateGet("/v1/logistics/riders", signal)),
  progress: (
    task: Trip,
    status: string,
    note = "",
    proof = "",
    verificationCode = "",
  ) =>
    api.patch(
      `/v1/rider/tasks/${encodeURIComponent(task.id)}`,
      {
        revision: task.revision,
        status,
        note,
        proof,
        verification_code: verificationCode,
      },
      { auth: true },
    ),
  assignKitchen: (reference: string, plant: string, assigned_to: string) =>
    api.put(
      `/v1/kitchen/orders/${encodeURIComponent(reference)}/assignment`,
      { plant, assigned_to },
      { auth: true },
    ),
  kitchenProgress: (reference: string, status: string) =>
    api.patch(
      `/v1/kitchen/orders/${encodeURIComponent(reference)}/status`,
      { status },
      { auth: true },
    ),
  assignTrip: (reference: string, rider_id: string, destination: string) =>
    api.post(
      `/v1/logistics/orders/${encodeURIComponent(reference)}/tasks`,
      { rider_id, destination },
      { auth: true },
    ),
  collect: (reference: string) =>
    api.post(
      `/v1/logistics/orders/${encodeURIComponent(reference)}/collection`,
      {},
      { auth: true },
    ),
  manage: (task: Trip, status: string, note = "", proof = "") =>
    api.patch(
      `/v1/logistics/tasks/${encodeURIComponent(task.id)}`,
      { revision: task.revision, status, note, proof },
      { auth: true },
    ),
};
