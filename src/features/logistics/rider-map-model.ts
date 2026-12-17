import type { OdooStop } from "./odoo-rider-api";

export function riderDirectionsUrl(value?: string | null) {
  try {
    const url = new URL(value ?? "");
    const google = [
      "www.google.com",
      "maps.google.com",
      "www.google.co.ke",
      "maps.google.co.ke",
    ].includes(url.hostname);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      !google ||
      !/^\/maps(?:\/|$)/.test(url.pathname)
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}

export function riderMapPoints(stops: OdooStop[], startIndex = 0) {
  return stops.flatMap((stop, index) => {
    const { lat, lng } = stop;
    if (
      typeof lat !== "number" ||
      typeof lng !== "number" ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180 ||
      (lat === 0 && lng === 0)
    )
      return [];
    return [
      {
        id: stop.id,
        number: startIndex + index + 1,
        title: stop.destination || stop.name,
        state: stop.state,
        latitude: lat,
        longitude: lng,
      },
    ];
  });
}

export function riderMapRegion(points: ReturnType<typeof riderMapPoints>) {
  const latitudes = points.map((p) => p.latitude);
  const longitudes = points.map((p) => p.longitude);
  const south = Math.min(...latitudes),
    north = Math.max(...latitudes);
  const west = Math.min(...longitudes),
    east = Math.max(...longitudes);
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
    latitudeDelta: Math.max(0.015, (north - south) * 1.4),
    longitudeDelta: Math.max(0.015, (east - west) * 1.4),
  };
}
