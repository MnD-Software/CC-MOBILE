import { discoveryHome } from "../experience/ExperienceScreen";
import { InviteVote, PreviewDistance } from "../experience/ReviewFeatures";
import { Input } from "@/components/ui/Input";
import { PickupBranchPicker } from "./PickupBranchPicker";
import { useCheckoutOptions } from "./checkout-options";
import { guestCost, sizeIds } from "./plan-match";
import { fetchLiveVariations, liveVariationPrice } from "./store-variations";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { View, Pressable, ScrollView, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { cakeFacts, compareWeights, type CakePlan } from "./shopping-tools";
import {
  isNairobiToday,
  requestTimeLabel,
  validRequestTime,
} from "./preparation";
import { RequestedTime } from "./RequestedTime";

export function PlanSheet({
  plan,
  close,
  shortcut,
}: {
  shortcut?: "today" | "guests";
  plan?: CakePlan;
  close: () => void;
}) {
  const { colors } = useTheme();
  const { customer } = useAuth();
  const cache = useQueryClient();
  const [visible, setVisible] = useState(true);
  const [mode, setMode] = useState(plan?.mode ?? "pickup");
  const [todayOnly, setTodayOnly] = useState(shortcut === "today");
  const [time, setTime] = useState(
    todayOnly || plan?.slot ? "" : (plan?.time ?? ""),
  );
  const [slot, setSlot] = useState(todayOnly ? "" : (plan?.slot ?? ""));
  const [guests, setGuests] = useState(plan?.guests ?? 0);
  const [occasion, setOccasion] = useState(plan?.occasion ?? "");
  const [eggless, setEggless] = useState(plan?.eggless ?? false);
  const taste = useQuery({
    queryKey: ["experience", customer?.id],
    queryFn: discoveryHome,
    enabled: !!customer,
    staleTime: 60000,
    retry: false,
  }).data?.preferences;
  const [preference, setPreference] = useState(plan?.preference ?? "");
  const [budget, setBudget] = useState(
    plan?.budgetKes ? String(plan.budgetKes) : "",
  );
  const [branchId, setBranchId] = useState(plan?.branchId ?? "");
  const options = useCheckoutOptions(customer?.id ?? "", []);
  const branches = options.data?.distance_delivery?.pickup_stores ?? [];
  const [error, setError] = useState("");
  function confirm() {
    const windows = cache.getQueryData<Slot[]>([
      "fulfilment-slots",
      customer?.id,
      mode,
    ]);
    const window = windows?.find((s) => s.id === slot);
    const start = slot ? window?.starts_at : time;
    if (todayOnly && start && !isNairobiToday(start)) {
      setError("Choose a time today in Nairobi or switch to another date.");
      return;
    }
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
    if (budget && (!Number(budget) || Number(budget) > 1000000)) {
      setError("Enter a budget between KSh 1 and 1,000,000.");
      return;
    }
    useCakePlan.setState({
      owner: customer?.id,
      plan: {
        mode,
        time: start,
        guests,
        slot,
        occasion: occasion.trim(),
        preference: preference.trim(),
        eggless,
        budgetKes: budget ? Number(budget) : undefined,
        branchId:
          mode === "pickup" && branches.some((b) => b.id === branchId)
            ? branchId
            : undefined,
      },
    });
    void performHaptic("selection");
    setVisible(false);
  }
  const guestOptions = (
    <>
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
    </>
  );
  return (
    <BottomSheet
      visible={visible}
      onClosed={close}
      title={
        todayOnly
          ? "Check today's availability"
          : shortcut === "guests"
            ? "Plan for your guests"
            : "When do you need your cake?"
      }
      onClose={() => setVisible(false)}
      slideFromBottom
    >
      <View style={{ gap: 14 }}>
        {shortcut === "guests" ? guestOptions : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setTodayOnly(!todayOnly);
            setSlot("");
            setTime("");
            setError("");
          }}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Text style={{ color: colors.brandStrong, fontWeight: "700" }}>
            {todayOnly ? "Choose another date" : "Check times for today"}
          </Text>
        </Pressable>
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
            todayOnly={todayOnly}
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
        {shortcut !== "guests" ? guestOptions : null}
        <Input
          label="Occasion"
          placeholder="Birthday, wedding..."
          value={occasion}
          onChangeText={setOccasion}
          maxLength={40}
        />
        {taste?.personalised &&
        (taste.flavours.length || taste.budget_minor) ? (
          <Button
            size="sm"
            variant="outline"
            label="Use my flavours & budget"
            onPress={() => {
              if (taste.flavours.length)
                setPreference(taste.flavours.join(", ").slice(0, 60));
              if (taste.budget_minor)
                setBudget(String(Math.floor(taste.budget_minor / 100)));
            }}
          />
        ) : null}
        <Input
          label="Favourite flavour or theme"
          value={preference}
          onChangeText={setPreference}
          maxLength={60}
          placeholder="Chocolate, flowers..."
        />
        <Input
          label="Budget in KSh"
          keyboardType="number-pad"
          value={budget}
          onChangeText={(v) => setBudget(v.replace(/\D/g, ""))}
          maxLength={7}
          placeholder="Any budget"
        />
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: eggless }}
          accessibilityLabel="Show eggless options only"
          onPress={() => setEggless(!eggless)}
          style={{
            minHeight: 44,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingHorizontal: 12,
            borderRadius: 14,
            backgroundColor: eggless ? colors.brandLight : colors.surfaceRaised,
          }}
        >
          <Ionicons
            name={eggless ? "checkbox" : "square-outline"}
            color={colors.brandStrong}
            size={20}
          />
          <Text style={{ fontSize: 14, fontWeight: "700", flex: 1 }}>
            Show eggless options only
          </Text>
        </Pressable>
        {eggless ? (
          <Text style={{ fontSize: 12, color: colors.muted }}>
            Choose Eggless when selecting your cake. Ask the bakery about
            allergies and cross-contact.
          </Text>
        ) : null}
        {mode === "delivery" ? <PreviewDistance /> : null}
        {mode === "pickup" && branches.length > 0 ? (
          <PickupBranchPicker
            branches={branches}
            selected={branchId}
            onSelect={setBranchId}
          />
        ) : null}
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
  const sizes = compareWeights(pair);
  const [weight, setWeight] = useState<number | null>(
    () =>
      sizes.find((s) => s.columns.every((v) => /^\d+$/.test(v)))?.kg ??
      sizes[0]?.kg ??
      null,
  );
  const selected = sizes.find((row) => row.kg === weight);
  const ids = selected ? pair.flatMap((p) => sizeIds(p, selected.kg)) : [];
  const live = useQuery({
    queryKey: ["comparison-prices", ids],
    queryFn: ({ signal }) => fetchLiveVariations(ids, signal),
    enabled: ids.length > 0,
    staleTime: 30000,
    retry: false,
  });
  const prices = new Map<number, number>();
  for (const v of live.data ?? []) {
    const price = liveVariationPrice(v);
    if (
      price &&
      v.is_in_stock &&
      v.is_purchasable &&
      pair.some(
        (p) => p.id === v.parent && p.variations.some((x) => x.id === v.id),
      )
    )
      prices.set(v.id, price);
  }
  const [after, setAfter] = useState<null | (() => void)>(null);
  const { width } = useWindowDimensions();
  const small = width < 365;
  const showFlavour = facts.some(
    (f, i) => f.flavour.toLowerCase() !== plainText(pair[i].name).toLowerCase(),
  );
  const sharedPrep = facts.every((f) => f.prep === facts[0]?.prep);
  const prep = facts.map((f) =>
    f.prep === "Check time" ? "At checkout" : f.prep,
  );
  function open(product: StoreProduct) {
    setAfter(() => () => {
      close();
      router.push({
        pathname: "/product/[id]",
        params: { id: String(product.id), slug: product.slug },
      });
    });
  }
  const rows: {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    values: string[];
  }[] = [
    {
      label: "Servings",
      icon: "people-outline",
      values: selected?.columns ?? facts.map((f) => f.serves),
    },
    {
      label: "Sizes",
      icon: "scale-outline",
      values: facts.map((f) => f.sizes),
    },
  ];
  if (showFlavour)
    rows.push({
      label: "Flavour",
      icon: "ice-cream-outline",
      values: facts.map((f) => f.flavour),
    });
  if (selected) {
    const costs = pair.map((p) => guestCost(p, selected.kg, prices));
    if (costs.some(Boolean))
      rows.splice(1, 0, {
        label: "Per guest from (" + selected.label + ")",
        icon: "wallet-outline",
        values: costs.map((x) => (x ? money(x) : "Check options")),
      });
  }
  if (!sharedPrep)
    rows.push({ label: "Prep", icon: "time-outline", values: prep });
  function comparisonValue(
    k: number,
    label: string,
    v: string,
    featured: boolean,
  ) {
    return (
      <View key={pair[k].id} style={{ flex: 1, alignItems: "center" }}>
        <Text
          accessibilityLiveRegion={featured ? "polite" : "none"}
          accessibilityLabel={plainText(pair[k].name) + ", " + label + ", " + v}
          style={{
            fontSize: featured && /^\d/.test(v) ? 19 : 13,
            textAlign: "center",
            fontWeight: featured ? "800" : "600",
            fontVariant: ["tabular-nums"],
            color:
              v === "Not listed" || v === "Ask bakery"
                ? colors.muted
                : featured
                  ? colors.brandStrong
                  : colors.ink,
          }}
        >
          {v}
        </Text>
      </View>
    );
  }
  return (
    <BottomSheet
      visible={!after}
      title="Compare cakes"
      onClose={() => setAfter(() => close)}
      onClosed={() => after?.()}
      slideFromBottom
    >
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          {pair.map((p) => {
            const price = productPrice(p);
            return (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={
                  "View " +
                  plainText(p.name) +
                  (price === null
                    ? ""
                    : ", " +
                      (p.type === "variable" ? "from " : "") +
                      money(price))
                }
                onPress={() => open(p)}
                style={({ pressed }) => ({
                  flex: 1,
                  minWidth: 0,
                  opacity: pressed ? 0.8 : 1,
                  gap: 7,
                })}
              >
                <View
                  style={{
                    width: "100%",
                    aspectRatio: 1.34,
                    borderRadius: 18,
                    overflow: "hidden",
                    backgroundColor: colors.surfaceRaised,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {p.images[0] ? (
                    <LoadingImage
                      source={{ uri: p.images[0].src }}
                      contentFit="cover"
                      style={{ width: "100%", height: "100%" }}
                    />
                  ) : (
                    <Ionicons
                      name="image-outline"
                      size={28}
                      color={colors.muted}
                    />
                  )}
                  <View
                    style={{
                      position: "absolute",
                      bottom: 8,
                      right: 8,
                      height: 29,
                      width: 29,
                      borderRadius: 15,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: colors.surface,
                    }}
                  >
                    <Ionicons
                      name="arrow-forward"
                      size={17}
                      color={colors.brandStrong}
                    />
                  </View>
                </View>
                <Text
                  style={{
                    color: colors.ink,
                    fontSize: small ? 14 : 15,
                    fontWeight: "700",
                    lineHeight: 19,
                    flexGrow: 1,
                  }}
                >
                  {plainText(p.name)}
                </Text>
                <Text
                  style={{
                    color: colors.brandStrong,
                    fontSize: small ? 13 : 14,
                    fontWeight: "700",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {price === null
                    ? "See options"
                    : (p.type === "variable" ? "From " : "") + money(price)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {sizes.length > 1 ? (
          <View style={{ gap: 6 }}>
            <Text
              style={{ fontWeight: "600", color: colors.ink, fontSize: 13 }}
            >
              Compare by weight
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6 }}
              keyboardShouldPersistTaps="handled"
            >
              {[{ kg: null, label: "All sizes" }, ...sizes].map((option) => {
                const active = weight === option.kg;
                return (
                  <Pressable
                    key={option.label}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    accessibilityLabel={option.label}
                    onPress={() => {
                      setWeight(option.kg);
                      void performHaptic("selection");
                    }}
                    style={{ minHeight: 44, justifyContent: "center" }}
                  >
                    <View
                      style={{
                        minWidth: 54,
                        alignItems: "center",
                        borderWidth: 1,
                        borderColor: active ? colors.action : colors.border,
                        borderRadius: 20,
                        paddingVertical: 8,
                        paddingHorizontal: 12,
                        backgroundColor: active
                          ? colors.action
                          : colors.surface,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: active ? colors.onAction : colors.ink,
                        }}
                      >
                        {option.label}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}
        <View
          style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 18,
            overflow: "hidden",
          }}
        >
          {rows.map(({ label, values, icon }, i) => (
            <View
              key={label}
              style={{
                backgroundColor: i ? colors.surface : colors.brandLight,
                borderTopWidth: i ? 1 : 0,
                borderColor: colors.border,
                alignItems: "center",
                flexDirection: "row",
                paddingVertical: 12,
                paddingHorizontal: 6,
                gap: 4,
              }}
            >
              {comparisonValue(0, label, values[0], i === 0)}
              <View
                key="label"
                style={{ alignItems: "center", gap: 4, width: small ? 66 : 82 }}
              >
                <Ionicons
                  name={icon}
                  size={16}
                  color={i ? colors.muted : colors.brandStrong}
                />
                <Text
                  style={{
                    textAlign: "center",
                    fontSize: 11,
                    fontWeight: "600",
                    color: colors.muted,
                  }}
                >
                  {label}
                </Text>
              </View>
              {comparisonValue(1, label, values[1], i === 0)}
            </View>
          ))}
        </View>
        {sharedPrep ? (
          <View
            style={{
              flexDirection: "row",
              gap: 7,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="time-outline" size={16} color={colors.muted} />
            <Text style={{ fontSize: 12, color: colors.muted, flexShrink: 1 }}>
              {facts[0]?.prep === "Check time"
                ? "Confirm pickup or delivery time at checkout."
                : "Allow at least 24 hours for either cake."}
            </Text>
          </View>
        ) : null}
        <InviteVote
          key={pair.map((p) => p.id).join("-")}
          ids={pair.map((p) => p.id)}
        />
        <Button
          label="Done comparing"
          variant="outline"
          onPress={() => setAfter(() => clear)}
        />
      </View>
    </BottomSheet>
  );
}
