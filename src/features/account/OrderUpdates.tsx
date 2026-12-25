import { useCallback, useEffect, useRef, useState } from "react";
import { MessageSurface } from "@/components/ui/MessageSurface";
import { AppState, Platform, Pressable, View } from "react-native";
import { router, usePathname } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { z } from "zod";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { notificationRoute } from "@/native/notifications";
import { useConnectivityState } from "@/platform/connectivity";

const updateSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  read_at: z.string().nullable(),
  created_at: z.string(),
  data: z.record(z.string(), z.unknown()),
});
type OrderUpdate = z.infer<typeof updateSchema>;
export function OrderUpdateBanner() {
  const path = usePathname();
  const cache = useQueryClient();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { customer } = useAuth();
  const [foreground, setForeground] = useState(
    AppState.currentState !== "background",
  );
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      setForeground(state === "active"),
    );
    return () => sub.remove();
  }, []);
  const updates = useQuery({
    queryKey: ["order-updates", customer?.id],
    queryFn: async ({ signal }) =>
      updateSchema.array().parse(
        await api.get("/v1/account/notifications?limit=10", {
          auth: true,
          signal,
        }),
      ),
    enabled: !!customer && foreground,
    staleTime: 10_000,
    refetchOnMount: "always",
    refetchInterval: foreground
      ? (query) => (query.state.error ? 60_000 : 20_000)
      : false,
    retry: false,
  });
  // Free hosts can sleep through the morning worker run. Catch up once when
  // the member opens the app, without blocking the existing inbox or checkout.
  const day = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
  useQuery({
    queryKey: ["check-celebrations", customer?.id, day],
    enabled: !!customer && foreground,
    retry: false,
    staleTime: 86400000,
    gcTime: 86400000,
    queryFn: async ({ signal }) => {
      await api.post("/v1/experience/plans/check", {}, { auth: true, signal });
      return true;
    },
  });

  const owner = customer?.id;
  const offline = useConnectivityState() === "offline";
  const paused =
    offline || !foreground || /checkout|payment|sign-in|custom/.test(path);
  const seen = useRef<Set<string> | null>(null);
  const [queue, setQueue] = useState<OrderUpdate[]>([]);
  const banner = queue[0];
  useEffect(() => {
    if (!owner || !updates.data || !updates.isFetchedAfterMount || paused)
      return;
    const previous = seen.current;
    seen.current = new Set(updates.data.map((item) => item.id));
    // On launch surface only the latest recent update. Never replay a backlog.
    const incoming = (
      previous ? updates.data : updates.data.slice(0, 1)
    ).filter(
      (item) =>
        !item.read_at &&
        !previous?.has(item.id) &&
        Date.now() - Date.parse(item.created_at) < 86400000,
    );
    if (!incoming.length) return;
    setQueue((items) => [...items, ...incoming.reverse()]);
    for (const queryKey of [["app-orders"], ["app-order"]])
      void cache.invalidateQueries({ queryKey });
  }, [owner, updates.data, updates.isFetchedAfterMount, paused, cache]);
  const dismiss = useCallback(() => {
    if (!banner || !owner) return;
    setQueue((items) => items.filter((item) => item.id !== banner.id));
    void api
      .post(
        "/v1/account/notifications/" + encodeURIComponent(banner.id) + "/read",
        {},
        { auth: true },
      )
      .then(() =>
        cache.invalidateQueries({ queryKey: ["order-updates", owner] }),
      )
      .catch(() => undefined);
  }, [banner, owner, cache]);
  useEffect(() => {
    if (!banner || paused) return;
    const timer = setTimeout(dismiss, 5500);
    return () => clearTimeout(timer);
  }, [banner, paused, dismiss]);
  if (!banner || !owner || paused) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: insets.top + 5,
        width: "88%",
        maxWidth: 380,
        alignSelf: "center",
        shadowColor: "#181217",
        shadowOpacity: 0.09,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 4 },
        zIndex: 2000,
        elevation: 3,
      }}
    >
      <MessageSurface
        floating
        style={{
          borderRadius: Platform.OS === "ios" ? 26 : 19,
          overflow: "hidden",
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLiveRegion="polite"
          accessibilityLabel={`${banner.title}. ${banner.body}. View update`}
          onPress={() => {
            const path = notificationRoute(banner.data);
            dismiss();
            if (path) router.push(path);
          }}
          style={{
            flexDirection: "row",
            alignItems: "center",
            minHeight: 56,
            paddingLeft: 11,
            paddingRight: 46,
            paddingVertical: 8,
            gap: 10,
          }}
        >
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: colors.brandLight,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons
              name="bag-handle-outline"
              color={colors.brandStrong}
              size={18}
            />
          </View>
          <View style={{ flex: 1, gap: 1 }}>
            <Text
              numberOfLines={1}
              style={{ color: colors.ink, fontSize: 14, fontWeight: "700" }}
            >
              {banner.title}
            </Text>
            <Text
              numberOfLines={2}
              style={{ color: colors.cocoa, fontSize: 12 }}
            >
              {banner.body}
            </Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss update"
          onPress={dismiss}
          style={{
            position: "absolute",
            right: 2,
            top: "50%",
            marginTop: -22,
            width: 44,
            height: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="close" color={colors.muted} size={17} />
        </Pressable>
      </MessageSurface>
    </View>
  );
}
