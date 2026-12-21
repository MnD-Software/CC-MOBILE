import { Tabs } from "expo-router";
import { Redirect } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";

/**
 * The stable Expo Router tab navigator deliberately backs the primary mobile
 * navigation, including the Cake Studio route opened through JavaScript.
 */
export default function TabLayout() {
  const { customer, restoring } = useAuth();
  const { colors } = useTheme();
  if (restoring) return null;
  if (!customer) return <Redirect href="/sign-in" />;
  if (customer.role === "corporate_client")
    return <Redirect href="/corporate" />;

  return (
    <Tabs
      tabBar={() => null}
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        animation: "none",
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="shop" options={{ title: "Shop" }} />
      <Tabs.Screen name="loyalty" options={{ title: "Cake City Club" }} />
      <Tabs.Screen name="orders" options={{ title: "Orders" }} />
      <Tabs.Screen name="account" options={{ title: "Account" }} />
      {/* Expo Router 58 redirects hidden tabs to the initial tab. Our separate
          FloatingTabBar already controls which destinations are displayed;
          these routes must stay registered and visible to the navigator. */}
      <Tabs.Screen name="custom" options={{ title: "Cake playground" }} />
      <Tabs.Screen name="search" options={{ title: "Search" }} />
    </Tabs>
  );
}
