import { OrderHistoryTabs, OrderHistorySwipe } from "./OrderHistoryTabs";
import { BakeryArt } from "@/components/ui/BakeryArt";
import {
  orderCalendar,
  orderLabel,
  orderLink,
  orderTimestamp,
} from "./customer-reference";
import { repeatOrder } from "@/features/experience/ExperienceScreen";
import { useBag } from "./store";
import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  type ScrollViewInstance,
  View,
  useWindowDimensions,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useInfiniteQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { useScreenActive } from "@/design/useScreenActive";
import { Screen, Feedback, Notice, useToast } from "@/components/ui/Commerce";
import { Text } from "@/components/ui/Typography";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { appMedia } from "./app-media";
import { Skeleton, SkeletonHandoff } from "@/components/ui/Skeleton";
import { appOrders, type AppOrder } from "./app-orders";
import { DeliveryComplete } from "./DeliveryComplete";
import { downloadReceipt, receiptWindow } from "./receipt-export";
import { orderStageLabel } from "./ActiveOrderCard";
import { orderHistoryAction } from "./order-history";
import { OrderDateField } from "./OrderDateField";
import { money } from "./contracts";
import { useHomeOrders, useAcknowledgeOrder } from "./useHomeOrders";
import { selectionFeedback } from "@/native/haptics";
import { TrackOrderAction } from "./TrackOrderAction";

const actionStyle = { borderRadius: 20, paddingHorizontal: 9, minWidth: 0 };

type Filters = { from_date?: string; to_date?: string; cake?: string };
export function OrdersHistoryScreen() {
  const { customer } = useAuth();
  const { width, fontScale } = useWindowDimensions();
  const { colors } = useTheme();
  const active = useScreenActive();
  const params = useLocalSearchParams<{ awaiting_receipt?: string }>();
  const [tab, setTab] = useState<"active" | "past">(
    params.awaiting_receipt === "1" ? "past" : "active",
  );
  const [awaitingReceipt, setAwaitingReceipt] = useState(
    params.awaiting_receipt === "1",
  );
  const homeOrders = useHomeOrders();
  const acknowledge = useAcknowledgeOrder();
  const awaitingCount = homeOrders.data?.awaiting_receipt_count ?? 0;
  const [pageIndex, setPageIndex] = useState(0);
  const [filters, setFilters] = useState<Filters>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [cake, setCake] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState("");
  const [reordering, setReordering] = useState<string | null>(null);
  const reorderFlight = useRef(false);
  const toast = useToast();
  const [rating, setRating] = useState<{
    owner: string;
    order: AppOrder;
  } | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const exportingRef = useRef(false);
  const owner = useRef(customer?.id);
  owner.current = customer?.id;
  useEffect(() => {
    owner.current = customer?.id;
    setReordering(null);
    setRating(null);
    setExporting(null);
    return () => {
      owner.current = undefined;
    };
  }, [customer?.id]);
  async function saveReceipt(reference: string) {
    const customerId = owner.current;
    if (!customerId || exportingRef.current) return;
    exportingRef.current = true;
    setExporting(reference);
    const page = receiptWindow();
    try {
      const receipt = await appOrders.receipt(reference);
      if (owner.current !== customerId) {
        page?.close();
        return;
      }
      const message = await downloadReceipt(receipt, page);
      if (owner.current === customerId) toast(message);
    } catch (reason) {
      page?.close();
      if (owner.current === customerId)
        toast(
          reason instanceof Error
            ? reason.message
            : "Unable to save receipt. Please try again.",
        );
    } finally {
      exportingRef.current = false;
      if (owner.current === customerId) setExporting(null);
    }
  }
  async function reorder(reference: string) {
    if (reorderFlight.current) return;
    const customerId = owner.current;
    reorderFlight.current = true;
    setReordering(reference);
    setError("");
    try {
      const lines = await repeatOrder(reference);
      if (!customerId || owner.current !== customerId) return;
      if (!lines.length) return;
      if (!useBag.getState().addBundle(lines))
        throw Error("Your bag is full. Review it before adding more.");
      router.push("/cart");
    } catch (reason) {
      if (owner.current === customerId)
        setError(
          reason instanceof Error
            ? reason.message
            : "This order could not be added to your bag.",
        );
    } finally {
      reorderFlight.current = false;
      if (owner.current === customerId) setReordering(null);
    }
  }
  const orders = useInfiniteQuery({
    queryKey: [
      "app-orders",
      customer?.id,
      "history",
      tab,
      filters,
      awaitingReceipt,
    ],
    enabled: !!customer && active,
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) =>
      appOrders.page(pageParam, {
        ...filters,
        scope: tab,
        awaiting_receipt: awaitingReceipt,
      }),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    staleTime: 10_000,
    refetchInterval:
      active && (tab === "active" || awaitingReceipt) ? 20_000 : false,
  });
  useEffect(() => setPageIndex(0), [tab, filters, awaitingReceipt]);
  const displayPage = Math.min(
    pageIndex,
    Math.max(0, (orders.data?.pages.length || 1) - 1),
  );
  const rows = orders.data?.pages[displayPage]?.data ?? [];
  const listRef = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    listRef.current?.scrollTo({ y: 0, animated: false });
  }, [tab, displayPage, filters, awaitingReceipt]);
  const filtered = !!(
    awaitingReceipt ||
    filters.from_date ||
    filters.to_date ||
    filters.cake
  );
  function reset() {
    setFilters({});
    setCake("");
    setFrom("");
    setTo("");
    setError("");
    setAwaitingReceipt(false);
  }
  useEffect(() => {
    if (params.awaiting_receipt !== "1") return;
    reset();
    setTab("past");
    setAwaitingReceipt(true);
    router.setParams({ awaiting_receipt: undefined });
  }, [params.awaiting_receipt]);
  function changeTab(value: "active" | "past") {
    setTab(value);
    setPageIndex(0);
    setAwaitingReceipt(false);
    setError("");
  }
  return (
    <Screen
      scrollRef={listRef}
      fixedContent={
        customer ? (
          <View
            testID="orders-fixed-controls"
            style={{
              alignSelf: "center",
              width: "100%",
              maxWidth: 640,
              paddingHorizontal: 16,
              paddingTop: 8,
              paddingBottom: 6,
              backgroundColor: colors.background,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <OrderHistoryTabs tab={tab} onChange={changeTab} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  filtered ? "Change order filters" : "Filter by date or cake"
                }
                hitSlop={5}
                accessibilityState={{ expanded: filterOpen }}
                onPress={() => {
                  setCake(filters.cake ?? "");
                  setFrom(filters.from_date ?? "");
                  setTo(filters.to_date ?? "");
                  setError("");
                  setFilterOpen(true);
                }}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  gap: 5,
                  paddingHorizontal: 12,
                  minHeight: 38,
                  borderRadius: 20,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor:
                    filtered || pressed ? colors.brandLight : colors.surface,
                  borderWidth: 1,
                  borderColor: filtered ? colors.brandStrong : colors.border,
                })}
              >
                <Ionicons
                  name="options-outline"
                  size={16}
                  color={filtered ? colors.brandStrong : colors.ink}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: filtered ? colors.brandStrong : colors.ink,
                  }}
                >
                  Filters
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={12}
                  color={filtered ? colors.brandStrong : colors.muted}
                />
              </Pressable>
            </View>
          </View>
        ) : null
      }
      title="Your orders"
      back
      contentStyle={{ gap: 12, paddingTop: 10, maxWidth: 640 }}
    >
      {customer ? (
        <>
          {awaitingCount > 0 && !awaitingReceipt ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${awaitingCount} orders awaiting receipt confirmation. View orders.`}
              onPress={() => {
                reset();
                setTab("past");
                setAwaitingReceipt(true);
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderRadius: 15,
                backgroundColor: colors.successLight,
              }}
            >
              <Text
                style={{
                  color: colors.success,
                  fontSize: 20,
                  fontWeight: "800",
                }}
              >
                {awaitingCount}
              </Text>
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={{
                    color: colors.success,
                    fontWeight: "800",
                    fontSize: 14,
                  }}
                >
                  Awaiting your confirmation
                </Text>
                <Text style={{ color: colors.ink, fontSize: 12 }}>
                  Delivered or collected. Tap to confirm receipt.
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                color={colors.success}
                size={20}
              />
            </Pressable>
          ) : null}
          <BottomSheet
            visible={filterOpen}
            title="Filter by date or cake"
            onClose={() => {
              setFilterOpen(false);
              setError("");
            }}
          >
            <Input
              label="Cake or product name"
              returnKeyType="search"
              placeholder="e.g. chocolate, vanilla, cupcakes"
              value={cake}
              onChangeText={setCake}
            />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <OrderDateField label="From" value={from} onChange={setFrom} />
              <OrderDateField label="To" value={to} onChange={setTo} />
            </View>
            <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
              Order dates use Nairobi time. Leave a date blank for any time.
            </Text>
            {error ? <Notice error message={error} /> : null}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button
                label="Apply filters"
                style={{ flex: 1, paddingHorizontal: 12 }}
                onPress={() => {
                  if (from && to && from > to) {
                    setError("Choose an end date on or after the start date.");
                    return;
                  }
                  setError("");
                  setFilterOpen(false);
                  setFilters({
                    from_date: from || undefined,
                    to_date: to || undefined,
                    cake: cake.trim() || undefined,
                  });
                }}
              />
              <Button
                label="Reset"
                variant="outline"
                style={{ flex: 1 }}
                onPress={() => {
                  reset();
                  setFilterOpen(false);
                }}
              />
            </View>
          </BottomSheet>
          {filtered ? (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Text style={{ flex: 1, color: colors.muted, fontSize: 12 }}>
                {[
                  awaitingReceipt && "Awaiting receipt confirmation",
                  filters.cake,
                  filters.from_date && `From ${filters.from_date}`,
                  filters.to_date && `To ${filters.to_date}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <Button label="Clear" variant="ghost" size="sm" onPress={reset} />
            </View>
          ) : null}
        </>
      ) : null}
      {rating && rating.owner === customer?.id ? (
        <BottomSheet
          visible
          title={rating.order.items?.[0]?.name || "Rate your order"}
          onClose={() => setRating(null)}
        >
          <DeliveryComplete
            key={rating.order.reference}
            order={rating.order}
            reviewOnly
            onReviewed={() => void orders.refetch()}
          />
        </BottomSheet>
      ) : null}
      {acknowledge.isError ? (
        <Notice error message={acknowledge.error.message} />
      ) : null}
      {error && !filterOpen ? <Notice error message={error} /> : null}
      <OrderHistorySwipe
        tab={tab}
        enabled={!!customer && !filterOpen}
        onChange={changeTab}
      >
        <SkeletonHandoff
          pending={Boolean(customer && orders.isPending)}
          gap={12}
          placeholder={
            <>
              <Skeleton height={148} radius={16} />
              <Skeleton height={148} radius={16} />
            </>
          }
        >
          {!customer ? (
            <Button
              label="Sign in to view orders"
              onPress={() => router.push("/sign-in")}
            />
          ) : orders.isError ? (
            <Feedback
              error={orders.error}
              onRetry={() => void orders.refetch()}
            />
          ) : !rows.length ? (
            <View
              style={{
                paddingVertical: 28,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 24,
                paddingHorizontal: 16,
                alignItems: "center",
                gap: 12,
              }}
            >
              {filtered ? (
                <Ionicons
                  name="search-outline"
                  size={38}
                  color={colors.brandStrong}
                />
              ) : (
                <BakeryArt
                  kind={tab === "active" ? "delivery" : "orders"}
                  size={108}
                />
              )}
              <Text
                accessibilityRole="header"
                style={{
                  fontSize: 20,
                  fontWeight: "700",
                  color: colors.ink,
                  textAlign: "center",
                }}
              >
                {awaitingReceipt
                  ? "All caught up"
                  : filtered
                    ? "No matching orders"
                    : tab === "active"
                      ? "No active orders"
                      : "No past orders"}
              </Text>
              <Text
                style={{
                  fontSize: 14,
                  lineHeight: 21,
                  color: colors.muted,
                  textAlign: "center",
                  maxWidth: 300,
                }}
              >
                {awaitingReceipt
                  ? "No orders are awaiting receipt confirmation."
                  : filtered
                    ? "Try a different date or cake name."
                    : tab === "active"
                      ? "Once you place an order, you can track it here."
                      : "Completed orders and receipts will appear here."}
              </Text>
              <Button
                variant="outline"
                label={filtered ? "Clear filters" : "Browse cakes"}
                onPress={filtered ? reset : () => router.push("/(tabs)/shop")}
              />
            </View>
          ) : (
            rows.map((order) => {
              const complete = order.status === "completed";
              const live = tab === "active";
              const tint = complete
                ? colors.success
                : live
                  ? colors.brandStrong
                  : colors.muted;
              const first = order.items?.[0];
              const stage = [
                "paid",
                "preparing",
                "ready",
                "out_for_delivery",
                "completed",
              ].indexOf(order.status);
              const date = orderTimestamp(order.created_at);
              const calendar = orderCalendar(order.created_at);
              const service =
                order.fulfilment === "delivery"
                  ? "Delivery"
                  : order.fulfilment === "pickup"
                    ? "Pickup"
                    : "";
              const status = orderStageLabel(order.status);
              const hasReceipt = !!order.paid_at;
              const canRate = !!(
                complete &&
                hasReceipt &&
                order.received_at &&
                order.can_rate &&
                order.payment_state === "completed"
              );
              // Keep three actions on one line when space is limited, preserving text scaling.
              const actionIcons =
                !canRate || width >= 380 * Math.max(1, fontScale);
              const title = first?.name || "Cake City order";
              const label = orderLabel(order);
              const detail = [
                first && first.size !== "Item" && first.size,
                first && first.quantity > 1 && `Qty ${first.quantity}`,
                order.items &&
                  order.items.length > 1 &&
                  `+${order.items.length - 1} more`,
              ]
                .filter(Boolean)
                .join(" · ");
              const openOrder = () =>
                router.push({
                  pathname: "/order/[reference]",
                  params: { reference: orderLink(order) },
                });
              return (
                <View
                  key={order.reference}
                  testID={`order-card-${order.reference}`}
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    gap: 9,
                  }}
                >
                  <View
                    accessible={false}
                    style={{
                      width: 44,
                      paddingVertical: 8,
                      borderRadius: 14,
                      alignItems: "center",
                      backgroundColor: live
                        ? colors.brandLight
                        : colors.surface,
                      borderWidth: 1,
                      borderColor: live ? colors.brandLight : colors.border,
                    }}
                  >
                    {calendar ? (
                      <>
                        <Text
                          style={{
                            fontSize: 11,
                            lineHeight: 15,
                            fontWeight: "600",
                            color: colors.brandStrong,
                          }}
                        >
                          {calendar.month}
                        </Text>
                        <Text
                          style={{
                            fontSize: 18,
                            lineHeight: 22,
                            fontWeight: "700",
                            color: colors.ink,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {calendar.day}
                        </Text>
                        {calendar.year ? (
                          <Text style={{ fontSize: 10, color: colors.muted }}>
                            {calendar.year}
                          </Text>
                        ) : null}
                      </>
                    ) : (
                      <Ionicons
                        name="calendar-outline"
                        color={colors.muted}
                        size={20}
                      />
                    )}
                  </View>
                  <View
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: 11,
                      borderRadius: 19,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                      gap: 9,
                    }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={[
                        `View order ${label}`,
                        date,
                        service,
                        title,
                        detail,
                        money(order.total_minor / 100),
                        status,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                      onPress={openOrder}
                      style={({ pressed }) => ({
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        opacity: pressed ? 0.72 : 1,
                      })}
                    >
                      <View
                        style={{
                          width: 56,
                          height: 56,
                          borderRadius: 14,
                          overflow: "hidden",
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: colors.surfaceRaised,
                        }}
                      >
                        {first?.image ? (
                          <LoadingImage
                            source={{ uri: appMedia(first.image) }}
                            contentFit="cover"
                            style={{ width: "100%", height: "100%" }}
                          />
                        ) : (
                          <BakeryArt kind="orders" size={38} />
                        )}
                      </View>
                      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                        <Text
                          style={{
                            fontSize: 12,
                            lineHeight: 16,
                            color: colors.muted,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {[service || label, calendar?.time]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                        <Text
                          numberOfLines={2}
                          style={{
                            fontSize: 15,
                            lineHeight: 19,
                            fontWeight: "700",
                            letterSpacing: -0.25,
                            color: colors.ink,
                          }}
                        >
                          {title}
                        </Text>
                        {detail ? (
                          <Text
                            numberOfLines={1}
                            style={{ fontSize: 11, color: colors.muted }}
                          >
                            {detail}
                          </Text>
                        ) : null}
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            flexWrap: "wrap",
                            columnGap: 7,
                            rowGap: 2,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 13,
                              lineHeight: 17,
                              fontWeight: "600",
                              color: colors.ink,
                              fontVariant: ["tabular-nums"],
                            }}
                          >
                            {money(order.total_minor / 100)}
                          </Text>
                          <Text
                            style={{
                              fontSize: 11,
                              lineHeight: 16,
                              fontWeight: "600",
                              color: tint,
                              flexShrink: 1,
                            }}
                          >
                            {complete
                              ? "Completed"
                              : status.charAt(0).toUpperCase() +
                                status.slice(1)}
                          </Text>
                        </View>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={15}
                        color={colors.muted}
                      />
                    </Pressable>

                    {live &&
                    stage >= 0 &&
                    order.payment_state === "completed" ? (
                      <View
                        testID="order-progress"
                        accessible={false}
                        style={{ flexDirection: "row", gap: 4 }}
                      >
                        {[0, 1, 2, 3, 4].map((i) => (
                          <View
                            key={i}
                            style={{
                              flex: 1,
                              height: 3,
                              borderRadius: 2,
                              backgroundColor:
                                i <= stage ? tint : colors.border,
                            }}
                          />
                        ))}
                      </View>
                    ) : null}
                    {tab === "active" ? (
                      <TrackOrderAction
                        label={orderHistoryAction(order)}
                        reference={label}
                        active={active}
                        onPress={() => {
                          void selectionFeedback();
                          openOrder();
                        }}
                      />
                    ) : (
                      <>
                        <View
                          style={{
                            flexDirection: "row",
                            flexWrap: "wrap",
                            gap: 8,
                          }}
                        >
                          {hasReceipt ? (
                            <Button
                              label="Receipt"
                              size="sm"
                              variant="outline"
                              accessibilityLabel={`Download receipt for ${label}`}
                              style={actionStyle}
                              icon={
                                actionIcons && (
                                  <Ionicons
                                    name="receipt-outline"
                                    size={14}
                                    color={colors.brandStrong}
                                  />
                                )
                              }
                              loading={exporting === order.reference}
                              disabled={!!exporting}
                              onPress={() => void saveReceipt(order.reference)}
                            />
                          ) : (
                            <Button
                              size="sm"
                              variant={complete ? "success" : "outline"}
                              style={actionStyle}
                              label={orderHistoryAction(order)}
                              onPress={openOrder}
                            />
                          )}
                          {canRate && customer ? (
                            <Button
                              label="Rate"
                              size="sm"
                              variant="outline"
                              style={actionStyle}
                              accessibilityLabel={`Rate ${title} ${label}`}
                              icon={
                                actionIcons && (
                                  <Ionicons
                                    name="star-outline"
                                    size={14}
                                    color={colors.brandStrong}
                                  />
                                )
                              }
                              onPress={() =>
                                setRating({ owner: customer.id, order })
                              }
                            />
                          ) : null}
                          {complete ? (
                            <Button
                              size="sm"
                              label="Reorder"
                              variant="ghost"
                              accessibilityLabel={`Reorder ${title} ${label}`}
                              icon={
                                actionIcons && (
                                  <Ionicons
                                    name="refresh-outline"
                                    size={15}
                                    color={colors.brandStrong}
                                  />
                                )
                              }
                              style={[
                                actionStyle,
                                { backgroundColor: colors.brandLight },
                              ]}
                              disabled={!!reordering}
                              loading={reordering === order.reference}
                              onPress={() => void reorder(order.reference)}
                            />
                          ) : null}
                        </View>
                        {awaitingReceipt ? (
                          <Button
                            label="Received, thank you"
                            variant="secondary"
                            style={{ minWidth: 0, paddingHorizontal: 10 }}
                            disabled={acknowledge.isPending}
                            loading={
                              acknowledge.isPending &&
                              acknowledge.variables === order.reference
                            }
                            onPress={() =>
                              acknowledge.mutate(order.reference, {
                                onSuccess: () =>
                                  router.push({
                                    pathname: "/order/[reference]",
                                    params: { reference: orderLink(order) },
                                  }),
                              })
                            }
                          />
                        ) : null}
                      </>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </SkeletonHandoff>
      </OrderHistorySwipe>
      {customer &&
      rows.length > 0 &&
      (orders.hasNextPage || (orders.data?.pages.length ?? 0) > 1) ? (
        <View
          style={{
            flexDirection: "row",
            gap: 8,
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Button
            label="Previous"
            size="sm"
            variant="outline"
            disabled={displayPage === 0}
            onPress={() => setPageIndex((p) => Math.max(0, p - 1))}
          />
          <Text style={{ color: colors.muted }}>Page {displayPage + 1}</Text>
          <Button
            label="Next"
            size="sm"
            variant="outline"
            disabled={
              orders.isFetchingNextPage ||
              (displayPage >= (orders.data?.pages.length || 1) - 1 &&
                !orders.hasNextPage)
            }
            loading={orders.isFetchingNextPage}
            onPress={() => {
              if (displayPage < (orders.data?.pages.length || 1) - 1)
                setPageIndex((p) => p + 1);
              else
                void orders.fetchNextPage().then((result) => {
                  if ((result.data?.pages.length || 0) > displayPage + 1)
                    setPageIndex(displayPage + 1);
                });
            }}
          />
        </View>
      ) : null}
    </Screen>
  );
}
