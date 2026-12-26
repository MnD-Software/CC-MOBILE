import { router } from "expo-router";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { useEffect, useRef, useState } from "react";
import { Linking, Share, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { env } from "@/config/env";
import { api } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { Input } from "@/components/ui/Input";
import { useTheme } from "@/theme/ThemeProvider";
import { useJourneyConsent } from "./JourneyMeasurement";
import { money, plainText } from "../commerce/contracts";

export function InviteVote({ ids }: { ids: number[] }) {
  const [busy, setBusy] = useState(false),
    [link, setLink] = useState(""),
    [error, setError] = useState(false);
  const { customer } = useAuth();
  const { colors } = useTheme();
  if (
    !env.reviewCheckout ||
    (customer?.role !== "customer" && customer?.role !== "admin")
  )
    return null;
  async function send() {
    setBusy(true);
    setError(false);
    try {
      const url =
        link ||
        env.apiUrl +
          (
            await api.post<{ path: string }>(
              "/v1/preview/polls",
              { ids },
              { auth: true },
            )
          ).path;
      setLink(url);
      await Share.share({
        message:
          "Which Cake City cake should we get? Vote here within 48 hours.\n" +
          url,
      });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 6 }}>
      <Button
        disabled={busy}
        label={link ? "Share vote again" : "Ask friends to vote"}
        onPress={() => void send()}
      />
      <Text style={{ color: colors.muted, fontSize: 12 }}>
        Anyone on this Wi-Fi with the link can vote for 48 hours. Only the two
        cakes are shared.
      </Text>
      {link ? (
        <Button
          size="sm"
          variant="outline"
          label="Open results"
          onPress={() => void Linking.openURL(link).catch(() => setError(true))}
        />
      ) : null}
      {error ? (
        <Text style={{ color: colors.error }}>
          Couldn’t share these cakes. Check your connection and try again.
        </Text>
      ) : null}
    </View>
  );
}

export function PreviewDistance() {
  const [km, setKm] = useState("");
  const metres = Math.round(Number(km) * 1000);
  const { colors } = useTheme();
  const query = useQuery({
    queryKey: ["review-distance", metres],
    queryFn: ({ signal }) =>
      api.get<{ amount_minor: number }>(
        "/v1/preview/delivery-estimate?metres=" + metres,
        { auth: true, signal },
      ),
    enabled: env.reviewCheckout && metres > 0 && metres <= 200000,
    retry: false,
    staleTime: 600000,
  });
  if (!env.reviewCheckout) return null;
  return (
    <View style={{ gap: 6 }}>
      <Input
        label="Road distance in km · Test only"
        keyboardType="decimal-pad"
        value={km}
        onChangeText={(v) => setKm(v.replace(",", "."))}
        maxLength={6}
        placeholder="5.5"
      />
      <Text style={{ fontSize: 13, color: colors.muted }}>
        {query.data
          ? "Estimated delivery " + money(query.data.amount_minor / 100)
          : query.isError
            ? "Estimate unavailable"
            : km && !(metres > 0 && metres <= 200000)
              ? "Enter 0.001 to 200 km"
              : "KSh 100 plus KSh 30 per km"}{" "}
        · No charge in this preview.
      </Text>
    </View>
  );
}

const subjects = [
  /birthday/i,
  /wedding/i,
  /choc/i,
  /vanilla/i,
  /graduation/i,
  /anniversary/i,
  /cupcake/i,
  /cookie/i,
  /accessor|candle|balloon/i,
  /baby shower/i,
];
export function usePreviewSearch(
  term: string,
  settled: boolean,
  empty: boolean,
) {
  const consent = useJourneyConsent();
  const last = useRef("");
  useEffect(() => {
    if (!term) last.current = "";
    if (
      !env.reviewCheckout ||
      !term ||
      !settled ||
      !consent.data?.enabled ||
      last.current === term
    )
      return;
    const timer = setTimeout(() => {
      last.current = term;
      void api
        .post(
          "/v1/preview/topic",
          { index: subjects.findIndex((re) => re.test(term)) + 1, empty },
          { auth: true },
        )
        .catch(() => {});
    }, 900);
    return () => clearTimeout(timer);
  }, [term, settled, empty, consent.data?.enabled]);
}
type Pairs = [string, number][];
type Highlights = {
  year: number;
  orders: number;
  favourites: Pairs;
  discounts: number;
  celebrations: number;
  early: { id: number; name: string; slug: string; image: string }[];
  rewards: { kind: string; label: string; unlocked: boolean }[];
};
const list = (items: Pairs) =>
  items.map(([name, n]) => plainText(name) + " × " + n).join(" · ") ||
  "No activity yet";
export function ClubHighlights({ owner }: { owner: string }) {
  const { customer } = useAuth();
  const [notice, setNotice] = useState(""),
    [claiming, setClaiming] = useState(false);
  const { colors } = useTheme();
  const query = useQuery({
    queryKey: ["club", owner, "challenge-highlights"],
    queryFn: ({ signal }) =>
      api.get<Highlights>("/v1/preview/club", {
        auth: true,
        signal,
        timeoutMs: 8000,
      }),
    enabled: env.reviewCheckout,
    networkMode: "always",
    staleTime: 0,
    retry: false,
  });
  const d = query.data;
  if (!env.reviewCheckout) return null;
  async function claim(kind: string) {
    setClaiming(true);
    try {
      const result = await api.post<{ code: string }>(
        "/v1/preview/club/" + kind,
        {},
        { auth: true },
      );
      setNotice(
        "Your one-use code is " +
          result.code +
          " · KSh 100 off at checkout.",
      );
    } catch {
      setNotice(
        "This reward could not be claimed. Check if you already used it.",
      );
    } finally {
      setClaiming(false);
    }
  }
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderColor: colors.border,
        paddingTop: 12,
        gap: 10,
        backgroundColor: colors.surface,
      }}
    >
      {query.isError || query.isPaused ? (
        <>
          <Text>
            We couldn’t refresh your rewards. You can still manage your
            dates.
          </Text>
          <Button
            size="sm"
            variant="outline"
            label="Retry"
            onPress={() => void query.refetch()}
          />
        </>
      ) : null}
      {d ? (
        <>
          <Text style={{ fontSize: 19, fontWeight: "800" }}>
            Your {d.year} Wrapped
          </Text>
          <Text>
            {d.orders} orders · {d.celebrations} special dates ·{" "}
            {money(d.discounts / 100)} saved
          </Text>
          <Text style={{ color: colors.muted }}>{list(d.favourites)}</Text>
          <Text style={{ fontWeight: "700" }}>
            {d.orders >= 3
              ? "Three celebrations unlocked"
              : 3 - d.orders + " more orders for a surprise"}
          </Text>
          <View
            style={{
              height: 6,
              borderRadius: 4,
              backgroundColor: colors.border,
            }}
          >
            <View
              style={{
                height: 6,
                borderRadius: 4,
                backgroundColor: colors.brandStrong,
                width: `${(Math.min(3, d.orders) * 100) / 3}%`,
              }}
            />
          </View>
          <Text style={{ color: colors.muted, fontSize: 13 }}>
            {customer?.role === "admin"
              ? "Admin preview · Only test customers can claim rewards."
              : "Birthday and anniversary rewards unlock in their month."}
          </Text>
          {d.rewards.map((r) =>
            r.unlocked && customer?.role === "customer" ? (
              <Button
                key={r.kind}
                size="sm"
                variant="outline"
                disabled={claiming}
                label={"Reveal · " + r.label}
                onPress={() => void claim(r.kind)}
              />
            ) : null,
          )}
          {notice ? (
            <Text
              selectable
              accessibilityLiveRegion="polite"
              style={{ color: colors.brandStrong }}
            >
              {notice}
            </Text>
          ) : null}
          <Text style={{ fontWeight: "700" }}>Club first look</Text>
          {d.early.length ? (
            d.early.map((p) => (
              <View key={p.id} style={{ gap: 8 }}>
                <LoadingImage
                  source={{ uri: p.image }}
                  contentFit="cover"
                  style={{ height: 160, width: "100%", borderRadius: 16 }}
                />
                <Button
                  size="sm"
                  label={"Explore " + plainText(p.name)}
                  onPress={() =>
                    router.push({
                      pathname: "/product/[id]",
                      params: { id: String(p.id), slug: p.slug },
                    })
                  }
                />
              </View>
            ))
          ) : (
            <Text>No upcoming releases yet.</Text>
          )}
        </>
      ) : query.isFetching ? (
        <Text>Getting your highlights…</Text>
      ) : null}
    </View>
  );
}
type Insights = {
  choices: { id: number; name: string }[];
  featured: number;
  campaign_attempts: number;
  orders: number;
  repeats: number;
  value: number;
  branches: Pairs;
  delivery: Record<string, number>;
  products: Pairs;
  missing: string[];
  rating: number | null;
  campaigns: number;
  campaign_value: number;
  pending: number;
  topics: Pairs;
  empty: Pairs;
  uptime: number;
  requests: number;
  failures: number;
  p95: number | null;
};
export function ReviewInsights() {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [note, setNote] = useState("");
  async function preview(id: number) {
    setPublishing(true);
    try {
      await api.put("/v1/preview/first-look/" + id, {}, { auth: true });
      await query.refetch();
      setNote(id ? "Featured in local Club." : "Feature removed.");
    } catch {
      setNote("Could not change the featured cake.");
    } finally {
      setPublishing(false);
    }
  }
  const query = useQuery({
    queryKey: ["local-insights", customer?.id],
    queryFn: () => api.get<Insights>("/v1/preview/insights", { auth: true }),
    enabled: env.reviewCheckout && !!customer,
    retry: false,
  });
  if (!env.reviewCheckout) return null;
  const d = query.data;
  if (!d)
    return query.isError ? (
      <Button label="Retry insights" onPress={() => void query.refetch()} />
    ) : (
      <Text>Loading review metrics…</Text>
    );
  const rows = [
    ["Test orders", d.orders + " · " + d.repeats + " repeat purchases"],
    ["Order value", money(d.value / 100) + " · KSh 0 collected"],
    ["Popular products", list(d.products)],
    ["Pickup branches", list(d.branches)],
    ["Deliveries by status", list(Object.entries(d.delivery))],
    [
      "Coupon checkout completion",
      d.campaign_attempts
        ? Math.round((100 * d.campaigns) / d.campaign_attempts) +
          "% of " +
          d.campaign_attempts +
          " coupon orders"
        : "No campaign orders yet",
    ],
    [
      "Campaign coupon orders",
      d.campaigns + " · " + money(d.campaign_value / 100),
    ],
    [
      "Customer ratings",
      d.rating == null ? "No ratings" : d.rating.toFixed(1) + " / 5",
    ],
    [
      "Open checkouts · 30 days",
      d.pending + " customers with no later payment success",
    ],
    ["Search interests · 30 days", list(d.topics)],
    ["No matches · 30 days", list(d.empty)],
    [
      "Preview server",
      Math.floor(d.uptime / 60) +
        " min running · " +
        d.requests +
        " recent requests · " +
        d.failures +
        " server errors · p95 " +
        (d.p95 ?? "—") +
        " ms",
    ],
  ];
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontSize: 18, fontWeight: "800" }}>
        Local trading overview
      </Text>
      <Text style={{ fontSize: 12, color: colors.muted }}>
        Simulated orders only. Search topics and checkout events include
        consenting testers only.
      </Text>
      {rows.map(([title, value]) => (
        <View
          key={title}
          style={{
            padding: 12,
            borderRadius: 14,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            gap: 4,
          }}
        >
          <Text style={{ fontSize: 12, color: colors.muted }}>{title}</Text>
          <Text style={{ fontWeight: "700" }}>{value}</Text>
        </View>
      ))}
      <Button
        size="sm"
        label={
          expanded ? "Hide products" : "Missing photos · " + d.missing.length
        }
        variant="outline"
        onPress={() => setExpanded(!expanded)}
      />
      {expanded ? (
        <Text>{d.missing.join("\n") || "All photos present"}</Text>
      ) : null}
      <Text style={{ fontWeight: "700" }}>Club first look</Text>
      <Text style={{ color: colors.muted, fontSize: 13 }}>
        Feature one available item for members before your public campaign.
        Local preview only.
      </Text>
      <View style={{ flexWrap: "wrap", flexDirection: "row", gap: 6 }}>
        {[...(d.choices ?? []), { id: 0, name: "Off" }].map((p) => (
          <Button
            key={p.id}
            size="sm"
            disabled={publishing}
            label={plainText(p.name)}
            variant={d.featured === p.id ? "primary" : "outline"}
            onPress={() => void preview(p.id)}
          />
        ))}
      </View>
      {note ? <Text accessibilityLiveRegion="polite">{note}</Text> : null}
      <Button
        size="sm"
        disabled={query.isFetching}
        label="Refresh overview"
        onPress={() => void query.refetch()}
      />
    </View>
  );
}
