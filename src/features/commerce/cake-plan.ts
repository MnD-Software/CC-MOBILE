import { create } from "zustand";
import type { CakePlan } from "./shopping-tools";
import { validRequestTime } from "./preparation";

// A plan lives only for this shopping session. Checkout still checks capacity and price.
export const useCakePlan = create<{ owner?: string; plan?: CakePlan }>(
  () => ({}),
);
export function checkoutPlan(owner: string) {
  const state = useCakePlan.getState();
  return state.owner === owner &&
    state.plan &&
    validRequestTime(state.plan.time, false)
    ? state.plan
    : undefined;
}
