require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  clubMilestones,
  milestoneProgress,
  MilestoneTracker,
} = require("../src/features/account/milestones.ts");
const milestones = [
  { purchases: 0, name: "Bronze" },
  { purchases: 2, name: "Silver" },
  { purchases: 4, name: "Gold" },
  { purchases: 5, name: "Diamond" },
  { purchases: 6, name: "Platinum" },
];

test("milestone medals show exact qualifying spend, purchase thresholds and the last unlocked tier", () => {
  const journey = {
    qualifying_spend_kes: 19999.9,
    milestones: [
      { name: "Silver", spend_kes: 0 },
      { name: "Gold", spend_kes: 20000 },
      { name: "Diamond", spend_kes: 50000 },
    ],
  };
  assert.deepEqual(clubMilestones(), []);
  assert.deepEqual(
    clubMilestones(journey).map((level) => level.remaining),
    [0, 0.1, 30000.1],
  );
  assert.equal(clubMilestones(journey)[1].unit, "KES");
  const preview = clubMilestones({
    ...journey,
    purchase_count: 2,
    purchases_per_milestone: 3,
  });
  assert.deepEqual(
    preview.map((level) => level.remaining),
    [0, 1, 4],
  );
  assert.equal(preview[2].unit, "purchases");
  const progress = {
    purchases: 3,
    milestones,
    next_tier: { name: "Gold", purchases_remaining: 1 },
  };
  assert.deepEqual(
    clubMilestones(journey, progress).map((level) => level.remaining),
    [0, 0, 1, 2, 3],
  );
  assert.ok(
    clubMilestones(undefined, {
      ...progress,
      purchases: 6,
      next_tier: null,
    }).every((level) => level.remaining === 0),
  );
});

test("overall progress continues through Gold and Diamond until the final milestone", () => {
  const gold = milestoneProgress({
    purchases: 4,
    milestones,
    next_tier: { name: "Diamond", purchases_remaining: 1 },
  });
  assert.equal(gold.current, 4);
  assert.equal(gold.total, 6);
  assert.equal(gold.target, "Platinum");
  assert.equal(gold.next, "1 more purchase to Diamond");
  const platinum = milestoneProgress({
    purchases: 9,
    milestones,
    next_tier: null,
  });
  assert.equal(platinum.current, 6);
  assert.match(platinum.next, /Platinum unlocked/);
  assert.equal(milestoneProgress(), undefined);
  assert.equal(
    milestoneProgress({ purchases: 1, milestones: [], next_tier: null }),
    undefined,
  );
});

test("the card and badges use the same spend thresholds, even between tiers", () => {
  const journey = {
    qualifying_spend_kes: 24500.5,
    milestones: [
      { name: "Diamond", spend_kes: 50000 },
      { name: "Silver", spend_kes: 0 },
      { name: "Gold", spend_kes: 20000 },
      { name: "Platinum", spend_kes: 100000 },
    ],
  };
  const progressAt = (overrides) =>
    milestoneProgress(undefined, clubMilestones({ ...journey, ...overrides }));
  const spend = progressAt({});
  assert.equal(spend.unit, "KES");
  assert.equal(spend.current, 24500.5);
  assert.equal(spend.total, 100000);
  assert.match(spend.next, /KES 25,499.5 to Diamond/);
  assert.equal(progressAt({ qualifying_spend_kes: 0 }).current, 0);
  assert.equal(
    progressAt({ qualifying_spend_kes: 20000 }).next,
    "KES 30,000 to Diamond",
  );
  const full = progressAt({ qualifying_spend_kes: 150000 });
  assert.equal(full.current, full.total);
  assert.match(full.next, /Platinum unlocked/);
  const counted = progressAt({
    purchase_count: 4,
    purchases_per_milestone: 3,
    milestones: [...journey.milestones].sort(
      (a, b) => a.spend_kes - b.spend_kes,
    ),
  });
  assert.equal(counted.unit, "purchases");
  assert.equal(counted.total, 9);
  assert.equal(counted.next, "2 more purchases to Diamond");
});

test("milestone celebrations fire once per confirmed upgrade without replaying on a refund or refresh", () => {
  const tracker = new MilestoneTracker();
  const update = (tier) => tracker.update({ owner: "member-a", tier });
  assert.equal(update("Bronze"), null);
  for (const tier of ["Silver", "Gold", "Diamond", "Platinum"]) {
    assert.equal(update(tier), tier);
    assert.equal(update(tier), null);
  }
  assert.equal(update("Diamond"), null);
  assert.equal(update("Platinum"), null);
});

test("sign-in, member switches and reconnection establish a baseline without showing another member's milestone", () => {
  const tracker = new MilestoneTracker();
  assert.equal(tracker.update({ owner: "member-a", tier: "Gold" }), null);
  assert.equal(tracker.update({ owner: "member-b", tier: "Platinum" }), null);
  assert.equal(tracker.update(null), null);
  assert.equal(tracker.update({ owner: "member-a", tier: "Diamond" }), null);
  assert.equal(
    tracker.update({ owner: "member-a", tier: "Platinum" }),
    "Platinum",
  );
  assert.equal(tracker.update({ owner: "member-a", tier: "not-a-tier" }), null);
});
