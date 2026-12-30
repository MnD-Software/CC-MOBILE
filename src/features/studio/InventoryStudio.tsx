import { readDesignCode } from "./design-copy";
import { useDesignHistory } from "./useDesignHistory";
import { SimbaBadge } from "@/features/account/PinkSimba";
import { SavedDesignCard } from "./SavedDesignCard";
import { DesignActions } from "./DesignActions";
import { readPreviews, savePreviews, warmPreviews } from "./design-previews";
import { SearchIcon } from "@/components/ui/SearchIcon";
import { searchHeight, searchStyles } from "@/components/ui/search-styles";
import { SuccessBurst } from "@/components/ui/Delight";
import { TypingScrollView } from "@/components/ui/TypingScrollView";
import { LoadingBar } from "@/components/ui/LoadingBar";
import { randomUUID } from "expo-crypto";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  CompactTabs,
  TabRail,
  TabSwipeArea,
} from "@/components/ui/CompactTabs";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useBag, usePreferences } from "@/features/commerce/store";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { Skeleton } from "@/components/ui/Skeleton";
import { Text } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { BrandLogo } from "@/components/BrandLogo";
import {
  Screen,
  CustomerBagButton,
  IconButton,
  Notice,
  Feedback,
  useToast,
} from "@/components/ui/Commerce";
import { useTheme } from "@/theme/ThemeProvider";
import { CakeStage } from "./CakeStage";
import { IcingGlyph } from "./IcingGlyph";
import { cakeWeightKg } from "./cake-scene";
import { CustomCakeBrief } from "./CustomCakeBrief";
import { SizeFinishPicker } from "./SizeFinishPicker";
import { luminance } from "./real-cake";
import {
  BORDERS,
  BORDER_INFO,
  ICING_INFO,
  ON_CAKE,
  PALETTES,
  SHAPE_INFO,
  SWATCHES,
  TIER_MIN_KG,
  TIER_NAMES,
  decorKind,
  decorScene,
  maxTiers,
  paletteColours,
  servings,
  sizeLabel,
  specSummary,
  swatchName,
  tierPlan,
  type Border,
  type CakeShape,
  type DiySpec,
  type Icing,
  type TierCount,
  type TierPlan,
} from "./diy-spec";
import { appMedia } from "@/features/commerce/app-media";
import { SavedCakePreview } from "./SavedCakePreview";
import { useStudioKeyboard } from "./useStudioKeyboard";
import {
  diyFlavours,
  flavourPrice,
  icedVariants,
  numberCandleChoices,
} from "./studio-choices";

type Item = {
  id: number;
  name: string;
  slug: string;
  price_minor: number;
  image: string | null;
  attributes: { name?: string; attribute?: string; value: string }[];
  variants: Item[];
  kind: string;
  canvas_colour?: string;
};
type Quote = {
  subtotal_minor: number;
  expires_at: string;
  preview_notice: string;
  spec?: DiySpec | null;
  plan?: TierPlan[] | null;
  lines: {
    product_id: number;
    variation_id: number | null;
    name: string;
    slug: string;
    image: string | null;
    unit_minor: number;
    attributes: Item["attributes"];
    kind: string;
    size: string;
  }[];
};
/** Extras come after the colours, then the message and price. */
const STEPS = ["Flavour", "Colours", "Build", "Extras", "Message"];
const MESSAGE_STEP = STEPS.length - 1;
const REVIEW_STEP = STEPS.length;
const DEFAULT_TIERS = ["#FFF8EE", "#FFF8EE", "#FFF8EE"];
const cash = (n: number) => `KES ${(n / 100).toLocaleString("en-KE")}`;
const EMPTY_DESIGNS: never[] = [];

function ChoiceCard({
  selected,
  disabled = false,
  onPress,
  title,
  detail,
  children,
}: {
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
  title: string;
  detail?: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 52,
        padding: 8,
        gap: 4,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: selected ? colors.brandStrong : colors.border,
        backgroundColor: selected ? colors.brandLight : colors.surface,
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 4,
        }}
      >
        {children}
        {selected && (
          <Ionicons
            name="checkmark-circle"
            size={18}
            color={colors.brandStrong}
          />
        )}
      </View>
      <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 13 }}>
        {title}
      </Text>
      {detail ? (
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 15 }}>
          {detail}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Small stacked-tier icon for the tier choices. */
function TierGlyph({ count, shape }: { count: number; shape: CakeShape }) {
  const { colors } = useTheme();
  return (
    <View style={{ height: 30, justifyContent: "flex-end", gap: 1 }}>
      {[14, 22, 30].slice(3 - count).map((width) => (
        <View
          key={width}
          style={{
            width,
            height: count === 1 ? 18 : 9,
            alignSelf: "flex-start",
            marginLeft: (30 - width) / 2,
            borderRadius: shape === "round" ? 5 : 2,
            backgroundColor: colors.brandStrong,
            opacity: 0.85,
          }}
        />
      ))}
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 14 }}>
      {children}
    </Text>
  );
}

/** Icing shades as large, labelled colour buttons. */
function SwatchGrid({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (colour: string) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
      {SWATCHES.map((swatch) => {
        const chosen = swatch.hex.toLowerCase() === value.toLowerCase();
        return (
          <Pressable
            key={swatch.hex}
            accessibilityRole="radio"
            accessibilityLabel={`${label}: ${swatch.name}`}
            accessibilityState={{ checked: chosen }}
            onPress={() => onChange(swatch.hex)}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: colors.surface,
              borderWidth: chosen ? 2 : 1,
              borderColor: chosen ? colors.brandStrong : colors.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: chosen ? 32 : 36,
                height: chosen ? 32 : 36,
                borderRadius: 20,
                backgroundColor: swatch.hex,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {chosen ? (
                <Ionicons
                  name="checkmark"
                  size={22}
                  color={luminance(swatch.hex) > 0.4 ? "#442338" : "#FFFFFF"}
                />
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function InventoryStudio() {
  const { customer } = useAuth();
  const { saved } = useLocalSearchParams<{ saved?: string }>();
  return <InventoryEditor key={customer?.id || "guest"} savedRequest={saved} />;
}

type StudioMode = "diy" | "inspo" | "saved";

export function InventoryEditor({
  savedRequest,
}: { savedRequest?: string } = {}) {
  const viewport = useWindowDimensions();
  const compact = viewport.width < 390 || viewport.height < 740;
  const narrow = viewport.width < 360;
  const gutter = narrow ? 10 : compact ? 12 : 16;
  const columns =
    viewport.fontScale > 1.5
      ? 1
      : viewport.width >= 410 && viewport.fontScale <= 1.1
        ? 3
        : 2;
  const tileGap = compact ? 7 : 8;

  const keyboard = useStudioKeyboard(true);
  const [finishBurst, setFinishBurst] = useState(0);
  const celebrated = useRef(false);
  function celebrateDesign() {
    if (celebrated.current) return;
    celebrated.current = true;
    setFinishBurst((value) => value + 1);
  }
  const insets = useSafeAreaInsets();
  const tileWidth = Math.floor(
    (viewport.width -
      (insets.left || 0) -
      (insets.right || 0) -
      2 * gutter -
      tileGap * (columns - 1)) /
      columns,
  );
  const { colors } = useTheme();
  const { customer } = useAuth();
  const toast = useToast();
  const addBundle = useBag((s) => s.addBundle);
  const owner = customer?.id || "guest";
  const drafts = usePreferences((s) => s.designs[owner] ?? EMPTY_DESIGNS);
  const saveDesign = usePreferences((s) => s.saveDesign);
  const deleteDesign = usePreferences((s) => s.deleteDesign);
  const [originalCopy, setOriginalCopy] =
    useState<ReturnType<typeof readDesignCode>>(null);
  const [draftId, setDraftId] = useState(() => randomUUID());
  const [rotating, setRotating] = useState(false);
  const [saved, setSaved] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  // Generate gallery images one at a time so a full sketchbook never opens 20 WebViews.
  const [thumbnails, setThumbnails] = useState<
    Record<string, { at: string; uri: string | null }>
  >(() => warmPreviews(owner, drafts));
  const [previewsLoaded, setPreviewsLoaded] = useState(false);
  useEffect(() => {
    if (!drafts.length || previewsLoaded) return;
    let here = true;
    void readPreviews(owner, drafts).then((cached) => {
      if (!here) return;
      setThumbnails((current) => ({ ...cached, ...current }));
      setPreviewsLoaded(true);
    });
    return () => {
      here = false;
    };
  }, [owner, drafts, previewsLoaded]);
  useEffect(() => {
    if (previewsLoaded) savePreviews(owner, drafts, thumbnails);
  }, [owner, drafts, thumbnails, previewsLoaded]);
  const [invitation, setInvitation] = useState<string | null>(null);
  const imported = invitation ? readDesignCode(invitation.trim()) : null;
  const [galleryFilter, setGalleryFilter] = useState<
    "all" | "drafts" | "ready"
  >("all");
  const designs = drafts.filter((draft) =>
    draft.version.startsWith("inventory-"),
  );
  const readyCount = designs.filter(
    (draft) => draft.selections.finished?.[0] === "yes",
  ).length;
  const showFilters =
    designs.length >= 4 && readyCount > 0 && readyCount < designs.length;
  const gallery =
    !showFilters || galleryFilter === "all"
      ? designs
      : designs.filter(
          (draft) =>
            (draft.selections.finished?.[0] === "yes") ===
            (galleryFilter === "ready"),
        );
  const nextPreview = gallery.find(
    (d) => thumbnails[d.id]?.at !== d.updated_at,
  );
  const quoteAfterRestore = useRef(false);
  const requestVersion = useRef(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [mode, setMode] = useState<StudioMode>(savedRequest ? "saved" : "diy");
  useEffect(() => {
    if (savedRequest) setMode("saved");
  }, [savedRequest]);
  const [searchFrom, setSearchFrom] = useState<number | null>(null);
  const [step, setStep] = useState(0),
    [search, setSearch] = useState(""),
    [submitted, setSubmitted] = useState(""),
    [cake, setCake] = useState<Item | null>(null),
    [variant, setVariant] = useState<Item | null>(null),
    [extras, setExtras] = useState<Item[]>([]),
    [message, setMessage] = useState(""),
    [quote, setQuote] = useState<Quote | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  // The build sheet: everything the kitchen needs besides the inventory SKU.
  const [shape, setShape] = useState<CakeShape>("round"),
    [tierCount, setTierCount] = useState<TierCount>(1),
    [icing, setIcing] = useState<Icing>("soft"),
    [border, setBorder] = useState<Border>("rosettes"),
    [tierColours, setTierColours] = useState<string[]>(DEFAULT_TIERS),
    [accent, setAccent] = useState("#FFFFFF"),
    [linked, setLinked] = useState(true),
    [activeTier, setActiveTier] = useState(0),
    [topperText, setTopperText] = useState(""),
    [number, setNumber] = useState(""),
    [showNumberCandles, setShowNumberCandles] = useState(false);
  const history = useDesignHistory(
    draftId + "-" + cake?.id,
    {
      variant,
      extras,
      message,
      shape,
      tierCount,
      icing,
      border,
      tierColours,
      accent,
      linked,
      activeTier,
      topperText,
      number,
      showNumberCandles,
    },
    (v) => {
      setVariant(v.variant);
      setExtras(v.extras);
      setMessage(v.message);
      setShape(v.shape);
      setTierCount(v.tierCount);
      setIcing(v.icing);
      setBorder(v.border);
      setTierColours(v.tierColours);
      setAccent(v.accent);
      setLinked(v.linked);
      setActiveTier(v.activeTier);
      setTopperText(v.topperText);
      setNumber(v.number);
      setShowNumberCandles(v.showNumberCandles);
      setQuote(null);
      setSaved(false);
    },
  );
  const writingMessage = mode === "diy" && step === MESSAGE_STEP && !!cake;
  const reviewing = mode === "diy" && step === REVIEW_STEP;
  const onCakeTyping =
    keyboard.editing &&
    mode === "diy" &&
    (writingMessage ||
      keyboard.field === "Number candles" ||
      keyboard.field === "Topper wording");
  useEffect(() => {
    const timer = setTimeout(() => setSubmitted(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const searching = mode === "diy" && step === 0 && searchFrom !== null;
  function closeSearch() {
    keyboard.dismiss();
    setSearchFrom(null);
    setSearch("");
    setSubmitted("");
  }
  useEffect(() => {
    if (mode === "diy")
      keyboard.scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [submitted, mode, step, keyboard.scrollRef]);
  const cakes = useQuery({
    enabled: mode === "diy",
    queryKey: ["diy-inventory", submitted],
    queryFn: ({ signal }) =>
      api.get<Item[]>(
        `/v1/diy/inventory?search=${encodeURIComponent(submitted)}`,
        { signal },
      ),
    staleTime: 60000,
    placeholderData: (previous: Item[] | undefined) => previous,
    select: diyFlavours<Item>,
  });
  const decor = useQuery({
    queryKey: ["diy-decor"],
    queryFn: () => api.get<Item[]>("/v1/diy/inventory?group=decor"),
    // Loaded while colours are chosen, so extras open instantly.
    enabled: step >= 1,
    staleTime: 60000,
  });
  useEffect(() => {
    requestVersion.current += 1;
    celebrated.current = false;
    setQuote(null);
    setPreviewImage(null);
    setSaved(false);
    setCompletedSteps((steps) => steps.filter((s) => s !== MESSAGE_STEP));
  }, [
    cake,
    variant,
    extras,
    message,
    shape,
    tierCount,
    icing,
    border,
    tierColours,
    accent,
    topperText,
    number,
  ]);
  const sku = variant || cake;
  const kg = sku
    ? cakeWeightKg([...(sku.attributes ?? []), { value: sku.name }])
    : null;
  const allowedTiers = maxTiers(kg);
  // A smaller size can lower the tiers the weight supports.
  const tiers = Math.min(tierCount, allowedTiers) as TierCount;
  const plan = kg ? tierPlan(kg, tiers, shape) : null;
  const serves = servings(kg, sku?.attributes);
  const colours = tierColours.slice(0, tiers);
  // A smaller size can hide the tier being edited; fall back to the top one.
  const editing = Math.min(activeTier, tiers - 1);
  const digitItems = numberCandleChoices(decor.data ?? []);
  const missingDigit = [...number].find((d) => !digitItems.has(d));
  const numberLines = missingDigit
    ? []
    : [...number].map((d) => digitItems.get(d) as Item);
  const scene = decorScene(extras);
  // Reaching the last step can complete a sketch without changing the drawing.
  useEffect(() => {
    if (
      saved &&
      step >= MESSAGE_STEP &&
      !drafts.find((d) => d.id === draftId)?.selections.finished?.length
    )
      setSaved(false);
  }, [saved, step, drafts, draftId]);
  const estimate =
    (sku?.price_minor || 0) +
    extras.reduce((s, x) => s + x.price_minor, 0) +
    numberLines.reduce((s, x) => s + x.price_minor, 0);
  const spec: DiySpec = {
    shape,
    icing,
    border,
    tiers: colours.map((colour) => ({ colour })),
    accent,
    topper_text: scene.topper ? topperText.trim() : "",
    number: numberLines.length ? number : "",
    extras: [
      ...new Set([
        ...extras
          .filter((x) => ON_CAKE.has(decorKind(x.name)))
          .map((x) => x.id),
        ...numberLines.map((x) => x.id),
      ]),
    ],
  };
  const caption = plan
    ? [
        `${sizeLabel(plan[0], shape)}${plan.length > 1 ? ` base · ${plan.length} tiers` : ""}`,
        `${kg} kg`,
        serves ? `serves ${serves}` : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  function paint(colour: string) {
    setTierColours((current) =>
      linked || tiers === 1
        ? current.map(() => colour)
        : current.map((c, i) => (i === editing ? colour : c)),
    );
  }
  function chooseIcing(value: Icing) {
    setIcing(value);
    if (!BORDERS[value].includes(border)) setBorder(BORDERS[value][0]);
  }
  function newSketch(discard = false) {
    if (busy) return;
    if (cake && !saved && !discard) saveDraft();
    saveOnLeave.current = null;
    quoteAfterRestore.current = false;
    requestVersion.current += 1;
    setOriginalCopy(null);
    setDraftId(randomUUID());
    setCake(null);
    setVariant(null);
    setExtras([]);
    setMessage("");
    setShape("round");
    setTierCount(1);
    setIcing("soft");
    setBorder("rosettes");
    setTierColours(DEFAULT_TIERS);
    setAccent("#FFFFFF");
    setLinked(true);
    setActiveTier(0);
    setTopperText("");
    setNumber("");
    setShowNumberCandles(false);
    setQuote(null);
    setError("");
    closeSearch();
    setCompletedSteps([]);
    setStep(0);
    setMode("diy");
    setSaved(false);
  }
  function currentDesign(cake: Item, quiet = false) {
    return {
      name: cake.name,
      selections: {
        cake: [String(cake.id)],
        weight_kg: kg ? [String(kg)] : [],
        decor_names: extras.map((x) => x.name),
        saved_step: [String(searchFrom ?? step)],
        autosaved: quiet ? ["yes"] : [],
        finished:
          (searchFrom ?? step) >= MESSAGE_STEP &&
          (!cake.variants?.length || variant) &&
          !missingDigit
            ? ["yes"]
            : [],
        variant: variant ? [String(variant.id)] : [],
        extras: extras.map((x) => String(x.id)),
        colour: [colours[0]],
        tier_colours: colours,
        accent: [accent],
        shape: [shape],
        tiers: [String(tiers)],
        icing: [icing],
        border: [border],
        topper: topperText ? [topperText] : [],
        number: number ? [number] : [],
        rendered_number: spec.number ? [spec.number] : [],
        candle_ring: scene.candleStyle ? ["yes"] : [],
      },
      message,
    };
  }
  function saveDraft(quiet = false) {
    if (!cake) return;
    saveDesign(owner, {
      id: draftId,
      version: "inventory-v2",
      ...currentDesign(cake, quiet),
      updated_at: new Date().toISOString(),
    });
    if (!quiet) {
      saveOnLeave.current = null;
      setSaved(true);
      if (step >= MESSAGE_STEP && sku && !missingDigit) celebrateDesign();
      toast("Design saved.");
    }
  }
  const saveOnLeave = useRef<(() => void) | null>(null);
  // Keep a single draft per design. Leaving the screen flushes even the final keystroke.
  useEffect(() => {
    if (!cake || saved) {
      saveOnLeave.current = null;
      return;
    }
    const flush = () => {
      if (saveOnLeave.current !== flush) return;
      saveOnLeave.current = null;
      saveDraft(true);
    };
    saveOnLeave.current = flush;
    const timer = setTimeout(flush, 650);
    return () => clearTimeout(timer);
  }, [
    owner,
    cake,
    draftId,
    saved,
    variant,
    extras,
    message,
    shape,
    tierCount,
    icing,
    border,
    tierColours,
    accent,
    topperText,
    number,
    step,
    searchFrom,
    missingDigit,
  ]);
  useFocusEffect(useCallback(() => () => saveOnLeave.current?.(), []));
  async function restoreDraft(
    draft: (typeof drafts)[number],
    requestQuote = false,
    shared = false,
  ) {
    setBusy(true);
    setError("");
    try {
      const options = await api.get<Item[]>(
        `/v1/diy/inventory?search=${encodeURIComponent(draft.name)}`,
      );
      const chosen = options.find(
        (p) => String(p.id) === draft.selections.cake?.[0],
      );
      if (!chosen)
        throw Error(
          "This saved cake is no longer available. Choose another flavour.",
        );
      const chosenVariant = draft.selections.variant?.[0]
        ? icedVariants(chosen.variants).find(
            (v) => String(v.id) === draft.selections.variant[0],
          )
        : null;
      if (draft.selections.variant?.length && !chosenVariant)
        throw Error(
          "This saved size or finish has changed. Choose a current inventory combination.",
        );
      const available = draft.selections.extras?.length
        ? await api.get<Item[]>("/v1/diy/inventory?group=decor")
        : [];
      const selected = (draft.selections.extras ?? []).map((id) => {
        const extra = available.find((item) => String(item.id) === id);
        if (!extra)
          throw Error(
            "An extra in this design is unavailable. Choose current decorations before continuing.",
          );
        return extra;
      });
      const first = draft.selections.colour?.[0] || "#FFF8EE";
      const savedColours = draft.selections.tier_colours?.length
        ? draft.selections.tier_colours
        : [first];
      const savedIcing: Icing =
        draft.selections.icing?.[0] === "hard" ? "hard" : "soft";
      const savedBorder = draft.selections.border?.[0] as Border | undefined;
      if (cake && !saved && draftId !== draft.id) saveDraft(true);
      if (shared) {
        setSaved(false);
        setInvitation(null);
        toast("Copy opened. Your changes stay separate.");
      }
      setOriginalCopy(shared ? imported : null);
      setDraftId(draft.id);
      setCake(chosen);
      setVariant(chosenVariant || null);
      setExtras(selected);
      setTierColours(
        [0, 1, 2].map(
          (i) => savedColours[i] ?? savedColours[savedColours.length - 1],
        ),
      );
      setLinked(new Set(savedColours).size === 1);
      setAccent(draft.selections.accent?.[0] || "#FFFFFF");
      setShape(draft.selections.shape?.[0] === "square" ? "square" : "round");
      setTierCount(
        Math.min(
          3,
          Math.max(1, Number(draft.selections.tiers?.[0]) || 1),
        ) as TierCount,
      );
      setIcing(savedIcing);
      setBorder(
        savedBorder && BORDERS[savedIcing].includes(savedBorder)
          ? savedBorder
          : BORDERS[savedIcing][0],
      );
      setTopperText(draft.selections.topper?.[0] || "");
      setNumber(draft.selections.number?.[0] || "");
      setShowNumberCandles(!!draft.selections.number?.[0]);
      setMessage(draft.message);
      closeSearch();
      setMode("diy");
      const target = requestQuote
        ? REVIEW_STEP
        : Math.max(
            0,
            Math.min(
              REVIEW_STEP,
              Number(draft.selections.saved_step?.[0] ?? MESSAGE_STEP) || 0,
            ),
          );
      setCompletedSteps(STEPS.map((_, i) => i).slice(0, target));
      quoteAfterRestore.current = requestQuote;
      setStep(target);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Your design could not be loaded.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function review() {
    if (!customer) {
      router.push("/sign-in");
      return;
    }
    setBusy(true);
    setError("");
    const version = requestVersion.current;
    try {
      const value = await api.post<Quote>(
        "/v1/diy/quote",
        {
          product_id: cake?.id,
          variation_id: variant?.id,
          extras: extras.map((x) => x.id),
          numbers: numberLines.map((x) => x.id),
          colour: colours[0],
          message,
          spec,
        },
        { auth: true },
      );
      if (version !== requestVersion.current) return;
      setQuote(value);
      celebrateDesign();
      setCompletedSteps(STEPS.map((_, i) => i));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry your design.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!quoteAfterRestore.current || !reviewing || !cake) return;
    if (number && decor.isPending) return;
    quoteAfterRestore.current = false;
    if (missingDigit) {
      setError(
        "Check the number candles in Extras before requesting your quote.",
      );
      return;
    }
    void review();
  }, [reviewing, cake, number, decor.isPending, missingDigit]);
  function add() {
    if (!quote || Date.parse(quote.expires_at) <= Date.now()) {
      setError("Refresh your design price before adding it.");
      return;
    }
    const ok = addBundle(
      quote.lines.map((l) => ({
        key: "",
        product_id: l.product_id,
        diy_extra: l.kind === "decor",
        slug: l.slug,
        name: l.name,
        image: l.image ? appMedia(l.image) : null,
        quantity: 1,
        price: l.unit_minor / 100,
        selection: {
          size: l.size,
          message: l.kind === "cake" ? message : "",
          add_ons: [],
          ...(l.kind === "cake"
            ? {
                design_colour: colours[0],
                // The kitchen builds from this sheet; no approval step follows.
                design_spec: quote.spec ?? spec,
              }
            : {}),
          ...(l.variation_id ? { variation_id: l.variation_id } : {}),
          variation_attributes: l.attributes.map((a) => ({
            attribute: a.attribute || a.name || "",
            value: a.value,
          })),
        },
      })),
    );
    if (ok) {
      toast("Your creation is in the bag. Let’s make it a celebration.");
      newSketch();
      router.push("/cart");
    } else
      setError("Your bag is full. Make some room before adding this design.");
  }

  // Keep the live stage outside the options list, even on short phones.
  // Only the finished build sheet scrolls with its preview.
  const usableHeight = viewport.height - (insets.top || 0) - insets.bottom;
  // Keep a usable options pane below the preview, even with larger system text.
  const shortScreen =
    usableHeight < 650 || (viewport.fontScale > 1.25 && usableHeight < 740);
  const compactPreview =
    shortScreen && !reviewing && !writingMessage && !keyboard.editing;
  const previewLimit = compactPreview
    ? Math.max(88, Math.min(128, Math.round(usableHeight - 430)))
    : undefined;
  const reviewHeight = shortScreen ? 112 : compact ? 124 : 144;
  const cakePreview =
    mode === "diy" && !searching ? (
      <View
        testID="diy-preview-space"
        pointerEvents={keyboard.editing && !onCakeTyping ? "none" : "auto"}
        accessibilityElementsHidden={keyboard.editing && !onCakeTyping}
        importantForAccessibility={
          keyboard.editing && !onCakeTyping ? "no-hide-descendants" : "auto"
        }
        style={
          writingMessage || onCakeTyping
            ? { flex: 1, minHeight: 0 }
            : keyboard.editing
              ? { height: 0, overflow: "hidden", opacity: 0 }
              : undefined
        }
      >
        <CakeStage
          key={cake?.id || "new"}
          history={busy || reviewing || !cake ? undefined : history}
          onInteracting={setRotating}
          reviewHeight={reviewing ? reviewHeight : undefined}
          previewLimit={previewLimit}
          onSearch={() => {
            setSearchFrom(step);
            setStep(0);
            keyboard.scrollRef.current?.scrollTo({ y: 0, animated: false });
          }}
          name={cake?.name || ""}
          colour={colours[0]}
          paused={keyboard.editing && !onCakeTyping}
          writing={onCakeTyping}
          focusTarget={
            onCakeTyping ? (writingMessage ? "message" : "decor") : undefined
          }
          onFinishWriting={keyboard.dismiss}
          onPreviewImage={setPreviewImage}
          messageEditor={
            writingMessage
              ? {
                  value: message,
                  onChangeText: setMessage,
                  onFocus: (event) =>
                    keyboard.onFocus(event, "Your cake message", false),
                  onBlur: keyboard.onBlur,
                  onSubmitEditing: keyboard.dismiss,
                }
              : undefined
          }
          message={message}
          candles={!!scene.candleStyle}
          sprinkles={scene.sprinkles}
          sizeKg={kg}
          caption={caption}
          portraitAction={
            cake && !reviewing ? (
              <DesignActions
                original={originalCopy}
                inline
                draft={currentDesign(cake)}
              />
            ) : undefined
          }
          design={{
            shape,
            icing,
            border,
            tierColours: colours,
            accent,
            candleStyle: scene.candleStyle,
            digits: spec.number,
            topper: scene.topper ? spec.topper_text : null,
            flower: scene.flower,
            balloons: scene.balloons,
          }}
          price={
            sku ? cash(quote?.subtotal_minor ?? estimate) : "Choose a cake"
          }
        />
      </View>
    ) : null;
  const modes = ["diy", "inspo", "saved"] as const;
  function selectMode(value: StudioMode) {
    if (searching && value !== mode) closeSearch();
    if (value === "saved") {
      setGalleryFilter("all");
      if (cake && !saved) saveDraft();
    }
    setMode(value);
  }
  function selectStep(index: number) {
    if (searching) closeSearch();
    else keyboard.dismiss();
    setStep(index);
  }
  const designControls = (
    <>
      {!reviewing && cakePreview}
      {mode === "diy" ? (
        <TabRail
          vivid
          index={reviewing ? MESSAGE_STEP : step}
          onSlide={selectStep}
          count={STEPS.length}
          accessibilityLabel="Cake design steps"
          testID="diy-fixed-steps"
          style={{ display: keyboard.editing ? "none" : "flex", marginTop: 6 }}
        >
          {STEPS.map((label, i) => {
            const current = (reviewing ? MESSAGE_STEP : step) === i;
            const done = completedSteps.includes(i);
            const ink = current
              ? colors.onAction
              : done
                ? colors.success
                : colors.muted;
            const icon = (
              [
                "ice-cream-outline",
                "color-palette-outline",
                "layers-outline",
                "gift-outline",
                "pencil-outline",
              ] as const
            )[i];
            return (
              <Pressable
                key={label}
                accessibilityRole="tab"
                accessibilityLabel={`Step ${i + 1}: ${label}`}
                accessibilityHint={done ? "Completed" : undefined}
                accessibilityState={{ selected: current }}
                onPress={() => selectStep(i)}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: searchHeight,
                  justifyContent: "center",
                  paddingVertical: 5,
                  alignItems: "center",
                  opacity: pressed ? 0.65 : 1,
                  gap: 1,
                })}
              >
                {!compactPreview && (
                  <Ionicons
                    name={done && !current ? "checkmark-circle" : icon}
                    color={ink}
                    size={16}
                  />
                )}
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.86}
                  style={{
                    color: ink,
                    fontSize: compact ? 10 : 11,
                    fontWeight: current ? "800" : "600",
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </TabRail>
      ) : null}
    </>
  );
  return (
    <Screen
      title="DIY cake studio"
      header={
        keyboard.editing ? (
          <View
            testID="diy-typing-header"
            style={{
              minHeight: 44,
              paddingHorizontal: 16,
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
            }}
          >
            <BrandLogo header width={40} />
            <Text
              numberOfLines={1}
              style={{ color: colors.ink, fontWeight: "800", flex: 1 }}
            >
              {keyboard.field}
            </Text>
          </View>
        ) : (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: narrow ? 8 : gutter,
              paddingVertical: 4,
              gap: 4,
            }}
          >
            <View
              style={{
                flex: 1,
                minWidth: 0,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
              }}
            >
              <IconButton
                name="arrow-back"
                label="Go back"
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace("/home")
                }
              />
              {viewport.width >= 380 && <BrandLogo header width={46} />}
            </View>
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={{
                fontWeight: "700",
                fontSize: compact ? 15 : 16,
                maxWidth: narrow ? "30%" : "34%",
                color: colors.ink,
              }}
            >
              Cake studio
            </Text>
            <View
              style={{
                flex: 1,
                minWidth: 0,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: 6,
              }}
            >
              {cake && narrow ? (
                <IconButton
                  name="add"
                  label="Start a new sketch"
                  onPress={() => {
                    if (!busy) newSketch();
                  }}
                />
              ) : cake ? (
                <Button
                  label="New"
                  accessibilityLabel="Start a new sketch"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onPress={() => newSketch()}
                />
              ) : null}
              <CustomerBagButton />
            </View>
          </View>
        )
      }
      back
      right={
        cake ? (
          <Button
            label="New"
            accessibilityLabel="Start a new sketch"
            size="sm"
            variant="outline"
            disabled={busy}
            onPress={() => newSketch()}
            style={{ alignSelf: "center" }}
          />
        ) : undefined
      }
      scroll={false}
    >
      <SuccessBurst trigger={finishBurst} />
      <View
        testID="diy-fixed-tabs"
        style={{
          paddingHorizontal: gutter,
          flex: onCakeTyping && !writingMessage ? 0.55 : undefined,
          minHeight: 0,
          paddingBottom:
            reviewing || writingMessage
              ? 0
              : keyboard.editing
                ? 4
                : compact
                  ? 6
                  : 8,
          backgroundColor: colors.background,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <TabRail
          vivid
          count={modes.length}
          index={modes.indexOf(mode)}
          onSlide={(index) => selectMode(modes[index])}
          accessibilityLabel="Cake studio"
          style={{ display: keyboard.editing ? "none" : "flex" }}
        >
          {modes.map((value) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === value }}
              onPress={() => selectMode(value)}
              style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.8 : 1 })}
            >
              <View
                style={{
                  minHeight: searchHeight,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                  paddingHorizontal: 4,
                }}
              >
                {!compact && (
                  <Ionicons
                    name={
                      value === "diy"
                        ? "color-palette-outline"
                        : value === "saved"
                          ? "bookmark-outline"
                          : "images-outline"
                    }
                    size={16}
                    color={mode === value ? colors.onAction : colors.muted}
                  />
                )}
                <Text
                  style={{
                    color: mode === value ? colors.onAction : colors.ink,
                    fontSize: compact ? 12 : 13,
                    fontWeight: mode === value ? "700" : "500",
                    flexShrink: 1,
                  }}
                >
                  {value === "diy"
                    ? "DIY"
                    : value === "saved"
                      ? "Saved"
                      : "Inspiration"}
                </Text>
              </View>
            </Pressable>
          ))}
        </TabRail>
        {searching ? (
          <View testID="diy-fixed-search" style={{ paddingTop: 6, gap: 4 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                ...searchStyles.frame,
                gap: 7,
                minHeight: searchHeight,
                paddingLeft: 10,
                backgroundColor: colors.surface,
                borderColor: search ? colors.brandStrong : colors.border,
                overflow: "hidden",
              }}
            >
              <SearchIcon size={26} />
              <TextInput
                autoFocus
                disableFullscreenUI
                accessibilityLabel="Search flavours, cake styles or themes"
                placeholder="Chocolate, vanilla, caramel?"
                placeholderTextColor={colors.muted}
                value={search}
                onFocus={(event) =>
                  keyboard.onFocus(event, "Find your flavour", false)
                }
                onBlur={keyboard.onBlur}
                onChangeText={setSearch}
                onSubmitEditing={() => {
                  setSubmitted(search.trim());
                  keyboard.dismiss();
                }}
                returnKeyType="search"
                autoCorrect={false}
                style={{
                  ...searchStyles.field,
                  flex: 1,
                  color: colors.ink,
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close flavour search"
                onPress={() => {
                  setStep(searchFrom ?? 0);
                  closeSearch();
                }}
                style={{
                  width: searchHeight,
                  height: searchHeight,
                  alignItems: "center",
                  justifyContent: "center",
                }}
                hitSlop={4}
              >
                <Ionicons name="close-circle" size={20} color={colors.muted} />
              </Pressable>
            </View>
          </View>
        ) : null}
        {mode === "diy" &&
        step === 0 &&
        (cakes.isFetching || search.trim() !== submitted) ? (
          <LoadingBar label="Finding flavours" />
        ) : null}
        {!reviewing && !writingMessage ? designControls : null}
      </View>
      {writingMessage ? (
        <View
          testID="diy-message-editor"
          style={{
            flex: 1,
            minHeight: 0,
            paddingHorizontal: gutter,
            paddingBottom: keyboard.editing ? 0 : 8,
          }}
        >
          {designControls}
        </View>
      ) : (
        <TypingScrollView
          scrollEnabled={!rotating}
          ref={keyboard.scrollRef}
          key={mode}
          style={{ flex: 1, minHeight: 0 }}
          onLayout={keyboard.reveal}
          onContentSizeChange={keyboard.reveal}
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingTop: reviewing ? 0 : compact ? 5 : 8,
            paddingBottom: keyboard.editing
              ? 40
              : mode === "diy" && (step > 0 || !!cake)
                ? 12
                : insets.bottom + 96,
            gap: compact ? 8 : 10,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          removeClippedSubviews={false}
          showsVerticalScrollIndicator={false}
        >
          {reviewing ? designControls : null}
          {mode === "saved" ? (
            <>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  paddingTop: 4,
                }}
              >
                <Text
                  accessibilityRole="header"
                  style={{
                    flex: 1,
                    fontSize: 20,
                    letterSpacing: -0.45,
                    fontWeight: "700",
                    color: colors.ink,
                  }}
                >
                  Saved designs
                </Text>
                {designs.length > 0 ? (
                  <Text
                    style={{
                      color: colors.muted,
                      fontSize: 13,
                      fontWeight: "600",
                    }}
                  >
                    {designs.length} {designs.length === 1 ? "cake" : "cakes"}
                  </Text>
                ) : null}
              </View>
              <View style={{ gap: 8 }}>
                {invitation === null ? (
                  <Button
                    size="sm"
                    variant="outline"
                    label="Open a shared design"
                    disabled={busy}
                    onPress={() => setInvitation("")}
                  />
                ) : (
                  <>
                    <Input
                      label="Paste a Cake City design code"
                      value={invitation}
                      autoCapitalize="none"
                      autoCorrect={false}
                      maxLength={4096}
                      onChangeText={setInvitation}
                      placeholder="CC25-..."
                    />
                    {imported ? (
                      <Text style={{ fontSize: 13, color: colors.ink }}>
                        {imported.name}
                        {" / "}
                        {imported.selections.shape[0]}
                        {" / "}
                        {imported.selections.tiers[0]} tier(s). Edit a separate
                        copy using current prices.
                      </Text>
                    ) : invitation ? (
                      <Text style={{ color: colors.muted }}>
                        Paste the full message including the CC25 code.
                      </Text>
                    ) : null}
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <Button
                        size="sm"
                        variant="ghost"
                        label="Cancel"
                        disabled={busy}
                        onPress={() => setInvitation(null)}
                      />
                      <Button
                        size="sm"
                        label="Open a copy"
                        disabled={!imported || busy}
                        onPress={() => {
                          if (!imported || busy) return;
                          void restoreDraft(
                            {
                              ...imported,
                              id: randomUUID(),
                              updated_at: new Date().toISOString(),
                            },
                            false,
                            true,
                          );
                        }}
                      />
                    </View>
                  </>
                )}
              </View>
              {showFilters ? (
                <CompactTabs
                  label="Filter saved designs"
                  slide
                  vivid
                  items={[
                    { id: "all", label: "All" },
                    { id: "drafts", label: "Drafts" },
                    { id: "ready", label: "Ready" },
                  ]}
                  value={galleryFilter}
                  onChange={setGalleryFilter}
                />
              ) : null}
              {error ? <Notice error message={error} /> : null}
              {busy ? <LoadingBar label="Opening design" /> : null}
              {!designs.length ? (
                <View style={{ gap: 12, paddingTop: 18, alignItems: "center" }}>
                  <SimbaBadge kind="diy" size={102} />
                  <Text
                    style={{
                      color: colors.ink,
                      fontWeight: "700",
                      fontSize: 18,
                      textAlign: "center",
                    }}
                  >
                    Make your first cake
                  </Text>
                  <Text
                    style={{
                      color: colors.muted,
                      textAlign: "center",
                      maxWidth: 260,
                    }}
                  >
                    Save a sketch to finish it later.
                  </Text>
                  <Button
                    label="Design a cake"
                    onPress={() => setMode("diy")}
                  />
                </View>
              ) : null}
              {gallery.map((d) => (
                <SavedDesignCard
                  key={d.id}
                  draft={d}
                  busy={busy}
                  onOpen={(quote) => void restoreDraft(d, quote)}
                  onRemove={() => {
                    if (d.id === draftId) {
                      newSketch(true);
                      setMode("saved");
                    }
                    deleteDesign(owner, d.id);
                    setThumbnails((current) => {
                      const next = { ...current };
                      delete next[d.id];
                      return next;
                    });
                  }}
                >
                  <SavedCakePreview
                    key={d.updated_at}
                    draft={d}
                    active={previewsLoaded && nextPreview?.id === d.id}
                    uri={
                      thumbnails[d.id]?.at === d.updated_at
                        ? thumbnails[d.id].uri
                        : undefined
                    }
                    onCapture={(uri) =>
                      setThumbnails((previous) => ({
                        ...previous,
                        [d.id]: { at: d.updated_at, uri },
                      }))
                    }
                  />
                </SavedDesignCard>
              ))}
            </>
          ) : mode === "inspo" ? (
            <CustomCakeBrief
              onFieldFocus={keyboard.onFocus}
              onFieldBlur={keyboard.onBlur}
            />
          ) : (
            <TabSwipeArea
              gap={compact ? 8 : 10}
              index={step}
              count={STEPS.length}
              enabled={
                !!cake &&
                !rotating &&
                !busy &&
                !searching &&
                !keyboard.editing &&
                !reviewing &&
                !missingDigit
              }
              onChange={selectStep}
            >
              {step === 0 ? (
                <>
                  {!cake &&
                  !searching &&
                  drafts[0]?.selections.autosaved?.[0] === "yes" ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={"Resume building " + drafts[0].name}
                      disabled={busy}
                      onPress={() => void restoreDraft(drafts[0])}
                      style={({ pressed }) => ({
                        alignSelf: "stretch",
                        alignItems: "center",
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.brandLight,
                        paddingHorizontal: 14,
                        paddingVertical: 9,
                        borderRadius: 16,
                        opacity: busy || pressed ? 0.72 : 1,
                      })}
                    >
                      <View
                        style={{
                          alignItems: "center",
                          maxWidth: "100%",
                          gap: 2,
                        }}
                      >
                        <Text
                          style={{
                            color: colors.brandStrong,
                            fontSize: 13,
                            fontWeight: "700",
                          }}
                        >
                          Resume building
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: 12, color: colors.cocoa }}
                        >
                          {drafts[0].name}
                        </Text>
                      </View>
                    </Pressable>
                  ) : null}
                  {!searching ? (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <SimbaBadge kind="diy" size={compact ? 28 : 34} />
                      <Text
                        accessibilityRole="header"
                        style={{
                          flex: 1,
                          color: colors.ink,
                          fontWeight: "700",
                          fontSize: compact ? 15 : 17,
                          letterSpacing: -0.3,
                        }}
                      >
                        Choose your flavour
                      </Text>
                    </View>
                  ) : null}
                  {!searching &&
                  !cakes.isPending &&
                  !cakes.isError &&
                  !cakes.data?.length ? (
                    <Text
                      accessibilityLiveRegion="polite"
                      style={{ color: colors.muted }}
                    >
                      Try a different flavour.
                    </Text>
                  ) : null}
                  {cakes.isPending ? (
                    <View style={{ flexDirection: "row", gap: 12 }}>
                      <Skeleton
                        height={searching ? 60 : compact ? 142 : 158}
                        radius={16}
                        width={searching ? "100%" : "48%"}
                      />
                      {!searching ? (
                        <Skeleton height={174} radius={16} width="48%" />
                      ) : null}
                    </View>
                  ) : cakes.isError ? (
                    <Feedback
                      error={cakes.error}
                      onRetry={() => void cakes.refetch()}
                    />
                  ) : (
                    <View
                      style={{
                        flexDirection: searching ? "column" : "row",
                        flexWrap: searching ? "nowrap" : "wrap",
                        gap: searching ? 7 : tileGap,
                        justifyContent: "flex-start",
                      }}
                    >
                      {searching && !cakes.data.length ? (
                        <Text
                          accessibilityLiveRegion="polite"
                          style={{ color: colors.muted, padding: 8 }}
                        >
                          No cakes match yet. Try another flavour.
                        </Text>
                      ) : null}
                      {cakes.data.map((item) => {
                        const selected = cake?.id === item.id;
                        const price = cash(flavourPrice(item));
                        const from = (item.variants?.length ?? 0) > 1;
                        const small = tileWidth < 148 && !searching;
                        return (
                          <Pressable
                            key={item.id}
                            disabled={
                              cakes.isPlaceholderData ||
                              (search.trim() !== submitted &&
                                !!cakes.isFetching)
                            }
                            accessibilityRole="radio"
                            accessibilityLabel={`${item.name}, ${from ? "from " : ""}${price}`}
                            accessibilityState={{ checked: selected }}
                            onPress={() => {
                              closeSearch();
                              const start = item.canvas_colour || "#FFF8EE";
                              if (cake?.id === item.id) {
                                setStep(1);
                                return;
                              }
                              setCake(item);
                              setCompletedSteps([0]);
                              setTierColours([start, start, start]);
                              setLinked(true);
                              setVariant(item.variants?.[0] || null);
                              setStep(1);
                            }}
                            style={({ pressed }) => ({
                              opacity: pressed ? 0.83 : 1,
                              width: searching ? "100%" : tileWidth,
                              maxWidth: "100%",
                              flexDirection: searching ? "row" : "column",
                              alignItems: searching ? "center" : undefined,
                              borderRadius: searching ? 14 : 16,
                              overflow: "hidden",
                              borderWidth: 1,
                              borderColor: selected
                                ? colors.brandStrong
                                : colors.border,
                              backgroundColor: selected
                                ? colors.brandLight
                                : colors.surface,
                            })}
                          >
                            <View
                              style={
                                searching
                                  ? {
                                      width: 48,
                                      height: 48,
                                      margin: 6,
                                      borderRadius: 10,
                                      overflow: "hidden",
                                      backgroundColor: colors.surfaceRaised,
                                    }
                                  : {
                                      width: "100%",
                                      aspectRatio:
                                        columns === 1
                                          ? 2.2
                                          : small
                                            ? 1.38
                                            : 1.52,
                                      backgroundColor: colors.surfaceRaised,
                                    }
                              }
                            >
                              <LoadingImage
                                transition={0}
                                source={
                                  item.image
                                    ? { uri: appMedia(item.image) }
                                    : undefined
                                }
                                contentFit="cover"
                                contentPosition="center"
                                style={{
                                  width: "100%",
                                  height: searching ? 48 : "100%",
                                }}
                              />
                              {selected && !searching ? (
                                <View
                                  style={{
                                    position: "absolute",
                                    top: 7,
                                    right: 7,
                                    width: 23,
                                    height: 23,
                                    borderRadius: 12,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    backgroundColor: colors.action,
                                    borderWidth: 1,
                                    borderColor: colors.onAction,
                                  }}
                                >
                                  <Ionicons
                                    name="checkmark"
                                    size={16}
                                    color={colors.onAction}
                                  />
                                </View>
                              ) : null}
                            </View>
                            <View
                              style={{
                                flexGrow: 1,
                                flexShrink: 1,
                                minWidth: 0,
                                paddingVertical: searching ? 5 : 8,
                                paddingHorizontal: searching
                                  ? 4
                                  : small
                                    ? 8
                                    : 10,
                                justifyContent: searching
                                  ? "center"
                                  : "space-between",
                                gap: searching ? 2 : 5,
                              }}
                            >
                              <Text
                                numberOfLines={2}
                                style={{
                                  color: colors.ink,
                                  fontSize: small ? 12 : 13,
                                  lineHeight: small ? 15 : 17,
                                  fontWeight: "700",
                                }}
                              >
                                {item.name}
                              </Text>
                              <View
                                style={{
                                  flexDirection: "row",
                                  alignItems: "center",
                                  gap: 3,
                                }}
                              >
                                <Text
                                  style={{
                                    flex: 1,
                                    color: colors.brandStrong,
                                    fontSize: small ? 11 : 12,
                                    fontWeight: "700",
                                    fontVariant: ["tabular-nums"],
                                  }}
                                >
                                  {from ? (
                                    <Text
                                      style={{
                                        color: colors.muted,
                                        fontSize: 10,
                                        fontWeight: "500",
                                      }}
                                    >
                                      From{" "}
                                    </Text>
                                  ) : null}
                                  {price}
                                </Text>
                                {!searching && !selected && !small ? (
                                  <Ionicons
                                    name="arrow-forward"
                                    size={15}
                                    color={colors.brandStrong}
                                  />
                                ) : null}
                              </View>
                            </View>
                            {searching ? (
                              <View style={{ paddingHorizontal: 10 }}>
                                <Ionicons
                                  name={
                                    selected
                                      ? "checkmark-circle"
                                      : "chevron-forward"
                                  }
                                  size={18}
                                  color={
                                    selected ? colors.brandStrong : colors.muted
                                  }
                                />
                              </View>
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                </>
              ) : null}
              {step === 2 ? (
                <>
                  <Text
                    style={{
                      color: colors.ink,
                      fontWeight: "800",
                      fontSize: compact ? 17 : 19,
                    }}
                  >
                    Build your cake
                  </Text>
                  {!cake ? (
                    <Notice message="Choose a cake first to see its sizes, then pick the shape, tiers and icing." />
                  ) : (
                    <>
                      <SizeFinishPicker
                        compact
                        hideIncludedCream
                        variants={
                          cake.variants?.length ? cake.variants : [cake]
                        }
                        selected={variant || cake}
                        onSelect={(value) => {
                          setVariant(value.id === cake.id ? null : value);
                          const next = maxTiers(
                            cakeWeightKg([
                              ...(value.attributes ?? []),
                              { value: value.name },
                            ]),
                          );
                          if (tierCount > next) {
                            setTierCount(next);
                            toast(
                              `This size suits ${next === 1 ? "a single tier" : `up to ${next} tiers`}.`,
                            );
                          }
                        }}
                      />
                      <SectionTitle>Shape</SectionTitle>
                      <View style={{ flexDirection: "row", gap: 10 }}>
                        {(["round", "square"] as const).map((value) => (
                          <ChoiceCard
                            key={value}
                            selected={shape === value}
                            title={SHAPE_INFO[value]}
                            detail={
                              kg
                                ? `${sizeLabel(tierPlan(kg, tiers, value)[0], value)}${tiers > 1 ? " base" : ""}`
                                : undefined
                            }
                            onPress={() => setShape(value)}
                          >
                            <View
                              style={{
                                width: 24,
                                height: 24,
                                borderRadius: value === "round" ? 12 : 5,
                                backgroundColor: colors.brandStrong,
                                opacity: 0.85,
                              }}
                            />
                          </ChoiceCard>
                        ))}
                      </View>
                      <SectionTitle>Tiers</SectionTitle>
                      <View style={{ flexDirection: "row", gap: 10 }}>
                        {([1, 2, 3] as const).map((count) => {
                          const blocked = !kg || kg < TIER_MIN_KG[count];
                          return (
                            <ChoiceCard
                              key={count}
                              selected={tiers === count}
                              disabled={blocked}
                              title={`${count} tier${count === 1 ? "" : "s"}`}
                              detail={
                                blocked
                                  ? `Needs ${TIER_MIN_KG[count]} kg+`
                                  : kg
                                    ? tierPlan(kg, count, shape)
                                        .map((t) => `${t.kg} kg`)
                                        .join(" + ")
                                    : undefined
                              }
                              onPress={() => {
                                setTierCount(count);
                                setActiveTier(0);
                              }}
                            >
                              <TierGlyph count={count} shape={shape} />
                            </ChoiceCard>
                          );
                        })}
                      </View>
                      <SectionTitle>Icing</SectionTitle>
                      <View style={{ flexDirection: "row", gap: 10 }}>
                        {(["soft", "hard"] as const).map((value) => (
                          <ChoiceCard
                            key={value}
                            selected={icing === value}
                            title={ICING_INFO[value].title}
                            detail={ICING_INFO[value].detail}
                            onPress={() => chooseIcing(value)}
                          >
                            <IcingGlyph kind={value} />
                          </ChoiceCard>
                        ))}
                      </View>
                      <SectionTitle>Finish</SectionTitle>
                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          gap: 8,
                        }}
                      >
                        {BORDERS[icing].map((value) => (
                          <Pressable
                            key={value}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: border === value }}
                            onPress={() => setBorder(value)}
                            style={{
                              paddingVertical: 11,
                              paddingHorizontal: 15,
                              borderRadius: 17,
                              borderWidth: 1,
                              borderColor:
                                border === value
                                  ? colors.brandStrong
                                  : colors.border,
                              backgroundColor:
                                border === value
                                  ? colors.brandLight
                                  : colors.surface,
                            }}
                          >
                            <Text
                              style={{
                                color: colors.ink,
                                fontWeight: "700",
                                fontSize: 12,
                              }}
                            >
                              {BORDER_INFO[value]}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      {plan ? (
                        <View
                          accessibilityLabel="Tier sizes"
                          style={{
                            padding: 14,
                            gap: 6,
                            borderRadius: 18,
                            backgroundColor: colors.surfaceRaised,
                          }}
                        >
                          {plan
                            .map((t, i) => (
                              <Text
                                key={i}
                                style={{ color: colors.ink, fontSize: 13 }}
                              >
                                {TIER_NAMES[plan.length - 1][i]} ·{" "}
                                {sizeLabel(t, shape)} × {t.height_cm} cm ·{" "}
                                {t.kg} kg
                              </Text>
                            ))
                            .reverse()}
                          <Text style={{ color: colors.muted, fontSize: 12 }}>
                            {serves ? `Serves about ${serves}. ` : ""}Sizes are
                            approximate; your price stays the inventory price
                            for this weight.
                          </Text>
                        </View>
                      ) : null}
                    </>
                  )}
                </>
              ) : null}
              {step === 1 ? (
                <>
                  <Text
                    style={{
                      color: colors.ink,
                      fontWeight: "800",
                      fontSize: compact ? 17 : 19,
                    }}
                  >
                    Colour it in
                  </Text>
                  {!cake ? (
                    <Notice message="Choose a cake first, then colour each tier." />
                  ) : (
                    <>
                      <SectionTitle>Colour palettes</SectionTitle>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8 }}
                      >
                        {PALETTES.map((palette) => {
                          const chosen = paletteColours(palette.tiers, tiers);
                          const selected =
                            accent === palette.accent &&
                            chosen.every((colour, i) => colour === colours[i]);
                          return (
                            <Pressable
                              key={palette.name}
                              accessibilityRole="radio"
                              accessibilityState={{ checked: selected }}
                              accessibilityLabel={`Use the ${palette.name} colour scheme`}
                              onPress={() => {
                                setTierColours(
                                  [0, 1, 2].map(
                                    (i) =>
                                      chosen[i] ?? chosen[chosen.length - 1],
                                  ),
                                );
                                setLinked(new Set(chosen).size === 1);
                                setAccent(palette.accent);
                              }}
                              style={{
                                paddingVertical: 7,
                                paddingHorizontal: 10,
                                borderRadius: 14,
                                borderWidth: 1,
                                borderColor: selected
                                  ? colors.brandStrong
                                  : colors.border,
                                backgroundColor: selected
                                  ? colors.brandLight
                                  : colors.surface,
                                gap: 6,
                                alignItems: "center",
                              }}
                            >
                              <View
                                style={{ flexDirection: "row", paddingLeft: 5 }}
                              >
                                {[...palette.tiers, palette.accent].map(
                                  (c, i) => (
                                    <View
                                      key={i}
                                      style={{
                                        width: 23,
                                        height: 23,
                                        marginLeft: -5,
                                        borderRadius: 12,
                                        backgroundColor: c,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                      }}
                                    />
                                  ),
                                )}
                              </View>
                              <Text
                                style={{
                                  color: colors.ink,
                                  fontSize: 11,
                                  fontWeight: "700",
                                }}
                              >
                                {palette.name}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                      {tiers > 1 ? (
                        <>
                          <Pressable
                            accessibilityRole="switch"
                            accessibilityState={{ checked: linked }}
                            onPress={() => {
                              if (!linked)
                                setTierColours((c) => c.map(() => c[editing]));
                              setLinked((v) => !v);
                            }}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 10,
                              minHeight: 44,
                            }}
                          >
                            <Ionicons
                              name={linked ? "checkbox" : "square-outline"}
                              size={24}
                              color={colors.brandStrong}
                            />
                            <Text style={{ color: colors.ink, flex: 1 }}>
                              Same colour on every tier
                            </Text>
                          </Pressable>
                          {!linked ? (
                            <TabRail
                              index={tiers - 1 - editing}
                              count={tiers}
                              onSlide={(index) =>
                                setActiveTier(tiers - 1 - index)
                              }
                              accessibilityLabel="Tier colour"
                            >
                              {TIER_NAMES[tiers - 1]
                                .map((name, i) => (
                                  <Pressable
                                    key={name}
                                    accessibilityRole="tab"
                                    accessibilityState={{
                                      selected: editing === i,
                                    }}
                                    onPress={() => setActiveTier(i)}
                                    style={{
                                      flex: 1,
                                      minHeight: searchHeight,
                                      alignItems: "center",
                                      justifyContent: "center",
                                      flexDirection: "row",
                                      gap: 6,
                                    }}
                                  >
                                    <View
                                      style={{
                                        width: 12,
                                        height: 12,
                                        borderRadius: 6,
                                        backgroundColor: colours[i],
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                      }}
                                    />
                                    <Text
                                      style={{
                                        color:
                                          editing === i
                                            ? colors.brandStrong
                                            : colors.ink,
                                        fontSize: 12,
                                        fontWeight: "700",
                                      }}
                                    >
                                      {name.replace(" tier", "")}
                                    </Text>
                                  </Pressable>
                                ))
                                .reverse()}
                            </TabRail>
                          ) : null}
                        </>
                      ) : null}
                      <SectionTitle>
                        {tiers === 1 || linked
                          ? "Icing colour"
                          : `${TIER_NAMES[tiers - 1][editing]} colour`}
                      </SectionTitle>
                      <SwatchGrid
                        label="Icing colour"
                        value={colours[linked ? 0 : editing]}
                        onChange={paint}
                      />
                      {border !== "clean" ? (
                        <>
                          <SectionTitle>{`${BORDER_INFO[border]} colour`}</SectionTitle>
                          <SwatchGrid
                            label={`${BORDER_INFO[border]} colour`}
                            value={accent}
                            onChange={setAccent}
                          />
                        </>
                      ) : null}
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {colours
                          .map(
                            (c, i) =>
                              `${TIER_NAMES[tiers - 1][i]}: ${swatchName(c)}`,
                          )
                          .reverse()
                          .join(" · ")}
                        . Colours are matched with food colouring, so the
                        finished cake can differ slightly from the screen.
                      </Text>
                    </>
                  )}
                </>
              ) : null}
              {step === 3 ? (
                <>
                  <Text
                    style={{
                      color: colors.ink,
                      fontWeight: "800",
                      fontSize: compact ? 17 : 19,
                    }}
                  >
                    A little extra magic
                  </Text>
                  <Text style={{ color: colors.muted }}>
                    Optional extras from our shelves. Candles, toppers and
                    sprinkles appear on your 3D cake; balloons and party items
                    come with it.
                  </Text>
                  {decor.isPending ? (
                    <Feedback loading />
                  ) : decor.isError ? (
                    <Feedback
                      error={decor.error}
                      onRetry={() => void decor.refetch()}
                    />
                  ) : (
                    <View style={{ gap: 10 }}>
                      {digitItems.size ? (
                        <View
                          style={{
                            padding: 15,
                            borderRadius: 25,
                            gap: 10,
                            borderWidth: 1,
                            borderColor: number
                              ? colors.brandStrong
                              : colors.border,
                            backgroundColor: number
                              ? colors.brandLight
                              : colors.surface,
                          }}
                        >
                          <Pressable
                            accessibilityRole="checkbox"
                            accessibilityLabel="Add number candles (optional)"
                            accessibilityState={{
                              checked: showNumberCandles || !!number,
                            }}
                            onPress={() => {
                              if (showNumberCandles || number) {
                                setNumber("");
                                setShowNumberCandles(false);
                                keyboard.dismiss();
                              } else setShowNumberCandles(true);
                            }}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 10,
                              minHeight: 44,
                            }}
                          >
                            <Ionicons
                              name="sparkles-outline"
                              size={24}
                              color={colors.brandStrong}
                            />
                            <View style={{ flex: 1 }}>
                              <Text
                                style={{ color: colors.ink, fontWeight: "700" }}
                              >
                                Number candles · optional
                              </Text>
                              <Text
                                style={{ color: colors.muted, fontSize: 12 }}
                              >
                                A birthday, anniversary or milestone ·{" "}
                                {cash(
                                  digitItems.values().next().value
                                    ?.price_minor ?? 0,
                                )}{" "}
                                per digit
                              </Text>
                            </View>
                            <Ionicons
                              name={
                                showNumberCandles || number
                                  ? "checkbox"
                                  : "square-outline"
                              }
                              size={24}
                              color={colors.brandStrong}
                            />
                          </Pressable>
                          {showNumberCandles || number ? (
                            <Input
                              disableFullscreenUI
                              label="Your celebration number"
                              placeholder="e.g. 1, 25 or 100"
                              hint="Use an age, years together or a milestone. Up to 3 digits."
                              value={number}
                              onChangeText={(v) =>
                                setNumber(v.replace(/\D/g, "").slice(0, 3))
                              }
                              keyboardType="number-pad"
                              onFocus={(event) =>
                                keyboard.onFocus(event, "Number candles")
                              }
                              onBlur={keyboard.onBlur}
                              maxLength={3}
                            />
                          ) : (
                            <Text style={{ color: colors.muted, fontSize: 12 }}>
                              No number needed? Leave this off and add your own
                              message.
                            </Text>
                          )}
                          {missingDigit ? (
                            <Notice
                              error
                              message={`The ${missingDigit} candle is not available right now. Try another number.`}
                            />
                          ) : null}
                        </View>
                      ) : null}
                      {decor.data
                        ?.filter((item) => decorKind(item.name) !== "number")
                        .map((item) => {
                          const chosen = extras.some((x) => x.id === item.id);
                          return (
                            <View key={item.id} style={{ gap: 8 }}>
                              <Pressable
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: chosen }}
                                onPress={() =>
                                  setExtras((v) =>
                                    v.some((x) => x.id === item.id)
                                      ? v.filter((x) => x.id !== item.id)
                                      : [...v, item],
                                  )
                                }
                                style={{
                                  paddingRight: 14,
                                  borderRadius: 18,
                                  overflow: "hidden",
                                  backgroundColor: chosen
                                    ? colors.brandLight
                                    : colors.surface,
                                  flexDirection: "row",
                                  gap: 12,
                                  alignItems: "center",
                                  borderWidth: 1,
                                  borderColor: colors.border,
                                }}
                              >
                                <LoadingImage
                                  transition={0}
                                  source={
                                    item.image
                                      ? { uri: appMedia(item.image) }
                                      : undefined
                                  }
                                  contentFit="cover"
                                  contentPosition="center"
                                  style={{
                                    width: compact ? 58 : 68,
                                    minHeight: compact ? 58 : 68,
                                    alignSelf: "stretch",
                                    backgroundColor: colors.surfaceRaised,
                                  }}
                                />
                                <View
                                  style={{
                                    flex: 1,
                                    gap: 3,
                                    paddingVertical: compact ? 7 : 9,
                                  }}
                                >
                                  <Text
                                    style={{
                                      color: colors.ink,
                                      fontWeight: "700",
                                    }}
                                  >
                                    {item.name}
                                  </Text>
                                  <Text style={{ color: colors.brandStrong }}>
                                    {cash(item.price_minor)}
                                    {ON_CAKE.has(decorKind(item.name))
                                      ? " · shown on your cake"
                                      : ""}
                                  </Text>
                                </View>
                                <Ionicons
                                  name={
                                    chosen
                                      ? "checkmark-circle"
                                      : "add-circle-outline"
                                  }
                                  size={25}
                                  color={colors.brandStrong}
                                />
                              </Pressable>
                              {chosen && decorKind(item.name) === "topper" ? (
                                <Input
                                  disableFullscreenUI
                                  label="Topper wording (optional)"
                                  value={topperText}
                                  onChangeText={setTopperText}
                                  maxLength={24}
                                  placeholder="e.g. Happy 30th Amani"
                                  onFocus={(event) =>
                                    keyboard.onFocus(event, "Topper wording")
                                  }
                                  onBlur={keyboard.onBlur}
                                  returnKeyType="done"
                                  onSubmitEditing={keyboard.dismiss}
                                />
                              ) : null}
                            </View>
                          );
                        })}
                    </View>
                  )}
                </>
              ) : null}
              {step === MESSAGE_STEP && !cake ? (
                <Text style={{ color: colors.muted }}>
                  Choose a flavour to add a message to your cake.
                </Text>
              ) : null}
              {reviewing && cake ? (
                <>
                  <View
                    testID="diy-summary"
                    style={{
                      padding: 12,
                      gap: 6,
                      borderRadius: 22,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 4,
                        justifyContent: "space-between",
                      }}
                    >
                      <Text
                        accessibilityRole="header"
                        style={{
                          color: colors.ink,
                          fontWeight: "700",
                          fontSize: 16,
                        }}
                      >
                        Your build sheet
                      </Text>
                      <Text
                        style={{
                          color: colors.brandStrong,
                          fontWeight: "700",
                          fontSize: 14,
                        }}
                      >
                        {quote
                          ? cash(quote.subtotal_minor)
                          : `Est. ${cash(estimate)}`}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color: colors.muted,
                        fontSize: 13,
                        lineHeight: 18,
                      }}
                    >
                      Allow 24 hours for preparation. Choose your pickup or
                      delivery time at checkout.
                    </Text>
                    {previewImage ? (
                      <LoadingImage
                        testID="diy-build-sheet-preview"
                        source={{ uri: previewImage }}
                        contentFit="contain"
                        accessibilityLabel="Your actual cake design, including the message and decorations"
                        style={{
                          width: "100%",
                          height: reviewHeight,
                          borderRadius: 16,
                        }}
                      />
                    ) : (
                      cakePreview
                    )}
                    <DesignActions
                      original={originalCopy}
                      key={draftId}
                      draft={currentDesign(cake)}
                    />
                    <Text style={{ color: colors.ink, fontWeight: "700" }}>
                      {cake.name}
                      {kg ? ` · ${kg} kg` : ""}
                      {serves ? ` · serves ${serves}` : ""}
                    </Text>
                    {message.trim() ? (
                      <Text
                        testID="diy-review-message"
                        style={{ color: colors.ink, fontSize: 14 }}
                      >
                        “{message}”
                      </Text>
                    ) : null}
                    <Text style={{ color: colors.muted, fontSize: 13 }}>
                      {specSummary(spec)}
                    </Text>
                    {plan
                      ? plan
                          .map((t, i) => (
                            <Text
                              key={i}
                              style={{ color: colors.muted, fontSize: 13 }}
                            >
                              {TIER_NAMES[plan.length - 1][i]} ·{" "}
                              {sizeLabel(t, shape)} · {t.kg} kg ·{" "}
                              {swatchName(colours[i])}
                            </Text>
                          ))
                          .reverse()
                      : null}
                    {border !== "clean" ? (
                      <Text style={{ color: colors.muted, fontSize: 13 }}>
                        {BORDER_INFO[border]} in {swatchName(accent)}
                      </Text>
                    ) : null}
                    {extras.length || numberLines.length ? (
                      <Text style={{ color: colors.muted, fontSize: 13 }}>
                        Extras:{" "}
                        {[
                          ...extras.map((x) =>
                            decorKind(x.name) === "topper" && spec.topper_text
                              ? `${x.name} (“${spec.topper_text}”)`
                              : x.name,
                          ),
                          ...(spec.number
                            ? [`Number candles ${spec.number}`]
                            : []),
                        ].join(", ")}
                      </Text>
                    ) : null}
                  </View>
                  {quote?.preview_notice ? (
                    <Notice message={quote.preview_notice} />
                  ) : null}
                  <Text
                    style={{
                      color: colors.muted,
                      fontSize: 12,
                      lineHeight: 17,
                    }}
                  >
                    Handmade cakes may vary slightly. Delivery is calculated at
                    checkout.
                  </Text>
                </>
              ) : null}
              {error ? <Notice error message={error} /> : null}
            </TabSwipeArea>
          )}
        </TypingScrollView>
      )}
      {keyboard.editing ? (
        <View
          testID="diy-typing-actions"
          style={{
            paddingHorizontal: 16,
            paddingVertical: 5,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <Button
            size="sm"
            label={mode === "diy" && step === 0 ? "See matching cakes" : "Done"}
            accessibilityLabel="Finish typing and close the keyboard"
            onPress={() => {
              if (mode === "diy" && step === 0) setSubmitted(search.trim());
              keyboard.dismiss();
            }}
          />
        </View>
      ) : mode === "diy" && (step > 0 || !!cake) ? (
        <View
          testID="diy-fixed-actions"
          style={{
            paddingHorizontal: gutter,
            alignItems: "center",
            paddingTop: compact ? 4 : 6,
            paddingBottom:
              Platform.OS === "ios"
                ? Math.max(10, Math.round(insets.bottom * 0.65)) + 74
                : insets.bottom + (Platform.OS === "android" ? 88 : 80),
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.surface,
            flexDirection: "row",
            gap: compact ? 5 : 8,
          }}
        >
          {step > 0 ? (
            <IconButton
              label="Previous design step"
              name="arrow-back"
              onPress={() => {
                if (!busy) setStep((s) => s - 1);
              }}
            />
          ) : null}
          {cake ? (
            <Button
              label={saved ? "Sketch saved" : "Save sketch"}
              size={compact ? "sm" : "md"}
              variant={saved ? "success" : "outline"}
              disabled={busy}
              onPress={() => saveDraft()}
              style={{ maxWidth: "42%" }}
            />
          ) : null}
          <Button
            size={compact ? "sm" : "md"}
            label={
              step < MESSAGE_STEP
                ? `Next: ${STEPS[step + 1]}`
                : step === MESSAGE_STEP
                  ? "Review design"
                  : quote
                    ? compact
                      ? "Add to bag"
                      : "Add my creation to bag"
                    : "Get quote now"
            }
            style={{ flex: 1 }}
            disabled={!cake || busy || (step >= 3 && !!missingDigit)}
            loading={busy}
            onPress={() => {
              if (step < REVIEW_STEP) {
                setCompletedSteps((v) => [...new Set([...v, step])]);
                setStep(step + 1);
              } else if (quote) add();
              else void review();
            }}
          />
        </View>
      ) : null}
    </Screen>
  );
}
