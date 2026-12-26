import AsyncStorage from "@react-native-async-storage/async-storage";
import { z } from "zod";
import { useCakePlan, syncPlanOwner } from "./cake-plan";
import { validRequestTime } from "./preparation";

const schema = z.object({
  mode: z.enum(["pickup", "delivery"]),
  time: z.string(),
  slot: z.string(),
  guests: z.number().int().nonnegative(),
  budgetKes: z.number().positive().max(1000000).optional(),
  occasion: z.string().max(40).optional(),
  preference: z.string().max(60).optional(),
  branchId: z.string().optional(),
});
const key = (owner: string) => "cc.plan.v1:" + owner;
let pending = Promise.resolve();
useCakePlan.subscribe((next, prev) => {
  if (!next.owner || (next.owner !== prev.owner && !next.plan)) return;
  const id = key(next.owner),
    data = next.plan;
  pending = pending
    .then(() =>
      data
        ? AsyncStorage.setItem(id, JSON.stringify(data))
        : AsyncStorage.removeItem(id),
    )
    .catch(() => {});
});
export async function restorePlan(owner?: string) {
  syncPlanOwner(owner);
  const current = useCakePlan.getState();
  if (!owner || current.plan) return;
  try {
    await pending;
    const value = await AsyncStorage.getItem(key(owner));
    if (!value || current !== useCakePlan.getState()) return;
    const plan = schema.safeParse(JSON.parse(value));
    if (plan.success && validRequestTime(plan.data.time, false))
      useCakePlan.setState({ owner, plan: plan.data });
    else useCakePlan.setState({ plan: undefined });
  } catch {
    /* Storage is optional. Keep the current session usable. */
  }
}
