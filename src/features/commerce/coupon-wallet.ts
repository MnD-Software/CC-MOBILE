import { useEffect } from "react";
import { create } from "zustand";
import { z } from "zod";
import { getStorageItem, setStorageItem } from "@/auth/secure-storage";
import { normalizeCouponCode } from "./website-cart";
import { websiteCheckoutOwnerScope } from "./website-checkout-session";

const walletSchema = z.object({
  codes: z.array(z.string().min(1).max(100)).max(20),
  selected: z.string().min(1).max(100).nullable(),
  openedGifts: z.array(z.string().min(1).max(100)).max(100).optional(),
  hiddenOnHome: z.array(z.string().min(1).max(100)).max(100).optional(),
});
type Wallet = z.infer<typeof walletSchema>;
const EMPTY: Wallet = { codes: [], selected: null };
const wallets = create<{
  byScope: Record<string, Wallet>;
  preview?: {
    scope: string;
    amount_minor: number;
    gift_message: string;
    gift_style: string;
  };
  ready: Record<string, boolean>;
}>(() => ({ byScope: {}, ready: {} }));
const loads = new Map<string, Promise<void>>();
const writes = new Map<string, Promise<void>>();
let activeScope: string | null = null;

export function couponWalletScope(customerId?: string | number | null) {
  return websiteCheckoutOwnerScope(customerId) ?? "guest";
}

function key(scope: string) {
  return `cakecity.coupons.v1.${scope.replace(":", ".")}`;
}

export async function loadCouponWallet(scope: string) {
  if (activeScope !== scope) {
    // Guest codes belong to this browsing session, never to the next account.
    wallets.setState((state) => ({
      byScope: { ...state.byScope, guest: EMPTY },
      preview: state.preview?.scope === scope ? state.preview : undefined,
    }));
    activeScope = scope;
  }
  if (wallets.getState().ready[scope]) return;
  if (loads.has(scope)) return loads.get(scope);
  const load = (async () => {
    let wallet = EMPTY;
    if (scope !== "guest") {
      const raw = await getStorageItem(key(scope));
      if (raw) {
        try {
          const parsed = walletSchema.safeParse(JSON.parse(raw));
          if (parsed.success) {
            const codes = [
              ...new Set(parsed.data.codes.map(normalizeCouponCode)),
            ];
            const selected = parsed.data.selected
              ? normalizeCouponCode(parsed.data.selected)
              : null;
            wallet = {
              ...parsed.data,
              codes,
              selected: selected && codes.includes(selected) ? selected : null,
            };
          }
        } catch {
          /* Corrupt local data never becomes an accepted coupon. */
        }
      }
    }
    wallets.setState((state) => ({
      byScope: { ...state.byScope, [scope]: wallet },
      ready: { ...state.ready, [scope]: true },
    }));
  })();
  loads.set(scope, load);
  try {
    await load;
  } finally {
    loads.delete(scope);
  }
}

function changeWallet(scope: string, update: (wallet: Wallet) => Wallet) {
  const operation = (writes.get(scope) ?? Promise.resolve())
    .catch(() => undefined)
    .then(async () => {
      await loadCouponWallet(scope);
      const next = update(wallets.getState().byScope[scope] ?? EMPTY);
      if (scope !== "guest")
        await setStorageItem(key(scope), JSON.stringify(next));
      wallets.setState((state) => ({
        byScope: { ...state.byScope, [scope]: next },
      }));
    });
  writes.set(scope, operation);
  return operation;
}

export function saveCouponCode(scope: string, value: string, select = false) {
  const code = normalizeCouponCode(value);
  return changeWallet(scope, (wallet) => {
    if (!wallet.codes.includes(code) && wallet.codes.length >= 20)
      throw new Error(
        "Your wallet holds 20 codes. Remove an unused code first.",
      );
    return {
      ...wallet,
      codes: [...new Set([code, ...wallet.codes])],
      selected: select ? code : wallet.selected,
    };
  });
}

export function removeCouponCode(scope: string, value: string) {
  const code = normalizeCouponCode(value);
  return changeWallet(scope, (wallet) => ({
    ...wallet,
    codes: wallet.codes.filter((saved) => saved !== code),
    selected: wallet.selected === code ? null : wallet.selected,
  }));
}

// Dismiss the current set, so spending one reward doesn't resurface the others.
export function setHiddenHomeRewards(scope: string, codes: string[]) {
  return changeWallet(scope, (wallet) => ({
    ...wallet,
    hiddenOnHome: [...new Set(codes)],
  }));
}

// Acknowledging the reveal must never apply, redeem or hide a gift.
export function rememberOpenedGift(scope: string, code: string) {
  return changeWallet(scope, (wallet) => ({
    ...wallet,
    openedGifts: [...new Set([code, ...(wallet.openedGifts ?? [])])].slice(
      0,
      100,
    ),
  }));
}

export function selectCouponCode(scope: string, value: string | null) {
  if (value) return saveCouponCode(scope, value, true);
  return changeWallet(scope, (wallet) => ({ ...wallet, selected: null }));
}

export function readCouponWallet(scope: string) {
  return wallets.getState().byScope[scope] ?? EMPTY;
}

// A rehearsal is memory-only, outside the persisted wallet and checkout.
export function previewMyGift(
  scope: string,
  kes: number,
  message: string,
  design = "berry-gold-heart",
) {
  if (
    scope === "guest" ||
    !Number.isSafeInteger(kes) ||
    kes < 1 ||
    kes > 100000
  )
    return;
  wallets.setState({
    preview: {
      scope,
      amount_minor: kes * 100,
      gift_message: message.trim().slice(0, 160),
      gift_style: design,
    },
  });
}
export function clearGiftPreview(scope: string) {
  if (wallets.getState().preview?.scope === scope)
    wallets.setState({ preview: undefined });
}

export function useCouponWallet(customerId?: string | number | null) {
  const scope = couponWalletScope(customerId);
  const wallet = wallets((state) => state.byScope[scope] ?? EMPTY);
  const ready = wallets((state) => state.ready[scope] ?? false);
  useEffect(() => {
    // Keychain access can be briefly unavailable when a phone unlocks.
    // Retry reads without overwriting a saved selection or dismissal.
    if (ready) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = (attempt: number) => {
      void loadCouponWallet(scope).catch(() => {
        if (!cancelled)
          timer = setTimeout(
            () => load(attempt + 1),
            Math.min(30000, 1000 * 2 ** attempt),
          );
      });
    };
    load(0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [scope, ready]);
  const preview = wallets((state) =>
    state.preview?.scope === scope ? state.preview : undefined,
  );
  return { ...wallet, ready, scope, preview };
}
