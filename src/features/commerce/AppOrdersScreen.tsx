import { OrderJourney } from "./OrderJourney";
import { receiptLabel } from "./customer-reference";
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
import { Feedback, Notice, Screen } from "@/components/ui/Commerce";
import { Text } from "@/components/ui/Typography";
import { usePaymentSuccess } from "./usePaymentSuccess";
import { PaymentConfetti } from "./PaymentConfetti";
import { isVerifiedPayment } from "./checkout-success";
import { Disclosure } from "@/components/ui/Disclosure";
import { appOrders } from "./app-orders";
import { isPastOrder } from "./order-history";
import { trackingTime } from "./order-tracking";
import { InAppPayment } from "./InAppPayment";
import { money } from "./contracts";
import { OrderItems } from "./OrderItems";
import { downloadReceipt, receiptWindow } from "./receipt-export";
import { DeliveryComplete } from "./DeliveryComplete";
import { OrderDesign } from "@/features/experience/OrderDesign";
import {
  ScheduleOrder,
  SurpriseLink,
} from "@/features/celebrations/OrderPlans";
import { DeliveryCodes } from "@/features/experience/TripCode";

export { OrdersHistoryScreen as AppOrdersScreen } from "./OrdersHistoryScreen";

export function AppOrderScreen() {
  const { reference: routeReference } = useLocalSearchParams<{
    reference: string;
  }>();
  const validReference =
    typeof routeReference === "string" &&
    /^(?:APP-[A-Za-z0-9-]{1,46}|CC\d{6,10})$/.test(routeReference);
  const { customer } = useAuth();
  const active = useScreenActive();
  const { colors } = useTheme();
  const [payment, setPayment] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [receiptMessage, setReceiptMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const order = useQuery({
    queryKey: ["app-order", customer?.id, routeReference],
    queryFn: () => appOrders.detail(routeReference),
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
    enabled: !!customer && active && validReference,
  });
  const reference = order.data?.reference ?? routeReference;
  const { celebrate, endCelebration } = usePaymentSuccess(
    order.data,
    customer?.id || "",
    setError,
    active && !payment,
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
      if (result.payment_url && !isVerifiedPayment(result))
        setPayment(result.payment_url);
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
      const receipt = await appOrders.receipt(reference);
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
      contentStyle={{ gap: 12, maxWidth: 640, paddingTop: 10 }}
    >
      {!customer ? (
        <Button label="Sign in" onPress={() => router.push("/sign-in")} />
      ) : !validReference ? (
        <Notice message="We couldn’t open this order. Find it in Orders or contact Cake City for help." />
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
          {isPastOrder(value) ? (
            <>
              <OrderItems key={value.reference} order={value} />
              <Disclosure title="Preparation & delivery history">
                <OrderJourney
                  items="hidden"
                  order={value}
                  refresh={() => order.refetch()}
                  refreshing={order.isFetching}
                />
              </Disclosure>
            </>
          ) : (
            <OrderJourney
              items="full"
              order={value}
              refresh={() => order.refetch()}
              refreshing={order.isFetching}
            />
          )}
          <OrderDesign reference={reference} />
          <DeliveryComplete key={value.reference} order={value} />
          {value.status === "completed" &&
          value.payment_state === "completed" &&
          (!value.payment_test || value.review_checkout) ? (
            <ScheduleOrder key={value.reference} reference={value.reference} />
          ) : null}
          {value.payment_state === "completed" &&
          value.status !== "cancelled" &&
          (!value.payment_test || value.review_checkout) &&
          Boolean(value.snapshot?.checkout.gift_message) ? (
            <SurpriseLink
              key={"gift-" + value.reference}
              reference={value.reference}
            />
          ) : null}
          {value.paid_at ||
          (isPastOrder(value) && value.snapshot?.fulfilment_window) ? (
            <Disclosure
              title={value.paid_at ? "Receipt & options" : "Scheduled time"}
            >
              {isPastOrder(value) && value.snapshot?.fulfilment_window ? (
                <Notice
                  message={`${value.snapshot.fulfilment_window.label} · ${trackingTime(value.snapshot.fulfilment_window.starts_at)} – ${trackingTime(value.snapshot.fulfilment_window.ends_at, false)} EAT`}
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
                        {receiptLabel(value)}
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
          ) : null}
          {value.received_at ? (
            <Button
              variant="ghost"
              size="sm"
              label="Customer-care updates"
              onPress={() => router.push("/for-you")}
            />
          ) : null}
          <Button
            variant="outline"
            label="Get order support"
            onPress={() =>
              router.push({
                pathname: "/requests",
                params: {
                  kind: "support",
                  reference: value.order_number ?? value.reference,
                },
              })
            }
          />
        </>
      ) : null}
      {celebrate && active && !payment ? (
        <PaymentConfetti onComplete={endCelebration} />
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
    </Screen>
  );
}
