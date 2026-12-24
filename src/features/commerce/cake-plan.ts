import { create } from "zustand";
import type { CakePlan } from "./shopping-tools";
import { validRequestTime } from "./preparation";

// A plan lives only for this shopping session. Checkout still checks capacity and price.
export const useCakePlan = create<{ owner?: string; plan?: CakePlan }>(
  () => ({}),
);
export function syncPlanOwner(owner?: string) {
  const state = useCakePlan.getState();
  if (!state.plan || state.owner === owner) return;
  // Carry only a guest's requested date into their first signed-in checkout.
  // Account-specific choices and reserved window IDs must never cross accounts.
  const guestRequest =
    !state.owner &&
    !state.plan.slot &&
    validRequestTime(state.plan.time, false);
  useCakePlan.setState({ owner, plan: guestRequest ? state.plan : undefined });
}

export function checkoutPlan(owner: string) {
  const { owner: previous, plan } = useCakePlan.getState();
  if (!plan || !validRequestTime(plan.time, false)) return undefined;
  return previous === owner || (!previous && !plan.slot) ? plan : undefined;
}
