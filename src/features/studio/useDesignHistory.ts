import { useState, useEffect } from "react";

type History<T> = {
  id: string;
  keys: string[];
  items: T[];
  at: number;
  time: number;
};
export function useDesignHistory<T>(
  id: string,
  current: T,
  apply: (value: T) => void,
) {
  const signature = JSON.stringify(current, (name, value) =>
    name === "variants" ? undefined : value,
  );
  const [history, set] = useState<History<T>>(() => ({
    id,
    keys: [signature],
    items: [current],
    at: 0,
    time: 0,
  }));
  useEffect(() => {
    if (id === history.id && signature === history.keys[history.at]) return;
    const time = Date.now();
    if (id !== history.id) {
      set({ id, keys: [signature], items: [current], at: 0, time: 0 });
      return;
    }
    // Merge rapid text/colour edits, but preserve the initial state.
    const end =
      history.at > 0 && time - history.time < 400 ? history.at : history.at + 1;
    const items = history.items.slice(0, end).slice(-29).concat([current]);
    set({
      id,
      keys: history.keys.slice(0, end).slice(-29).concat(signature),
      items,
      at: items.length - 1,
      time,
    });
  }, [history, signature, id, current]);
  function move(at: number) {
    if (id !== history.id || at < 0 || at >= history.items.length) return;
    apply(history.items[at]);
    set({ ...history, at, time: 0 });
  }
  return {
    undo: history.at > 0 ? () => move(history.at - 1) : undefined,
    redo:
      history.at < history.items.length - 1
        ? () => move(history.at + 1)
        : undefined,
  };
}
