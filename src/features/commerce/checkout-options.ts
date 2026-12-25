import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/api/client";
import { distanceOptionsSchema } from "./app-delivery";
import type { BagLine } from "./contracts";

const optionsSchema = z.object({
  test_checkout: z.boolean().default(false),
  custom_preparation: z.boolean().default(false),
  distance_delivery: distanceOptionsSchema.optional(),
  pickup_enabled: z.boolean(),
  pickup_instructions: z.string().default(""),
  delivery_zones: z.array(
    z.object({ id: z.string(), name: z.string(), fee_minor: z.number() }),
  ),
});

export function useCheckoutOptions(owner: string, lines: BagLine[]) {
  const productIds = [
    ...new Set(
      lines
        .filter((line) => !line.diy_extra)
        .map((line) => line.product_id)
        .filter(Boolean),
    ),
  ].join(",");
  return useQuery({
    queryKey: ["app-checkout-options", owner, productIds],
    queryFn: async ({ signal }) =>
      optionsSchema.parse(
        await api.get("/v1/app-checkout/options?product_ids=" + productIds, {
          signal,
          timeoutMs: 45_000,
        }),
      ),
    retry: 1,
    staleTime: 30_000,
  });
}
