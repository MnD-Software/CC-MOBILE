import { reviewOrder } from "../commerce/ReorderReview";
import { PinkSimbaPortrait } from "@/features/account/PinkSimba";
import { CompactTabs, TabSwipeArea } from "@/components/ui/CompactTabs";
import { CakeArtwork } from "@/components/ui/ReferenceArtwork";
import { mediaSource } from "@/features/editorial/content";
import { BakeryArt } from "@/components/ui/BakeryArt";
import { useState, useEffect } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SquashSwitch as Switch } from "@/components/ui/InteractionMotion";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { Text } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { BottomSheet } from "@/components/ui/BottomSheet";
import {
  Screen,
  Feedback,
  Notice,
  ProductTile,
} from "@/components/ui/Commerce";
import {
  isAppProductVisible,
  storeProductSchema,
  bagLineSchema,
  type BagLine,
} from "@/features/commerce/contracts";
import { useBag } from "@/features/commerce/store";
import { CelebrationDashboard } from "@/features/celebrations/CelebrationDashboard";
import { PlannedOrders } from "@/features/celebrations/OrderPlans";
import { MomentHero } from "@/components/storefront/MomentHero";
import { JourneyConsentControl } from "./JourneyMeasurement";
import { trackCommerceEvent } from "@/observability/commerce-events";

export async function repeatOrder(
  reference: string,
  productId?: number,
): Promise<BagLine[]> {
  trackCommerceEvent("reorder_started");
  const owner = useBag.getState().owner;
  const result = await api.post<{ lines: unknown[]; review?: unknown }>(
    `/v1/experience/orders/${encodeURIComponent(reference)}/reorder${productId === undefined ? "" : `?product_id=${productId}`}`,
    {},
    { auth: true },
  );
  const lines = bagLineSchema.array().min(1).parse(result.lines);
  const accepted = await reviewOrder(owner, lines, result.review);
  if (accepted.length) trackCommerceEvent("reorder_completed");
  return accepted;
}

/** A compact Home doorway; the larger collections stay on their own screen. */
export function ExperienceShortcut() {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push("/for-you")}
      style={{
        marginHorizontal: 16,
        marginBottom: 14,
        padding: 16,
        borderRadius: 22,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        backgroundColor: colors.brandLight,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <Ionicons name="sparkles" size={25} color={colors.brandStrong} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 16 }}>
          Your kind of celebration
        </Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          Order your usual. Plan their day. Find your flavour.
        </Text>
      </View>
      <Ionicons name="arrow-forward" size={20} color={colors.brandStrong} />
    </Pressable>
  );
}

type Prefs = {
  flavours: string[];
  budget_minor: number | null;
  personalised: boolean;
};
export type Home = {
  insights?: {
    orders: number;
    distinct: number;
    favourite: string | null;
    frequency: number;
  } | null;
  personal_match?: boolean;
  preferences: Prefs;
  usual: {
    reference: string;
    title: string;
    created_at: string;
    image?: string | null;
    alternate_images?: string[];
  }[];
  products: unknown[];
  reason: string;
};
function UsualPhoto({ order }: { order: Home["usual"][number] }) {
  const [index, setIndex] = useState(0);
  const photos = [order.image, ...(order.alternate_images ?? [])].filter(
    Boolean,
  );
  const source = photos[index];
  if (!source) return <BakeryArt kind="orders" size={52} />;
  return (
    <CakeArtwork
      fillFrame
      source={mediaSource(source)}
      recyclingKey={order.reference + source}
      onError={
        index + 1 < photos.length ? () => setIndex(index + 1) : undefined
      }
    />
  );
}
export function ExperienceScreen() {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const cache = useQueryClient();
  const tabs = [
    { id: "discover", label: "For you" },
    { id: "usual", label: "My usual" },
    { id: "plan", label: "Plan" },
    { id: "care", label: "Care" },
  ];
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState(params.tab === "usual" ? "usual" : "discover"),
    [editing, setEditing] = useState(false),
    [flavours, setFlavours] = useState<string[]>([]),
    [budget, setBudget] = useState(""),
    [personalised, setPersonalised] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["experience", customer?.id],
    queryFn: discoveryHome,
    enabled: !!customer,
  });
  useEffect(() => {
    if (params.tab === "usual") setTab("usual");
  }, [params.tab]);
  const care = useQuery({
    queryKey: ["experience-care", customer?.id],
    queryFn: () =>
      api.get<
        {
          id: string;
          reference: string;
          state: string;
          reply: string;
          due_at: string;
        }[]
      >("/v1/experience/care", { auth: true }),
    enabled: !!customer && tab === "care",
    refetchInterval: tab === "care" ? 30000 : false,
  });
  const panel = {
    padding: 14,
    borderRadius: 20,
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 0.6,
    borderColor: colors.border,
    shadowColor: "#221425",
    shadowOpacity: 0.07,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  } as const;
  async function again(reference: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const lines = await repeatOrder(reference);
      if (!lines.length) return;
      if (!useBag.getState().addBundle(lines))
        throw Error("Your bag is full. Review it before adding this order.");
      router.push("/cart");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen
      title="Your kind of celebration"
      back
      fixedContent={
        <View
          style={{
            paddingHorizontal: 16,
            paddingVertical: 6,
            backgroundColor: colors.background,
          }}
        >
          <CompactTabs
            label="Celebrations"
            slide
            vivid
            value={tab}
            onChange={setTab}
            items={tabs}
          />
        </View>
      }
    >
      {error ? <Notice error message={error} /> : null}
      <TabSwipeArea
        index={tabs.findIndex((t) => t.id === tab)}
        count={tabs.length}
        onChange={(i) => setTab(tabs[i].id)}
        enabled={!editing && !busy}
      >
        {tab === "discover" ? (
          <>
            <View style={panel}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 13 }}
              >
                <PinkSimbaPortrait size={72} variant="party" />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text
                    accessibilityRole="header"
                    style={{
                      color: colors.ink,
                      fontSize: 19,
                      fontWeight: "800",
                    }}
                  >
                    Simba’s picks for you
                  </Text>
                  <Text
                    style={{
                      color: colors.muted,
                      fontSize: 13,
                      lineHeight: 18,
                    }}
                  >
                    {query.data?.reason ||
                      "Choose a flavour and budget to find your next cake."}
                  </Text>
                </View>
              </View>
              <Button
                size="sm"
                variant="outline"
                label="My flavours & budget"
                onPress={() => {
                  const p = query.data?.preferences;
                  setFlavours(p?.flavours || []);
                  setBudget(
                    p?.budget_minor ? String(p.budget_minor / 100) : "",
                  );
                  setPersonalised(p?.personalised ?? true);
                  setEditing(true);
                }}
              />
            </View>
            {query.isPending ? (
              <Feedback loading />
            ) : query.isError ? (
              <Feedback
                error={query.error}
                onRetry={() => void query.refetch()}
              />
            ) : (
              <View style={{ gap: 12 }}>
                {query.data?.products.length ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 12, paddingBottom: 8 }}
                  >
                    {query.data.products
                      .map((p) => storeProductSchema.safeParse(p))
                      .filter((p) => p.success)
                      .map((p) =>
                        p.success ? (
                          <ProductTile
                            key={p.data.id}
                            product={p.data}
                            width={164}
                            compact
                          />
                        ) : null,
                      )}
                  </ScrollView>
                ) : (
                  <Notice message="No cakes match these preferences right now. Try another flavour or budget." />
                )}
              </View>
            )}
          </>
        ) : null}
        {tab === "usual" ? (
          <>
            {query.data?.insights && query.data.insights.orders > 0 ? (
              <View
                style={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderWidth: 1,
                  borderRadius: 18,
                  padding: 14,
                  gap: 8,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: colors.muted,
                  }}
                >
                  Your last {query.data.insights.orders}{" "}
                  {query.data.insights.orders === 1 ? "order" : "orders"}
                </Text>
                <Text
                  style={{ color: colors.ink, fontSize: 17, fontWeight: "800" }}
                >
                  {query.data.insights.favourite
                    ? query.data.insights.favourite + " is a favourite"
                    : query.data.insights.distinct +
                      (query.data.insights.distinct === 1
                        ? " product tried"
                        : " products tried")}
                </Text>
                {query.data.insights.favourite ? (
                  <Text
                    style={{
                      color: colors.brandStrong,
                      fontWeight: "600",
                      fontSize: 13,
                    }}
                  >
                    Chosen in {query.data.insights.frequency} orders
                  </Text>
                ) : null}
              </View>
            ) : null}
            <PlannedOrders again={again} busy={busy} />
            {query.isPending ? (
              <Feedback loading />
            ) : query.isError ? (
              <Feedback
                error={query.error}
                onRetry={() => void query.refetch()}
              />
            ) : query.data?.usual.length ? (
              query.data.usual.map((o) => (
                <View
                  key={o.reference}
                  style={[panel, { gap: 10, padding: 12, borderRadius: 19 }]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <View
                      style={{
                        width: 68,
                        height: 68,
                        borderRadius: 14,
                        overflow: "hidden",
                        backgroundColor: colors.surfaceRaised,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <UsualPhoto key={o.image} order={o} />
                    </View>
                    <View style={{ flex: 1, gap: 5 }}>
                      <Text
                        style={{
                          color: colors.ink,
                          fontSize: 15,
                          fontWeight: "700",
                        }}
                      >
                        {o.title}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {new Date(o.created_at).toLocaleString("en-KE", {
                          timeZone: "Africa/Nairobi",
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </Text>
                    </View>
                  </View>
                  <Button
                    size="sm"
                    disabled={busy}
                    label="Add my usual to bag"
                    onPress={() => void again(o.reference)}
                  />
                </View>
              ))
            ) : (
              <Feedback
                art="orders"
                empty="Your first completed purchase will appear here for easy reordering."
              />
            )}
          </>
        ) : null}
        {tab === "plan" ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Build a happy moment"
              onPress={() => router.push("/celebration-builder")}
            >
              <MomentHero
                name={customer?.first_name}
                step={0}
                title="Build a happy moment"
              />
            </Pressable>
            <CelebrationDashboard />
          </>
        ) : null}
        {tab === "care" ? (
          <>
            {care.isPending ? (
              <Feedback loading />
            ) : care.isError ? (
              <Feedback
                error={care.error}
                onRetry={() => void care.refetch()}
              />
            ) : care.data?.length ? (
              care.data.map((c) => (
                <View key={c.id} style={panel}>
                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: "800",
                      color:
                        c.state === "resolved" ? colors.success : colors.ink,
                    }}
                  >
                    {c.state === "resolved"
                      ? "Taken care of"
                      : c.state === "contacted"
                        ? "We're in touch"
                        : "We're following up"}
                  </Text>
                  <Text style={{ color: colors.ink, lineHeight: 21 }}>
                    {c.reply ||
                      "Our team is reviewing your delivery feedback. Your update will appear here."}
                  </Text>
                  {c.state !== "resolved" ? (
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      Response target: {new Date(c.due_at).toLocaleString()}
                    </Text>
                  ) : null}
                </View>
              ))
            ) : (
              <View
                style={{ alignItems: "center", gap: 10, paddingVertical: 12 }}
              >
                <PinkSimbaPortrait size={68} variant="care" />
                <Notice message="No delivery follow-ups. Your feedback after each order helps us care for your next celebration." />
              </View>
            )}
          </>
        ) : null}
      </TabSwipeArea>
      <BottomSheet
        visible={editing}
        title="Your flavour profile"
        onClose={() => setEditing(false)}
      >
        <View style={{ gap: 18 }}>
          <Text style={{ color: colors.muted }}>
            Choose up to six favourites. You can change these any time.
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {[
              "chocolate",
              "vanilla",
              "caramel",
              "strawberry",
              "red velvet",
              "black forest",
              "lemon",
              "blueberry",
            ].map((f) => (
              <Pressable
                key={f}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: flavours.includes(f) }}
                onPress={() =>
                  setFlavours((old) =>
                    old.includes(f)
                      ? old.filter((x) => x !== f)
                      : old.length < 6
                        ? [...old, f]
                        : old,
                  )
                }
                style={{
                  padding: 14,
                  borderRadius: 18,
                  backgroundColor: flavours.includes(f)
                    ? colors.brandLight
                    : colors.surfaceRaised,
                  borderWidth: 1,
                  borderColor: flavours.includes(f)
                    ? colors.brandStrong
                    : colors.border,
                }}
              >
                <Text style={{ color: colors.ink }}>{f}</Text>
              </Pressable>
            ))}
          </View>
          <Input
            label="Cake budget in KES (optional)"
            keyboardType="numeric"
            value={budget}
            onChangeText={setBudget}
          />
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={{ color: colors.ink }}>
              Personalise my suggestions
            </Text>
            <Switch
              value={personalised}
              onValueChange={setPersonalised}
              accessibilityLabel="Personalise cake suggestions"
            />
          </View>
          <Button
            loading={busy}
            label="Save my preferences"
            onPress={() => {
              if (busy) return;
              setBusy(true);
              setError("");
              void api
                .put(
                  "/v1/experience/preferences",
                  {
                    flavours,
                    budget_minor: budget
                      ? Math.round(Number(budget) * 100)
                      : null,
                    personalised,
                  },
                  { auth: true },
                )
                .then(() =>
                  cache.invalidateQueries({
                    queryKey: ["experience", customer?.id],
                  }),
                )
                .then(() => setEditing(false))
                .catch((e) => setError(e.message))
                .finally(() => setBusy(false));
            }}
          />
          <JourneyConsentControl />
          {error ? <Notice error message={error} /> : null}
        </View>
      </BottomSheet>
    </Screen>
  );
}

export async function discoveryHome() {
  const home = await api.get<Home>("/v1/experience/home", { auth: true });
  return {
    ...home,
    products: home.products.filter((value) => {
      const parsed = storeProductSchema.safeParse(value);
      return parsed.success && isAppProductVisible(parsed.data);
    }),
  };
}
