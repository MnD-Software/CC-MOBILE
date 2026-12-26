import { useEffect, useMemo, useRef } from "react";
import { WebView } from "react-native-webview";
import { cakeSceneUpdate, sceneJson, type CakeSceneConfig } from "./cake-scene";
import { cakePreviewImage } from "./cake-preview";

/**
 * The scene HTML is loaded once per mount; later design changes are injected
 * so the cake animates in place instead of reloading (and flashing).
 */
export function ModelScene({
  html,
  transparent = false,
  config,
  onUnavailable,
  onPreviewImage,
  captureRequest,
  onPortraitReady,
  onCaptureFailed,
}: {
  html: string;
  transparent?: boolean;
  config: CakeSceneConfig;
  /** WebGL could not start or the GPU dropped the context. */
  onUnavailable?: () => void;
  onPreviewImage?: (uri: string) => void;
  /** Portraits capture only on demand. Ordinary previews still update automatically. */
  captureRequest?: number;
  onPortraitReady?: () => void;
  onCaptureFailed?: () => void;
}) {
  const view = useRef<WebView<object>>(null);
  const source = useMemo(() => ({ html }), [html]);
  const loaded = useRef(false);
  const latest = useRef(config);
  latest.current = config;
  useEffect(() => {
    if (loaded.current) view.current?.injectJavaScript(cakeSceneUpdate(config));
  }, [config]);
  useEffect(() => {
    if (!onPreviewImage) return;
    if (captureRequest !== undefined) {
      if (captureRequest && loaded.current)
        view.current?.injectJavaScript(
          `window.cakeSnapshot&&window.cakeSnapshot(${JSON.stringify(sceneJson(latest.current))});true;`,
        );
      return;
    }
    const timer = setTimeout(() => {
      if (loaded.current)
        view.current?.injectJavaScript(
          `window.cakeSnapshot&&window.cakeSnapshot(${JSON.stringify(sceneJson(config))});true;`,
        );
    }, 800);
    return () => clearTimeout(timer);
  }, [config, onPreviewImage, captureRequest]);
  return (
    <WebView
      ref={view}
      source={source}
      originWhitelist={["about:blank"]}
      onShouldStartLoadWithRequest={(r) => r.url === "about:blank"}
      onLoadEnd={() => {
        loaded.current = true;
        view.current?.injectJavaScript(cakeSceneUpdate(latest.current));
        if (captureRequest !== undefined) onPortraitReady?.();
        else if (onPreviewImage)
          view.current?.injectJavaScript(
            `window.cakeSnapshot&&window.cakeSnapshot(${JSON.stringify(sceneJson(latest.current))});true;`,
          );
      }}
      onMessage={(event) => {
        if (event.nativeEvent.data === "cake-capture-failed")
          onCaptureFailed?.();
        else if (event.nativeEvent.data === "cake-webgl-unavailable")
          onUnavailable?.();
        else
          try {
            const image = cakePreviewImage(
              JSON.parse(event.nativeEvent.data),
              latest.current,
            );
            if (image) onPreviewImage?.(image);
          } catch {}
      }}
      // An out-of-memory renderer kill on budget Android falls back the same way.
      onRenderProcessGone={() => onUnavailable?.()}
      onContentProcessDidTerminate={() => onUnavailable?.()}
      javaScriptEnabled
      // The message input is native. Only the parent resizes for the keyboard.
      removeIosKeyboardObserver
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      scrollEnabled={false}
      bounces={false}
      allowsInlineMediaPlayback={false}
      setSupportMultipleWindows={false}
      style={{
        flex: 1,
        backgroundColor: transparent ? "transparent" : config.backdrop[1],
      }}
    />
  );
}
