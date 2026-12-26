import type { AppOrder } from "@/features/commerce/app-orders";
import { isVerifiedPayment } from "@/features/commerce/checkout-success";
import {
  isOrderReference,
  orderLabel,
  orderLink,
} from "@/features/commerce/customer-reference";
import { orderActivityState } from "./order-activity-state";
import type { OrderActivityProps } from "./CakeCityOrderActivity";

type ActivityFactory = typeof import("./CakeCityOrderActivity").default;
type Order = Pick<
  AppOrder,
  | "reference"
  | "order_number"
  | "status"
  | "payment_state"
  | "paid_at"
  | "total_minor"
> & {
  fulfilment?: string;
  snapshot?: { checkout: Record<string, unknown> };
  estimated_arrival_at?: string | null;
  eta_valid_until?: string | null;
};

export function deliveryEstimate(order: Order, now = Date.now()) {
  if (
    order.status !== "out_for_delivery" ||
    (order.fulfilment ?? order.snapshot?.checkout.fulfilment) !== "delivery"
  )
    return;
  const arrival = Date.parse(order.estimated_arrival_at ?? "");
  const expires = Math.min(arrival, Date.parse(order.eta_valid_until ?? ""));
  if (
    !(
      expires > now &&
      expires <= now + 120_000 &&
      arrival <= now + 8 * 3600_000
    )
  )
    return;
  return {
    expires,
    label:
      new Date(arrival).toLocaleTimeString("en-US", {
        timeZone: "Africa/Nairobi",
        hour: "numeric",
        minute: "2-digit",
      }) + " EAT",
  };
}

export function trackableOrder(order: Order) {
  return (
    isVerifiedPayment(order) &&
    ["paid", "preparing", "ready", "out_for_delivery"].includes(order.status) &&
    isOrderReference(orderLink(order))
  );
}

export function selectActivityOrder(
  feed: readonly Order[],
  checkedAt: number,
  hidden: readonly string[],
  route: string,
  detail?: Order,
  detailCheckedAt = 0,
) {
  const matches = (order: Order) =>
    route === orderLink(order) || route === order.reference;
  const eligible = (order: Order) =>
    trackableOrder(order) && !hidden.includes(order.reference);
  const focused = feed.find(matches);
  if (
    detail &&
    matches(detail) &&
    detailCheckedAt > Date.now() - 120_000 &&
    (!focused || detailCheckedAt >= checkedAt)
  ) {
    if (eligible(detail)) return { order: detail, checkedAt: detailCheckedAt };
    // A newer terminal response takes precedence over cached Home milestones.
    return {
      order: feed.find((item) => !matches(item) && eligible(item)),
      checkedAt,
    };
  }
  return {
    order: focused && eligible(focused) ? focused : feed.find(eligible),
    checkedAt,
  };
}

// Only one Cake City activity may own the Island. Serialise native calls so
// a response arriving during a switch or sign-out can't leave two activities.
export function createOrderActivitySync(
  getFactory: () => ActivityFactory,
  foreground: () => boolean,
  subscribe?: (
    instance: ReturnType<ActivityFactory["start"]>,
    reference: string,
  ) => { refresh: () => void; stop: () => void },
  getSimba?: () => Promise<string | undefined>,
) {
  let current:
    | {
        owner: string;
        reference: string;
        id: string;
        status: string;
        fulfilment?: string;
        arrivalLabel?: string;
        binding?: ReturnType<NonNullable<typeof subscribe>>;
        checkedAt: number;
      }
    | undefined;
  let queue = Promise.resolve();
  let generation = 0;
  let finishTick: (() => void) | undefined;
  return (
    owner: string | undefined,
    order?: Order,
    checkedAt = 0,
    observations: readonly Order[] = [],
  ) => {
    const request = ++generation;
    finishTick?.();
    const task = queue.then(async () => {
      if (request !== generation) return;
      const activity = getFactory();
      const instances = activity.getInstances();
      if (!owner || !order || !trackableOrder(order)) {
        const previous = current;
        current = undefined;
        previous?.binding?.stop();
        const last =
          order ??
          observations.find((item) => item.reference === previous?.reference);
        await Promise.all(
          instances.map(async (item) => {
            if (
              previous &&
              owner === previous.owner &&
              item.getId() === previous.id &&
              last?.reference === previous.reference &&
              last.status === "completed" &&
              isVerifiedPayment(last) &&
              checkedAt >= previous.checkedAt &&
              Date.now() - checkedAt < 120_000
            ) {
              const final = {
                orderNumber: orderLabel(last),
                stage: "completed",
                fulfilment: previous.fulfilment,
                statusLabel: "Order complete",
                compactLabel: "Done",
                updatedAt: new Date(checkedAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              };
              // Ending immediately removes the Island even when iOS retains
              // the Lock Screen result. Give the tick one brief visible beat.
              if (foreground()) {
                await item
                  .update(final, new Date(Date.now() + 8000))
                  .catch(() => undefined);
                if (generation === request)
                  await new Promise<void>((resolve) => {
                    const timer = setTimeout(resolve, 1600);
                    finishTick = () => {
                      clearTimeout(timer);
                      resolve();
                    };
                  });
                finishTick = undefined;
              }
              if (request !== generation) return item.end("immediate");
              await item.end(
                { after: new Date(Date.now() + 8000) },
                final,
                new Date(),
              );
            } else await item.end("immediate");
          }),
        );
        return;
      }
      if (
        !foreground() ||
        !Number.isFinite(checkedAt) ||
        Date.now() - checkedAt >= 120_000
      )
        return;
      const state = orderActivityState(order.status)!;
      const mode = order.fulfilment ?? order.snapshot?.checkout.fulfilment;
      const fulfilment =
        mode === "pickup" || mode === "delivery" ? mode : undefined;
      const estimate = deliveryEstimate(order);
      const simbaUri =
        order.status === "paid" && getSimba
          ? await getSimba().catch(() => undefined)
          : undefined;
      if (
        request !== generation ||
        !foreground() ||
        Date.now() - checkedAt >= 120_000
      )
        return;
      const props: OrderActivityProps = {
        ...(simbaUri ? { simbaUri } : {}),
        arrivalLabel: estimate?.label,
        orderNumber: orderLabel(order),
        stage: order.status,
        fulfilment,
        statusLabel: state.label,
        compactLabel: state.compact,
        updatedAt: new Date(checkedAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      const staleDate = new Date(
        Math.min(checkedAt + 120_000, estimate?.expires ?? Infinity),
      );
      if (current?.owner === owner && current.reference === order.reference) {
        const instance = instances.find((item) => item.getId() === current?.id);
        // Respect a dismissal from the Lock Screen. Don't recreate on every poll.
        if (!instance) {
          current.binding?.stop();
          return;
        }
        if (checkedAt <= current.checkedAt) return;
        current.binding?.refresh();
        if (
          current.status === order.status &&
          current.fulfilment === fulfilment &&
          current.arrivalLabel === props.arrivalLabel &&
          checkedAt - current.checkedAt < 45_000
        )
          return;
        await instance.update(props, staleDate);
        current = {
          ...current,
          status: order.status,
          fulfilment,
          checkedAt,
          arrivalLabel: props.arrivalLabel,
        };
        return;
      }
      current?.binding?.stop();
      await Promise.all(instances.map((item) => item.end("immediate")));
      current = undefined;
      if (request !== generation || !foreground()) return;
      const instance = activity.start(
        props,
        "cakecity://order/" + orderLink(order),
        staleDate,
      );
      current = {
        owner,
        reference: order.reference,
        id: instance.getId(),
        binding: subscribe?.(instance, order.reference),
        arrivalLabel: props.arrivalLabel,
        status: order.status,
        fulfilment,
        checkedAt,
      };
    });
    queue = task.catch(() => undefined);
    return task;
  };
}
