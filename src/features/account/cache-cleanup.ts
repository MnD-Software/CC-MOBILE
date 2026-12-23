import type { QueryClient } from "@tanstack/react-query";

const disposable = new Set([
  "catalogue",
  "product",
  "product-variations",
  "product-editorial",
  "product-pairings",
  "recent-cakes",
  "recent-previews",
  "campaign-products",
  "planner-cakes",
  "planner-extras",
  "planner-variants",
]);

export async function releaseBrowseQueries(client: QueryClient) {
  const filter = {
    predicate: (q: { queryKey: readonly unknown[] }) =>
      disposable.has(String(q.queryKey[0])),
  };
  await client.cancelQueries(filter);
  // Keep the mounted screen intact. Purge its disk preview and mark visible
  // results stale without immediately downloading the same photos again.
  client.setQueriesData(
    { queryKey: ["catalogue", "home", "offline-preview"] },
    null,
  );
  client.setQueriesData({ queryKey: ["recent-previews"] }, []);
  client.removeQueries({ ...filter, type: "inactive" });
  await client.invalidateQueries({ ...filter, refetchType: "none" });
}

type Job = () => Promise<unknown> | boolean | void;
export async function clearTemporaryData(jobs: Record<string, Job>) {
  const entries = Object.entries(jobs);
  const results = await Promise.allSettled(
    entries.map(async ([, job]) => {
      const value = await job();
      if (value === false) throw new Error("Cache unavailable");
    }),
  );
  return entries.flatMap(([label], i) =>
    results[i].status === "rejected" ? [label] : [],
  );
}
