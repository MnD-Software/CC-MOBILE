export type PurchaseMilestones = {
  purchases: number;
  milestones?: { purchases: number; name: string }[];
  next_tier: { name: string; purchases_remaining: number } | null;
};

type SpendJourney = {
  qualifying_spend_kes: number;
  purchase_count?: number;
  purchases_per_milestone?: number;
  milestones: { name: string; spend_kes: number }[];
};

/** Use one unit for the whole collection, including tiers beyond the next one. */
export function clubMilestones(
  journey?: SpendJourney,
  progress?: PurchaseMilestones,
) {
  const purchases = progress?.milestones?.length ? progress : undefined;
  const interval = journey?.purchases_per_milestone;
  const counted = interval && journey?.purchase_count !== undefined;
  const unit = purchases || counted ? "purchases" : "KES";
  const current =
    purchases?.purchases ??
    (counted ? journey.purchase_count : journey?.qualifying_spend_kes) ??
    0;
  const levels =
    purchases?.milestones?.map(({ name, purchases }) => ({
      name,
      target: purchases,
    })) ??
    journey?.milestones.map(({ name, spend_kes }, index) => ({
      name,
      target: counted ? index * interval : spend_kes,
    })) ??
    [];
  return levels
    .sort((a, b) => a.target - b.target)
    .map(({ name, target }) => ({
      name,
      target,
      unit,
      remaining: Math.max(0, Math.round((target - current) * 100) / 100),
    }));
}
export type MilestoneProgress = {
  current: number;
  total: number;
  target: string;
  unit: string;
  next: string;
};

export function milestoneProgress(
  value?: PurchaseMilestones,
  levels = clubMilestones(undefined, value),
): MilestoneProgress | undefined {
  const final = levels[levels.length - 1];
  if (!final || final.target <= 0) return;
  const next = levels.find((level) => level.remaining > 0);
  const current = Math.max(
    0,
    Math.round((final.target - final.remaining) * 100) / 100,
  );
  return {
    current,
    total: final.target,
    target: final.name,
    unit: final.unit,
    next: !next
      ? `${final.name} unlocked — every milestone complete!`
      : next.unit === "KES"
        ? `KES ${next.remaining.toLocaleString("en-KE", { maximumFractionDigits: 2 })} to ${next.name}`
        : `${next.remaining} more purchase${next.remaining === 1 ? "" : "s"} to ${next.name}`,
  };
}

const ranks: Record<string, number> = {
  Bronze: 0,
  Silver: 1,
  Gold: 2,
  Diamond: 3,
  Platinum: 4,
};

/** Establish a baseline on sign-in; never replay a tier on refresh or refund recovery. */
export class MilestoneTracker {
  private owner = "";
  private highest = -1;
  update(value: { owner: string; tier: string } | null): string | null {
    if (!value) {
      this.owner = "";
      this.highest = -1;
      return null;
    }
    const rank = Object.hasOwn(ranks, value.tier) ? ranks[value.tier] : -1;
    if (rank < 0) return null;
    if (this.owner !== value.owner) {
      this.owner = value.owner;
      this.highest = rank;
      return null;
    }
    if (rank <= this.highest) return null;
    this.highest = rank;
    return value.tier;
  }
}
