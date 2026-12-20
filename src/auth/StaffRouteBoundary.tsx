import { CakeCityLoader as ActivityIndicator } from "@/components/ui/CakeCityLoader";
import { publicEntryRoute } from "./route-access";
import { rememberCustomerRoute } from "./post-login";
import { useEffect, useState, type PropsWithChildren } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { router, usePathname, useRootNavigationState } from "expo-router";
import { useAuth } from "./AuthProvider";
import { isStaffRole, staffRouteAllowed } from "./staff-routing";
import { useTheme } from "@/theme/ThemeProvider";

/** Keep the root navigator mounted while concealing a restoring/unauthorized route. */
export function StaffRouteBoundary({ children }: PropsWithChildren) {
  const { customer, restoring, restoreWaiting, retryRestore } = useAuth();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!restoring) return;
    const timer = setTimeout(() => setSlow(true), 3500);
    return () => clearTimeout(timer);
  }, [restoring]);
  const { colors } = useTheme();
  const path = usePathname();
  const navigation = useRootNavigationState();
  const anonymousBlocked = !customer && !publicEntryRoute(path);
  const blocked =
    anonymousBlocked ||
    (!!customer &&
      !publicEntryRoute(path) &&
      isStaffRole(customer.role) &&
      !staffRouteAllowed(customer.role, path));
  useEffect(() => {
    if (navigation?.key && !restoring && blocked) {
      if (!customer) rememberCustomerRoute(path);
      router.replace(
        !customer
          ? "/sign-in"
          : customer?.role === "corporate_client"
            ? "/corporate"
            : "/workspace",
      );
    }
  }, [navigation?.key, restoring, blocked, path, customer?.role]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        accessibilityElementsHidden={restoring || blocked}
        importantForAccessibility={
          restoring || blocked ? "no-hide-descendants" : "auto"
        }
        pointerEvents={restoring || blocked ? "none" : "auto"}
        style={{ flex: 1, opacity: restoring || blocked ? 0 : 1 }}
      >
        {children}
      </View>
      {restoring || blocked ? (
        <View
          style={{
            position: "absolute",
            inset: 0,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 28,
            gap: 16,
          }}
        >
          {restoring && restoreWaiting ? (
            <>
              <Text
                accessibilityLiveRegion="polite"
                style={{
                  color: colors.ink,
                  fontSize: 18,
                  fontWeight: "700",
                  textAlign: "center",
                }}
              >
                Unable to connect to Cake City
              </Text>
              <Text
                style={{
                  color: colors.muted,
                  textAlign: "center",
                  lineHeight: 21,
                }}
              >
                Your sign-in is saved. We’ll retry automatically.
              </Text>
              <Button label="Retry now" onPress={retryRestore} />
            </>
          ) : (
            <>
              <ActivityIndicator
                size={44}
                accessibilityLabel="Opening Cake City"
                color={colors.brandStrong}
              />
              {restoring && slow ? (
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ color: colors.muted, textAlign: "center" }}
                >
                  Connecting to Cake City…
                </Text>
              ) : null}
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}
