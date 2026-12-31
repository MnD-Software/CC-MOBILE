import { RestoreSplash } from "./RestoreSplash";
import { publicEntryRoute } from "./route-access";
import { rememberCustomerRoute } from "./post-login";
import { useEffect, type PropsWithChildren } from "react";
import { View } from "react-native";
import { router, usePathname, useRootNavigationState } from "expo-router";
import { useAuth } from "./AuthProvider";
import { isStaffRole, staffRouteAllowed } from "./staff-routing";
import { useTheme } from "@/theme/ThemeProvider";

/** Keep the root navigator mounted while concealing a restoring/unauthorized route. */
export function StaffRouteBoundary({ children }: PropsWithChildren) {
  const { customer, restoring, restoreWaiting, restorePaused, retryRestore } =
    useAuth();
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
        <RestoreSplash
          waiting={restoring && restoreWaiting}
          paused={restorePaused}
          retry={retryRestore}
        />
      ) : null}
    </View>
  );
}
