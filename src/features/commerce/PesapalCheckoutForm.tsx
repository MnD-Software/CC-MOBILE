import { useQuery } from "@tanstack/react-query";
import { customerApi } from "./api";
import { checkoutPlan, useCakePlan } from "./cake-plan";
import { performHaptic } from "@/design/haptics";
import { OrderConfirmationCard } from "./OrderConfirmationCard";
import { AppState, Platform } from "react-native";
import { SquashSwitch as Switch } from "@/components/ui/InteractionMotion";
import { FulfilmentSlots } from "@/features/experience/FulfilmentSlots";
import { validRequestTime } from "./preparation";
import { useScreenActive } from "@/design/useScreenActive";
import type { BagLine } from "./contracts";
import { env } from "@/config/env";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LoadingImage as Image } from "@/components/ui/LoadingImage";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  randomUUID,
  CryptoDigestAlgorithm,
  digestStringAsync,
} from "expo-crypto";
import { useCheckoutOptions } from "./checkout-options";
import { z } from "zod";
import { api, ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Commerce";
import { Text } from "@/components/ui/Typography";
import { Disclosure } from "@/components/ui/Disclosure";
import { useTheme } from "@/theme/ThemeProvider";
import { usePaymentSuccess } from "./usePaymentSuccess";
import { PaymentConfetti } from "./PaymentConfetti";
import { isVerifiedPayment } from "./checkout-success";
import {
  deleteStorageItem,
  getStorageItem,
  setStorageItem,
} from "@/auth/secure-storage";
import { appOrderSchema, appOrders, type AppOrder } from "./app-orders";
import { InAppPayment } from "./InAppPayment";
import {
  loadBillingProfile,
  saveBillingProfile,
  validateBillingProfile,
} from "./billing-profile";
import { useBag } from "./store";
import { money, type CheckoutInput } from "./contracts";
import type { DeliveryRouteQuote } from "./app-delivery";
import { HqDeliveryPicker } from "./HqDeliveryPicker";
import { TabRail } from "@/components/ui/CompactTabs";
import { CheckoutProgress } from "@/components/storefront/CheckoutProgress";
import { CheckoutCoupons } from "./CheckoutCoupons";
import { PickupBranchPicker } from "./PickupBranchPicker";
import {
  DeliveryAddressLocation,
  type AddressPoint,
} from "./DeliveryAddressLocation";

const quoteSchema = z.object({
  id: z.string(),
  total_minor: z.number(),
  subtotal_minor: z.number(),
  delivery_minor: z.number(),
  discount_minor: z.number(),
  staff_benefit: z
    .object({
      cakes_25: z.number(),
      cakes_10: z.number(),
      year: z.number(),
      discount_minor: z.number(),
    })
    .nullable()
    .optional(),
  tax_minor: z.number(),
});
export function PesapalCheckoutForm({
  corporateQuoteId,
  linesOverride,
  zeroPayment = env.reviewCheckout,
}: {
  corporateQuoteId?: string;
  linesOverride?: BagLine[];
  zeroPayment?: boolean;
} = {}) {
  const { customer } = useAuth();
  return customer ? (
    <AppCheckout
      key={customer.id + String(corporateQuoteId || "")}
      owner={customer.id}
      corporateQuoteId={corporateQuoteId}
      linesOverride={linesOverride}
      zeroPayment={zeroPayment}
    />
  ) : (
    <>
      <Notice message="Sign in to keep your app orders, payments and receipts together." />
      <Button
        label="Sign in to checkout"
        onPress={() => router.push("/sign-in")}
      />
    </>
  );
}

function AppCheckout({
  owner,
  corporateQuoteId,
  linesOverride,
  zeroPayment,
}: {
  owner: string;
  corporateQuoteId?: string;
  linesOverride?: BagLine[];
  zeroPayment?: boolean;
}) {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const bagLines = useBag((s) => s.lines);
  const lines = linesOverride || bagLines;
  const screenActive = useScreenActive();
  const checkoutItems = lines
    .map((l) => l.selection.variation_id || l.product_id)
    .filter(Boolean)
    .join(",");
  const itemCount = lines.reduce((count, line) => count + line.quantity, 0);
  const settle = useBag((s) => s.settle);
  const [billing, setBilling] = useState({
    firstName: customer?.first_name || "",
    lastName: customer?.last_name || "",
    email: customer?.email || "",
    phone: customer?.phone || "",
    address: "",
    area: "",
    city: "Nairobi",
    postcode: "",
  });
  const [plan] = useState(() =>
    corporateQuoteId ? undefined : checkoutPlan(owner),
  );
  const [fulfilment, setFulfilment] = useState<"pickup" | "delivery" | null>(
    plan?.mode ?? null,
  );
  const [zone, setZone] = useState("");
  const [pickupLocation, setPickupLocation] = useState(
    plan?.mode === "pickup" ? (plan.branchId ?? "") : "",
  );
  const [deliveryLocation, setDeliveryLocation] = useState<AddressPoint | null>(
    null,
  );
  const [deliveryQuote, setDeliveryQuote] = useState<DeliveryRouteQuote | null>(
    null,
  );
  const [coupon, setCoupon] = useState("");
  const [notes, setNotes] = useState("");
  const [recipient, setRecipient] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [deliverySlot, setDeliverySlot] = useState(plan?.slot ?? "");
  const [requestedAt, setRequestedAt] = useState(
    plan && !plan.slot ? plan.time : "",
  );
  const [giftMessage, setGiftMessage] = useState("");
  const [hideGiftPrices, setHideGiftPrices] = useState(false);
  const [quote, setQuote] = useState<z.infer<typeof quoteSchema> | null>(null);
  const [order, setOrder] = useState<AppOrder | null>(null);
  const [previousOrder, setPreviousOrder] = useState<AppOrder | null>(null);
  const [payment, setPayment] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { celebrate, endCelebration } = usePaymentSuccess(
    order,
    owner,
    setError,
    screenActive && !payment,
  );
  const alive = useRef(true);
  const flight = useRef(false);
  const attempt = useRef<{
    quote_id: string;
    key: string;
    fingerprint: string;
  } | null>(null);
  const [restored, setRestored] = useState(false);
  const [unresolvedCreation, setUnresolvedCreation] = useState(false);
  const recoveryFailed = useRef(false);
  const settled = useBag((s) => s.settled);
  const key = `cakecity.app-checkout.${owner}${corporateQuoteId ? "." + corporateQuoteId : ""}`;
  useEffect(() => {
    if (!screenActive || order?.payment_state === "completed") return;
    const save = () => {
      if (AppState.currentState !== "active" && AppState.currentState !== null)
        return;
      void api
        .put(
          "/v1/account/checkout-activity",
          { product_ids: checkoutItems.split(",").filter(Boolean).map(Number) },
          { auth: true },
        )
        .catch(() => {});
    };
    save();
    const timer = setInterval(save, 60000);
    return () => clearInterval(timer);
  }, [screenActive, checkoutItems, owner, order?.payment_state]);
  // Keep addresses and gift details in memory. Only a bag digest and the
  // recovery identifiers are needed on disk after an interrupted payment.
  const bagDigest = async () =>
    "bag:" +
    (await digestStringAsync(
      CryptoDigestAlgorithm.SHA256,
      JSON.stringify(lines),
    ));
  const quotedDetails = useRef<string | null>(null);
  const fingerprint = JSON.stringify({
    lines,
    billing,
    fulfilment,
    zone,
    pickupLocation,
    deliveryLocation,
    deliveryQuote,
    coupon,
    notes,
    recipient,
    recipientPhone,
    deliverySlot,
    requestedAt,
    giftMessage,
    hideGiftPrices,
  });
  const options = useCheckoutOptions(owner, lines);
  const distance = options.data?.distance_delivery;
  const routeAvailable =
    distance?.enabled || (options.data?.test_checkout && distance?.preview);
  const useRoute =
    distance?.enabled || (fulfilment === "delivery" && routeAvailable);
  const deliveryAvailable = Boolean(
    options.data?.delivery_zones.length || routeAvailable,
  );
  useEffect(() => {
    if (
      distance &&
      !distance.enabled &&
      pickupLocation &&
      pickupLocation !== "hq" &&
      !distance.pickup_stores.some((b) => b.id === pickupLocation)
    )
      setPickupLocation("");
  }, [distance, pickupLocation]);
  const autoAddress = useRef("");
  function chooseFulfilment(next: "pickup" | "delivery") {
    if (fulfilment !== next) {
      setDeliverySlot("");
      setRequestedAt("");
      setError("");
      setDeliveryQuote(null);
      setFulfilment(next);
    }
  }
  const custom =
    !!options.data?.custom_preparation ||
    lines.some(
      (line) => !!(line.selection.design_colour || line.selection.design_spec),
    );
  useEffect(() => {
    if (options.data?.delivery_zones.length === 1)
      setZone(options.data.delivery_zones[0].id);
    if (
      options.data &&
      ((fulfilment === "delivery" && !deliveryAvailable) ||
        (fulfilment === "pickup" && !options.data.pickup_enabled))
    ) {
      setFulfilment(null);
      setDeliveryQuote(null);
      setDeliverySlot("");
      setRequestedAt("");
    }
  }, [options.data, deliveryAvailable, fulfilment]);
  function missingDetails() {
    if (!fulfilment) return "Choose pickup or delivery.";
    if (
      (giftMessage.trim() ||
        hideGiftPrices ||
        recipient.trim() ||
        recipientPhone.trim()) &&
      (!recipient.trim() || !recipientPhone.trim())
    )
      return "Add the recipient’s name and phone for your gift.";
    if (useRoute && !deliveryQuote)
      return fulfilment === "pickup"
        ? "Choose your pickup branch above and wait for its transport fee to be confirmed."
        : "Choose your delivery destination above and confirm its delivery fee to continue.";
    if (fulfilment === "pickup" && !useRoute && !pickupLocation)
      return "Choose your pickup branch above to continue.";
    if (fulfilment === "delivery") {
      if (!useRoute && !options.data?.delivery_zones.some((z) => z.id === zone))
        return "Choose a delivery zone.";
      if (
        !billing.address.trim() ||
        (!useRoute && (!billing.area.trim() || !billing.city.trim()))
      )
        return "Complete your delivery address.";
    }
    if (!deliverySlot && !validRequestTime(requestedAt, custom))
      return custom
        ? "Choose a date and time at least 24 hours ahead."
        : "Choose a future pickup or delivery date and time.";
    return "";
  }
  useEffect(() => {
    if (!order || !isVerifiedPayment(order)) return;
    setPayment(null);
    // A confirmed checkout stays on screen, but must not be resumed by the next purchase.
    const id = attempt.current?.key;
    if (id)
      void getStorageItem(key)
        .then(async (record) => {
          if (record && JSON.parse(record).attempt?.key === id)
            await deleteStorageItem(key);
        })
        .catch(() => {
          /* A stale entry is checked again on the next visit. */
        });
  }, [key, order?.reference, order?.payment_state, order?.paid_at]);
  useEffect(() => {
    if (
      !order ||
      !["creating", "pending", "uncertain"].includes(order.payment_state)
    )
      return;
    let active = true,
      polls = 0;
    const timer = setInterval(() => {
      if (++polls > 24) {
        clearInterval(timer);
        return;
      }
      void appOrders
        .detail(order.reference)
        .then((current) => {
          if (active && alive.current) setOrder(current);
        })
        .catch(() => {});
    }, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [order?.reference, order?.payment_state]);
  useEffect(() => {
    alive.current = true;
    void loadBillingProfile(owner).then((p) => {
      if (p && alive.current) setBilling(p);
    });
    void getStorageItem(key)
      .then(async (saved) => {
        if (!saved) return;
        const value = z
          .object({
            owner: z.string(),
            attempt: z.object({
              quote_id: z.string().uuid(),
              key: z.string().min(16).max(80),
              fingerprint: z.string(),
            }),
            reference: z.string().regex(/^APP-/).optional(),
          })
          .parse(JSON.parse(saved));
        if (value.owner !== owner)
          throw new Error("Checkout recovery belongs to another account.");
        if (!alive.current) return;
        const restore = async (prior: AppOrder) => {
          if (!alive.current) return;
          const paid = isVerifiedPayment(prior);
          const terminal =
            paid ||
            ["failed", "cancelled"].includes(prior.payment_state) ||
            prior.status === "cancelled";
          let matchesBag = false;
          try {
            const savedFingerprint = value.attempt.fingerprint;
            matchesBag = savedFingerprint.startsWith("bag:")
              ? savedFingerprint === (await bagDigest())
              : JSON.stringify(JSON.parse(savedFingerprint).lines) ===
                JSON.stringify(lines);
          } catch {
            /* Older checkout records may not have a line snapshot. */
          }
          if (!alive.current) return;
          if (paid && matchesBag && !settled?.includes(prior.reference)) {
            // We left for the bank before confirmation. Finish this first purchase once.
            setOrder(prior);
          } else if (!corporateQuoteId && terminal && lines.length) {
            // Verified orders already reconciled by usePaymentSuccess must never consume a repeat purchase.
            if (paid && !settled?.includes(prior.reference)) {
              const items = (prior.snapshot?.lines ?? []).map((item) => ({
                product_slug: item.slug,
                quantity: item.quantity,
                ...item.selection,
              })) as CheckoutInput["items"];
              await settle(prior.reference, items);
            }
            if (!alive.current) return;
            if ((await getStorageItem(key)) === saved)
              await deleteStorageItem(key);
            attempt.current = null;
          } else if (!corporateQuoteId && lines.length && !terminal) {
            // Never launch a previous payment from a new bag. Keep it explicitly resumable.
            setPreviousOrder(prior);
          } else {
            setOrder(prior);
          }
          setUnresolvedCreation(false);
        };
        attempt.current = value.attempt;
        if (alive.current) setUnresolvedCreation(true);
        if (value.reference) {
          const recovered = await appOrders.detail(value.reference);
          await restore(recovered);
        } else if (value.attempt?.key) {
          if (alive.current) setUnresolvedCreation(true);
          const recovery = z
            .object({ order: appOrderSchema.nullable() })
            .parse(
              await api.get(
                `/v1/app-checkout/recovery?request_key=${encodeURIComponent(value.attempt.key)}`,
                { auth: true },
              ),
            );
          if (alive.current && recovery.order) {
            await restore(recovery.order);
          } else if (!recovery.order) {
            recoveryFailed.current = true;
            if (alive.current)
              setError(
                "The previous order request has not been confirmed. Open Your orders or contact support before starting another checkout.",
              );
          }
        }
      })
      .catch(() => {
        if (alive.current) {
          setError(
            "Check Your orders before making another payment; checkout recovery could not be loaded.",
          );
          recoveryFailed.current = true;
        }
      })
      .finally(() => {
        if (alive.current) setRestored(!recoveryFailed.current);
      });
    return () => {
      alive.current = false;
    };
  }, [owner, key]);
  const latestFingerprint = useRef(fingerprint);
  latestFingerprint.current = fingerprint;
  const previousCoupon = useRef(coupon);
  useEffect(() => {
    const changed = previousCoupon.current !== coupon;
    previousCoupon.current = coupon;
    const updateTotal =
      changed &&
      !!quote &&
      !order &&
      !flight.current &&
      restored &&
      !unresolvedCreation;
    setQuote(null);
    if (updateTotal) void review();
  }, [fingerprint]);
  async function verify() {
    if (!order || flight.current) return;
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await appOrders.verify(order.reference);
      if (alive.current) setOrder(result);
    } catch (e) {
      if (alive.current)
        setError(
          e instanceof Error
            ? e.message
            : "Payment confirmation is unavailable.",
        );
    } finally {
      flight.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function review() {
    if (flight.current || !restored) return;
    if (unresolvedCreation) {
      setError(
        "Recover the existing order request before reviewing another checkout.",
      );
      return;
    }
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      const required = missingDetails();
      if (required || !fulfilment)
        throw new Error(required || "Choose pickup or delivery.");
      const requirements = {
        address:
          fulfilment === "pickup"
            ? ("none" as const)
            : useRoute
              ? ("street" as const)
              : ("full" as const),
        postcode: false,
      };
      const valid = validateBillingProfile(billing, requirements);
      if (lines.some((l) => !l.product_id || l.selection.studio_quote_id))
        throw new Error(
          "This cake configuration needs an app quote. Contact support in Requests.",
        );
      const result = quoteSchema.parse(
        await api.post(
          "/v1/app-checkout/quote",
          {
            items: lines.map((l) => ({
              product_id: l.product_id,
              quantity: l.quantity,
              ...l.selection,
            })),
            fulfilment,
            delivery_zone_id:
              fulfilment === "delivery" && !useRoute ? zone : null,
            pickup_location_id: fulfilment === "pickup" ? pickupLocation : null,
            delivery_location:
              fulfilment === "delivery" && !useRoute ? deliveryLocation : null,
            delivery_quote_id: useRoute ? deliveryQuote?.id || null : null,
            corporate_quote_id: corporateQuoteId || null,
            coupon_code: corporateQuoteId ? null : coupon.trim() || null,
            billing: {
              first_name: valid.firstName,
              last_name: valid.lastName,
              email: valid.email,
              phone: valid.phone,
              address: valid.address,
              area: valid.area,
              city: valid.city,
              postcode: valid.postcode,
            },
            notes,
            recipient_name: recipient,
            recipient_phone: recipientPhone,
            delivery_slot_id: deliverySlot || null,
            ...(requestedAt && !deliverySlot
              ? { requested_at: requestedAt }
              : {}),
            gift_message: giftMessage,
            hide_gift_prices: hideGiftPrices,
          },
          { auth: true },
        ),
      );
      const bagFingerprint = await bagDigest();
      if (!alive.current || latestFingerprint.current !== fingerprint) return;
      setQuote(result);
      if (coupon.trim() && result.discount_minor > 0)
        void performHaptic("success");
      void saveBillingProfile(owner, valid, requirements).catch(() => {});
      quotedDetails.current = fingerprint;
      attempt.current = {
        quote_id: result.id,
        key: randomUUID(),
        fingerprint: bagFingerprint,
      };
    } catch (e) {
      if (alive.current)
        setError(
          e instanceof Error ? e.message : "Your quote could not be confirmed.",
        );
    } finally {
      flight.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function resumeCreation() {
    if (flight.current || !attempt.current) return;
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      const current = appOrderSchema.parse(
        await api.post(
          env.reviewCheckout ? "/v1/review-checkout/orders" : "/v1/app-orders",
          { quote_id: attempt.current.quote_id },
          { auth: true, headers: { "Idempotency-Key": attempt.current.key } },
        ),
      );
      if (!alive.current) return;
      setOrder(current);
      if (plan && useCakePlan.getState().plan === plan)
        useCakePlan.setState({ plan: undefined });
      setUnresolvedCreation(false);
      setRestored(true);
      recoveryFailed.current = false;
      await setStorageItem(
        key,
        JSON.stringify({
          owner,
          attempt: attempt.current,
          reference: current.reference,
        }),
      );
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && attempt.current) {
        try {
          const recovered = z
            .object({ order: appOrderSchema.nullable() })
            .parse(
              await api.get(
                `/v1/app-checkout/recovery?request_key=${encodeURIComponent(attempt.current.key)}`,
                { auth: true },
              ),
            );
          if (recovered.order) {
            if (alive.current) {
              setOrder(recovered.order);
              setUnresolvedCreation(false);
              setRestored(true);
            }
          } else {
            await deleteStorageItem(key);
            attempt.current = null;
            if (alive.current) {
              setQuote(null);
              setUnresolvedCreation(false);
              setRestored(true);
              recoveryFailed.current = false;
            }
          }
        } catch {
          /* Keep the original recovery record when its outcome is unknown. */
        }
      }
      if (alive.current)
        setError(
          e instanceof Error
            ? e.message
            : "The existing order could not be recovered. Try recovery again before another payment.",
        );
    } finally {
      flight.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function pay() {
    if (flight.current || !restored) return;
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      let current = order;
      if (!current) {
        const required = missingDetails();
        if (required) throw new Error(required);
        if (!quote || !attempt.current || quotedDetails.current !== fingerprint)
          throw new Error("Review the final price before paying.");
        // Recovery is persisted before the first non-idempotent order request.
        await setStorageItem(
          key,
          JSON.stringify({ owner, attempt: attempt.current }),
        );
        setUnresolvedCreation(true);
        current = appOrderSchema.parse(
          await api.post(
            env.reviewCheckout
              ? "/v1/review-checkout/orders"
              : "/v1/app-orders",
            { quote_id: attempt.current.quote_id },
            { auth: true, headers: { "Idempotency-Key": attempt.current.key } },
          ),
        );
        if (alive.current) {
          setOrder(current);
          if (plan && useCakePlan.getState().plan === plan)
            useCakePlan.setState({ plan: undefined });
          setUnresolvedCreation(false);
        }
        await setStorageItem(
          key,
          JSON.stringify({
            owner,
            attempt: attempt.current,
            reference: current.reference,
          }),
        );
      }
      if (current.payment_state === "completed") return;
      const result = await appOrders.start(current.reference);
      if (!alive.current) return;
      setOrder(result);
      if (result.payment_url && !isVerifiedPayment(result))
        setPayment(result.payment_url);
      else if (["creating", "uncertain"].includes(result.payment_state))
        setError(
          "This payment is being confirmed. Keep this app order and do not start another payment.",
        );
    } catch (e) {
      if (alive.current)
        setError(
          e instanceof Error
            ? e.message
            : "Check Your orders before paying again.",
        );
    } finally {
      flight.current = false;
      if (alive.current) setBusy(false);
    }
  }
  if (previousOrder) {
    const unpaid = previousOrder.payment_state === "not_started";
    return (
      <View style={{ gap: 14 }}>
        <Notice
          message={
            unpaid
              ? "An earlier order is unpaid. You can keep it in Orders and check out your current bag."
              : "A previous payment is still being checked. Check its status before ordering the same items again."
          }
        />
        <Button
          label="Check previous order"
          variant="outline"
          onPress={() => {
            setOrder(previousOrder);
            setPreviousOrder(null);
          }}
        />
        <Button
          label="Continue with current bag"
          onPress={() => {
            attempt.current = null;
            setPreviousOrder(null);
          }}
        />
      </View>
    );
  }
  if (order)
    return (
      <View style={{ gap: 16, position: "relative" }}>
        {celebrate && screenActive && !payment ? (
          <PaymentConfetti onComplete={endCelebration} />
        ) : null}
        <OrderConfirmationCard order={order} />
        {error ? <Notice error message={error} /> : null}
        {isVerifiedPayment(order) ? (
          <>
            <Button
              label="Continue shopping"
              onPress={() => {
                const items = (order.snapshot?.lines || []).map((l) => ({
                  product_slug: l.slug,
                  quantity: l.quantity,
                  ...l.selection,
                })) as CheckoutInput["items"];
                void (
                  corporateQuoteId
                    ? Promise.resolve()
                    : settle(order.reference, items)
                )
                  .then(() => deleteStorageItem(key))
                  .then(() =>
                    router.replace(corporateQuoteId ? "/corporate" : "/(tabs)"),
                  );
              }}
            />
          </>
        ) : (
          <View style={checkoutStyles.actionRow}>
            {["pending", "not_started"].includes(order.payment_state) ? (
              <Button
                label="Pay securely inside the app"
                style={checkoutStyles.action}
                disabled={busy}
                onPress={() => void pay()}
              />
            ) : null}
            <Button
              variant="outline"
              label="Check payment status"
              style={checkoutStyles.action}
              disabled={busy}
              onPress={() => void verify()}
            />
          </View>
        )}
        <View style={checkoutStyles.actionRow}>
          <Button
            variant="outline"
            label="Order & receipt"
            accessibilityLabel="View app order and receipt"
            style={checkoutStyles.action}
            onPress={() =>
              void (
                isVerifiedPayment(order)
                  ? deleteStorageItem(key)
                  : Promise.resolve()
              ).then(() =>
                router.push({
                  pathname: "/order/[reference]",
                  params: { reference: order.order_number ?? order.reference },
                }),
              )
            }
          />
          <Button
            variant="outline"
            label="Order support"
            style={checkoutStyles.action}
            onPress={() =>
              router.push({
                pathname: "/requests",
                params: {
                  kind: "support",
                  reference: order.order_number ?? order.reference,
                },
              })
            }
          />
        </View>
        {order.payment_state === "not_started" ? (
          <Button
            variant="ghost"
            label="Cancel this unpaid order"
            disabled={busy}
            onPress={() => {
              void api
                .post(
                  `/v1/app-orders/${order.reference}/cancel`,
                  {},
                  { auth: true },
                )
                .then(() => deleteStorageItem(key))
                .then(() => {
                  setOrder(null);
                  setQuote(null);
                  attempt.current = null;
                })
                .catch((e) => setError(e.message));
            }}
          />
        ) : null}
        {["failed", "cancelled"].includes(order.payment_state) ? (
          <Button
            variant="outline"
            label="Return to bag"
            onPress={() => {
              void deleteStorageItem(key).then(() => router.replace("/cart"));
            }}
          />
        ) : null}
        {payment ? (
          <InAppPayment
            url={payment}
            onClose={() => {
              setPayment(null);
              void verify();
            }}
          />
        ) : null}
      </View>
    );
  if (unresolvedCreation)
    return (
      <View style={{ gap: 16 }}>
        <Notice message="Your order request has been saved. Recover that same request before starting another checkout." />
        {error ? <Notice error message={error} /> : null}
        <View style={checkoutStyles.actionRow}>
          <Button
            label="Recover existing order request"
            style={checkoutStyles.action}
            disabled={busy}
            loading={busy}
            onPress={() => void resumeCreation()}
          />
          <Button
            variant="outline"
            label="View app orders"
            style={checkoutStyles.action}
            onPress={() => router.push("/orders")}
          />
        </View>
      </View>
    );
  const checkoutBlockedReason = !restored
    ? "Your previous checkout is being checked. Please wait before continuing."
    : options.isPending
      ? "Loading pickup and delivery options…"
      : options.isError
        ? "Pickup and delivery options could not be loaded. Retry below."
        : !(options.data?.pickup_enabled || deliveryAvailable)
          ? "Ordering is waiting for pickup or delivery to be configured. Your bag is saved."
          : missingDetails();
  return (
    <View style={{ gap: 10 }}>
      <CheckoutProgress current={quote ? 2 : 1} />
      <LinearGradient
        colors={["#930052", "#B80068", "#DB218D"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={checkoutStyles.intro}
      >
        <View style={checkoutStyles.heroTop}>
          <View style={checkoutStyles.heroCopy}>
            <Text style={checkoutStyles.heroEyebrow}>CAKE CITY</Text>
            <Text style={checkoutStyles.introTitle}>Review your order</Text>
            <Text style={checkoutStyles.heroSubtitle}>
              Check your details and choose pickup or delivery.
            </Text>
          </View>
          {lines[0]?.image ? (
            <View style={checkoutStyles.heroImageFrame}>
              <Image
                source={{ uri: lines[0].image }}
                contentFit="cover"
                style={checkoutStyles.heroImage}
              />
            </View>
          ) : (
            <Ionicons
              accessible={false}
              name="gift-outline"
              size={46}
              color="#FFFFFF"
            />
          )}
        </View>
        <View style={checkoutStyles.heroFooter}>
          <View style={checkoutStyles.secure}>
            <Ionicons name="bag-handle-outline" color="#FFFFFF" size={15} />
            <Text style={checkoutStyles.heroMeta}>
              {itemCount} {itemCount === 1 ? "item" : "items"} in your bag
            </Text>
          </View>
          <View style={checkoutStyles.secure}>
            <Ionicons name="lock-closed-outline" color="#FFFFFF" size={14} />
            <Text style={checkoutStyles.heroMeta}>
              {zeroPayment || options.data?.test_checkout
                ? "Your next celebration starts here"
                : "Secured by Pesapal"}
            </Text>
          </View>
        </View>
      </LinearGradient>
      <View
        style={[
          checkoutStyles.quoteHint,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
          },
        ]}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            Bag subtotal · {itemCount} {itemCount === 1 ? "item" : "items"}
          </Text>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: "700" }}>
            {money(
              lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
            )}
          </Text>
        </View>
        <Button
          size="sm"
          variant="ghost"
          label="Edit bag"
          onPress={() => router.push("/cart")}
        />
      </View>
      {!lines.length ? <Notice message="Your bag is empty." /> : null}
      <View style={checkoutStyles.columns}>
        <View style={checkoutStyles.mainColumn}>
          <CheckoutSection step="01" title="Your details">
            <View style={checkoutStyles.contactGrid}>
              {Object.entries({
                firstName: "First name",
                lastName: "Last name",
                email: "Email",
                phone: "Phone",
              }).map(([field, label]) => (
                <View
                  key={field}
                  style={
                    field === "firstName" || field === "lastName"
                      ? checkoutStyles.nameField
                      : checkoutStyles.fullField
                  }
                >
                  <Input
                    label={label}
                    style={{
                      backgroundColor: colors.background,
                      borderRadius: 14,
                    }}
                    keyboardType={
                      field === "phone"
                        ? "phone-pad"
                        : field === "email"
                          ? "email-address"
                          : "default"
                    }
                    autoCapitalize={field === "email" ? "none" : "words"}
                    value={billing[field as keyof typeof billing]}
                    onChangeText={(value) =>
                      setBilling((b) => ({ ...b, [field]: value }))
                    }
                  />
                </View>
              ))}
            </View>
          </CheckoutSection>
          <CheckoutSection step="02" title="Pickup or delivery">
            <TabRail
              accessibilityRole="radiogroup"
              accessibilityLabel="Pickup or delivery"
              index={
                fulfilment === "delivery"
                  ? deliveryAvailable
                    ? 0
                    : -1
                  : fulfilment === "pickup" && options.data?.pickup_enabled
                    ? 1
                    : -1
              }
              count={2}
              vivid
              onSlide={
                deliveryAvailable &&
                options.data?.pickup_enabled &&
                !busy &&
                !options.isError
                  ? (index) =>
                      chooseFulfilment(index === 0 ? "delivery" : "pickup")
                  : undefined
              }
            >
              <FulfilmentChoice
                title="Delivery"
                description={
                  options.isPending
                    ? "Checking availability..."
                    : options.isError
                      ? "Retry options below"
                      : deliveryAvailable
                        ? "To your doorstep"
                        : "Currently unavailable"
                }
                icon="bicycle-outline"
                selected={fulfilment === "delivery" && deliveryAvailable}
                disabled={
                  options.isPending ||
                  options.isError ||
                  busy ||
                  !deliveryAvailable
                }
                onPress={() => chooseFulfilment("delivery")}
              />
              <FulfilmentChoice
                title="Pickup"
                description={
                  options.isPending
                    ? "Checking branches…"
                    : options.isError
                      ? "Retry options below"
                      : options.data?.pickup_enabled
                        ? "From a Cake City branch"
                        : "Currently unavailable"
                }
                icon="storefront-outline"
                selected={
                  fulfilment === "pickup" &&
                  Boolean(options.data?.pickup_enabled)
                }
                disabled={
                  options.isPending ||
                  options.isError ||
                  busy ||
                  !options.data?.pickup_enabled
                }
                onPress={() => chooseFulfilment("pickup")}
              />
            </TabRail>
            {options.isPending ? (
              <Notice message="Finding your pickup branches and delivery options..." />
            ) : null}
            {options.isError ? (
              <View style={{ gap: 10 }}>
                <Notice
                  error
                  message="We couldn’t load your branches and delivery options. Your bag is safe."
                />
                <Button
                  label="Retry pickup and delivery options"
                  variant="outline"
                  onPress={() => void options.refetch()}
                />
              </View>
            ) : null}
            {fulfilment === "pickup" && options.data?.pickup_instructions ? (
              <Notice
                message={
                  pickupLocation !== "hq" &&
                  !options.data.distance_delivery?.enabled
                    ? "We’ll notify you when your cake is ready at your selected branch."
                    : options.data.pickup_instructions
                }
              />
            ) : null}
            {fulfilment && useRoute && distance ? (
              <HqDeliveryPicker
                options={distance}
                fulfilment={fulfilment}
                onChange={setDeliveryQuote}
                onAddressSelect={(address) => {
                  const last = autoAddress.current;
                  autoAddress.current = address;
                  setBilling((previous) =>
                    !previous.address || previous.address === last
                      ? { ...previous, address }
                      : previous,
                  );
                }}
              />
            ) : null}
            {fulfilment === "pickup" &&
            options.data?.distance_delivery &&
            !options.data.distance_delivery.enabled ? (
              <PickupBranchPicker
                selected={pickupLocation}
                onSelect={setPickupLocation}
                branches={options.data.distance_delivery.pickup_stores}
              />
            ) : null}
            {fulfilment === "delivery" ? (
              <>
                {!useRoute ? (
                  <DeliveryAddressLocation
                    onChange={setDeliveryLocation}
                    onAddress={(address) =>
                      setBilling((previous) => ({
                        ...previous,
                        address: previous.address || address,
                      }))
                    }
                  />
                ) : null}
                <Input
                  label="Building, street and apartment / delivery entrance"
                  value={billing.address}
                  onChangeText={(address) =>
                    setBilling((b) => ({ ...b, address }))
                  }
                />
                {useRoute ? (
                  <Disclosure title="Additional address details (optional)">
                    {(["area", "city", "postcode"] as const).map((field) => (
                      <Input
                        key={field}
                        label={
                          field === "postcode"
                            ? "Postal code (optional)"
                            : field === "city"
                              ? "City"
                              : "Area"
                        }
                        value={billing[field]}
                        onChangeText={(value) =>
                          setBilling((b) => ({ ...b, [field]: value }))
                        }
                      />
                    ))}
                  </Disclosure>
                ) : (
                  <>
                    <Input
                      label="Area"
                      value={billing.area}
                      onChangeText={(area) =>
                        setBilling((b) => ({ ...b, area }))
                      }
                    />
                    <Input
                      label="City"
                      value={billing.city}
                      onChangeText={(city) =>
                        setBilling((b) => ({ ...b, city }))
                      }
                    />
                  </>
                )}
              </>
            ) : null}
            {fulfilment === "delivery" && !useRoute
              ? options.data?.delivery_zones.map((z) => (
                  <Button
                    key={z.id}
                    variant="outline"
                    label={`${zone === z.id ? "✓ " : ""}${z.name} · ${money(z.fee_minor / 100)}`}
                    onPress={() => setZone(z.id)}
                  />
                ))
              : null}
            {options.isError ? (
              <Notice
                error
                message="Delivery options could not be loaded. Retry checkout."
              />
            ) : null}
            {options.data &&
            !options.data.pickup_enabled &&
            !options.data.distance_delivery?.enabled &&
            !options.data.delivery_zones.length ? (
              <Notice message="Pickup and delivery are not configured yet. Your bag is saved; payment will be available once Cake City confirms these options." />
            ) : null}
          </CheckoutSection>
          {fulfilment ? (
            <FulfilmentSlots
              fulfilment={fulfilment}
              value={deliverySlot}
              onChange={setDeliverySlot}
              custom={custom}
              requestedAt={requestedAt}
              onRequest={setRequestedAt}
            />
          ) : null}
          <Disclosure title="Send a cake as a gift">
            <View
              style={{
                padding: 18,
                borderRadius: 22,
                backgroundColor: colors.brandLight,
                gap: 8,
                alignItems: "center",
              }}
            >
              <Ionicons
                name="gift-outline"
                size={26}
                color={colors.brandStrong}
              />
              <Text
                style={{
                  fontSize: 11,
                  letterSpacing: 1.4,
                  fontWeight: "800",
                  color: colors.brandStrong,
                }}
              >
                JUST FOR YOU
              </Text>
              <Text
                style={{
                  color: colors.ink,
                  fontWeight: "800",
                  fontSize: 20,
                  textAlign: "center",
                }}
              >
                {recipient.trim() || "Someone special"}
              </Text>
              <Text
                style={{
                  color: colors.ink,
                  textAlign: "center",
                  lineHeight: 21,
                }}
              >
                {giftMessage.trim() || "Made with love. Enjoy every moment."}
              </Text>
            </View>
            <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
              Use the time selected above. After payment you can share this card
              from Orders without prices.
            </Text>
            <SavedGiftRecipients
              owner={owner}
              onChoose={(name, phone) => {
                setRecipient(name);
                setRecipientPhone(phone);
              }}
            />
            <Input
              label="Recipient name (for a gift)"
              value={recipient}
              onChangeText={setRecipient}
            />
            <Input
              label="Recipient phone"
              keyboardType="phone-pad"
              value={recipientPhone}
              onChangeText={setRecipientPhone}
            />
            {!giftMessage ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {["Happy birthday!", "With love", "Congratulations!"].map(
                  (message) => (
                    <Button
                      key={message}
                      size="sm"
                      variant="outline"
                      label={message}
                      onPress={() => {
                        setGiftMessage(message);
                        setHideGiftPrices(true);
                      }}
                    />
                  ),
                )}
              </View>
            ) : null}
            <Input label="Order notes" value={notes} onChangeText={setNotes} />
            <Input
              label="Your gift message"
              value={giftMessage}
              onChangeText={setGiftMessage}
              maxLength={500}
              multiline
            />
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.ink, fontWeight: "700" }}>
                  Price-free gift note
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  Your receipt stays in your account. The gift note hides
                  prices.
                </Text>
              </View>
              <Switch
                accessibilityLabel="Hide prices on the gift note"
                value={hideGiftPrices}
                onValueChange={setHideGiftPrices}
              />
            </View>
          </Disclosure>
          {!corporateQuoteId ? (
            <CheckoutCoupons
              owner={owner}
              subtotalMinor={Math.round(
                lines.reduce(
                  (sum, line) => sum + line.price * line.quantity,
                  0,
                ) * 100,
              )}
              code={coupon}
              onChange={setCoupon}
              disabled={busy}
            />
          ) : null}
        </View>
        <View style={checkoutStyles.summaryColumn}>
          <CheckoutSection step="03" title="Your order">
            {lines.map((line, index) => (
              <CheckoutItem key={line.key} line={line} divider={index > 0} />
            ))}
          </CheckoutSection>
          {error ? <Notice error message={error} /> : null}
          <CheckoutSection step="04" title="Order total">
            {quote ? (
              <>
                <PriceRow
                  label="Your cakes & extras"
                  value={quote.subtotal_minor}
                />
                <PriceRow
                  label={fulfilment === "pickup" ? "Pickup" : "Delivery"}
                  value={quote.delivery_minor}
                />
                {quote.discount_minor > 0 ? (
                  <PriceRow
                    label={
                      quote.staff_benefit
                        ? "Staff cake savings"
                        : "Promotion savings"
                    }
                    value={-quote.discount_minor}
                  />
                ) : null}
                {quote.staff_benefit ? (
                  <Text style={{ fontSize: 12, color: colors.muted }}>
                    {[
                      [quote.staff_benefit.cakes_25, 25],
                      [quote.staff_benefit.cakes_10, 10],
                    ]
                      .filter(([count]) => count > 0)
                      .map(
                        ([count, rate]) =>
                          count +
                          (count === 1 ? " cake" : " cakes") +
                          " at " +
                          rate +
                          "% off",
                      )
                      .join(" · ")}
                  </Text>
                ) : null}
                {quote.tax_minor > 0 ? (
                  <Text style={{ fontSize: 12, color: colors.muted }}>
                    Tax in confirmed total: {money(quote.tax_minor / 100)}
                  </Text>
                ) : null}
                <View
                  style={[
                    checkoutStyles.totalRow,
                    { borderColor: colors.border },
                  ]}
                >
                  <Text
                    style={{
                      fontWeight: "800",
                      fontSize: 19,
                      color: colors.ink,
                    }}
                  >
                    Total
                  </Text>
                  <Text
                    style={{
                      fontWeight: "800",
                      fontSize: 25,
                      color: colors.brandStrong,
                    }}
                  >
                    {money(quote.total_minor / 100)}
                  </Text>
                </View>
                {options.data?.test_checkout && (
                  <PriceRow label="Due now · Test order" value={0} />
                )}
              </>
            ) : (
              <View
                style={[
                  checkoutStyles.quoteHint,
                  { backgroundColor: colors.brandLight },
                ]}
              >
                <Ionicons
                  name="receipt-outline"
                  size={26}
                  color={colors.brandStrong}
                />
                <Text
                  style={{
                    flex: 1,
                    color: colors.cocoa,
                    fontSize: 13,
                    lineHeight: 20,
                  }}
                >
                  Your final total will appear after we confirm your details,
                  date and{" "}
                  {fulfilment === "pickup"
                    ? "pickup fee"
                    : fulfilment === "delivery"
                      ? "delivery fee"
                      : "fulfilment method"}
                  .
                </Text>
              </View>
            )}
            {checkoutBlockedReason ? (
              <Notice
                icon={
                  /date|time/.test(checkoutBlockedReason)
                    ? "calendar-outline"
                    : /pickup|delivery|branch/i.test(checkoutBlockedReason)
                      ? "location-outline"
                      : "create-outline"
                }
                message={checkoutBlockedReason}
              />
            ) : null}
            <Button
              size="lg"
              style={checkoutStyles.payButton}
              icon={
                <Ionicons
                  name={quote ? "lock-closed-outline" : "arrow-forward"}
                  color="#FFFFFF"
                  size={18}
                />
              }
              label={
                quote
                  ? zeroPayment || options.data?.test_checkout
                    ? "Place order / KES 0 due now"
                    : quote.total_minor === 0
                      ? "Place reward order"
                      : `Pay ${money(quote.total_minor / 100)}`
                  : "Review confirmed total"
              }
              loading={busy}
              disabled={busy || !lines.length || Boolean(checkoutBlockedReason)}
              onPress={() => void (quote ? pay() : review())}
            />
            <View style={checkoutStyles.secure}>
              <Ionicons
                name="shield-checkmark-outline"
                size={16}
                color={colors.muted}
              />
              <Text
                style={{
                  flex: 1,
                  color: colors.muted,
                  fontSize: 11,
                  lineHeight: 17,
                }}
              >
                Your payment, order tracking and receipt stay in the app.
              </Text>
            </View>
          </CheckoutSection>
        </View>
      </View>
    </View>
  );
}

function SavedGiftRecipients({
  owner,
  onChoose,
}: {
  owner: string;
  onChoose: (name: string, phone: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const saved = useQuery({
    queryKey: ["addresses", owner],
    queryFn: customerApi.addresses,
    enabled: open,
    staleTime: 60000,
    retry: false,
  });
  const contacts = (saved.data ?? []).filter(
    (address, index, list) =>
      address.recipient_name?.trim() &&
      address.phone?.trim() &&
      list.findIndex(
        (a) =>
          a.phone === address.phone &&
          a.recipient_name === address.recipient_name,
      ) === index,
  );
  return (
    <View style={{ gap: 6 }}>
      <Button
        size="sm"
        variant="outline"
        label={open ? "Close contacts" : "Choose from saved addresses"}
        onPress={() => setOpen(!open)}
      />
      {open ? (
        saved.isPending ? (
          <Text>Checking saved contacts...</Text>
        ) : saved.isError ? (
          <Button
            size="sm"
            label="Retry saved contacts"
            onPress={() => void saved.refetch()}
          />
        ) : contacts.length ? (
          <>
            <Text style={{ fontSize: 13 }}>
              This fills the name and phone only. Your pickup or delivery
              location stays the same.
            </Text>
            {contacts.map((a) => (
              <Button
                variant="ghost"
                size="sm"
                key={a.id}
                label={a.recipient_name + " / ending " + a.phone.slice(-4)}
                onPress={() => {
                  onChoose(a.recipient_name, a.phone);
                  setOpen(false);
                }}
              />
            ))}
          </>
        ) : (
          <Text>No contacts saved. Enter their details below.</Text>
        )
      ) : null}
    </View>
  );
}

function CheckoutSection({
  step,
  title,
  children,
}: {
  step: string;
  title: string;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        checkoutStyles.section,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={checkoutStyles.sectionHeading}>
        <View
          style={[checkoutStyles.step, { backgroundColor: colors.brandLight }]}
        >
          <Ionicons
            name={
              step === "01"
                ? "person-outline"
                : step === "02"
                  ? "location-outline"
                  : step === "03"
                    ? "bag-handle-outline"
                    : "wallet-outline"
            }
            size={17}
            color={colors.brandStrong}
          />
        </View>
        <Text
          accessibilityRole="header"
          style={{
            color: colors.ink,
            fontWeight: "700",
            fontSize: 16,
            flex: 1,
          }}
        >
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

function FulfilmentChoice({
  title,
  description,
  icon,
  selected,
  onPress,
  disabled = false,
}: {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityState={{ checked: selected, disabled }}
      android_ripple={{ color: selected ? "#ffffff26" : "#b6006614" }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        checkoutStyles.choice,
        {
          opacity: disabled ? 0.6 : pressed ? 0.75 : 1,
        },
      ]}
    >
      <View style={checkoutStyles.choiceTop}>
        <Ionicons
          name={icon}
          size={18}
          color={selected ? colors.onAction : colors.muted}
        />
        <Text
          style={{
            flexShrink: 1,
            color: selected ? colors.onAction : colors.ink,
            textAlign: "center",
            lineHeight: 19,
            fontWeight: "700",
            fontSize: 14,
          }}
        >
          {title}
        </Text>
      </View>
      {disabled && (
        <Text
          style={{ color: colors.muted, fontSize: 12, textAlign: "center" }}
        >
          {description}
        </Text>
      )}
    </Pressable>
  );
}

function CheckoutItem({ line, divider }: { line: BagLine; divider: boolean }) {
  const { colors } = useTheme();
  const size = line.selection.size?.trim();
  const options =
    line.selection.variation_attributes
      ?.filter(
        ({ attribute, value }) =>
          !(
            attribute.trim().toLowerCase() === "size" &&
            value.trim().toLowerCase() === size?.toLowerCase()
          ),
      )
      .map(({ attribute, value }) => `${attribute}: ${value}`) ?? [];
  return (
    <View
      style={[
        checkoutStyles.bagLine,
        divider && {
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
          paddingTop: 10,
        },
      ]}
    >
      <View
        style={[
          checkoutStyles.bagImage,
          { backgroundColor: colors.surfaceRaised },
        ]}
      >
        {line.image ? (
          <Image
            source={{ uri: line.image }}
            contentFit="cover"
            style={checkoutStyles.bagImage}
          />
        ) : (
          <Ionicons name="bag-handle-outline" size={21} color={colors.muted} />
        )}
      </View>
      <View
        style={{
          flex: 1,
          minWidth: 0,
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          columnGap: 8,
          rowGap: 3,
        }}
      >
        <View
          style={{
            flexBasis: 106,
            flexGrow: 1,
            flexShrink: 1,
            minWidth: 0,
            gap: 3,
          }}
        >
          <Text
            style={{
              fontWeight: "700",
              color: colors.ink,
              fontSize: 14,
              lineHeight: 18,
            }}
          >
            {line.name}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 16 }}>
            {[size, `Qty ${line.quantity}`, ...options]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
        <Text
          style={{
            color: colors.ink,
            fontWeight: "700",
            fontSize: 13,
            fontVariant: ["tabular-nums"],
            marginLeft: "auto",
            maxWidth: "100%",
            textAlign: "right",
          }}
        >
          {money(line.price * line.quantity)}
        </Text>
      </View>
    </View>
  );
}

function PriceRow({ label, value }: { label: string; value: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}
    >
      <Text style={{ color: colors.muted }}>{label}</Text>
      <Text style={{ color: colors.ink, fontWeight: "600" }}>
        {money(value / 100)}
      </Text>
    </View>
  );
}
const checkoutStyles = StyleSheet.create({
  intro: { padding: 22, borderRadius: 26, gap: 20, overflow: "hidden" },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  heroCopy: { flex: 1, gap: 9 },
  heroEyebrow: {
    color: "#FFE1F0",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  introTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.8,
    lineHeight: 33,
  },
  heroSubtitle: { color: "#FFE1F0", fontSize: 12, lineHeight: 18 },
  heroImageFrame: {
    width: 82,
    height: 96,
    borderRadius: 22,
    padding: 5,
    backgroundColor: "#FFFFFF",
  },
  heroImage: { width: "100%", height: "100%", borderRadius: 17 },
  heroFooter: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#DE659F",
    paddingTop: 15,
  },
  heroMeta: { color: "#FFFFFF", fontSize: 11, fontWeight: "600" },
  columns: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: 10,
  },
  mainColumn: {
    flexBasis: 420,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    gap: 10,
  },
  summaryColumn: {
    flexBasis: 300,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    gap: 10,
  },
  contactGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  nameField: { flexBasis: 120, flexGrow: 1, minWidth: 0 },
  fullField: { width: "100%" },
  choice: {
    flex: 1,
    minWidth: 0,
    minHeight: Platform.OS === "android" ? 48 : 44,
    borderRadius: 18,
    overflow: "hidden",
    justifyContent: "center",
    paddingHorizontal: 5,
    paddingVertical: 6,
    gap: 2,
  },
  choiceTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  quoteHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 10,
    borderRadius: 16,
  },
  payButton: { borderRadius: 16 },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    alignItems: "stretch",
  },
  action: {
    flex: 1,
    minWidth: 110,
    borderRadius: 16,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.8,
    fontWeight: "800",
    color: "#B80068",
  },
  heroTitle: {
    fontSize: 27,
    fontWeight: "800",
    letterSpacing: -0.8,
    lineHeight: 33,
  },
  secure: { flexDirection: "row", alignItems: "center", gap: 7 },
  section: { padding: 12, borderRadius: 18, borderWidth: 1, gap: 10 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
  step: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  bagLine: { flexDirection: "row", alignItems: "center", gap: 10 },
  bagImage: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: 16,
    marginTop: 4,
  },
  confirmation: {
    padding: 25,
    borderRadius: 25,
    gap: 14,
    alignItems: "center",
  },
  successIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  orderTotal: { fontSize: 32, fontWeight: "800", letterSpacing: -1 },
});
