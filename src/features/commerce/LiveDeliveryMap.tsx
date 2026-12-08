import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { env } from "@/config/env";
import type { LiveMapProps } from "./live-tracking";
import { TrackingMapStatus } from "./TrackingMapStatus";

export function LiveDeliveryMap({ position, destination }: LiveMapProps) {
  const frame = useRef<WebView<{}>>(null);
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
  const latest = useRef({ type: "cakecity-live-map", position, destination });
  latest.current = { type: "cakecity-live-map", position, destination };
  const update = () =>
    frame.current?.injectJavaScript(
      `window.renderTracking && window.renderTracking(${JSON.stringify(latest.current)});true;`,
    );
  useEffect(update, [
    position?.latitude,
    position?.longitude,
    position?.recorded_at,
    position?.stale,
    destination?.latitude,
    destination?.longitude,
  ]);
  const url = env.apiUrl + "/v1/delivery-tracking/map?v=20261201";
  return (
    <View style={{ height: 300, borderRadius: 24, overflow: "hidden" }}>
      <WebView<{}>
        key={attempt}
        ref={frame}
        source={{ uri: url }}
        style={{ flex: 1 }}
        javaScriptEnabled
        applicationNameForUserAgent="CakeCity"
        mixedContentMode="never"
        allowFileAccess={false}
        setSupportMultipleWindows={false}
        onError={() => setState("error")}
        onHttpError={() => setState("error")}
        onLoadEnd={update}
        onMessage={(event) => {
          try {
            const message = JSON.parse(event.nativeEvent.data);
            if (message.type === "cakecity-map-error") setState("error");
            if (message.type === "cakecity-map-ready") {
              setState("ready");
              update();
            }
          } catch {}
        }}
        onShouldStartLoadWithRequest={(request) =>
          request.url === url || request.url === "about:blank"
        }
      />
      <TrackingMapStatus
        state={state}
        retry={() => setAttempt((value) => value + 1)}
      />
    </View>
  );
}
