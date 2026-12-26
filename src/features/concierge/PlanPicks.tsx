import { usePlanPrices } from "../commerce/usePlanPrices";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { useCakePlan } from "../commerce/cake-plan";
import { PlanSheet } from "../commerce/ShopTools";
import { money, plainText, productPrice } from "../commerce/contracts";
import { rankedMatches, planPrice } from "../commerce/plan-match";
import { shopApi } from "../commerce/api";
import { requestTimeLabel, validRequestTime } from "../commerce/preparation";
import { cakeFacts } from "../commerce/shopping-tools";

export function PlanPicks() {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const plan = useCakePlan((s) =>
    s.owner === customer?.id ? s.plan : undefined,
  );
  const [editing, setEditing] = useState(false);
  const active = !!plan && validRequestTime(plan.time, false);
  const matches = useQuery({
    queryKey: ["concierge-cakes", plan?.budgetKes],
    queryFn: async ({ signal }) => {
      const load = (page: number) =>
        shopApi.browseProducts(
          {
            page,
            perPage: 100,
            sort: "popular",
            maximumKes: plan?.budgetKes,
            excludeAccessories: true,
            excludeCookies: true,
            excludeCupcakes: true,
          },
          signal,
        );
      const first = await load(1);
      const rows = [...first.data];
      let next = first.nextPage;
      while (next && !signal.aborted && !first.offline) {
        const page = await load(next);
        rows.push(...page.data);
        if (page.offline || page.nextPage === next) break;
        next = page.nextPage;
      }
      return [...new Map(rows.map((p) => [p.id, p])).values()];
    },
    enabled: active,
    staleTime: 120000,
    retry: false,
  });
  const pricing = usePlanPrices(active ? plan : undefined);
  const picks = useMemo(
    () =>
      active && plan && !pricing.pending && !pricing.error
        ? rankedMatches(matches.data ?? [], plan, Date.now(), pricing.prices)
            .filter((p) => !!p.images[0]?.src && productPrice(p) != null)
            .slice(0, 3)
        : [],
    [
      plan,
      matches.data,
      active,
      pricing.prices,
      pricing.pending,
      pricing.error,
    ],
  );
  return (
    <View
      style={{
        padding: 14,
        borderRadius: 20,
        gap: 10,
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
      }}
    >
      <Text style={{ fontSize: 18, color: colors.ink, fontWeight: "800" }}>
        Find my celebration cake
      </Text>
      <Text style={{ fontSize: 13, color: colors.muted }}>
        {active && plan
          ? [
              plan.occasion,
              requestTimeLabel(new Date(plan.time)),
              plan.guests ? plan.guests + " guests" : "",
              plan.budgetKes ? money(plan.budgetKes) : "",
            ]
              .filter(Boolean)
              .join(" · ")
          : "Choose a date, guest count and budget for up to three suggestions."}
      </Text>
      {active && (matches.isPending || pricing.pending) ? (
        <Text accessibilityLiveRegion="polite">Finding cakes…</Text>
      ) : null}
      {active && (matches.isError || pricing.error) ? (
        <Button
          variant="outline"
          size="sm"
          label="Try again"
          onPress={() => {
            void matches.refetch();
            if (pricing.error) void pricing.retry();
          }}
        />
      ) : null}
      {active &&
      matches.isSuccess &&
      !pricing.error &&
      !pricing.pending &&
      !picks.length ? (
        <Text>Try a later date, different budget or guest count.</Text>
      ) : null}
      {picks.map((p) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: "/product/[id]",
              params: { id: String(p.id), slug: p.slug },
            })
          }
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            minHeight: 64,
          }}
        >
          <LoadingImage
            source={{ uri: p.images[0].src }}
            style={{ width: 64, height: 64, borderRadius: 14 }}
            contentFit="cover"
          />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>
              {plainText(p.name)}
            </Text>
            <Text style={{ color: colors.brandStrong, fontSize: 13 }}>
              From{" "}
              {money(
                plan ? planPrice(p, plan, pricing.prices)! : productPrice(p)!,
              )}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {cakeFacts(p).serves === "Ask bakery"
                ? "Check servings"
                : cakeFacts(p).serves + " servings"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      ))}
      {picks.length ? (
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          Starting prices shown. Confirm the size, final price and collection
          time at checkout.
        </Text>
      ) : null}
      <Button
        label={active ? "Edit my plan" : "Plan a celebration"}
        size="sm"
        variant={active ? "outline" : "primary"}
        onPress={() => setEditing(true)}
      />
      {editing ? (
        <PlanSheet plan={plan} close={() => setEditing(false)} />
      ) : null}
    </View>
  );
}
