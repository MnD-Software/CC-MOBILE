import { View } from "react-native";
import type { OdooStop } from "./odoo-rider-api";
import { riderMapPoints, riderMapRegion } from "./rider-map-model";
import { RiderText, RiderNotice } from "./RiderUI";

// Browser preview; iOS and Android resolve RiderMap.native.tsx.
export default function RiderMap({
  stops,
  startIndex = 0,
}: {
  stops: OdooStop[];
  startIndex?: number;
  directionsUrl?: string | null;
}) {
  const points = riderMapPoints(stops, startIndex);
  if (!points.length)
    return (
      <RiderNotice message="Dispatch has not added map locations for these stops yet. Delivery addresses are listed below." />
    );
  const region = riderMapRegion(points);
  const bbox = [
    region.longitude - region.longitudeDelta / 2,
    region.latitude - region.latitudeDelta / 2,
    region.longitude + region.longitudeDelta / 2,
    region.latitude + region.latitudeDelta / 2,
  ].join(",");
  return (
    <View style={{ gap: 10 }}>
      <RiderText style={{ fontWeight: "700" }}>Delivery map</RiderText>
      <iframe
        title="Delivery locations"
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${points[0].latitude}%2C${points[0].longitude}`}
        style={{ width: "100%", height: 290, border: 0, borderRadius: 16 }}
        loading="lazy"
        referrerPolicy="no-referrer"
      />
      <RiderText>
        Phone maps show each delivery pin. Preview marker: stop{" "}
        {points[0].number}.
      </RiderText>
    </View>
  );
}
