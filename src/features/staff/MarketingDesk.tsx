import { Image } from "expo-image";
import { mediaSource } from "../editorial/content";
import { MarketingSegments } from "./MarketingSegments";
import { useState } from "react";
import { CompactTabs } from "@/components/ui/CompactTabs";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { Text } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Feedback } from "@/components/ui/Commerce";
import { Skeleton } from "@/components/ui/Skeleton";
import { NativeStaffModule } from "./NativeStaffModule";
type Campaign = {
  id: string;
  kind: string;
  title: string;
  image_url?: string;
  published: boolean;
  starts_at: string;
  ends_at: string;
};
type Offer = {
  code: string;
  enabled: boolean;
  uses: number;
  reserved: number;
  starts_at?: string;
  expires_at?: string;
};
export function MarketingDesk() {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const [filter, setFilter] = useState("All");
  const [tab, setTab] = useState("overview");
  const query = useQuery({
    queryKey: ["marketing-desk", customer?.id],
    queryFn: async ({ signal }) => {
      const [campaigns, offers] = await Promise.all([
        api.get<Campaign[]>("/v1/admin/content", { auth: true, signal }),
        api.get<Offer[]>("/v1/admin/dashboard/promotions", {
          auth: true,
          signal,
        }),
      ]);
      return {
        campaigns: campaigns.filter((c) => c.kind === "campaign"),
        offers,
      };
    },
    refetchInterval: 30000,
  });
  const now = Date.now();
  const state = (c: Campaign) =>
    !c.published
      ? "Draft"
      : Date.parse(c.ends_at) <= now
        ? "Ended"
        : Date.parse(c.starts_at) > now
          ? "Scheduled"
          : "Live";
  const campaigns = query.data?.campaigns.filter(
    (c) => filter === "All" || state(c) === filter,
  );
  const live =
    query.data?.campaigns.filter(
      (c) =>
        c.published &&
        Date.parse(c.starts_at) <= now &&
        Date.parse(c.ends_at) > now,
    ) || [];
  return (
    <View style={{ gap: 14 }}>
      <CompactTabs
        label="Marketing"
        value={tab}
        onChange={setTab}
        items={[
          { id: "overview", label: "Overview" },
          { id: "discounts", label: "Discounts" },
          { id: "audiences", label: "Audiences" },
        ]}
      />
      {tab === "audiences" ? (
        <MarketingSegments />
      ) : tab === "discounts" ? (
        <NativeStaffModule module="promotions" />
      ) : query.isPending ? (
        <>
          <Skeleton height={100} radius={20} />
          <Skeleton height={160} radius={20} />
        </>
      ) : query.isError ? (
        <Feedback error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {[
              ["Live campaigns", live.length],
              [
                "Scheduled",
                query.data?.campaigns.filter(
                  (c) => c.published && Date.parse(c.starts_at) > now,
                ).length || 0,
              ],
              [
                "Redeemed",
                query.data?.offers.reduce((n, c) => n + c.uses, 0) || 0,
              ],
            ].map(([label, value]) => (
              <View
                key={label}
                style={{
                  flex: 1,
                  padding: 14,
                  borderRadius: 18,
                  backgroundColor: colors.surfaceRaised,
                  gap: 5,
                }}
              >
                <Text
                  style={{
                    color: colors.brandStrong,
                    fontSize: 25,
                    fontWeight: "800",
                  }}
                >
                  {value}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 10 }}>
                  {label}
                </Text>
              </View>
            ))}
          </View>
          <Button
            label="Open campaign studio"
            onPress={() => router.push("/campaign-studio")}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
            {["All", "Live", "Scheduled", "Draft", "Ended"].map((name) => (
              <Button
                key={name}
                size="sm"
                variant={filter === name ? "secondary" : "ghost"}
                label={name}
                onPress={() => setFilter(name)}
              />
            ))}
          </View>
          {campaigns?.map((c) => (
            <View
              key={c.id}
              style={{
                padding: 12,
                flexDirection: "row",
                alignItems: "center",
                borderRadius: 19,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                gap: 6,
              }}
            >
              <Image
                accessible={false}
                source={
                  c.image_url
                    ? { uri: mediaSource(c.image_url) }
                    : require("../../../assets/signature/strawberry-gateau.avif")
                }
                contentFit="cover"
                style={{ width: 72, height: 82, borderRadius: 12 }}
              />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: colors.ink, fontWeight: "800" }}>
                  {c.title}
                </Text>
                <Text style={{ color: colors.brandStrong, fontSize: 12 }}>
                  {state(c)}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  {new Date(c.starts_at).toLocaleDateString("en-KE")} →{" "}
                  {new Date(c.ends_at).toLocaleDateString("en-KE")}
                </Text>
              </View>
            </View>
          ))}
          {!campaigns?.length ? (
            <Text style={{ color: colors.muted }}>
              {filter === "All"
                ? "Create a first story in Campaign Studio."
                : "No campaigns in this view."}
            </Text>
          ) : null}
        </>
      )}
    </View>
  );
}
