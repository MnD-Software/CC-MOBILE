import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { Platform, Pressable, View, useWindowDimensions } from "react-native";
import { PinkSimbaArtist } from "./PinkSimba";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { create } from "zustand";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { getStorageItem, setStorageItem } from "@/auth/secure-storage";
import { Text } from "@/components/ui/Typography";
import { ThemeScope, useTheme } from "@/theme/ThemeProvider";
import { clubApi } from "./club-api";
import {
  membershipSurface,
  membershipPagePalette,
  membershipCardPalette,
} from "./member-card";
import {
  cardColours,
  cardColourTier,
  hasFinalCard,
  parseCardColour,
  type CardColour,
} from "./card-colour";
import { usePathname } from "expo-router";
import {
  cardPages,
  cardPageForPath,
  parseCardPages,
  type CardPage,
} from "./card-pages";

const pageChoices = create<{
  values: Record<string, Partial<Record<CardPage, boolean>>>;
}>(() => ({ values: {} }));
function useCardPages() {
  const { customer } = useAuth();
  const owner = customer?.id || "guest";
  const values = pageChoices((s) => s.values[owner]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    if (owner !== "guest" && pageChoices.getState().values[owner] === undefined)
      void getStorageItem(`cakecity.card-pages.v1.${owner}`)
        .then((value) => {
          if (active && pageChoices.getState().values[owner] === undefined)
            pageChoices.setState((s) => ({
              values: { ...s.values, [owner]: parseCardPages(value) },
            }));
        })
        .catch(() => {
          if (active) setError(true);
        });
    return () => {
      active = false;
    };
  }, [owner]);
  function change(page: CardPage, enabled: boolean) {
    const next = { ...pageChoices.getState().values[owner], [page]: enabled };
    pageChoices.setState((s) => ({ values: { ...s.values, [owner]: next } }));
    const key = `pages:${owner}`;
    const write = (writes.get(key) ?? Promise.resolve())
      .catch(() => {})
      .then(() =>
        setStorageItem(`cakecity.card-pages.v1.${owner}`, JSON.stringify(next)),
      );
    writes.set(key, write);
    void write.then(() => setError(false)).catch(() => setError(true));
  }
  return { values, change, error };
}

const choices = create<{ values: Record<string, boolean> }>(() => ({
  values: {},
}));
const writes = new Map<string, Promise<void>>();
const colourChoices = create<{ values: Record<string, CardColour | null> }>(
  () => ({ values: {} }),
);
export function useCardColour(tier?: string) {
  const { customer } = useAuth();
  const owner = customer?.id || "guest";
  const choice = colourChoices((state) => state.values[owner]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setError(false);
    if (
      owner !== "guest" &&
      colourChoices.getState().values[owner] === undefined
    )
      void getStorageItem(`cakecity.card-colour.v1.${owner}`)
        .then((value) => {
          if (active && colourChoices.getState().values[owner] === undefined)
            colourChoices.setState((state) => ({
              values: {
                ...state.values,
                [owner]: parseCardColour(value) || null,
              },
            }));
        })
        .catch(() => {
          if (active) setError(true);
        });
    return () => {
      active = false;
    };
  }, [owner]);
  const canChoose = owner !== "guest" && hasFinalCard(tier);
  const choose = (value: CardColour) => {
    if (!canChoose || !parseCardColour(value)) return;
    colourChoices.setState((state) => ({
      values: { ...state.values, [owner]: value },
    }));
    const key = `colour:${owner}`;
    const write = (writes.get(key) || Promise.resolve())
      .catch(() => {})
      .then(() => setStorageItem(`cakecity.card-colour.v1.${owner}`, value));
    writes.set(key, write);
    void write.then(() => setError(false)).catch(() => setError(true));
  };
  return { tier: cardColourTier(tier, choice), canChoose, choose, error };
}
export function useClubAppearance() {
  const { customer } = useAuth();
  const owner = customer?.id ? String(customer.id) : "guest";
  const enabled = choices((s) => s.values[owner] ?? false);
  const [error, setError] = useState(false);
  const interacted = useRef<string | null>(null);
  useEffect(() => {
    let alive = true;
    setError(false);
    if (owner !== "guest" && choices.getState().values[owner] === undefined)
      void getStorageItem(`cakecity.club-colour.v1.${owner}`)
        .then((value) => {
          if (
            alive &&
            interacted.current !== owner &&
            choices.getState().values[owner] === undefined
          )
            choices.setState((s) => ({
              values: { ...s.values, [owner]: value === "1" },
            }));
        })
        .catch(() => {
          if (alive) setError(true);
        });
    return () => {
      alive = false;
    };
  }, [owner]);
  const setEnabled = (value: boolean) => {
    interacted.current = owner;
    choices.setState((s) => ({ values: { ...s.values, [owner]: value } }));
    if (owner === "guest") return;
    const write = (writes.get(owner) ?? Promise.resolve())
      .catch(() => {})
      .then(() =>
        setStorageItem(`cakecity.club-colour.v1.${owner}`, value ? "1" : "0"),
      );
    writes.set(owner, write);
    void write.then(() => setError(false)).catch(() => setError(true));
  };
  return { enabled, setEnabled, error };
}
const pageIcons = {
  club: "ribbon-outline",
  home: "home-outline",
  shop: "storefront-outline",
  orders: "receipt-outline",
  profile: "person-outline",
  diy: "brush-outline",
  checkout: "bag-handle-outline",
  forYou: "gift-outline",
} as const;
const colourIcons = {
  Silver: "ice-cream",
  Gold: "star",
  Diamond: "diamond",
  Platinum: "trophy",
} as const;
const destinations = [{ id: "club", label: "Club" }, ...cardPages] as const;

export function ClubAppearanceControl() {
  const { customer } = useAuth();
  const { colors, highContrast } = useTheme();
  const { enabled, setEnabled, error } = useClubAppearance();
  const pages = useCardPages();
  const query = useQuery({
    queryKey: ["club", customer?.id, null],
    queryFn: ({ signal }) => clubApi.overview(signal),
    enabled: !!customer,
    staleTime: 60000,
  });
  const colour = useCardColour(query.data?.tier);
  const { fontScale } = useWindowDimensions();
  const tileWidth = Math.ceil(132 * Math.max(1, fontScale));
  const palette = colour.tier
    ? membershipCardPalette(colour.tier, Platform.OS, highContrast)
    : undefined;
  const selectedCount =
    Number(enabled) +
    cardPages.filter((page) => pages.values?.[page.id]).length;

  return (
    <View style={{ gap: 14 }}>
      {colour.canChoose ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <PinkSimbaArtist animate={false} />
            <Text
              style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}
            >
              Card colour
            </Text>
          </View>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Membership colour"
            style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
          >
            {cardColours.map((value) => {
              const swatch = membershipCardPalette(
                value,
                Platform.OS,
                highContrast,
              );
              const selected = colour.tier === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityLabel={`${value} card colour`}
                  accessibilityState={{ checked: selected }}
                  onPress={() => colour.choose(value)}
                  style={({ pressed }) => ({
                    flexGrow: 1,
                    flexBasis: "46%",
                    minWidth: tileWidth,
                    maxWidth: "100%",
                    padding: 2,
                    borderRadius: 15,
                    borderWidth: 2,
                    borderColor: selected ? colors.brandStrong : "transparent",
                    opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <LinearGradient
                    colors={swatch.gradient}
                    locations={swatch.locations}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0.9 }}
                    style={{
                      flexGrow: 1,
                      flexDirection: "row",
                      gap: 6,
                      paddingHorizontal: 9,
                      paddingVertical: 9,
                      minHeight: 48,
                      alignItems: "center",
                      borderRadius: 11,
                    }}
                  >
                    <Ionicons
                      name={colourIcons[value]}
                      size={16}
                      color={swatch.accent}
                    />
                    <Text
                      style={{
                        flex: 1,
                        color: swatch.ink,
                        fontSize: 13,
                        fontWeight: "700",
                      }}
                    >
                      {value}
                    </Text>
                    {selected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={17}
                        color={swatch.ink}
                      />
                    )}
                  </LinearGradient>
                </Pressable>
              );
            })}
          </View>
          <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>
            Your Platinum benefits stay the same.
          </Text>
        </View>
      ) : (
        <LinearGradient
          colors={
            palette?.gradient ?? [colors.brandLight, colors.surfaceRaised]
          }
          locations={palette?.locations}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.8 }}
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderRadius: 18,
            gap: 12,
            overflow: "hidden",
          }}
        >
          <View style={{ flex: 1, gap: 3 }}>
            <Text
              style={{
                color: palette?.muted ?? colors.muted,
                fontSize: 12,
                fontWeight: "600",
              }}
            >
              Your card colour
            </Text>
            <Text
              style={{
                color: palette?.ink ?? colors.ink,
                fontSize: 20,
                fontWeight: "700",
              }}
            >
              {colour.tier || "Cake City"}
            </Text>
          </View>
          <PinkSimbaArtist animate={false} />
        </LinearGradient>
      )}
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text
            style={{
              flex: 1,
              color: colors.ink,
              fontWeight: "700",
              fontSize: 15,
            }}
          >
            Use this colour on
          </Text>
          <Text
            style={{
              color: colors.muted,
              fontSize: 12,
              fontVariant: ["tabular-nums"],
            }}
          >
            {selectedCount} of {destinations.length}
          </Text>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {destinations.map(({ id, label }) => {
            const checked =
              id === "club" ? enabled : pages.values?.[id] === true;
            const ink = checked ? colors.brandStrong : colors.ink;
            return (
              <Pressable
                key={id}
                accessibilityRole="checkbox"
                accessibilityLabel={
                  id === "club"
                    ? "Match Club page to my membership card"
                    : `Use my card colour on ${label}`
                }
                accessibilityState={{ checked }}
                onPress={() =>
                  id === "club"
                    ? setEnabled(!checked)
                    : pages.change(id, !checked)
                }
                style={({ pressed }) => ({
                  flexBasis: "46%",
                  minWidth: tileWidth,
                  maxWidth: "100%",
                  flexGrow: 1,
                  minHeight: 52,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 7,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: checked ? colors.brandStrong : colors.border,
                  backgroundColor:
                    checked || pressed ? colors.brandLight : colors.background,
                })}
              >
                <Ionicons
                  name={pageIcons[id]}
                  size={17}
                  color={checked ? ink : colors.muted}
                />
                <Text
                  style={{
                    color: ink,
                    flex: 1,
                    fontWeight: checked ? "700" : "500",
                    fontSize: 13,
                    lineHeight: 17,
                  }}
                >
                  {label}
                </Text>
                <Ionicons
                  name={checked ? "checkmark-circle" : "ellipse-outline"}
                  size={16}
                  color={checked ? ink : colors.borderStrong}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
      {error || pages.error || colour.error ? (
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          Changed for this session. Your preference could not be saved.
        </Text>
      ) : null}
    </View>
  );
}
export function CustomerPageTheme({ children }: PropsWithChildren) {
  const { customer } = useAuth();
  const path = usePathname();
  const page = cardPageForPath(path);
  const pages = useCardPages();
  const parent = useTheme();
  const enabled =
    !!customer &&
    customer.role !== "corporate_client" &&
    !!page &&
    pages.values?.[page] === true;
  const query = useQuery({
    queryKey: ["club", customer?.id, null],
    queryFn: ({ signal }) => clubApi.overview(signal),
    enabled,
    staleTime: 60000,
  });
  const { tier } = useCardColour(query.data?.tier);
  const colors = useMemo(
    () =>
      enabled && tier && !parent.highContrast
        ? { ...parent.colors, ...membershipPagePalette(tier, parent.isDark) }
        : undefined,
    [enabled, tier, parent.colors, parent.isDark, parent.highContrast],
  );
  return <ThemeScope colors={colors}>{children}</ThemeScope>;
}
export function ClubPageTheme({ children }: PropsWithChildren) {
  const { customer } = useAuth();
  const { enabled } = useClubAppearance();
  const parent = useTheme();
  const query = useQuery({
    queryKey: ["club", customer?.id, null],
    queryFn: ({ signal }) => clubApi.overview(signal),
    enabled: !!customer && enabled,
    staleTime: 60000,
  });
  const { tier } = useCardColour(query.data?.tier);
  const colors = useMemo(
    () =>
      enabled && tier && !parent.highContrast
        ? { ...parent.colors, ...membershipPagePalette(tier, parent.isDark) }
        : undefined,
    [enabled, tier, parent.colors, parent.isDark, parent.highContrast],
  );
  return <ThemeScope colors={colors}>{children}</ThemeScope>;
}
export function useClubPageColour() {
  const { customer } = useAuth();
  const { enabled } = useClubAppearance();
  const { colors, highContrast } = useTheme();
  const query = useQuery({
    queryKey: ["club", customer?.id, null],
    queryFn: ({ signal }) => clubApi.overview(signal),
    enabled: !!customer && enabled,
    staleTime: 60_000,
  });
  const { tier } = useCardColour(query.data?.tier);
  return enabled && tier && !highContrast
    ? membershipSurface(tier, colors.background)
    : colors.background;
}
