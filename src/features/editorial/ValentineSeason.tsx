import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import { useTheme, ThemeScope } from "@/theme/ThemeProvider";
import { useAuth } from "@/auth/AuthProvider";
import { useQuery } from "@tanstack/react-query";
import { contentApi } from "./content";
import {
  seasonalPalette,
  valentinesFor,
  type Valentine,
} from "./valentine-season";

type HomeContent = {
  data?: Awaited<ReturnType<typeof contentApi.home>>;
  isError: boolean;
};
const Content = createContext<HomeContent>({ isError: false });
export const useHomeContent = () => useContext(Content);
const Season = createContext<Valentine[]>([]);
export const useValentines = () => useContext(Season);

export function ValentineCampaign({ children }: PropsWithChildren) {
  const { customer, restoring } = useAuth();
  const enabled = !restoring && (!customer || customer.role === "customer");
  // All customer screens share one campaign subscription and polling timer.
  const { data, isError } = useQuery({
    queryKey: ["editorial-campaigns", "home", customer?.id],
    queryFn: ({ signal }) => contentApi.home(signal),
    staleTime: 30_000,
    retry: 1,
    enabled,
    refetchInterval: enabled && customer ? 60_000 : false,
    refetchIntervalInBackground: false,
  });
  const content = useMemo(
    () => ({ data: enabled ? data : undefined, isError }),
    [enabled, data, isError],
  );
  const [now, setNow] = useState(Date.now);
  const stories = data?.campaigns;
  const entries = useMemo(
    () =>
      !enabled || isError
        ? []
        : valentinesFor(stories ?? [], Math.max(now, Date.now())),
    [enabled, stories, isError, now],
  );
  // Expire locally even with a cached response or when dispatch is offline.
  useEffect(() => {
    if (!entries.length) return;
    const end = Math.min(...entries.map((e) => Date.parse(e.story.ends_at)));
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.max(1, Math.min(2147483647, end - Date.now() + 1)),
    );
    return () => clearTimeout(timer);
  }, [entries]);
  return (
    <Content.Provider value={content}>
      <Season.Provider value={entries}>{children}</Season.Provider>
    </Content.Provider>
  );
}

export function ValentineSeason({ children }: PropsWithChildren) {
  const parent = useTheme();
  const entries = useValentines();
  const colors = useMemo(
    () =>
      entries.length && !parent.highContrast
        ? {
            ...parent.colors,
            ...seasonalPalette(parent.isDark, entries[0].story.creative),
          }
        : undefined,
    [entries, parent],
  );
  return <ThemeScope colors={colors}>{children}</ThemeScope>;
}
