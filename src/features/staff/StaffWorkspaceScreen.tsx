import { ComplianceDesk } from "./ComplianceDesk";
import { ExperienceDesk } from "@/features/experience/ExperienceDesk";
import { ReviewInsights } from "@/features/experience/ReviewFeatures";
import { IslandPreview } from "./IslandPreview";
import { Disclosure } from "@/components/ui/Disclosure";
import { AdminFunnel } from "./MarketingSegments";
import { useEffect, useState } from "react";
import { BackHandler, Pressable, ScrollView, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { WorkspaceArt, WorkspaceTool } from "./WorkspaceArt";
import { Allowance } from "./StaffAllowance";
import { Input } from "@/components/ui/Input";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { isStaffRole, staffGreeting } from "@/auth/staff-routing";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { Feedback, Notice, Screen } from "@/components/ui/Commerce";
import { useTheme } from "@/theme/ThemeProvider";
import { useScreenActive } from "@/design/useScreenActive";
import {
  getStaffOverview,
  staffDateRange,
  type StaffOverview,
} from "./contracts";
import { StaffRecords } from "./StaffRecords";
import { env } from "@/config/env";
import { NativeStaffModule } from "./NativeStaffModule";
import { EarningsPanel } from "@/features/logistics/EarningsPanel";
import { BusinessPortal } from "@/features/workspace/BusinessPortal";
import { ServiceDesk } from "./ServiceDesk";
import { MarketingDesk } from "./MarketingDesk";
import { IssueGift } from "../celebrations/ReviewPhotos";

const cash = (minor: number) =>
  `KES ${(minor / 100).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
export function StaffWorkspaceScreen() {
  const { customer, restoring, logout } = useAuth();
  const { colors } = useTheme();
  const active = useScreenActive();
  const [toolFilter, setToolFilter] = useState("");
  const [days, setDays] = useState(7);
  const [mode, setMode] = useState<"live" | "simulation">(
    env.reviewCheckout ? "simulation" : "live",
  );
  const [section, setSection] = useState("overview");
  const params = useLocalSearchParams<{ module?: string }>();
  useEffect(() => {
    if (params.module) {
      setSection(params.module);
      router.setParams({ module: undefined });
    }
  }, [params.module]);
  useEffect(() => {
    if (section === "overview") return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      setSection("overview");
      return true;
    });
    return () => listener.remove();
  }, [section]);
  const range = staffDateRange(days);
  const query = useQuery({
    queryKey: ["staff-overview", customer?.id, range, mode],
    enabled: !!customer && isStaffRole(customer.role) && active,
    queryFn: ({ signal }) =>
      getStaffOverview(range.from, range.to, mode, signal),
    staleTime: 15_000,
    refetchInterval: active ? 30_000 : false,
  });
  if (!restoring && !customer) return <Redirect href="/sign-in" />;
  if (customer && !isStaffRole(customer.role))
    return <Redirect href="/(tabs)" />;
  const data = query.data;
  const open = (id: string) => {
    if (["kitchen", "dispatch", "rider"].includes(id)) {
      router.push(
        id === "kitchen"
          ? "/kitchen"
          : id === "dispatch"
            ? "/dispatch"
            : "/rider",
      );
    } else if (
      id === "campaigns" &&
      [
        "admin",
        "staff",
        "ecommerce_manager",
        "marketing_manager",
        "content_manager",
      ].includes(customer?.role ?? "")
    ) {
      router.push("/campaign-studio");
    } else {
      setSection(id);
    }
  };
  if (section !== "overview" && section !== "sales")
    return (
      <Screen
        title={
          data?.modules.find((m) => m.id === section)?.label ?? "Workspace"
        }
        right={
          <Button
            label="Overview"
            size="sm"
            variant="ghost"
            onPress={() => setSection("overview")}
          />
        }
      >
        <WorkspaceArt id={section} />
        {section === "experience" ? (
          <ExperienceDesk />
        ) : section === "compliance" ? (
          <ComplianceDesk />
        ) : section === "service-desk" ? (
          <ServiceDesk />
        ) : section === "marketing" ? (
          <MarketingDesk />
        ) : section === "earnings" ? (
          <EarningsPanel />
        ) : section === "corporate" ? (
          <BusinessPortal />
        ) : (
          <NativeStaffModule
            key={`${customer?.id}-${section}`}
            module={section}
          />
        )}
      </Screen>
    );
  return (
    <Screen
      title="Cake City workspace"
      right={
        <Button
          label="Sign out"
          size="sm"
          variant="ghost"
          onPress={() => void logout().then(() => router.replace("/sign-in"))}
        />
      }
    >
      <WorkspaceArt
        id={section}
        title={
          staffGreeting((new Date().getUTCHours() + 3) % 24) +
          ", " +
          (customer?.first_name || "team")
        }
        caption={
          data
            ? data.department +
              " · " +
              new Date(data.generated_at).toLocaleTimeString("en-KE", {
                timeZone: "Africa/Nairobi",
                hour: "2-digit",
                minute: "2-digit",
              })
            : undefined
        }
      />
      {section === "overview" && customer?.role === "admin" ? (
        <View
          style={{
            gap: 10,
            padding: 14,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <Text style={{ fontSize: 16, fontWeight: "800", color: colors.ink }}>
            Customer app
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 19, color: colors.muted }}>
            {env.livePreview
              ? "Live account · Changes here affect real data. "
              : ""}
            Browse cakes or start a design. Return here from Club.
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button
              size="sm"
              label="Cake Studio · DIY"
              onPress={() => router.push("/(tabs)/custom")}
            />
            <Button
              size="sm"
              variant="outline"
              label="Open storefront"
              onPress={() => router.push("/(tabs)")}
            />
          </View>
          {env.reviewCheckout || env.livePreview ? (
            <Disclosure title="Dynamic Island preview">
              <IslandPreview />
            </Disclosure>
          ) : null}
          {env.reviewCheckout ? (
            <Disclosure title="New insights & Club first look">
              <ReviewInsights key={customer.id} />
            </Disclosure>
          ) : null}
        </View>
      ) : null}
      {section === "overview" && customer?.role === "admin" ? (
        <IssueGift key={customer.id} />
      ) : null}
      {section === "sales" ? (
        <Button
          label="Back to overview"
          size="sm"
          variant="ghost"
          onPress={() => setSection("overview")}
        />
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {[7, 30, 90].map((value) => (
          <Button
            key={value}
            label={`${value} days`}
            size="sm"
            variant={days === value ? "primary" : "outline"}
            onPress={() => setDays(value)}
          />
        ))}
        <Button
          label="Refresh"
          size="sm"
          variant="ghost"
          loading={query.isFetching}
          onPress={() => void query.refetch()}
        />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button
          label="Live operations"
          size="sm"
          variant={mode === "live" ? "secondary" : "ghost"}
          onPress={() => setMode("live")}
        />
        <Button
          label="Review orders"
          size="sm"
          variant={mode === "simulation" ? "secondary" : "ghost"}
          onPress={() => setMode("simulation")}
        />
      </View>
      {section === "overview" ? (
        <View
          style={{
            borderRadius: 18,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            padding: 14,
            gap: 10,
            alignItems: "center",
            flexDirection: "row",
            flexWrap: "wrap",
          }}
        >
          {data?.staff_benefit?.eligible ? (
            <Allowance benefit={data.staff_benefit} />
          ) : null}
          <Button
            label={data?.staff_benefit?.eligible ? "Shop cakes" : "Shop"}
            size="sm"
            variant="outline"
            onPress={() => router.push("/(tabs)/shop")}
          />
        </View>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button
          label="My Club"
          size="sm"
          variant="outline"
          onPress={() => router.push("/(tabs)/loyalty")}
        />
        <Button
          label="My orders"
          size="sm"
          variant="outline"
          onPress={() => router.push("/(tabs)/orders")}
        />
        <Button
          label="My account"
          size="sm"
          variant="outline"
          onPress={() => router.push("/(tabs)/account")}
        />
      </View>
      {[
        "admin",
        "staff",
        "ecommerce_manager",
        "marketing_manager",
        "branch_manager",
        "sales",
      ].includes(customer?.role ?? "") ? (
        <Button
          label="Loyalty and staff benefits"
          variant="outline"
          onPress={() => router.push("/loyalty-tools")}
        />
      ) : null}
      {mode === "simulation" ? (
        <Notice message="Orders in review / KES 0 collected. These are separate from live sales." />
      ) : null}
      {query.isPending || restoring ? (
        <Feedback loading />
      ) : query.isError ? (
        <Feedback error={query.error} onRetry={() => void query.refetch()} />
      ) : data ? (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {data.kpis.map((item) => (
              <View
                key={item.key}
                style={{
                  flexGrow: 1,
                  flexBasis: "44%",
                  minWidth: 130,
                  padding: 13,
                  borderRadius: 17,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  gap: 10,
                }}
              >
                <Text
                  style={{
                    color: colors.muted,
                    fontSize: 12,
                    fontWeight: "700",
                  }}
                >
                  {item.label}
                </Text>
                <Text
                  style={{
                    color:
                      item.key === "delivered" ? colors.success : colors.ink,
                    fontSize: 23,
                    fontWeight: "800",
                  }}
                >
                  {item.format === "money"
                    ? cash(item.value)
                    : item.value.toLocaleString("en-KE")}
                </Text>
                {item.change_percent !== null ? (
                  <Text
                    style={{
                      color:
                        item.change_percent >= 0
                          ? colors.success
                          : colors.error,
                      fontSize: 11,
                    }}
                  >
                    {item.change_percent > 0 ? "+" : ""}
                    {item.change_percent}% vs previous period
                  </Text>
                ) : null}
                <Text
                  style={{ color: colors.muted, fontSize: 10, lineHeight: 16 }}
                >
                  {item.hint}
                </Text>
              </View>
            ))}
          </View>
          {section === "overview" ? (
            <>
              <Text
                style={{ color: colors.ink, fontSize: 18, fontWeight: "800" }}
              >
                Your workspace
              </Text>
              {data.modules.length > 8 ? (
                <Input
                  label="Find a tool"
                  value={toolFilter}
                  onChangeText={setToolFilter}
                  placeholder="Orders, marketing, team…"
                  autoCapitalize="none"
                />
              ) : null}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
                {data.modules
                  .filter(
                    (m) =>
                      m.id !== "overview" &&
                      m.label
                        .toLowerCase()
                        .includes(toolFilter.trim().toLowerCase()),
                  )
                  .map((m) => (
                    <WorkspaceTool
                      key={m.id}
                      id={m.id}
                      label={m.label}
                      onPress={() => open(m.id)}
                    />
                  ))}
                {!data.modules.some(
                  (m) =>
                    m.id !== "overview" &&
                    m.label
                      .toLowerCase()
                      .includes(toolFilter.trim().toLowerCase()),
                ) ? (
                  <Text style={{ color: colors.muted }}>No matching tools</Text>
                ) : null}
              </View>
              <AdminFunnel />
            </>
          ) : null}
          {
            <>
              {data.sales ? <SalesPanels sales={data.sales} /> : null}
              {data.workload.length ? (
                <View
                  style={{
                    padding: 20,
                    borderRadius: 24,
                    borderWidth: 1,
                    borderColor: colors.border,
                    gap: 16,
                    backgroundColor: colors.surface,
                  }}
                >
                  <Text
                    style={{
                      color: colors.ink,
                      fontSize: 19,
                      fontWeight: "800",
                    }}
                  >
                    Work in motion
                  </Text>
                  {data.workload.map((item) => (
                    <View
                      key={item.key}
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        gap: 16,
                      }}
                    >
                      <Text style={{ color: colors.muted, flex: 1 }}>
                        {item.label}
                      </Text>
                      <Text
                        style={{
                          color: ["completed", "delivered"].includes(item.key)
                            ? colors.success
                            : colors.ink,
                          fontWeight: "800",
                        }}
                      >
                        {item.count}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {data.alerts.map((alert) => (
                <Pressable
                  key={alert.label}
                  accessibilityRole="button"
                  onPress={() => open(alert.tab)}
                  style={{
                    padding: 18,
                    flexDirection: "row",
                    gap: 16,
                    borderRadius: 18,
                    backgroundColor: colors.surfaceRaised,
                  }}
                >
                  <Text
                    style={{
                      color: colors.brandStrong,
                      fontSize: 20,
                      fontWeight: "800",
                    }}
                  >
                    {alert.count}
                  </Text>
                  <Text style={{ color: colors.ink, flex: 1, lineHeight: 21 }}>
                    {alert.label}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={colors.muted}
                  />
                </Pressable>
              ))}
              {data.activity.length ? (
                <View style={{ gap: 14 }}>
                  <Text
                    style={{
                      color: colors.ink,
                      fontSize: 19,
                      fontWeight: "800",
                    }}
                  >
                    Recent activity
                  </Text>
                  {data.activity.map((item, index) => (
                    <View
                      key={index}
                      style={{
                        gap: 4,
                        paddingVertical: 8,
                        borderBottomWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <Text
                        style={{
                          color: colors.ink,
                          fontWeight: "700",
                          fontSize: 12,
                        }}
                      >
                        {item.action
                          .replaceAll("_", " ")
                          .replaceAll(".", " / ")}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>
                        {item.reference} /{" "}
                        {new Date(item.at).toLocaleString("en-KE", {
                          timeZone: "Africa/Nairobi",
                        })}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          }
        </>
      ) : null}
      <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 18 }}>
        All department tools open here in the app. queues show your current
        workload.
      </Text>
    </Screen>
  );
}

function SalesPanels({
  sales,
}: {
  sales: NonNullable<StaffOverview["sales"]>;
}) {
  const { colors } = useTheme();
  const max = Math.max(
    1,
    ...sales.trend.map((point) => Math.abs(point.net_minor)),
  );
  return (
    <>
      <View
        style={{
          backgroundColor: colors.surface,
          padding: 20,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: colors.border,
          gap: 16,
        }}
      >
        <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 20 }}>
          Sales rhythm
        </Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          Daily net sales / {sales.trend[0]?.date} to {sales.trend.at(-1)?.date}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              gap: 8,
              minHeight: 145,
            }}
          >
            {sales.trend.map((point) => (
              <View
                key={point.date}
                accessible
                accessibilityLabel={`${point.date}. Net sales ${cash(point.net_minor)}. ${point.orders} paid orders.`}
                style={{
                  width: 28,
                  alignItems: "center",
                  justifyContent: "flex-end",
                  gap: 8,
                }}
              >
                <View
                  style={{
                    width: 18,
                    height: Math.max(
                      3,
                      (Math.abs(point.net_minor) / max) * 110,
                    ),
                    backgroundColor:
                      point.net_minor < 0
                        ? colors.error
                        : point.net_minor > 0
                          ? colors.brandStrong
                          : colors.border,
                    borderRadius: 6,
                  }}
                />
                <Text style={{ fontSize: 9, color: colors.muted }}>
                  {point.date.slice(8)}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 18 }}>
          {sales.definition}
        </Text>
      </View>
      <View style={{ gap: 14 }}>
        <Text style={{ color: colors.ink, fontSize: 20, fontWeight: "800" }}>
          Most celebrated cakes
        </Text>
        {sales.top_products.length ? (
          sales.top_products.map((product, i) => (
            <View
              key={i}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                padding: 16,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              }}
            >
              <Text style={{ color: colors.brandStrong, fontWeight: "800" }}>
                {String(i + 1).padStart(2, "0")}
              </Text>
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={{ color: colors.ink, fontWeight: "700", fontSize: 13 }}
                >
                  {product.name}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>
                  {product.quantity} items / before discounts & reversals
                </Text>
              </View>
              <Text
                style={{ color: colors.ink, fontWeight: "700", fontSize: 12 }}
              >
                {cash(product.subtotal_minor)}
              </Text>
            </View>
          ))
        ) : (
          <Notice message="Top cakes appear when the live sales ledger contains item-linked purchases in this period." />
        )}
      </View>
    </>
  );
}
