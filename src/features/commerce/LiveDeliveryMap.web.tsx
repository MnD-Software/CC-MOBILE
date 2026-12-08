import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { TrackingMapStatus } from "./TrackingMapStatus";
import { env } from "@/config/env";
import type { LiveMapProps } from "./live-tracking";

export function LiveDeliveryMap({ position, destination }: LiveMapProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    setState("loading");
    const timer = setTimeout(
      () => setState((value) => (value === "loading" ? "error" : value)),
      18000,
    );
    return () => clearTimeout(timer);
  }, [attempt]);
  const origin = new URL(env.apiUrl).origin;
  const latest = useRef({ type: "cakecity-live-map", position, destination });
  latest.current = { type: "cakecity-live-map", position, destination };
  const send = () =>
    frame.current?.contentWindow?.postMessage(latest.current, origin);
  useEffect(send, [
    position?.latitude,
    position?.longitude,
    position?.recorded_at,
    position?.stale,
    destination?.latitude,
    destination?.longitude,
  ]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (
        event.origin === origin &&
        event.source === frame.current?.contentWindow &&
        ["cakecity-map-ready", "cakecity-map-error"].includes(event.data?.type)
      ) {
        setState(event.data.type === "cakecity-map-ready" ? "ready" : "error");
        if (event.data.type === "cakecity-map-ready") send();
      }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [origin]);
  return (
    <View style={{ height: 300, borderRadius: 24, overflow: "hidden" }}>
      <iframe
        key={attempt}
        title="Live delivery map"
        ref={frame}
        src={env.apiUrl + "/v1/delivery-tracking/map?v=20261201"}
        onLoad={send}
        style={{ border: 0, width: "100%", height: 300, borderRadius: 24 }}
        sandbox="allow-scripts allow-same-origin"
      />
      <TrackingMapStatus
        state={state}
        retry={() => setAttempt((value) => value + 1)}
      />
    </View>
  );
}
