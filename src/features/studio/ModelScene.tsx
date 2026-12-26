import { createElement, useEffect, useRef } from "react";
import type { CakeSceneConfig } from "./cake-scene";
import { sceneJson } from "./cake-scene";
import { cakePreviewImage } from "./cake-preview";

/** Web preview: a sandboxed iframe that receives live design updates. */
export function ModelScene({
  html,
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
  onUnavailable?: () => void;
  onPreviewImage?: (uri: string) => void;
  /** Portraits capture only on demand. Ordinary previews still update automatically. */
  captureRequest?: number;
  onPortraitReady?: () => void;
  onCaptureFailed?: () => void;
}) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const latest = useRef(config);
  latest.current = config;
  const send = () =>
    frame.current?.contentWindow?.postMessage(
      { type: "cake-config", config: latest.current },
      "*",
    );
  useEffect(send, [config]);
  const fallback = useRef(onUnavailable);
  fallback.current = onUnavailable;
  const failure = useRef(onCaptureFailed);
  failure.current = onCaptureFailed;
  const preview = useRef(onPreviewImage);
  preview.current = onPreviewImage;
  const capture = () =>
    frame.current?.contentWindow?.postMessage(
      { type: "cake-snapshot-request", key: sceneJson(latest.current) },
      "*",
    );
  useEffect(() => {
    if (!onPreviewImage) return;
    if (captureRequest !== undefined) {
      if (captureRequest) capture();
      return;
    }
    const timer = setTimeout(capture, 800);
    return () => clearTimeout(timer);
  }, [config, onPreviewImage, captureRequest]);
  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      if (
        event.source === frame.current?.contentWindow &&
        event.data?.type === "cake-webgl-unavailable"
      )
        fallback.current?.();
      if (event.data === "cake-capture-failed") failure.current?.();
      const image = cakePreviewImage(event.data, latest.current);
      if (image) preview.current?.(image);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);
  return createElement("iframe", {
    ref: frame,
    srcDoc: html,
    onLoad: () => {
      send();
      if (captureRequest !== undefined) onPortraitReady?.();
      else if (preview.current) capture();
    },
    title: "Interactive 3D cake design illustration",
    sandbox: "allow-scripts",
    style: { border: 0, width: "100%", height: "100%", display: "block" },
  });
}
