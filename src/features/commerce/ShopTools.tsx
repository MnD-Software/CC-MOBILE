import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { View, Pressable, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { Text } from "@/components/ui/Typography";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { useTheme } from "@/theme/ThemeProvider";
import { performHaptic } from "@/design/haptics";
import { FulfilmentSlots, type Slot } from "../experience/FulfilmentSlots";
import { type StoreProduct, money, plainText, productPrice } from "./contracts";
import { useCakePlan } from "./cake-plan";
import { cakeSizes } from "../celebrations/planning";
import { cakeFacts, type CakePlan } from "./shopping-tools";
import { requestTimeLabel, validRequestTime } from "./preparation";
import { RequestedTime } from "./RequestedTime";

export function PlanSheet({
  plan,
  close,
}: {
  plan?: CakePlan;
  close: () => void;
}) {
  const { colors } = useTheme();
  const { customer } = useAuth();
  const cache = useQueryClient();
  const [visible, setVisible] = useState(true);
  const [mode, setMode] = useState(plan?.mode ?? "pickup");
  const [time, setTime] = useState(plan?.slot ? "" : (plan?.time ?? ""));
  const [slot, setSlot] = useState(plan?.slot ?? "");
  const [guests, setGuests] = useState(plan?.guests ?? 0);
  const [error, setError] = useState("");
  function confirm() {
    const windows = cache.getQueryData<Slot[]>([
      "fulfilment-slots",
      customer?.id,
      mode,
    ]);
    const window = windows?.find((s) => s.id === slot);
    const start = slot ? window?.starts_at : time;
    if (
      !start ||
      !validRequestTime(start, false) ||
      (customer && (!windows || (windows.length && !window))) ||
      (window &&
        (!window.enabled ||
          window.full ||
          window.booking_closed ||
          Date.parse(window.cutoff_at) <= Date.now()))
    ) {
      setError("Choose an available future time before applying.");
      return;
    }
    useCakePlan.setState({
      owner: customer?.id,
      plan: { mode, time: start, guests, slot },
    });
    void performHaptic("selection");
    setVisible(false);
  }
  return (
    <BottomSheet
      visible={visible}
      onClosed={close}
      title="When do you need your cake?"
      onClose={() => setVisible(false)}
      slideFromBottom
    >
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {(["pickup", "delivery"] as const).map((m) => (
            <View key={m} style={{ flex: 1 }}>
              <Button
                size="sm"
                label={m === "pickup" ? "Pickup" : "Delivery"}
                variant={mode === m ? "primary" : "outline"}
                onPress={() => {
                  if (m !== mode) {
                    setSlot("");
                    setTime("");
                    setError("");
                    setMode(m);
                  }
                }}
              />
            </View>
          ))}
        </View>
        {customer ? (
          <FulfilmentSlots
            key={mode}
            fulfilment={mode}
            value={slot}
            onChange={(value) => {
              setError("");
              setSlot(value);
            }}
            requestedAt={time}
            onRequest={(value) => {
              setError("");
              setTime(value);
            }}
          />
        ) : (
          <RequestedTime
            label="Requested time"
            value={time}
            onChange={(value) => {
              setError("");
              setTime(value);
            }}
            custom={false}
          />
        )}
        <Text style={{ color: colors.ink, fontWeight: "700" }}>
          How many guests?
        </Text>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          {[0, 5, 10, 15, 20, 25, 30, 40, 50].map((n) => (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: n === guests }}
              onPress={() => setGuests(n)}
              key={n}
              style={{
                minWidth: 44,
                minHeight: 44,
                borderRadius: 22,
                paddingHorizontal: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor:
                  n === guests ? colors.brandStrong : colors.surfaceRaised,
              }}
            >
              <Text
                style={{
                  fontWeight: "700",
                  color: n === guests ? "white" : colors.ink,
                }}
              >
                {n || "Any"}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>
          Custom cakes need 24 hours.{" "}
          {guests
            ? "Only cakes with a published size for this many servings are shown. "
            : ""}
          Confirm{" "}
          {mode === "delivery" ? "the address, delivery fee" : "the branch"} and
          availability at checkout.
        </Text>
        {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
        <Button label="Show matching cakes" onPress={confirm} />
        {plan ? (
          <Button
            label="Clear plan"
            variant="ghost"
            onPress={() => {
              useCakePlan.setState({ plan: undefined });
              setVisible(false);
            }}
          />
        ) : null}
      </View>
    </BottomSheet>
  );
}

export function ShopTools({
  plan,
  comparing,
  count,
  open,
  compare,
}: {
  plan?: CakePlan;
  comparing: boolean;
  count: number;
  open: () => void;
  compare: () => void;
}) {
  const { colors } = useTheme();
  const narrow = useWindowDimensions().width < 370;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 10,
      }}
    >
      {(
        [
          [
            "calendar-outline",
            plan ? requestTimeLabel(new Date(plan.time)) : "Need it by?",
            open,
            !!plan,
          ],
          [
            "git-compare-outline",
            comparing
              ? count === 2
                ? "View comparison"
                : "Cancel · " + count + "/2"
              : "Compare",
            compare,
            comparing,
          ],
        ] as const
      ).map(([icon, title, press, active]) => (
        <Pressable
          key={icon}
          accessibilityRole="button"
          accessibilityLabel={title}
          onPress={press}
          style={{ minHeight: 44, justifyContent: "center", flex: 1 }}
        >
          <View
            style={{
              borderRadius: 22,
              backgroundColor: active ? colors.brandLight : colors.surface,
              borderWidth: 1,
              borderColor: active ? colors.brandStrong : colors.border,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              justifyContent: "center",
              paddingHorizontal: 5,
              minHeight: 34,
            }}
          >
            {(!plan || icon !== "calendar-outline") && (
              <Ionicons name={icon} size={15} color={colors.brandStrong} />
            )}
            <Text
              numberOfLines={2}
              style={{
                flexShrink: 1,
                textAlign: "center",
                fontWeight: "700",
                color: active ? colors.brandStrong : colors.ink,
                fontSize: narrow ? 11 : 12,
              }}
            >
              {title}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function CompareSheet({
  pair,
  close,
  clear,
}: {
  pair: StoreProduct[];
  close: () => void;
  clear: () => void;
}) {
  const { colors } = useTheme();
  const facts = pair.map(cakeFacts);
  const options = pair.map(cakeSizes);
  const [expanded, setExpanded] = useState(false);
  const distinctFlavour = facts.some(
    (f, i) => f.flavour.toLowerCase() !== plainText(pair[i].name).toLowerCase(),
  );
  const [after, setAfter] = useState<null | (() => void)>(null);
  return (
    <BottomSheet
      visible={!after}
      title="Compare cakes"
      onClose={() => setAfter(() => close)}
      onClosed={() => after?.()}
      slideFromBottom
    >
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {pair.map((p) => {
            const price = productPrice(p);
            return (
              <Pressable
                accessibilityRole="button"
                key={p.id}
                accessibilityLabel={`View ${plainText(p.name)}`}
                style={({ pressed }) => ({
                  flex: 1,
                  minWidth: 0,
                  gap: 7,
                  paddingBottom: 10,
                  overflow: "hidden",
                  borderRadius: 17,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: pressed ? colors.brandLight : colors.surface,
                })}
                onPress={() => {
                  setAfter(() => () => {
                    close();
                    router.push({
                      pathname: "/product/[id]",
                      params: { id: String(p.id), slug: p.slug },
                    });
                  });
                }}
              >
                {p.images[0] ? (
                  <LoadingImage
                    source={{ uri: p.images[0].src }}
                    contentFit="cover"
                    style={{
                      width: "100%",
                      aspectRatio: 1.55,
                    }}
                  />
                ) : (
                  <View
                    style={{
                      aspectRatio: 1.55,
                      width: "100%",
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: colors.brandLight,
                    }}
                  >
                    <Ionicons
                      name="image-outline"
                      size={26}
                      color={colors.brandStrong}
                    />
                  </View>
                )}
                <Text
                  style={{
                    flexGrow: 1,
                    paddingHorizontal: 10,
                    fontSize: 14,
                    lineHeight: 19,
                    fontWeight: "700",
                    color: colors.ink,
                  }}
                >
                  {plainText(p.name)}
                </Text>
                <Text
                  style={{
                    paddingHorizontal: 10,
                    fontSize: 14,
                    fontVariant: ["tabular-nums"],
                    fontWeight: "800",
                    color: colors.brandStrong,
                  }}
                >
                  {price === null
                    ? "See options"
                    : (p.type === "variable" ? "From " : "") + money(price)}
                </Text>
                <View
                  style={{
                    marginHorizontal: 8,
                    minHeight: 30,
                    borderRadius: 15,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 5,
                    backgroundColor: colors.brandLight,
                  }}
                >
                  <Text
                    style={{
                      color: colors.brandStrong,
                      fontWeight: "700",
                      fontSize: 12,
                    }}
                  >
                    View cake
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    color={colors.brandStrong}
                    size={14}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>
        <View
          style={{
            borderRadius: 18,
            borderWidth: 1,
            borderColor: colors.border,
            overflow: "hidden",
            backgroundColor: colors.surface,
          }}
        >
          {(
            [
              ["flavour", "Flavour", "ice-cream-outline"],
              ["sizes", "Size", "scale-outline"],
              ["serves", "Servings", "people-outline"],
              ["prep", "Preparation", "time-outline"],
            ] as const
          )
            .filter(([key]) => key !== "flavour" || distinctFlavour)
            .map(([key, label, icon]) => (
              <View key={key}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingVertical: 6,
                    justifyContent: "center",
                    backgroundColor: colors.surfaceRaised,
                  }}
                >
                  <Ionicons name={icon} size={15} color={colors.brandStrong} />
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: colors.muted,
                    }}
                  >
                    {label}
                  </Text>
                </View>
                <View style={{ flexDirection: "row" }}>
                  {facts.map((f, i) => (
                    <View
                      key={pair[i].id}
                      style={{
                        flex: 1,
                        padding: 10,
                        justifyContent: "center",
                        borderLeftWidth: i ? 1 : 0,
                        borderColor: colors.border,
                      }}
                    >
                      <Text
                        accessibilityLabel={`${plainText(pair[i].name)}, ${label}, ${f[key]}`}
                        style={{
                          textAlign: "center",
                          fontSize: 13,
                          lineHeight: 18,
                          fontWeight: "600",
                          color:
                            f[key] === "Ask bakery" ? colors.muted : colors.ink,
                        }}
                      >
                        {key === "prep" && f[key] === "Check time"
                          ? "Confirm at checkout"
                          : f[key]}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}
        </View>
        {options.some((rows) => rows.length > 1) && (
          <View
            style={{
              borderRadius: 16,
              backgroundColor: colors.surfaceRaised,
              paddingHorizontal: 12,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => setExpanded((v) => !v)}
              style={{
                minHeight: 44,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Ionicons
                name="layers-outline"
                size={17}
                color={colors.brandStrong}
              />
              <Text
                style={{
                  color: colors.brandStrong,
                  fontSize: 13,
                  fontWeight: "700",
                  flex: 1,
                }}
              >
                {expanded ? "Hide sizes" : "See each size & servings"}
              </Text>
              <Ionicons
                name={expanded ? "chevron-up" : "chevron-down"}
                size={16}
                color={colors.brandStrong}
              />
            </Pressable>
            {expanded && (
              <View
                style={{ flexDirection: "row", gap: 14, paddingBottom: 10 }}
              >
                {options.map((rows, i) => (
                  <View key={pair[i].id} style={{ flex: 1, gap: 5 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.ink,
                        fontWeight: "700",
                      }}
                    >
                      {plainText(pair[i].name)}
                    </Text>
                    {rows.length ? (
                      rows.map((r, j) => (
                        <View
                          key={j}
                          style={{
                            flexDirection: "row",
                            flexWrap: "wrap",
                            justifyContent: "space-between",
                            borderTopWidth: 1,
                            borderColor: colors.border,
                            paddingTop: 5,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              color: colors.ink,
                              fontWeight: "600",
                            }}
                          >
                            {r.size}
                          </Text>
                          {r.serves && (
                            <Text style={{ fontSize: 12, color: colors.muted }}>
                              Serves {r.serves}
                            </Text>
                          )}
                        </View>
                      ))
                    ) : (
                      <Text style={{ color: colors.muted }}>Ask bakery</Text>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
        <Button
          variant="outline"
          label="Done comparing"
          onPress={() => setAfter(() => clear)}
        />
      </View>
    </BottomSheet>
  );
}
