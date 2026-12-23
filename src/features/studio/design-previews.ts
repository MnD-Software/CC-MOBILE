import AsyncStorage from "@react-native-async-storage/async-storage";

type Draft = { id: string; updated_at: string };
type Previews = Record<string, { at: string; uri: string | null }>;
const key = "cakecity.design-previews.v1";
let memory: { owner: string; images: Previews } | undefined;
let writes = Promise.resolve();

// Keep a single bounded gallery on disk, separate from the editable designs.
export function matchingPreviews(images: Previews, drafts: readonly Draft[]) {
  const visible: Previews = {};
  let remaining = 1_200_000;
  for (const draft of drafts) {
    const item = images[draft.id];
    if (
      item?.at !== draft.updated_at ||
      typeof item.uri !== "string" ||
      item.uri.length > remaining ||
      !/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(item.uri)
    )
      continue;
    visible[draft.id] = item;
    remaining -= item.uri.length;
  }
  return visible;
}

export function warmPreviews(owner: string, drafts: readonly Draft[]) {
  return memory?.owner === owner ? matchingPreviews(memory.images, drafts) : {};
}

export async function readPreviews(owner: string, drafts: readonly Draft[]) {
  try {
    const cached =
      memory ?? JSON.parse((await AsyncStorage.getItem(key)) ?? "null");
    if (cached?.owner === owner && cached.images)
      return matchingPreviews(cached.images, drafts);
  } catch {
    /* Invalid or evicted previews are regenerated from the design. */
  }
  return {};
}

export function savePreviews(
  owner: string,
  drafts: readonly Draft[],
  images: Previews,
) {
  const next = { owner, images: matchingPreviews(images, drafts) };
  memory = next;
  writes = writes
    .then(async () => {
      if (memory !== next) return;
      await AsyncStorage.setItem(key, JSON.stringify(next));
    })
    .catch(() => undefined);
}

export function clearPreviews() {
  memory = undefined;
  const removal = writes.then(async () => {
    await AsyncStorage.removeItem(key);
    if ((await AsyncStorage.getItem(key)) != null)
      throw new Error("Design preview cache still present.");
  });
  // Keep subsequent saves usable while allowing Settings to report this failure.
  writes = removal.catch(() => undefined);
  return removal;
}
