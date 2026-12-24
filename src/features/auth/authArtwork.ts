import { Image, type ImageRef } from "expo-image";
import { AppState } from "react-native";

type Source = number | { uri: string };
const decoded = new Map<Source, ImageRef>();
let generation = 0;
const listeners = new Set<() => void>();
export function onArtworkReady(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function notify() {
  for (const listener of listeners) listener();
}
let warming: Promise<void> | undefined;

export function authArtwork<T extends Source>(source: T) {
  return decoded.get(source) ?? source;
}

// Keep only the small display versions. An unsupported format or memory warning
// falls back to the original bundled asset without delaying authentication.
export function preloadAuthArt(sources: readonly Source[]) {
  if (warming) return warming;
  const run = generation;
  const pending = [...new Set(sources)].filter(
    (source) => !decoded.has(source),
  );
  async function decode() {
    while (pending.length && run === generation) {
      const source = pending.shift()!;
      try {
        const ref = await Image.loadAsync(
          source,
          typeof source === "number"
            ? { maxWidth: 448, maxHeight: 448 }
            : undefined,
        );
        if (run === generation) decoded.set(source, ref);
      } catch {
        // A normal Image mount can retry this source.
      }
    }
  }
  warming = Promise.all([decode(), decode(), decode()]).then(() => {
    if (run === generation) {
      warming = undefined;
      notify();
    }
  });
  return warming;
}

export function clearAuthArt() {
  generation++;
  warming = undefined;
  decoded.clear();
  notify();
}
export function watchArtMemory() {
  const subscription = AppState.addEventListener("memoryWarning", clearAuthArt);
  return () => subscription.remove();
}
