import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useScreenActive } from "@/design/useScreenActive";
import { appOrderSchema } from "./app-orders";

export function homeOrdersOptions(owner: string | undefined) {
  return queryOptions({
    queryKey: ["app-orders", owner, "home-milestones"],
    queryFn: async ({ signal }) =>
      z
        .object({
          data: z.array(appOrderSchema.extend({ fulfilment: z.string() })),
          total: z.number().int().nonnegative().optional(),
          awaiting_receipt_count: z.number().int().nonnegative().optional(),
        })
        .parse(
          await api.get("/v1/account/home-orders", { auth: true, signal }),
        ),
    staleTime: 5_000,
    retry: false,
  });
}

export function useHomeOrders() {
  const { customer } = useAuth();
  const active = useScreenActive();
  return useQuery({
    ...homeOrdersOptions(customer?.id),
    enabled: !!customer && active,
    refetchInterval: active
      ? (query) =>
          query.state.error
            ? 60_000
            : query.state.data?.data.length
              ? 10_000
              : 45_000
      : false,
  });
}

export function useAcknowledgeOrder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (reference: string) =>
      api.post(
        `/v1/app-orders/${encodeURIComponent(reference)}/received`,
        {},
        { auth: true },
      ),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["app-orders"] }),
        cache.invalidateQueries({ queryKey: ["app-order"] }),
      ]);
    },
  });
}
