import { CakeCityLoader as ActivityIndicator } from "@/components/ui/CakeCityLoader";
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
  const { customer, restoring } = useAuth();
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
        pointerEvents={restoring || blocked ? "none" : "auto"}
        style={{ flex: 1, opacity: restoring || blocked ? 0 : 1 }}
      >
        {children}
      </View>
      {restoring || blocked ? (
        <ActivityIndicator
          size={112}
          accessibilityLabel="Opening your workspace"
          color={colors.brandStrong}
          style={{
            position: "absolute",
            top: "50%",
            marginTop: -56,
            alignSelf: "center",
          }}
        />
      ) : null}
    </View>
  );
}
