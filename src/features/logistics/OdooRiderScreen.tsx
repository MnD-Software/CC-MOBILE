import { OrderDateField } from "@/features/commerce/OrderDateField";
import { RiderPortrait } from "./RiderPortrait";
import {
  RiderShell,
  RiderButton as Button,
  RiderInput as Input,
  RiderText as Text,
  RiderFeedback as Feedback,
  RiderNotice as Notice,
  RiderSection as Disclosure,
  RiderHeading,
  RiderIconButton,
  RiderNavigation,
  RiderFilters,
  RiderTripList,
  RiderTripOverview,
  RiderStopCard,
  RiderEarningsSummary,
  RiderEarningRow,
  RiderRefreshStatus,
} from "./RiderUI";
import { riderDirectionsUrl, riderMapPoints } from "./rider-map-model";
import { Redirect, router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Image, Linking, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system/legacy";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useToast } from "@/components/ui/Commerce";
import {
  startOdooLocation,
  prepareOdooLocation,
  stopOdooLocation,
  clearOdooTripData,
  flushOdooLocations,
} from "@/native/odoo-rider-location";
import {
  riderApi,
  showsTripPay,
  riderRequest,
  riderSession,
  clearRiderSession,
  RiderApiError,
  odooRiderReadOnly,
  type RiderSession,
  type OdooTrip,
  type OdooStop,
  type RiderProfile,
} from "./odoo-rider-api";

const cash = (v: number) => `KES ${v.toLocaleString("en-KE")}`;

export function OdooRiderScreen() {
  const [session, setSession] = useState<RiderSession | null>();
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const cache = useQueryClient();
  const reset = async () => {
    await stopOdooLocation();
    await clearRiderSession();
    const keys = (await AsyncStorage.getAllKeys()).filter(
      (key) =>
        key.startsWith("cakecity.odoo-proof.") ||
        key.startsWith("cakecity.odoo-gps."),
    );
    await AsyncStorage.multiRemove(keys);
    cache.removeQueries({ queryKey: ["odoo-rider"] });
    setSession(null);
    router.replace("/sign-in");
  };
  useEffect(() => {
    void riderSession()
      .then(setSession)
      .catch(() => setSession(null));
    return () => {
      cache.removeQueries({ queryKey: ["odoo-rider"] });
    };
  }, [cache]);
  if (session === null) return <Redirect href="/sign-in" />;
  return (
    <RiderShell
      name={session?.name}
      onProfile={() => setShowProfile(true)}
      portrait={
        session ? (
          <RiderPortrait
            key={session.id}
            session={session}
            visible={showProfile}
            close={() => setShowProfile(false)}
          />
        ) : null
      }
      signingOut={signingOut}
      onSignOut={() => {
        setSigningOut(true);
        void (async () => {
          try {
            await riderRequest("/logout", {});
          } catch {
            setError(
              "Signed out on this phone. The server could not confirm sign-out. Contact dispatch if this phone is shared.",
            );
          } finally {
            await reset();
            setSigningOut(false);
          }
        })();
      }}
    >
      {session === undefined ? (
        <Feedback loading />
      ) : (
        <RiderTrips
          owner={session.id}
          name={session.name}
          onSignedOut={() => void reset()}
        />
      )}
      {odooRiderReadOnly ? (
        <Notice message="Preview mode. Viewing only. Trip updates are turned off." />
      ) : null}
      {error ? <Notice error message={error} /> : null}
    </RiderShell>
  );
}

function RiderTrips({
  owner,
  name,
  onSignedOut,
}: {
  owner: string;
  name: string;
  onSignedOut: () => void;
}) {
  const [scope, setScope] = useState("live");
  const [selectedPage, setPage] = useState<"trips" | "earnings">("trips");
  const [selected, setSelected] = useState<number | null>(null);
  const seen = useRef<Set<number> | null>(null);
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => sub.remove();
  }, []);
  const profile = useQuery({
    queryKey: ["odoo-rider", owner, "me"],
    queryFn: riderApi.me,
    gcTime: 0,
    retry: false,
  });
  const showPay = !profile.isError && showsTripPay(profile.data);
  const page = showPay ? selectedPage : "trips";
  const trips = useQuery({
    queryKey: ["odoo-rider", owner, scope],
    queryFn: () => riderApi.trips(scope),
    refetchInterval: active ? 30000 : false,
    gcTime: 0,
    retry: false,
  });
  useEffect(() => {
    if (active) void trips.refetch();
  }, [active]);
  const toast = useToast();
  useEffect(() => {
    const e = trips.error ?? profile.error;
    if (e instanceof RiderApiError && [401, 403].includes(e.status))
      onSignedOut();
  }, [trips.error, profile.error]);
  useEffect(() => {
    if (scope !== "live" || !trips.data) return;
    const ids = new Set(trips.data.map((t) => t.id));
    if (seen.current && [...ids].some((id) => !seen.current!.has(id))) {
      toast("Dispatch assigned you a new trip. Check Your trips.");
    }
    seen.current = ids;
  }, [trips.data, scope, toast]);
  if (selected !== null && profile.data && !profile.isError)
    return (
      <OdooTripPanel
        id={selected}
        profile={profile.data}
        onBack={() => {
          setSelected(null);
          void trips.refetch();
        }}
        onSignedOut={onSignedOut}
      />
    );
  return (
    <>
      <RiderHeading
        title={page === "trips" ? "Your trips" : "Earnings"}
        caption={
          page === "trips"
            ? `Hello, ${name.trim().split(/\s+/)[0]}. Here's your dispatch list.`
            : "Your work. Your payments."
        }
        action={
          page === "trips" ? (
            <RiderIconButton
              icon="refresh-outline"
              label="Refresh trips"
              loading={trips.isFetching || profile.isFetching}
              onPress={() => {
                void trips.refetch();
                void profile.refetch();
              }}
            />
          ) : undefined
        }
      />
      {showPay ? <RiderNavigation page={page} onChange={setPage} /> : null}
      {page === "trips" ? (
        <>
          <RiderFilters scope={scope} onChange={setScope} />
          <RiderRefreshStatus
            fetching={trips.isFetching}
            updatedAt={trips.dataUpdatedAt}
          />
          {trips.isPending ? (
            <Feedback loading />
          ) : trips.isError ? (
            <Feedback
              error={trips.error}
              onRetry={() => void trips.refetch()}
            />
          ) : (
            <RiderTripList
              showPay={showPay}
              trips={trips.data}
              scope={scope}
              onSelect={setSelected}
            />
          )}
          {profile.isError ? (
            <Feedback
              error={profile.error}
              onRetry={() => void profile.refetch()}
            />
          ) : null}
        </>
      ) : (
        <OdooEarnings owner={owner} />
      )}
    </>
  );
}

function OdooTripPanel({
  id,
  profile,
  onBack,
  onSignedOut,
}: {
  id: number;
  profile: RiderProfile;
  onBack: () => void;
  onSignedOut: () => void;
}) {
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: ["odoo-rider", "trip", id],
    queryFn: () => riderApi.trip(id),
    refetchInterval: 30000,
    gcTime: 0,
    retry: false,
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState("");
  const [note, setNote] = useState("");
  const retryAt = useRef(0);
  const attempts = useRef(0);
  const retrying = useRef(false);
  const trip = query.data;
  useEffect(() => {
    const error = query.error;
    if (
      error instanceof RiderApiError &&
      [401, 403, 404].includes(error.status)
    ) {
      void stopOdooLocation();
      void clearOdooTripData(id);
      cache.removeQueries({ queryKey: ["odoo-rider", "trip", id] });
      if (error.status === 404) onBack();
      else onSignedOut();
    }
    if (trip?.state === "done") {
      void stopOdooLocation();
      void clearOdooTripData(id);
    }
  }, [trip?.state, query.error]);
  async function action(path: string, body: unknown = {}) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (path.endsWith("/start")) await prepareOdooLocation();
      const result =
        path === `/trips/${id}`
          ? { trip: await riderApi.trip(id), message: undefined }
          : await riderApi.action(path, body);
      cache.setQueryData(["odoo-rider", "trip", id], result.trip);
      if (result.message) setMessage(result.message);
      if (path.endsWith("/start")) {
        await startOdooLocation(id, result.trip.gps_interval_seconds);
      }
      if (result.trip.state === "done") {
        await stopOdooLocation();
        await clearOdooTripData(id);
      }
    } catch (e) {
      setError((e as Error).message);
      await query.refetch();
    } finally {
      setBusy(false);
    }
  }
  // Persist only a delivery proof payload, never customer contact/address data.
  async function retryProof() {
    const raw = await AsyncStorage.getItem("cakecity.odoo-proof." + id);
    if (!raw) {
      setMessage("No queued delivery proof.");
      return;
    }
    const saved = JSON.parse(raw) as {
      stop: number;
      orderBook?: boolean;
      body: { photo?: string };
    };
    const current = await riderApi.trip(id);
    if (
      current.stops?.some(
        (stop) => stop.id === saved.stop && stop.state === "done",
      )
    ) {
      await AsyncStorage.removeItem("cakecity.odoo-proof." + id);
      await query.refetch();
      return;
    }
    if (!saved.orderBook || !saved.body?.photo || "signature" in saved.body) {
      setMessage(
        "Take a new photo of the completed order book for this delivery.",
      );
      return;
    }
    const result = await riderApi.action(
      `/stops/${saved.stop}/deliver`,
      saved.body,
    );
    await AsyncStorage.removeItem("cakecity.odoo-proof." + id);
    cache.setQueryData(["odoo-rider", "trip", id], result.trip);
  }
  useEffect(() => {
    if (odooRiderReadOnly || trip?.state !== "started") return;
    const timer = setInterval(() => {
      if (retrying.current || Date.now() < retryAt.current) return;
      retrying.current = true;
      void flushOdooLocations(id)
        .then(retryProof)
        .then(() => {
          attempts.current = 0;
        })
        .catch((e) => {
          attempts.current += 1;
          retryAt.current =
            Date.now() + Math.min(300000, 15000 * 2 ** attempts.current);
          if (
            e instanceof RiderApiError &&
            [400, 401, 403, 404].includes(e.status)
          )
            retryAt.current = Number.POSITIVE_INFINITY;
        })
        .finally(() => {
          retrying.current = false;
        });
    }, 30000);
    return () => clearInterval(timer);
  }, [trip?.state, id]);
  return (
    <>
      <View style={{ alignSelf: "flex-start" }}>
        <Button
          label="All trips"
          variant="ghost"
          icon="arrow-back"
          onPress={onBack}
        />
      </View>
      {query.isPending ? (
        <Feedback loading />
      ) : query.isError ? (
        <Feedback error={query.error} onRetry={() => void query.refetch()} />
      ) : trip ? (
        <>
          <RiderHeading
            title="Trip details"
            caption="Pickup, stops and delivery updates"
            action={
              <RiderIconButton
                icon="refresh-outline"
                label="Refresh trip"
                loading={query.isFetching}
                disabled={busy}
                onPress={() => void query.refetch()}
              />
            }
          />
          <RiderRefreshStatus
            fetching={query.isFetching}
            updatedAt={query.dataUpdatedAt}
          />
          <RiderTripOverview trip={trip} showPay={showsTripPay(profile)} />
          {riderDirectionsUrl(trip.directions_url) ? (
            <Button
              label="Open route in Google Maps"
              icon="navigate-outline"
              variant="outline"
              onPress={() =>
                void Linking.openURL(
                  riderDirectionsUrl(trip.directions_url)!,
                ).catch(() =>
                  setError("Could not open maps. Please try again."),
                )
              }
            />
          ) : (
            <Notice message="The online route link is not available for this trip. You can open directions for individual stops below." />
          )}
          {trip.not_ready_stop_ids.length ? (
            <Notice
              message={`Wait for Kitchen. Stops not ready: ${trip.not_ready_stop_ids.join(", ")}`}
            />
          ) : null}
          {!odooRiderReadOnly && trip.state === "sent" ? (
            <>
              <Button
                label={trip.accepted ? "Trip accepted" : "Accept trip"}
                variant="outline"
                disabled={busy || trip.accepted}
                onPress={() => void action(`/trips/${id}/accept`)}
              />
              <Button
                label="Start trip"
                disabled={busy || !!trip.not_ready_stop_ids.length}
                onPress={() => void action(`/trips/${id}/start`)}
              />
            </>
          ) : null}
          <RiderHeading
            title="Delivery stops"
            caption={`${trip.done_count} of ${trip.stop_count} complete · Tap a stop for directions and delivery details`}
          />
          {trip.stops?.length ? (
            trip.stops.map((stop, index) => (
              <StopPanel
                key={stop.id}
                index={index}
                stop={stop}
                trip={trip}
                profile={profile}
                busy={busy}
                action={action}
              />
            ))
          ) : (
            <Notice message="Stop details have not loaded. Refresh this trip to check again." />
          )}
          {!odooRiderReadOnly && trip.state === "started" ? (
            <>
              <Disclosure
                title="Location & saved updates"
                icon="locate-outline"
              >
                <Button
                  label="Resume location sharing"
                  variant="outline"
                  onPress={() =>
                    void startOdooLocation(id, trip.gps_interval_seconds).catch(
                      (e) => setError(e.message),
                    )
                  }
                />
                <Button
                  label="Sync saved location & delivery proof"
                  variant="outline"
                  onPress={() =>
                    void flushOdooLocations(id)
                      .then(retryProof)
                      .catch((e) => setError(e.message))
                  }
                />
              </Disclosure>
              <Button
                label="Finish trip"
                disabled={
                  busy ||
                  trip.stops?.some((s) =>
                    ["planned", "en_route"].includes(s.state),
                  )
                }
                onPress={() =>
                  void (async () => {
                    try {
                      await flushOdooLocations(id);
                      await retryProof();
                      await action(`/trips/${id}/finish`);
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  })()
                }
              />
            </>
          ) : null}
          {!odooRiderReadOnly && trip.state !== "done" ? (
            <Disclosure
              title="Contact dispatch"
              icon="chatbubble-ellipses-outline"
            >
              {profile.choices.ask_kinds.map((c) => (
                <Button
                  key={c.code}
                  label={(ask === c.code ? "✓ " : "") + c.label}
                  variant="outline"
                  onPress={() => setAsk(c.code)}
                />
              ))}
              <Input
                label="Message for dispatch"
                value={note}
                onChangeText={setNote}
              />
              <Button
                label="Send request"
                disabled={!ask || busy}
                onPress={() =>
                  void (async () => {
                    let position: { lat?: number; lng?: number } = {};
                    if (
                      (await Location.requestForegroundPermissionsAsync())
                        .granted
                    ) {
                      const fix = await Location.getCurrentPositionAsync({});
                      position = {
                        lat: fix.coords.latitude,
                        lng: fix.coords.longitude,
                      };
                    }
                    await action(`/trips/${id}/ask`, {
                      kind: ask,
                      note,
                      ...position,
                    });
                  })().catch((e) => setError(e.message))
                }
              />
            </Disclosure>
          ) : null}
          {trip.requests.map((r) => (
            <Disclosure
              key={r.id}
              title={`${r.kind_label} ? ${r.state_label}`}
              icon="chatbubble-outline"
            >
              <Text>
                {r.kind_label} · {r.state_label}
              </Text>
              <Text>{r.note}</Text>
              <Text>
                {r.resolution || "Waiting for a response from dispatch."}
              </Text>
            </Disclosure>
          ))}
        </>
      ) : null}
      {error ? <Notice error message={error} /> : null}
      {message ? <Notice message={message} /> : null}
    </>
  );
}

function StopPanel({
  index,
  stop,
  trip,
  profile,
  busy,
  action,
}: {
  index: number;
  stop: OdooStop;
  trip: OdooTrip;
  profile: RiderProfile;
  busy: boolean;
  action: (path: string, body?: unknown) => Promise<void>;
}) {
  const showPay = showsTripPay(profile);
  const [photo, setPhoto] = useState("");
  const [capturing, setCapturing] = useState(false);
  const [received, setReceived] = useState("");
  const [cashAmount, setCash] = useState("");
  const [method, setMethod] = useState("");
  const [reference, setReference] = useState("");
  const [kind, setKind] = useState("");
  const [reason, setReason] = useState("");
  const [km, setKm] = useState("");
  const [error, setError] = useState("");
  const delivering = useRef(false);
  useEffect(() => {
    setPhoto("");
    setReceived("");
    setReference("");
  }, [stop.id, stop.state]);
  const open =
    !odooRiderReadOnly && trip.state === "started" && stop.state === "en_route";
  const takePhoto = async () => {
    if (capturing || busy || delivering.current) return;
    setError("");
    setCapturing(true);
    const files = new Set<string>();
    try {
      if (!(await ImagePicker.requestCameraPermissionsAsync()).granted)
        throw new Error(
          "Allow camera access to photograph the completed order book.",
        );
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.9,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      files.add(asset.uri);
      const scale = Math.min(1, 1600 / Math.max(asset.width, asset.height));
      const shrunk = await ImageManipulator.manipulateAsync(
        asset.uri,
        scale < 1
          ? [
              {
                resize: {
                  width: Math.round(asset.width * scale),
                  height: Math.round(asset.height * scale),
                },
              },
            ]
          : [],
        {
          compress: 0.76,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        },
      );
      files.add(shrunk.uri);
      if (!shrunk.base64)
        throw new Error("The photo could not be saved. Take it again.");
      setPhoto("data:image/jpeg;base64," + shrunk.base64);
    } finally {
      await Promise.all(
        [...files]
          .filter((uri) => uri.startsWith("file:"))
          .map((uri) =>
            FileSystem.deleteAsync(uri, { idempotent: true }).catch(
              () => undefined,
            ),
          ),
      );
      setCapturing(false);
    }
  };
  const deliver = async () => {
    setError("");
    if (!photo) {
      setError(
        "Photograph the customer's completed order-book entry before confirming delivery.",
      );
      return;
    }
    if (
      (stop.cash_to_collect ?? 0) > 0 &&
      (!cashAmount.trim() ||
        !Number.isFinite(Number(cashAmount)) ||
        Number(cashAmount) < 0 ||
        !method ||
        (method === "mpesa" && !reference.trim()) ||
        (Number(cashAmount) < stop.cash_to_collect! && !reference.trim()))
    ) {
      setError(
        "Enter the amount, collection method, and M-Pesa reference or shortfall note.",
      );
      return;
    }
    const body: Record<string, unknown> = {
      received_by: received,
      photo,
      ...((stop.cash_to_collect ?? 0) > 0
        ? {
            cash_collected: Number(cashAmount),
            cash_method: method,
            cash_reference: reference,
          }
        : {}),
    };
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.granted) {
      const fix = await Location.getCurrentPositionAsync({});
      body.lat = fix.coords.latitude;
      body.lng = fix.coords.longitude;
    }
    // One durable queued proof per stop. Resolve uncertain results by re-reading the trip before retry.
    const key = "cakecity.odoo-proof." + trip.id;
    const pending = await AsyncStorage.getItem(key);
    if (pending) {
      const latest = await riderApi.trip(trip.id);
      if (latest.stops?.some((s) => s.id === stop.id && s.state === "done")) {
        await AsyncStorage.removeItem(key);
        await action(`/trips/${trip.id}`);
        return;
      }
    }
    if (pending && JSON.parse(pending).stop !== stop.id)
      throw new Error(
        "Send the previously queued delivery proof before closing another stop.",
      );
    await AsyncStorage.setItem(
      key,
      JSON.stringify({ stop: stop.id, orderBook: true, body }),
    );
    try {
      await riderApi.action(`/stops/${stop.id}/deliver`, body);
    } catch (error) {
      if (error instanceof RiderApiError && error.status === 400)
        await AsyncStorage.removeItem(key);
      throw error;
    }
    await AsyncStorage.removeItem(key);
    setPhoto("");
    setReceived("");
    await action(`/trips/${trip.id}`);
  };
  return (
    <RiderStopCard stop={stop} index={index} showPay={showPay}>
      {showPay && stop.review_state && stop.review_state !== "none" ? (
        <Text>{stop.review_state.replaceAll("_", " ")}</Text>
      ) : null}
      {trip.state !== "done" ? (
        <>
          <Text>{stop.items}</Text>
          <Text>{typeof stop.note === "string" ? stop.note : ""}</Text>
          {stop.contacts
            ?.filter((c) => c.phone.trim())
            .map((c, i) => (
              <Button
                key={i}
                label={`${c.role}: ${c.name}`}
                variant="outline"
                onPress={() =>
                  void Linking.openURL("tel:" + c.phone.replace(/[^+0-9]/g, ""))
                }
              />
            ))}
          {riderMapPoints([stop]).length ? (
            <Button
              label="Open directions in Google Maps"
              icon="navigate-outline"
              variant="outline"
              onPress={() =>
                void Linking.openURL(
                  `https://www.google.com/maps/dir/?api=1&destination=${stop.lat},${stop.lng}`,
                ).catch(() =>
                  setError("Could not open maps. Please try again."),
                )
              }
            />
          ) : null}
        </>
      ) : null}
      {open ? (
        <>
          <Input
            label="Received by"
            value={received}
            onChangeText={setReceived}
          />
          <Text>
            Ask the customer to fill in the order book. Photograph only their
            completed entry and check that it?s readable.
          </Text>
          {photo ? (
            <Image
              source={{ uri: photo }}
              accessibilityLabel="Completed order-book entry"
              resizeMode="contain"
              style={{ width: "100%", height: 150, borderRadius: 12 }}
            />
          ) : null}
          <Button
            label={photo ? "Retake order-book photo" : "Photograph order book"}
            icon="camera-outline"
            loading={capturing}
            disabled={busy || capturing}
            onPress={() => void takePhoto().catch((e) => setError(e.message))}
          />
          {(stop.cash_to_collect ?? 0) > 0 ? (
            <>
              <Text>Collect {cash(stop.cash_to_collect!)}</Text>
              <Input
                label="Amount collected (KES)"
                value={cashAmount}
                onChangeText={setCash}
                keyboardType="decimal-pad"
              />
              {profile.choices.cash_methods.map((c) => (
                <Button
                  key={c.code}
                  label={(method === c.code ? "✓ " : "") + c.label}
                  variant="outline"
                  onPress={() => setMethod(c.code)}
                />
              ))}
              <Input
                label="M-Pesa reference / shortfall note"
                value={reference}
                onChangeText={setReference}
              />
            </>
          ) : null}
          <Button
            label="Confirm delivery"
            disabled={busy || capturing || !photo}
            onPress={() => {
              if (delivering.current) return;
              delivering.current = true;
              void deliver()
                .catch((e) => setError(e.message))
                .finally(() => {
                  delivering.current = false;
                });
            }}
          />
          <Disclosure title="Unable to deliver" icon="alert-circle-outline">
            {profile.choices.fail_kinds.map((c) => (
              <Button
                key={c.code}
                label={(kind === c.code ? "✓ " : "") + c.label}
                variant="outline"
                onPress={() => setKind(c.code)}
              />
            ))}
            <Input label="Reason" value={reason} onChangeText={setReason} />
            <Button
              label="Report not delivered"
              disabled={!kind || busy || (kind === "other" && !reason.trim())}
              onPress={() =>
                void action(`/stops/${stop.id}/fail`, { kind, reason })
              }
            />
          </Disclosure>
          {showPay ? (
            <Disclosure
              title="Claim additional distance"
              icon="speedometer-outline"
            >
              <Input
                label="Distance travelled (km)"
                value={km}
                onChangeText={setKm}
                keyboardType="decimal-pad"
              />
              <Input
                label="Reason for distance claim"
                value={reason}
                onChangeText={setReason}
              />
              <Button
                label="Submit for dispatch review"
                disabled={
                  busy ||
                  !Number.isFinite(Number(km)) ||
                  Number(km) <= 0 ||
                  !reason.trim()
                }
                onPress={() =>
                  void action(`/stops/${stop.id}/claim`, {
                    km: Number(km),
                    note: reason,
                  })
                }
              />
            </Disclosure>
          ) : null}
        </>
      ) : null}
      {error ? <Notice error message={error} /> : null}
    </RiderStopCard>
  );
}

function OdooEarnings({ owner }: { owner: string }) {
  const today = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(today.slice(0, 8) + "01");
  const [to, setTo] = useState(today);
  const query = useQuery({
    queryKey: ["odoo-rider", owner, "earnings", from, to],
    queryFn: () => riderApi.earnings(from, to),
    gcTime: 0,
    retry: false,
    enabled:
      from <= to &&
      /^\d{4}-\d{2}-\d{2}$/.test(from) &&
      /^\d{4}-\d{2}-\d{2}$/.test(to),
  });
  return (
    <>
      <RiderHeading
        title="Payment overview"
        action={
          <RiderIconButton
            icon="refresh-outline"
            label="Refresh earnings"
            loading={query.isFetching}
            onPress={() => {
              if (from <= to) void query.refetch();
            }}
          />
        }
      />
      <RiderRefreshStatus
        fetching={query.isFetching}
        updatedAt={query.dataUpdatedAt}
      />
      <Disclosure title="Choose a date range" icon="calendar-outline">
        <OrderDateField label="From" value={from} onChange={setFrom} />
        <OrderDateField label="To" value={to} onChange={setTo} />
      </Disclosure>
      {from > to ? (
        <Text>Choose an end date on or after the start date.</Text>
      ) : query.isPending ? (
        <Feedback loading />
      ) : query.isError ? (
        <Feedback error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <RiderEarningsSummary
            total={query.data.total}
            paid={query.data.paid}
            pending={query.data.pending}
            underReview={query.data.under_review}
          />
          <RiderHeading title="Payment activity" caption={from + " to " + to} />
          {query.data.stops.length ? (
            query.data.stops.map((stop, index) => (
              <RiderEarningRow
                key={index}
                {...stop}
                reviewState={stop.review_state}
              />
            ))
          ) : (
            <Notice message="No earnings recorded for this date range." />
          )}
        </>
      )}
    </>
  );
}
