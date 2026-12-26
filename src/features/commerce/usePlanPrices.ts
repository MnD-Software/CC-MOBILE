import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";
import { env } from "@/config/env";
import type { CakePlan } from "./shopping-tools";

export function usePlanPrices(plan?: CakePlan) {
  const enabled = env.reviewCheckout && !!plan?.guests;
  const query = useQuery({
    queryKey: ["catalogue", "review-size-prices"],
    queryFn: ({ signal }) =>
      api.get<Record<string, number>>("/v1/preview/size-prices", {
        auth: true,
        signal,
      }),
    enabled,
    staleTime: 60000,
    retry: 1,
  });
  return {
    prices: enabled ? query.data : undefined,
    pending: enabled && query.isPending,
    error: enabled && query.isError,
    retry: query.refetch,
  };
}
