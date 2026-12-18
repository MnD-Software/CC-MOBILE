import type { AppOrder } from "./app-orders";

export function orderTracking(order: AppOrder) {
  const delivery = order.snapshot?.checkout.fulfilment === "delivery";
  const events = new Map(
    (order.events || []).map((e) => [e.kind, e.created_at]),
  );
  return [
    { label: "Order received", at: order.created_at },
    {
      label: order.review_checkout
        ? "Order confirmed"
        : order.payment_test
          ? "Test purchase confirmed (no charge)"
          : "Payment verified",
      at: order.paid_at,
    },
    { label: "Preparing your order", at: events.get("fulfilment_preparing") },
    {
      label: delivery ? "Ready for dispatch" : "Ready for pickup",
      at: events.get("fulfilment_ready"),
    },
    ...(delivery
      ? [
          {
            label: "Out for delivery",
            at: events.get("fulfilment_out_for_delivery"),
          },
        ]
      : []),
    {
      label: delivery ? "Delivered" : "Collected",
      at: events.get("fulfilment_completed"),
    },
  ];
}

export function trackingSummary(order: AppOrder) {
  const pickup = order.snapshot?.checkout.fulfilment === "pickup";
  const delivery = order.snapshot?.checkout.fulfilment === "delivery";
  const trips =
    order.deliveries?.filter((trip) => trip.status !== "cancelled") ?? [];
  const issue =
    delivery &&
    trips.some(
      (trip) => trip.status === "failed" || trip.status === "rescheduled",
    );
  const closed =
    ["cancelled", "failed", "payment_failed", "reversed", "refunded"].includes(
      order.status,
    ) ||
    ["failed", "cancelled", "reversed", "refunded"].includes(
      order.payment_state,
    );
  if (closed) {
    const state = ["failed", "cancelled", "reversed", "refunded"].includes(
      order.payment_state,
    )
      ? order.payment_state
      : order.status;
    const label =
      state === "refunded"
        ? "Payment refunded"
        : state === "reversed"
          ? "Payment reversed"
          : state === "cancelled"
            ? "Order cancelled"
            : "Payment unsuccessful";
    return {
      title: label,
      detail: "Open the order details for payment information.",
      showMap: false,
      attention: true,
    };
  }
  if (order.status === "completed")
    return {
      title: pickup ? "Collected" : delivery ? "Delivered" : "Order complete",
      detail: "Your receipt is in the order details.",
      showMap: false,
      attention: false,
    };
  if (issue)
    return {
      title: "Delivery update",
      detail: "Check the delivery notes below or contact our team.",
      attention: true,
      showMap: false,
    };
  const status: Record<string, [string, string]> = {
    awaiting_payment: [
      "Awaiting payment",
      "Check your payment status before trying to pay again.",
    ],
    review_required: [
      "Under review",
      "Contact Cake City if you need help with this order.",
    ],
    paid: [
      "Order confirmed",
      "The kitchen will update you when preparation starts.",
    ],
    preparing: [
      "In the kitchen",
      pickup
        ? "We'll let you know when it's ready to collect."
        : "We'll let you know when your cake is ready.",
    ],
    ready: pickup
      ? [
          "Ready for pickup",
          "Show your order reference when you collect your cake.",
        ]
      : delivery
        ? ["Ready for dispatch", "Your cake is ready for the rider to collect."]
        : ["Order ready", "Check your order details for the next step."],
    out_for_delivery: [
      "On the way",
      "Keep your phone nearby so the rider can reach you.",
    ],
  };
  const [title, detail] = status[order.status] ?? [
    "Order update",
    "Check the latest recorded steps below.",
  ];
  return {
    title,
    detail,
    attention: order.status === "review_required",
    showMap:
      delivery &&
      (order.status === "out_for_delivery" ||
        trips.some((t) => ["collected", "in_transit"].includes(t.status))),
  };
}

export function trackingTime(timestamp?: string | null, withDate = true) {
  if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return "";
  return new Date(timestamp).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    ...(withDate ? { day: "numeric" as const, month: "short" as const } : {}),
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}
