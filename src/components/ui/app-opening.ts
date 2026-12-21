// The launch overlay and Home sit in different navigation trees. Publish a
// unique opening only once the artwork has finished leaving the screen.
import { useSyncExternalStore } from "react";
let generation = 0;
let ready = 0;
const listeners = new Set<() => void>();
function update(value: number) {
  if (ready === value) return;
  ready = value;
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function beginOpening() {
  const current = ++generation;
  update(0);
  return () => {
    if (current === generation) update(current);
  };
}
export const currentOpening = () => ready;
export function useAppOpening() {
  return useSyncExternalStore(subscribe, currentOpening, () => 0);
}
