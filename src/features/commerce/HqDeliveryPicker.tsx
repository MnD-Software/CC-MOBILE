import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import * as Location from "expo-location";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Commerce";
import { Disclosure } from "@/components/ui/Disclosure";
import { Text } from "@/components/ui/Typography";
import {
  appDelivery,
  type DeliveryPoint,
  type DeliveryRouteQuote,
  type DistanceOptions,
} from "./app-delivery";
import { DeliveryMap } from "./DeliveryMap";
import { money } from "./contracts";
import { useTheme } from "@/theme/ThemeProvider";
import { PickupBranchPicker } from "./PickupBranchPicker";

export function HqDeliveryPicker({
  options,
  fulfilment,
  onChange,
  onAddressSelect,
}: {
  options: DistanceOptions;
  fulfilment: "delivery" | "pickup";
  onChange: (quote: DeliveryRouteQuote | null) => void;
  onAddressSelect: (address: string) => void;
}) {
  const { colors } = useTheme();
  const detailStyle = { color: colors.muted, fontSize: 12, lineHeight: 19 };
  const [point, setPoint] = useState<DeliveryPoint | null>(null);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<
    (DeliveryPoint & { address: string })[]
  >([]);
  const [address, setAddress] = useState("");
  const [pickup, setPickup] = useState("");
  const [route, setRoute] = useState<DeliveryRouteQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [map, setMap] = useState(false);
  const generation = useRef(0);
  const latestChange = useRef(onChange);
  latestChange.current = onChange;
  useEffect(() => {
    generation.current++;
    setRoute(null);
    setBusy(false);
    setError("");
    latestChange.current(null);
    if (fulfilment === "pickup" && pickup && options.maps_ready) {
      void work(
        () => appDelivery.quote("pickup", null, pickup),
        (value) => {
          setRoute(value);
          latestChange.current(value);
        },
      );
    }
    return () => {
      generation.current++;
    };
  }, [fulfilment, options, pickup]);
  useEffect(() => {
    if (!route) return;
    const timer = setTimeout(
      () => {
        setRoute(null);
        latestChange.current(null);
        setError("This quote expired. Calculate the fee again to continue.");
      },
      Math.max(0, Date.parse(route.expires_at) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [route]);
  function changeDestination(
    value: DeliveryPoint | null,
    label = "",
    resolved = false,
  ) {
    generation.current++;
    setPoint(value);
    setAddress(label);
    if (resolved) onAddressSelect(label);
    setRoute(null);
    setBusy(false);
    onChange(null);
  }
  async function work<T>(action: () => Promise<T>, done: (value: T) => void) {
    const version = ++generation.current;
    setBusy(true);
    setError("");
    try {
      const result = await action();
      if (version === generation.current) done(result);
    } catch (e) {
      if (version === generation.current)
        setError(
          e instanceof Error ? e.message : "Location could not be confirmed.",
        );
    } finally {
      if (version === generation.current) setBusy(false);
    }
  }
  async function locate() {
    setSearch("");
    setResults([]);
    setPoint(null);
    setAddress("");
    onChange(null);
    setRoute(null);
    await work(
      async () => {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== "granted")
          throw Error(
            "Allow location access, search for an address, or choose a map pin.",
          );
        let timer: ReturnType<typeof setTimeout> | undefined;
        const position = await Promise.race([
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          }),
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () =>
                reject(
                  Error(
                    "Location is taking too long. Search for your destination or choose a map pin.",
                  ),
                ),
              15_000,
            );
          }),
        ]).finally(() => {
          if (timer) clearTimeout(timer);
        });
        return {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
      },
      (value) =>
        resolvePin(
          value,
          "Current location selected. Check your building and delivery entrance.",
        ),
    );
  }
  function confirm(destination = point) {
    setRoute(null);
    onChange(null);
    void work(
      () =>
        appDelivery.quote(
          fulfilment,
          destination,
          fulfilment === "pickup" ? pickup : null,
        ),
      (value) => {
        setRoute(value);
        onChange(value);
      },
    );
  }
  function resolvePin(value: DeliveryPoint, label: string) {
    changeDestination(value, label);
    if (!options.maps_ready) return;
    // A valid pin can be routed even when there is no street address.
    confirm(value);
    const version = generation.current;
    void appDelivery
      .resolve(value)
      .then(([match]) => {
        if (!match || generation.current !== version) return;
        setAddress(match.address);
        onAddressSelect(match.address);
      })
      .catch(() => {
        // Keep the pin and let the customer enter their building manually.
      });
  }
  function findLocations() {
    if (busy || search.trim().length < 3 || !options.maps_ready) return;
    void work(
      () => appDelivery.search(search.trim()),
      (value) => {
        setResults(value);
        if (!value.length)
          setError("No destination found. Try a nearby road or landmark.");
      },
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 14 }}>
        {options.preview ? "Test delivery from " : "Prepared at "}
        {options.origin_name}
      </Text>
      <Text style={detailStyle}>{options.origin_address}</Text>
      {fulfilment === "delivery" ? (
        <>
          <Text style={detailStyle}>
            KSh 100 + KSh 30 per road km
            {options.radius_km && !options.preview
              ? " · Within " + options.radius_km + " km"
              : ""}
          </Text>
          <Input
            label="Building, road or landmark"
            value={search}
            onChangeText={(value) => {
              changeDestination(null);
              setError("");
              setSearch(value);
              setResults([]);
            }}
            returnKeyType="search"
            onSubmitEditing={findLocations}
          />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button
              variant="outline"
              label="Use my location"
              accessibilityLabel="Use my current location"
              style={{ flex: 1, paddingHorizontal: 10 }}
              loading={busy}
              onPress={() => void locate()}
            />
            <Button
              variant="outline"
              label="Find destination"
              style={{ flex: 1, paddingHorizontal: 10 }}
              disabled={busy || search.trim().length < 3 || !options.maps_ready}
              onPress={findLocations}
            />
          </View>
          {results.map((value, i) => (
            <Button
              key={i}
              variant="ghost"
              label={value.address}
              onPress={() => {
                changeDestination(value, value.address, true);
                setResults([]);
                confirm(value);
              }}
            />
          ))}
          {options.map_picker_ready && (options.origin || point) ? (
            <Button
              variant="outline"
              label={
                point ? "Adjust delivery pin" : "Choose pin on Google Maps"
              }
              onPress={() => setMap(true)}
            />
          ) : null}
          {map ? (
            <DeliveryMap
              point={point}
              onClose={() => setMap(false)}
              onSelect={(value) => {
                resolvePin(
                  value,
                  "Map pin selected. Check your delivery entrance.",
                );
                setMap(false);
              }}
            />
          ) : null}
          {point ? (
            <Text selectable style={detailStyle}>
              {address} · {point.latitude.toFixed(5)},{" "}
              {point.longitude.toFixed(5)}
            </Text>
          ) : null}
        </>
      ) : (
        <>
          <Text style={detailStyle}>
            Choose your preferred Cake City branch. Transfers cost 50% of the
            applicable delivery fee from HQ.
          </Text>
          <PickupBranchPicker
            selected={pickup}
            branches={[...options.pickup_stores]}
            onSelect={(identity) => {
              generation.current++;
              setPickup(identity);
              setRoute(null);
              setBusy(false);
              onChange(null);
              if (identity === pickup) confirm(null);
            }}
          />
        </>
      )}
      {!options.maps_ready && (fulfilment === "delivery" || pickup !== "hq") ? (
        <Notice message="Maps setup is pending. Delivery and branch transport quotes need staff configuration." />
      ) : null}
      {error ? <Notice error message={error} /> : null}
      {(fulfilment === "delivery" && point && !route) ||
      (pickup && fulfilment === "pickup" && !route && !busy) ? (
        <Button
          variant="outline"
          label={
            fulfilment === "delivery"
              ? "Calculate delivery fee"
              : "Retry pickup transport quote"
          }
          loading={busy}
          disabled={
            busy ||
            (fulfilment === "delivery" && (!point || !options.maps_ready)) ||
            (fulfilment === "pickup" && (!pickup || !options.maps_ready))
          }
          onPress={() => confirm()}
        />
      ) : null}
      {fulfilment === "pickup" && busy ? (
        <Notice message="Calculating transport to your pickup branch…" />
      ) : null}
      {route ? (
        <View
          style={{
            gap: 3,
            borderRadius: 18,
            paddingHorizontal: 14,
            paddingVertical: 10,
            backgroundColor: colors.brandLight,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <Text
              style={{ flexShrink: 1, fontWeight: "700", color: colors.ink }}
            >
              {fulfilment === "pickup" ? "Transfer" : "Delivery"} ·{" "}
              {route.distance_meters / 1000} km
            </Text>
            <Text style={{ fontWeight: "800", color: colors.brandStrong }}>
              {money(route.fee_minor / 100)}
            </Text>
          </View>
          <Text style={detailStyle}>
            {route.rate} · Valid until{" "}
            {new Date(route.expires_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
