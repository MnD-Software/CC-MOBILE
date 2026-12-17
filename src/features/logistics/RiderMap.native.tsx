import { useEffect, useRef, useState } from "react";
import { View, Platform } from "react-native";
import Constants from "expo-constants";
import { isRunningInExpoGo } from "expo";
import MapView, { Marker } from "react-native-maps";
import { WebView } from "react-native-webview";
import type { OdooStop } from "./odoo-rider-api";
import {
  riderMapPoints,
  riderMapRegion,
  riderDirectionsUrl,
} from "./rider-map-model";
import { RiderText, RiderNotice, RiderButton, useRiderColors } from "./RiderUI";

export default function RiderMap({
  stops,
  startIndex = 0,
  directionsUrl,
}: {
  stops: OdooStop[];
  startIndex?: number;
  directionsUrl?: string | null;
}) {
  const c = useRiderColors();
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const [showPins, setShowPins] = useState(false);
  const [routeFailed, setRouteFailed] = useState(false);
  const [routeAttempt, setRouteAttempt] = useState(0);
  const routeUrl = riderDirectionsUrl(directionsUrl);
  useEffect(() => {
    setRouteFailed(false);
    setShowPins(false);
  }, [routeUrl]);
  const points = riderMapPoints(stops, startIndex);
  const coordinates = JSON.stringify(
    points.map((p) => ({ latitude: p.latitude, longitude: p.longitude })),
  );
  const fit = () =>
    map.current?.fitToCoordinates(JSON.parse(coordinates), {
      edgePadding: { top: 50, right: 40, bottom: 50, left: 40 },
      animated: true,
    });
  useEffect(() => {
    if (ready && points.length) fit();
  }, [coordinates, ready]);
  if (routeUrl && !showPins)
    return (
      <View style={{ gap: 10 }}>
        <RiderText style={{ fontWeight: "700" }}>Dispatch road route</RiderText>
        <RiderText style={{ color: c.secondary, fontSize: 13 }}>
          Directions supplied by dispatch. Trip distance and pay remain the
          amounts set in Odoo.
        </RiderText>
        <RiderButton
          label="Show delivery pins"
          variant="outline"
          onPress={() => setShowPins(true)}
        />
        {routeFailed ? (
          <View style={{ gap: 10 }}>
            <RiderNotice
              error
              message="The road route could not load. Check your connection and retry, or view the delivery pins."
            />
            <RiderButton
              label="Retry road route"
              variant="outline"
              onPress={() => {
                setRouteFailed(false);
                setRouteAttempt((value) => value + 1);
              }}
            />
          </View>
        ) : (
          <View
            style={{
              height: 460,
              borderRadius: 16,
              overflow: "hidden",
              borderWidth: 1,
              borderColor: c.line,
            }}
          >
            <WebView
              key={`${routeUrl}:${routeAttempt}`}
              source={{ uri: routeUrl }}
              style={{ flex: 1 }}
              originWhitelist={["*"]}
              onShouldStartLoadWithRequest={(request) =>
                !!riderDirectionsUrl(request.url)
              }
              setSupportMultipleWindows={false}
              onOpenWindow={(): void => {}}
              geolocationEnabled={false}
              startInLoadingState
              onError={() => setRouteFailed(true)}
              onHttpError={() => setRouteFailed(true)}
            />
          </View>
        )}
      </View>
    );
  if (!points.length)
    return (
      <View style={{ gap: 10 }}>
        {routeUrl ? (
          <RiderButton
            label="Show road route"
            variant="outline"
            onPress={() => setShowPins(false)}
          />
        ) : null}
        <RiderNotice message="Dispatch has not added map locations for these stops yet. Delivery addresses are listed below." />
      </View>
    );
  if (
    Platform.OS === "android" &&
    !isRunningInExpoGo() &&
    !Constants.expoConfig?.extra?.riderAndroidMapConfigured
  )
    return (
      <View style={{ gap: 10 }}>
        {routeUrl ? (
          <RiderButton
            label="Show road route"
            variant="outline"
            onPress={() => setShowPins(false)}
          />
        ) : null}
        <RiderNotice message="Map unavailable in this version. Delivery addresses are listed below." />
      </View>
    );
  return (
    <View style={{ gap: 10 }}>
      {routeUrl ? (
        <RiderButton
          label="Show road route"
          variant="outline"
          onPress={() => setShowPins(false)}
        />
      ) : directionsUrl === null || directionsUrl ? (
        <RiderNotice
          message={
            directionsUrl
              ? "This road-route link cannot be opened here. Delivery pins are shown below."
              : "Odoo has not returned a road-route link for this trip. Delivery pins are shown below."
          }
        />
      ) : null}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <RiderText style={{ fontWeight: "700" }}>Delivery map</RiderText>
        <RiderButton label="Fit stops" variant="ghost" onPress={fit} />
      </View>
      <View
        style={{
          height: 290,
          overflow: "hidden",
          borderRadius: 16,
          borderWidth: 1,
          borderColor: c.line,
        }}
      >
        <MapView
          ref={map}
          style={{ flex: 1 }}
          initialRegion={riderMapRegion(points)}
          onMapReady={() => setReady(true)}
          showsUserLocation={false}
          showsMyLocationButton={false}
          showsPointsOfInterests={false}
          toolbarEnabled={false}
        >
          {points.map((point) => (
            <Marker
              key={point.id}
              coordinate={point}
              title={`Stop ${point.number}`}
              description={point.title}
              pinColor={point.state === "done" ? c.success : c.action}
            >
              <View
                style={{
                  backgroundColor:
                    point.state === "done" ? c.success : c.action,
                  borderRadius: 18,
                  width: 34,
                  height: 34,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 2,
                  borderColor: "#FFFFFF",
                }}
              >
                <RiderText style={{ color: "#FFFFFF", fontWeight: "700" }}>
                  {point.number}
                </RiderText>
              </View>
            </Marker>
          ))}
        </MapView>
      </View>
      <RiderText style={{ color: c.secondary, fontSize: 13 }}>
        Tap a pin for its stop number and address. {points.length} of{" "}
        {stops.length} stops have map locations.
      </RiderText>
    </View>
  );
}
