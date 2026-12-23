import { useEffect } from "react";
import { api } from "@/api/client";
import { useBag } from "./store";

/** Observe edits only. Restoring a saved bag must not restart the reminder clock. */
export function BagRecovery({ owner }: { owner: string }) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending: AbortController | undefined;
    const unsubscribe = useBag.subscribe((state, previous) => {
      if (
        state.owner !== owner ||
        previous.owner !== owner ||
        previous.lines === state.lines ||
        !useBag.persist.hasHydrated()
      )
        return;
      clearTimeout(timer);
      pending?.abort();
      timer = setTimeout(() => {
        if (useBag.getState().owner !== owner) return;
        pending = new AbortController();
        void api
          .put(
            "/v1/account/bag-activity",
            { has_items: state.lines.length > 0 },
            { auth: true, signal: pending.signal },
          )
          .catch(() => {});
      }, 600);
    });
    return () => {
      clearTimeout(timer);
      pending?.abort();
      unsubscribe();
    };
  }, [owner]);
  return null;
}
