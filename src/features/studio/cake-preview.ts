import { sceneJson, type CakeSceneConfig } from "./cake-scene";

/** Accept only a bounded PNG for the design that is currently on screen. */
export function cakePreviewImage(
  value: unknown,
  current: CakeSceneConfig,
): string | null {
  if (!value || typeof value !== "object") return null;
  const message = value as { type?: unknown; key?: unknown; uri?: unknown };
  return message.type === "cake-preview" &&
    message.key === sceneJson(current) &&
    typeof message.uri === "string" &&
    message.uri.length <= 2_000_000 &&
    /^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(message.uri)
    ? message.uri
    : null;
}
