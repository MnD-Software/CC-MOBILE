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
  RiderGuide,
  RiderStopCard,
  RiderEarningsSummary,
  RiderEarningRow,
  RiderRefreshStatus,
} from "./RiderUI";
import { riderDirectionsUrl, riderMapPoints } from "./rider-map-model";
import { Redirect, router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, BackHandler, Image, Linking, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system/legacy";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRideAlerts } from "./RiderAlerts";
import { disablePhoneAlerts } from "@/native/rider-alerts";
import { asRide, nextStop, pickupHold, dispatchOrder } from "./rider-guide";
import type { ReactNode } from "react";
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
  riderQueueKey,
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
    if (session) await disablePhoneAlerts(session.id).catch(() => undefined);
    await stopOdooLocation().catch(() => undefined);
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
  const shell = (body: ReactNode, alert?: ReactNode, scrollKey?: string) => (
    <RiderShell
      alert={alert}
      scrollKey={scrollKey}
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
      {body}
      {odooRiderReadOnly ? (
        <Notice message="Preview mode. Viewing only. Trip updates are turned off." />
      ) : null}
      {error ? <Notice error message={error} /> : null}
    </RiderShell>
  );
  return session ? (
    <RiderTrips
      key={session.id}
      shell={shell}
      owner={session.id}
      name={session.name}
      onSignedOut={() => void reset()}
    />
  ) : (
    shell(<Feedback loading />)
  );
}

function RiderTrips({
  shell,
  owner,
  name,
  onSignedOut,
}: {
  shell: (body: ReactNode, alert: ReactNode, key: string) => ReactNode;
  owner: string;
  name: string;
  onSignedOut: () => void;
}) {
  const [scope, setScope] = useState("live");
  const [selectedPage, setPage] = useState<"trips" | "earnings">("trips");
  const [selected, setSelected] = useState<number | null>(null);

  const [active, setActive] = useState(AppState.currentState !== "background");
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

  function useQueue(filter: string, interval: number) {
    const visible = scope === filter && page === "trips" && selected === null;
    return useQuery({
      queryKey: ["odoo-rider", owner, filter],
      queryFn: () => riderApi.trips(filter, false),
      enabled: active && (filter !== "past" || visible),
      refetchInterval:
        active && (filter !== "past" || visible) ? interval : false,
      gcTime: 0,
      retry: false,
      refetchOnMount: "always",
    });
  }
  const live = useQueue("live", 20000);
  const upcoming = useQueue("upcoming", 45000);
  const past = useQueue("past", 90000);
  const trips =
    scope === "past" ? past : scope === "upcoming" ? upcoming : live;
  // Only supplement the current run when the list omits its stops. Never block the list.
  const currentRun = live.data
    ?.filter((t) => t.state === "started")
    .sort(dispatchOrder)[0];
  const run = useQuery({
    queryKey: ["odoo-rider", owner, "current-route", currentRun?.id],
    queryFn: () => riderApi.trip(currentRun!.id),
    enabled:
      active &&
      scope === "live" &&
      page === "trips" &&
      selected === null &&
      !!currentRun &&
      currentRun.stops?.length !== currentRun.stop_count,
    refetchInterval: 30000,
    staleTime: 15000,
    gcTime: 0,
    retry: false,
  });
  const detail = useQuery<OdooTrip>({
    queryKey: ["odoo-rider", "trip", selected],
    enabled: false,
    gcTime: 0,
  });
  const pending = new Map(
    [...(upcoming.data ?? []), ...(live.data ?? [])].map((t) => [t.id, t]),
  );
  if (
    detail.data &&
    pending.has(detail.data.id) &&
    detail.dataUpdatedAt >=
      (live.data?.some((t) => t.id === selected)
        ? live.dataUpdatedAt
        : upcoming.dataUpdatedAt)
  )
    pending.set(detail.data.id, detail.data);
  const current = run.data;
  if (
    current &&
    currentRun &&
    current.id === currentRun.id &&
    current.state === "started" &&
    current.done_count === currentRun.done_count &&
    current.stop_count === currentRun.stop_count &&
    currentRun.stops?.length !== currentRun.stop_count &&
    !run.isError &&
    selected === null
  )
    pending.set(current.id, { ...currentRun, stops: current.stops });
  const allRides = [...pending.values()]
    .filter((t) => t.state !== "done")
    .map(asRide);
  const alerts = useRideAlerts(
    owner,
    live.data || upcoming.data ? allRides : undefined,
    active,
    odooRiderReadOnly,
    !!live.data && !!upcoming.data,
  );
  useEffect(() => {
    const e = [
      run.error,
      live.error,
      upcoming.error,
      trips.error,
      profile.error,
    ].find((e) => e instanceof RiderApiError && [401, 403].includes(e.status));
    if (e) onSignedOut();
  }, [run.error, live.error, upcoming.error, trips.error, profile.error]);
  if (selected !== null && profile.data)
    return shell(
      <OdooTripPanel
        key={selected}
        id={selected}
        now={alerts.now}
        profile={profile.data}
        onBack={() => setSelected(null)}
        onSignedOut={onSignedOut}
      />,
      alerts.banner(),
      "detail-" + selected,
    );
  return shell(
    <>
      <RiderHeading
        title={page === "trips" ? "Your trips" : "Earnings"}
        caption={
          page === "trips"
            ? `Hello, ${name.trim().split(/\s+/)[0]}. Check trips when safely parked.`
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
                if (
                  currentRun &&
                  scope === "live" &&
                  currentRun.stops?.length !== currentRun.stop_count
                )
                  void run.refetch();
                if (scope !== "live") void live.refetch();
                if (scope !== "upcoming") void upcoming.refetch();
                void profile.refetch();
              }}
            />
          ) : undefined
        }
      />
      {page === "trips" ? alerts.controls : null}
      {live.isError || upcoming.isError ? (
        <Notice
          error
          message="Dispatch updates are delayed. Check your connection and refresh before leaving."
        />
      ) : null}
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
          ) : !trips.data ? (
            <Feedback
              error={trips.error}
              onRetry={() => void trips.refetch()}
            />
          ) : (
            <RiderTripList
              showPay={showPay}
              now={alerts.now}
              trips={
                scope === "live" && current
                  ? trips.data.map((t) => pending.get(t.id) ?? t)
                  : trips.data
              }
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
    </>,
    alerts.banner(profile.data ? (id) => setSelected(Number(id)) : undefined),
    page + "-" + scope,
  );
}

function OdooTripPanel({
  now,
  id,
  profile,
  onBack,
  onSignedOut,
}: {
  now: number;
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
  const next = trip && nextStop(trip);
  const hold = trip && pickupHold(trip);

  const [dispatchOpen, setDispatchOpen] = useState(false);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (dispatchOpen) setDispatchOpen(false);
      else if (!busy) onBack();
      return true;
    });
    return () => sub.remove();
  }, [dispatchOpen, busy, onBack]);

  useEffect(() => {
    if (trip)
      void cache.invalidateQueries({
        queryKey: ["odoo-rider"],
        predicate: (q) => ["live", "upcoming"].includes(String(q.queryKey[2])),
      });
  }, [trip?.state, trip?.accepted, trip?.done_count]);
  useEffect(() => {
    const error = query.error;
    if (
      error instanceof RiderApiError &&
      [401, 403, 404].includes(error.status)
    ) {
      void stopOdooLocation(id);
      void clearOdooTripData(id);
      cache.removeQueries({ queryKey: ["odoo-rider", "trip", id] });
      if (error.status === 404) onBack();
      else onSignedOut();
    }
    if (trip?.state === "done") {
      void stopOdooLocation(id);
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

      if (path.endsWith("/ask")) {
        setMessage(result.message || "Message sent to dispatch.");
        setNote("");
        setAsk("");
        setDispatchOpen(false);
      } else if (result.message) setMessage(result.message);
      if (path.endsWith("/start")) {
        await startOdooLocation(id, result.trip.gps_interval_seconds);
      }
      if (result.trip.state === "done") {
        await stopOdooLocation(id);
        await clearOdooTripData(id);
      }
    } catch (e) {
      setError((e as Error).message);
      await query.refetch();
    } finally {
      setBusy(false);
    }
  }
  async function sendRequest() {
    if (busy || !ask || !note.trim()) return;
    setBusy(true);
    try {
      const fix = await Location.getForegroundPermissionsAsync()
        .then((p) =>
          p.granted
            ? Location.getLastKnownPositionAsync({ maxAge: 60000 })
            : null,
        )
        .catch(() => null);
      await action(`/trips/${id}/ask`, {
        kind: ask,
        note: note.trim(),
        ...(fix ? { lat: fix.coords.latitude, lng: fix.coords.longitude } : {}),
      });
    } finally {
      setBusy(false);
    }
  }
  // Persist only a delivery proof payload, never customer contact/address data.
  async function retryProof(manual = false) {
    const raw = await AsyncStorage.getItem(riderQueueKey("proof", id));
    if (!raw) {
      if (manual) setMessage("No queued delivery proof.");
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
      await AsyncStorage.removeItem(riderQueueKey("proof", id));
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
    await AsyncStorage.removeItem(riderQueueKey("proof", id));
    cache.setQueryData(["odoo-rider", "trip", id], result.trip);
  }
  useEffect(() => {
    if (odooRiderReadOnly || trip?.state !== "started") return;
    const timer = setInterval(() => {
      if (retrying.current || Date.now() < retryAt.current) return;
      retrying.current = true;
      void flushOdooLocations(id)
        .then(() => retryProof())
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
          disabled={busy}
          label="All trips"
          variant="ghost"
          icon="arrow-back"
          onPress={onBack}
        />
      </View>
      {query.isPending ? (
        <Feedback loading />
      ) : !trip ? (
        <Feedback error={query.error} onRetry={() => void query.refetch()} />
      ) : (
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
          {query.isError ? (
            <Notice
              error
              message="Showing your last route. Refresh to confirm changes with dispatch."
            />
          ) : null}
          <RiderGuide trip={trip} now={now} />
          {hold ? (
            <View style={{ gap: 8 }}>
              <Notice
                message={[
                  "Waiting for release at " + hold.location,
                  ...hold.stops,
                  "Ask the pickup team or send these stops to dispatch.",
                ].join("\n")}
              />
              {!odooRiderReadOnly ? (
                <Button
                  variant="outline"
                  icon="chatbubble-ellipses-outline"
                  label="Report pickup delay"
                  disabled={busy}
                  onPress={() => {
                    const choices = profile.choices.ask_kinds;
                    const choice =
                      choices.find((c) =>
                        /kitchen|pickup|not ready|preparation/i.test(c.label),
                      ) ??
                      choices.find((c) => /delay/i.test(c.label)) ??
                      choices.find((c) => c.code === "other");
                    setAsk(choice?.code ?? "");
                    setNote(hold.message);
                    setDispatchOpen(true);
                  }}
                />
              ) : null}
            </View>
          ) : null}
          {!odooRiderReadOnly && trip.state === "sent" ? (
            <>
              {trip.accepted ? (
                <Button
                  label="Start trip"
                  icon="navigate-outline"
                  disabled={
                    busy ||
                    query.isError ||
                    !!trip.not_ready_stop_ids.length ||
                    !trip.stops?.length ||
                    trip.stop_count !== trip.stops.length
                  }
                  onPress={() => void action(`/trips/${id}/start`)}
                />
              ) : (
                <Button
                  label="Accept trip"
                  icon="checkmark-circle-outline"
                  disabled={busy}
                  onPress={() => void action(`/trips/${id}/accept`)}
                />
              )}
            </>
          ) : null}

          {trip.state === "started" && next && riderMapPoints([next]).length ? (
            <Button
              label="Navigate to next stop"
              icon="navigate-outline"
              onPress={() => {
                const stop = next;
                void Linking.openURL(
                  `https://www.google.com/maps/dir/?api=1&destination=${stop.lat},${stop.lng}`,
                ).catch(() =>
                  setError("Could not open maps. Please try again."),
                );
              }}
            />
          ) : null}
          {error ? <Notice error message={error} /> : null}
          {message ? <Notice message={message} /> : null}
          {!odooRiderReadOnly && trip.state !== "done" ? (
            <>
              <Button
                label={dispatchOpen ? "Hide message" : "Contact dispatch"}
                icon="chatbubble-ellipses-outline"
                variant="outline"
                onPress={() => setDispatchOpen(!dispatchOpen)}
              />
              {dispatchOpen ? (
                <View style={{ gap: 10 }}>
                  <Text>
                    Choose a delay estimate if needed, then review your message.
                  </Text>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                  >
                    {[10, 20, 30].map((minutes) => (
                      <Button
                        key={minutes}
                        style={{ flexGrow: 1 }}
                        label={"+" + minutes + " min"}
                        variant="outline"
                        onPress={() => {
                          const choices = profile.choices.ask_kinds;
                          const choice =
                            choices.find((c) =>
                              /\b(delay(ed)?|late|traffic)\b/i.test(c.label),
                            ) ?? choices.find((c) => c.code === "other");
                          setAsk(choice?.code ?? "");
                          setNote(
                            "I expect to be about " +
                              minutes +
                              " minutes late. Please update the recipient.",
                          );
                        }}
                      />
                    ))}
                  </View>
                  <Text>
                    {profile.choices.ask_kinds.length
                      ? "Choose a reason"
                      : "No request options available. Refresh your trips or contact your dispatcher directly."}
                  </Text>
                  {profile.choices.ask_kinds.map((c) => (
                    <Button
                      key={c.code}
                      icon={ask === c.code ? "checkmark-circle" : undefined}
                      label={c.label}
                      variant={ask === c.code ? "secondary" : "outline"}
                      onPress={() => setAsk(c.code)}
                    />
                  ))}
                  <Input
                    label="Message for dispatch"
                    value={note}
                    onChangeText={setNote}
                    multiline
                    maxLength={500}
                  />
                  <Button
                    label="Send request"
                    icon="send-outline"
                    disabled={!ask || busy || !note.trim()}
                    onPress={() => void sendRequest()}
                  />
                </View>
              ) : null}
            </>
          ) : null}
          <Disclosure
            title="Route summary"
            icon="map-outline"
            defaultOpen={trip.state !== "started"}
          >
            <RiderTripOverview trip={trip} showPay={showsTripPay(profile)} />
            {riderDirectionsUrl(trip.directions_url) ? (
              <Button
                label="View full route in Google Maps"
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
          </Disclosure>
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
                      .then(() => retryProof(true))
                      .catch((e) => setError(e.message))
                  }
                />
              </Disclosure>
              <Button
                label="Finish trip"
                disabled={
                  busy ||
                  !trip.stops?.length ||
                  trip.stops.length !== trip.stop_count ||
                  trip.stops.some((s) =>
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
          {trip.requests.map((r) => (
            <Disclosure
              key={r.id}
              title={`${r.kind_label} · ${r.state_label}`}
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
      )}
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
    const key = riderQueueKey("proof", trip.id);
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
    <RiderStopCard
      current={trip.state === "started" && nextStop(trip)?.id === stop.id}
      stop={stop}
      index={index}
      showPay={showPay}
    >
      {showPay && stop.review_state && stop.review_state !== "none" ? (
        <Text>{stop.review_state.replaceAll("_", " ")}</Text>
      ) : null}
      {trip.state !== "done" ? (
        <>
          {stop.items ? (
            <View style={{ gap: 6 }}>
              <Text style={{ fontWeight: "700" }}>Order items</Text>
              {stop.items
                .split(/\r?\n/)
                .map((item) => item.trim())
                .filter(Boolean)
                .map((item, i) => (
                  <Text key={i} style={{ lineHeight: 20 }}>
                    {item}
                  </Text>
                ))}
            </View>
          ) : null}
          {stop.note ? <Notice message={stop.note} /> : null}
          {stop.contacts
            ?.filter((c) => c.phone.trim())
            .map((c, i) => (
              <Button
                key={i}
                icon="call-outline"
                label={"Call " + (c.name || c.role || "contact")}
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
            completed entry and check that the photo is readable.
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
