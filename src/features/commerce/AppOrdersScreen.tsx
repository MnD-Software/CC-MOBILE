import { OrderJourney } from "./OrderJourney";
import { repeatOrder } from "@/features/experience/ExperienceScreen";
import { useBag } from "./store";
import { shareBusinessDocument } from "@/features/staff/report-export";
import { useScreenActive } from "@/design/useScreenActive";
import { useTheme } from "@/theme/ThemeProvider";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Feedback, Notice, Screen, IconButton } from "@/components/ui/Commerce";
import { Text } from "@/components/ui/Typography";
import { usePaymentSuccess } from "./usePaymentSuccess";
import { PaymentConfetti } from "./PaymentConfetti";
import { isVerifiedPayment } from "./checkout-success";
import { Disclosure } from "@/components/ui/Disclosure";
import { appOrders } from "./app-orders";
import { isPastOrder } from "./order-history";
import { InAppPayment } from "./InAppPayment";
import { money } from "./contracts";
import { parseSpec, specSummary } from "@/features/studio/diy-spec";
import { api } from "@/api/client";
import { appOrderSchema } from "./app-orders";
import { downloadReceipt, receiptWindow } from "./receipt-export";
import { DeliveryComplete } from "./DeliveryComplete";
import { OrderDesign } from "@/features/experience/OrderDesign";
import { DeliveryCodes } from "@/features/experience/TripCode";

export { OrdersHistoryScreen as AppOrdersScreen } from "./OrdersHistoryScreen";

export function AppOrderScreen() {
  const { reference } = useLocalSearchParams<{ reference: string }>();
  const { customer } = useAuth();
  const active = useScreenActive();
  const { colors } = useTheme();
  const [payment, setPayment] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [receiptMessage, setReceiptMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const order = useQuery({
    queryKey: ["app-order", customer?.id, reference],
    queryFn: () => appOrders.detail(reference),
    refetchInterval: (query) =>
      !active ||
      [
        "completed",
        "cancelled",
        "failed",
        "payment_failed",
        "reversed",
        "review_required",
      ].includes(query.state.data?.status || "")
        ? false
        : query.state.data?.status === "out_for_delivery" ||
            query.state.data?.status === "ready"
          ? 5_000
          : 15_000,
    enabled: !!customer && active && reference?.startsWith("APP-"),
  });
  const { celebrate, endCelebration } = usePaymentSuccess(
    order.data,
    customer?.id || "",
    setError,
  );
  useEffect(() => {
    if (order.data && isVerifiedPayment(order.data)) setPayment(null);
  }, [order.data?.payment_state, order.data?.paid_at]);
  async function verify() {
    setBusy(true);
    setError("");
    try {
      await appOrders.verify(reference);
      await order.refetch();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Payment confirmation is unavailable.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function pay() {
    setBusy(true);
    setError("");
    try {
      const result = await appOrders.start(reference);
      if (result.payment_url) setPayment(result.payment_url);
      else await verify();
      await order.refetch();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Check this existing order before paying again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const value = order.data;
  async function shareReceipt() {
    if (busy) return;
    setReceiptMessage("");
    const page = receiptWindow();
    setBusy(true);
    setError("");
    try {
      const receipt = appOrderSchema.parse(
        await api.get(
          `/v1/app-orders/${encodeURIComponent(reference)}/receipt`,
          { auth: true },
        ),
      );
      const message = await downloadReceipt(receipt, page);
      setReceiptMessage(message);
    } catch (e) {
      page?.close();
      setError(
        e instanceof Error ? e.message : "The receipt could not be exported.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen
      title={value && isPastOrder(value) ? "Order details" : "Track order"}
      back
      right={
        <IconButton
          name="notifications-outline"
          label="Order notifications"
          onPress={() => router.push("/notifications")}
        />
      }
    >
      {!customer ? (
        <Button label="Sign in" onPress={() => router.push("/sign-in")} />
      ) : !reference?.startsWith("APP-") ? (
        <Notice message="This is a legacy website order. App orders have an APP reference. Contact support here for help with an older receipt." />
      ) : order.isPending ? (
        <Feedback loading />
      ) : order.isError && !value ? (
        <Feedback error={order.error} onRetry={() => void order.refetch()} />
      ) : value ? (
        <>
          {order.isRefetchError ? (
            <Notice message="Updates could not be refreshed. Your last tracking details are still shown. Tap the refresh icon to try again." />
          ) : null}
          {value.status === "out_for_delivery" ? (
            <DeliveryCodes reference={reference} />
          ) : null}
          {value.payment_test && !value.review_checkout ? (
            <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 18 }}>
              Preview · no charge. Follow your order through the kitchen and
              delivery.
            </Text>
          ) : null}
          {isPastOrder(value) ? (
            <Disclosure title="Preparation & delivery history">
              <OrderJourney
                order={value}
                refresh={() => order.refetch()}
                refreshing={order.isFetching}
              />
            </Disclosure>
          ) : (
            <OrderJourney
              order={value}
              refresh={() => order.refetch()}
              refreshing={order.isFetching}
            />
          )}
          <OrderDesign reference={reference} />
          <DeliveryComplete key={value.reference} order={value} />
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {money(value.total_minor / 100)}
            {value.payment_test && !value.review_checkout
              ? " · Preview · no charge"
              : ""}
          </Text>
          <Disclosure title="Order details & receipt">
            {value.snapshot?.fulfilment_window ? (
              <Notice
                message={`${value.snapshot.fulfilment_window.label}: ${new Date(value.snapshot.fulfilment_window.starts_at).toLocaleString()} - ${new Date(value.snapshot.fulfilment_window.ends_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
              />
            ) : null}
            {value.paid_at ? (
              <Button
                variant="outline"
                label="Order these again"
                disabled={busy}
                onPress={() => {
                  if (busy) return;
                  setBusy(true);
                  setError("");
                  void repeatOrder(value.reference)
                    .then((lines) => {
                      if (!useBag.getState().addBundle(lines))
                        throw Error(
                          "Your bag is full. Review it before adding more.",
                        );
                      router.push("/cart");
                    })
                    .catch((e) => setError(e.message))
                    .finally(() => setBusy(false));
                }}
              />
            ) : null}
            {value.snapshot?.lines.map((line, i) => (
              <Text key={i}>
                {line.quantity} × {line.name} — {money(line.line_minor / 100)}
                {Array.isArray(line.selection.variation_attributes)
                  ? line.selection.variation_attributes
                      .map(
                        (a: { attribute: string; value: string }) =>
                          ` / ${a.attribute}: ${a.value}`,
                      )
                      .join("")
                  : ""}
                {(() => {
                  // DIY cakes show the build the kitchen is making.
                  const spec = parseSpec(line.selection.design_spec);
                  return spec ? `\n${specSummary(spec)}` : "";
                })()}
              </Text>
            ))}
            {value.paid_at ? (
              <View
                style={{
                  padding: 16,
                  borderRadius: 18,
                  backgroundColor: colors.surfaceRaised,
                  gap: 10,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    gap: 10,
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >
                  <View style={{ flexGrow: 1, gap: 4 }}>
                    <Text
                      style={{
                        fontSize: 16,
                        fontWeight: "700",
                        color: colors.ink,
                      }}
                    >
                      {value.review_checkout
                        ? "Order confirmation"
                        : value.payment_test
                          ? "Test receipt"
                          : "Payment receipt"}
                    </Text>
                    <Text
                      selectable
                      style={{ color: colors.muted, fontSize: 12 }}
                    >
                      RCPT-{value.reference}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: colors.ink,
                      fontSize: 17,
                      fontWeight: "700",
                    }}
                  >
                    {money(value.total_minor / 100)}
                  </Text>
                </View>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  {new Date(value.paid_at).toLocaleString("en-KE", {
                    timeZone: "Africa/Nairobi",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </Text>
                {value.payment_state === "reversed" ? (
                  <Notice
                    error
                    message="Payment reversed. Contact Cake City for support."
                  />
                ) : value.payment_test || value.review_checkout ? (
                  <Notice message="No money was collected." />
                ) : null}
                <Button
                  variant="outline"
                  label="Download receipt PDF"
                  disabled={busy}
                  onPress={() => void shareReceipt()}
                />
                <Text style={{ fontSize: 11, color: colors.muted }}>
                  This is not an eTIMS tax invoice.
                </Text>
              </View>
            ) : null}
            {receiptMessage ? <Notice message={receiptMessage} /> : null}
            {value.paid_at && value.snapshot?.checkout?.recipient_name ? (
              <Button
                variant="outline"
                label="Share price-free gift note"
                disabled={busy}
                onPress={() => {
                  if (busy) return;
                  setBusy(true);
                  void shareBusinessDocument(
                    `/v1/experience/orders/${encodeURIComponent(value.reference)}/gift-note`,
                  )
                    .catch((e) => setError(e.message))
                    .finally(() => setBusy(false));
                }}
              />
            ) : null}
          </Disclosure>
          {value.received_at ? (
            <Button
              variant="ghost"
              size="sm"
              label="Customer-care updates"
              onPress={() => router.push("/for-you")}
            />
          ) : null}
          {error ? <Notice error message={error} /> : null}
          {!value.payment_test &&
          ["not_started", "pending"].includes(value.payment_state) ? (
            <Button
              label="Pay inside the app"
              disabled={busy}
              onPress={() => void pay()}
            />
          ) : null}
          {!value.paid_at && !(value.payment_test && !value.review_checkout) ? (
            <Button
              variant="outline"
              label="Check payment status"
              disabled={busy}
              onPress={() => void verify()}
            />
          ) : null}
          <Button
            variant="outline"
            label="Get order support"
            onPress={() =>
              router.push({
                pathname: "/requests",
                params: { kind: "support", reference: value.reference },
              })
            }
          />
        </>
      ) : null}
      {celebrate ? <PaymentConfetti onComplete={endCelebration} /> : null}
      {payment ? (
        <InAppPayment
          url={payment}
          onClose={() => {
            setPayment(null);
            void verify();
          }}
        />
      ) : null}
    </Screen>
  );
}
