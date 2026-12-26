import { useQuery } from "@tanstack/react-query";
import { requireOptionalNativeModule } from "expo";
import Constants from "expo-constants";
import { usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { useAuth } from "@/auth/AuthProvider";
import { isShoppingRoute } from "@/auth/staff-routing";
import { appOrders } from "@/features/commerce/app-orders";
import { isOrderReference } from "@/features/commerce/customer-reference";
import {
  selectHiddenTracking,
  usePreferences,
} from "@/features/commerce/store";
import { homeOrdersOptions } from "@/features/commerce/useHomeOrders";
import { bindActivity } from "./activity-registration";
import { islandSimba } from "./island-simba";
import {
  createOrderActivitySync,
  selectActivityOrder,
  trackableOrder,
} from "./order-activity-controller";

const supported =
  Platform.OS === "ios" &&
  Constants.appOwnership !== "expo" &&
  !!requireOptionalNativeModule("ExpoWidgets");

// Keep the SwiftUI module out of Expo Go, web and Android at runtime.
const sync = createOrderActivitySync(
  () =>
    (
      require("./CakeCityOrderActivity") as typeof import("./CakeCityOrderActivity")
    ).default,
  () => AppState.currentState === "active",
  bindActivity,
  islandSimba,
);

export function OrderLiveActivity() {
  const { customer, restoring } = useAuth();
  const path = usePathname();
  const owner =
    customer && (customer.role === "customer" || isShoppingRoute(path))
      ? customer.id
      : undefined;
  useEffect(() => {
    if (!supported || restoring) return;
    if (!owner) void sync(undefined).catch(() => undefined);
    return () => {
      if (owner) void sync(undefined).catch(() => undefined);
    };
  }, [owner, restoring]);
  return supported && !restoring && owner ? (
    <OrderFeed key={owner} owner={owner} path={path} />
  ) : null;
}

function OrderFeed({ owner, path }: { owner: string; path: string }) {
  const hidden = usePreferences(selectHiddenTracking);
  const [active, setActive] = useState(AppState.currentState === "active");
  const failed = useRef(false);
  const reference = path.startsWith("/order/") ? path.slice(7) : "";
  // Observe the Track order screen's own response, including orders beyond
  // the five Home milestones. This observer never sends a detail request.
  const detail = useQuery({
    queryKey: ["app-order", owner, reference],
    queryFn: () => appOrders.detail(reference),
    enabled: false,
  });
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") failed.current = false;
      setActive(state === "active");
    });
    return () => subscription.remove();
  }, []);
  // Reuse Home's authenticated query and checkout's existing invalidation.
  // Off the Home screen, poll only while an order needs tracking.
  const feed = useQuery({
    ...homeOrdersOptions(owner),
    enabled: active,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchInterval: (query) =>
      active &&
      query.state.data?.data.some(
        (order) => trackableOrder(order) && !hidden.includes(order.reference),
      )
        ? 30_000
        : false,
  });
  useEffect(() => {
    if (
      !active ||
      !feed.isSuccess ||
      !feed.isFetchedAfterMount ||
      failed.current
    )
      return;
    const selected = selectActivityOrder(
      feed.data.data,
      feed.dataUpdatedAt,
      hidden,
      reference,
      isOrderReference(reference) && detail.isSuccess ? detail.data : undefined,
      detail.dataUpdatedAt,
    );
    const newerDetail =
      isOrderReference(reference) &&
      detail.isSuccess &&
      detail.dataUpdatedAt >= feed.dataUpdatedAt &&
      detail.dataUpdatedAt > Date.now() - 120_000;
    const observed = feed.data.data.filter(
      (item) => !hidden.includes(item.reference),
    );
    if (newerDetail && !hidden.includes(detail.data.reference))
      observed.unshift({
        ...detail.data,
        fulfilment: String(detail.data.snapshot?.checkout.fulfilment ?? ""),
      });
    void sync(
      owner,
      selected.order,
      !selected.order && newerDetail
        ? detail.dataUpdatedAt
        : selected.checkedAt,
      observed,
    ).catch(() => {
      // iOS may deny Live Activities. Retry on return from Settings, never on every poll.
      failed.current = true;
    });
  }, [
    active,
    owner,
    reference,
    detail.data,
    detail.dataUpdatedAt,
    detail.isSuccess,
    hidden,
    feed.data,
    feed.dataUpdatedAt,
    feed.isSuccess,
    feed.isFetchedAfterMount,
  ]);
  return null;
}
