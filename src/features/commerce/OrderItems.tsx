import { readableOptions } from "./pickup-details";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { parseSpec, specSummary } from "@/features/studio/diy-spec";
import type { AppOrder } from "./app-orders";
import { money, plainText } from "./contracts";

function options(selection: Record<string, unknown>) {
  const parts = new Map<string, string>();
  function add(raw: unknown) {
    if (typeof raw !== "string") return;
    for (const part of readableOptions(plainText(raw))) {
      const key = part.toLowerCase().replace(/\s/g, "");
      if (key && key !== "item" && !parts.has(key)) parts.set(key, part);
    }
  }
  add(selection.size);
  if (Array.isArray(selection.variation_attributes)) {
    for (const attr of selection.variation_attributes) add(attr?.value);
  }
  if (Array.isArray(selection.add_ons)) selection.add_ons.forEach(add);
  const design = parseSpec(selection.design_spec);
  if (design) specSummary(design).split(" · ").forEach(add);
  return [...parts.values()];
}

export function OrderItems({
  order,
  summaryOnly = false,
  showRequestedTime = true,
}: {
  order: AppOrder;
  summaryOnly?: boolean;
  showRequestedTime?: boolean;
}) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const snapshot = order.snapshot;
  const rows = snapshot?.lines.length
    ? snapshot.lines
    : (order.items ?? []).map((item) => ({
        ...item,
        selection: { size: item.size } as Record<string, unknown>,
        line_minor: undefined,
      }));
  const count = rows.reduce((sum, row) => sum + row.quantity, 0);
  const requested = snapshot?.checkout.requested_at;
  const fees: [string, number][] = [
    [
      snapshot?.checkout.fulfilment === "pickup"
        ? "Branch transfer"
        : "Delivery",
      snapshot?.delivery_minor ?? 0,
    ],
    ["Discount", -(snapshot?.discount_minor ?? 0)],
    ["Tax", snapshot?.prices_include_tax === false ? snapshot.tax_minor : 0],
  ];
  if (summaryOnly && !rows.length) return null;
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.row}>
        <Text style={[styles.bold, { color: colors.ink }]}>Your order</Text>
        {count > 0 && (
          <Text
            style={{
              color: colors.brandStrong,
              fontWeight: "600",
              fontSize: 12,
              paddingHorizontal: 10,
              paddingVertical: 4,
              backgroundColor: colors.brandLight,
              borderRadius: 14,
              overflow: "hidden",
            }}
          >
            {count} {count === 1 ? "item" : "items"}
          </Text>
        )}
      </View>
      {showRequestedTime &&
      typeof requested === "string" &&
      Number.isFinite(Date.parse(requested)) &&
      !snapshot?.fulfilment_window ? (
        <View
          style={{
            flexDirection: "row",
            gap: 8,
            alignItems: "center",
            padding: 10,
            marginBottom: 10,
            borderRadius: 12,
            backgroundColor: colors.surfaceRaised,
          }}
        >
          <Ionicons
            name="calendar-outline"
            size={17}
            color={colors.brandStrong}
          />
          <Text
            style={{ flex: 1, color: colors.ink, fontSize: 13, lineHeight: 18 }}
          >
            Requested{" "}
            {snapshot?.checkout.fulfilment === "pickup" ? "pickup" : "delivery"}{" "}
            ·{" "}
            {new Date(requested).toLocaleString("en-KE", {
              timeZone: "Africa/Nairobi",
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            EAT
          </Text>
        </View>
      ) : null}
      {(expanded ? rows : rows.slice(0, 2)).map((row, index) => {
        const detail = options(row.selection);
        const message = row.selection.message;
        return (
          <View
            key={index}
            style={[styles.item, { borderColor: colors.border }]}
          >
            {row.image ? (
              <LoadingImage
                style={styles.photo}
                source={row.image}
                contentFit="cover"
              />
            ) : (
              <View
                style={[
                  styles.photo,
                  { backgroundColor: colors.surfaceRaised },
                ]}
              >
                <Ionicons
                  name="gift-outline"
                  size={22}
                  color={colors.brandStrong}
                />
              </View>
            )}
            <View style={{ flex: 1, gap: 7 }}>
              <View style={styles.line}>
                <Text
                  style={{
                    color: colors.ink,
                    fontWeight: "700",
                    fontSize: 14,
                    flexGrow: 1,
                    flexBasis: 110,
                  }}
                >
                  {row.quantity} × {plainText(row.name)}
                </Text>
                {!summaryOnly && row.line_minor !== undefined && (
                  <Text style={[styles.amount, { color: colors.ink }]}>
                    {money(row.line_minor / 100)}
                  </Text>
                )}
              </View>
              {detail.length > 0 ? (
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}
                >
                  {detail.map((part) => (
                    <View
                      key={part}
                      style={{
                        maxWidth: "100%",
                        paddingVertical: 4,
                        paddingHorizontal: 8,
                        backgroundColor: colors.surfaceRaised,
                        borderRadius: 8,
                      }}
                    >
                      <Text
                        style={{
                          color: colors.ink,
                          fontSize: 12,
                          fontWeight: "500",
                          lineHeight: 16,
                        }}
                      >
                        {part}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {typeof message === "string" && message.trim() ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    gap: 6,
                    padding: 9,
                    borderRadius: 11,
                    backgroundColor: colors.brandLight,
                  }}
                >
                  <Ionicons
                    name="pencil-outline"
                    size={15}
                    color={colors.brandStrong}
                  />
                  <Text
                    style={{
                      flex: 1,
                      color: colors.brandStrong,
                      fontSize: 13,
                      lineHeight: 18,
                      fontWeight: "600",
                    }}
                  >
                    “{message.trim()}”
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
      {rows.length > 2 && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((previous) => !previous)}
          style={{
            minHeight: 44,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <Text
            style={{
              color: colors.brandStrong,
              fontWeight: "700",
              fontSize: 13,
            }}
          >
            {expanded ? "Show less" : "View all cakes & extras"}
          </Text>
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            color={colors.brandStrong}
            size={16}
          />
        </Pressable>
      )}
      {!summaryOnly && (
        <View
          style={{
            borderTopWidth: StyleSheet.hairlineWidth,
            borderColor: colors.border,
            paddingTop: 10,
            gap: 6,
          }}
        >
          {fees
            .filter(([, amount]) => amount !== 0)
            .map(([label, amount]) => (
              <View key={label} style={styles.line}>
                <Text style={{ color: colors.muted, fontSize: 13 }}>
                  {label}
                </Text>
                <Text style={{ color: colors.ink, fontSize: 13 }}>
                  {amount < 0 ? "−" : ""}
                  {money(Math.abs(amount) / 100)}
                </Text>
              </View>
            ))}
          <View style={styles.line}>
            <Text style={[styles.bold, { color: colors.ink }]}>
              Order total
            </Text>
            <Text style={[styles.bold, { color: colors.ink }]}>
              {money(order.total_minor / 100)}
            </Text>
          </View>
          {order.review_checkout ? (
            <Text style={{ color: colors.muted }}>
              Preview order · No charge
            </Text>
          ) : order.payment_test ? (
            <Text style={{ color: colors.muted }}>Payment simulation</Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingBottom: 13,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
  },
  line: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 3,
  },
  item: {
    flexDirection: "row",
    gap: 11,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: "flex-start",
  },
  photo: {
    width: 58,
    height: 58,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  bold: { fontWeight: "700", fontSize: 15, fontVariant: ["tabular-nums"] },
  amount: { fontWeight: "600", fontSize: 13, fontVariant: ["tabular-nums"] },
});
