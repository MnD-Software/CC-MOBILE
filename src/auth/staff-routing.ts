export const staffRoles = [
  "call_center_agent",
  "call_center_manager",
  "admin",
  "staff",
  "ecommerce_manager",
  "executive",
  "finance",
  "analyst",
  "production",
  "head_chef",
  "dispatch",
  "branch_dispatch",
  "branch_manager",
  "rider",
  "driver",
  "marketing_manager",
  "content_manager",
  "sales",
  "corporate_sales",
  "customer_service",
] as const;

export const isStaffRole = (role?: string) => !!role && role !== "customer";

export function isShoppingRoute(path: string) {
  return (
    /^\/(?:home|shop|search|loyalty|rewards|orders|account|cart|checkout|custom|celebration-builder|addresses|billing-details|branches|help|for-you|favourites|moments|requests|concierge|product|order|payment|offers|information|legal|page|account-privacy)(?:\/|$)/.test(
      path,
    ) || path === "/"
  );
}

/** Navigation convenience only. Every staff API independently authorizes its actor. */
export function staffRouteAllowed(role: string, path: string) {
  if (role === "corporate_client")
    return (
      ["/corporate", "/notifications", "/sign-in", "/account-privacy"].includes(
        path,
      ) || path.startsWith("/order/")
    );
  if (path === "/workspace" || path === "/notifications") return true;
  if (path === "/loyalty-tools")
    return [
      "admin",
      "staff",
      "ecommerce_manager",
      "marketing_manager",
      "branch_manager",
      "sales",
    ].includes(role);
  if (
    staffRoles.includes(role as (typeof staffRoles)[number]) &&
    isShoppingRoute(path)
  )
    return true;
  const managers = ["admin", "staff", "ecommerce_manager"];
  if (path === "/command-center")
    return staffRoles.includes(role as (typeof staffRoles)[number]);
  if (path === "/corporate")
    return [
      ...managers,
      "sales",
      "corporate_sales",
      "executive",
      "finance",
    ].includes(role);
  if (path === "/kitchen")
    return [...managers, "production", "head_chef"].includes(role);
  if (path === "/dispatch")
    return [
      ...managers,
      "dispatch",
      "branch_dispatch",
      "branch_manager",
    ].includes(role);
  if (path === "/rider") return ["rider", "driver"].includes(role);
  if (path === "/commerce-operations")
    return [...managers, "executive", "finance", "analyst"].includes(role);
  if (path === "/campaign-studio")
    return [...managers, "marketing_manager", "content_manager"].includes(role);
  return false;
}

export function staffGreeting(hour: number) {
  return hour < 12
    ? "Good morning"
    : hour < 17
      ? "Good afternoon"
      : "Good evening";
}
