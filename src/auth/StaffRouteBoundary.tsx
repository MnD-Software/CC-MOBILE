import { CakeCityLoader as ActivityIndicator } from "@/components/ui/CakeCityLoader";
import { RestoreGallery } from "./RestoreGallery";
import { publicEntryRoute } from "./route-access";
import { rememberCustomerRoute } from "./post-login";
import { useEffect, useState, type PropsWithChildren } from "react";
import { View } from "react-native";
import { router, usePathname, useRootNavigationState } from "expo-router";
import { useAuth } from "./AuthProvider";
import { isStaffRole, staffRouteAllowed } from "./staff-routing";
import { useTheme } from "@/theme/ThemeProvider";

/** Keep the root navigator mounted while concealing a restoring/unauthorized route. */
export function StaffRouteBoundary({ children }: PropsWithChildren) {
  const { customer, restoring, restoreWaiting, restorePaused, retryRestore } =
    useAuth();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!restoring) {
      setSlow(false);
      return;
    }
    if (restoreWaiting) {
      setSlow(true);
      return;
    }
    const timer = setTimeout(() => setSlow(true), 3200);
    return () => clearTimeout(timer);
  }, [restoring, restoreWaiting]);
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
            gap: 16,
          }}
        >
          {restoring && (slow || restoreWaiting) ? (
            <RestoreGallery
              waiting={restoreWaiting}
              paused={restorePaused}
              retry={retryRestore}
            />
          ) : (
            <ActivityIndicator
              size={36}
              accessibilityLabel="Opening Cake City"
              color={colors.brandStrong}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}
