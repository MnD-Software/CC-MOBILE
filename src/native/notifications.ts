import type { Href } from "expo-router";

export function notificationRoute(data: Record<string, unknown>): Href | null {
  if (data.workspace === "rider") return "/rider";
  if (
    typeof data.reference === "string" &&
    /^(?:APP-[A-Za-z0-9-]{1,46}|CC\d{6,10})$/.test(data.reference)
  )
    return {
      pathname: "/order/[reference]",
      params: { reference: data.reference },
    };
  const orderId =
    data.cakeCityOrderTracking === true ? Number(data.orderId) : Number.NaN;
  if (Number.isSafeInteger(orderId) && orderId > 0)
    return {
      pathname: "/order/[reference]",
      params: { reference: `website-${orderId}` },
    };
  if (
    typeof data.reference === "string" &&
    /^CC-[A-Za-z0-9-]+$/.test(data.reference)
  )
    return {
      pathname: "/order/[reference]",
      params: { reference: data.reference },
    };
  const url = typeof data.url === "string" ? data.url : "";
  const match = url.match(/^\/account\/orders\/(CC-[A-Za-z0-9-]+)$/);
  if (match)
    return { pathname: "/order/[reference]", params: { reference: match[1] } };
  const routes: Record<string, Href> = {
    "/requests": "/requests",
    "/rewards": "/rewards",
    "/odoo-rider": "/odoo-rider",
    "/account/rewards": "/rewards",
    "/account/moments": "/moments",
    "/offers": "/offers",
    "/checkout": "/cart",
    "/cart": "/cart",
    "/account-privacy": "/account-privacy",
    "/corporate": "/corporate",
  };
  return Object.hasOwn(routes, url) ? routes[url] : null;
}
