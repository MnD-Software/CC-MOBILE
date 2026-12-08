import { tokens } from "@/theme/tokens";
import { randomUUID } from "expo-crypto";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useBag, usePreferences } from "@/features/commerce/store";
import { Disclosure } from "@/components/ui/Disclosure";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { Skeleton } from "@/components/ui/Skeleton";
import { Text } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { GlossSheen } from "@/components/ui/GlossSheen";
import { BrandLogo } from "@/components/BrandLogo";
import { NeonDiyShortcut } from "@/components/storefront/NeonDiyShortcut";
import {
  Screen,
  CustomerBagButton,
  IconButton,
  Notice,
  Feedback,
  useToast,
} from "@/components/ui/Commerce";
import { useTheme } from "@/theme/ThemeProvider";
import { useMotionAccessibilityPreference } from "@/design/useReducedMotion";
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
import { useScreenActive } from "@/design/useScreenActive";
import { useStudioKeyboard } from "./useStudioKeyboard";
import { icedVariants, numberCandleChoices } from "./studio-choices";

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
const LAST_STEP = STEPS.length - 1;
const DEFAULT_TIERS = ["#FFF8EE", "#FFF8EE", "#FFF8EE"];
const cash = (n: number) => `KES ${(n / 100).toLocaleString("en-KE")}`;
const EMPTY_DESIGNS: never[] = [];

export function CakeCanvas({
  colour,
  message,
  decorations,
  compact = false,
}: {
  colour: string;
  message: string;
  decorations: number;
  compact?: boolean;
}) {
  const { reduceMotion, isResolved } = useMotionAccessibilityPreference();
  const active = useScreenActive();
  const motion = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (compact || !isResolved || reduceMotion || !active) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(motion, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== "web",
          isInteraction: false,
        }),
        Animated.timing(motion, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== "web",
          isInteraction: false,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [motion, isResolved, reduceMotion, active, compact]);
  return (
    <View
      accessibilityLabel={`Illustrative cake canvas, colour ${colour}${message ? `, message ${message}` : ""}`}
      style={{
        height: compact ? 160 : 220,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          position: "absolute",
          width: 215,
          height: 215,
          borderRadius: 110,
          backgroundColor: "rgba(255,255,255,0.07)",
        }}
      />
      {[0, 1, 2, 3, 4].map((i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: `${10 + i * 18}%`,
            top: i % 2 ? 35 : 155,
            opacity: motion.interpolate({
              inputRange: [0, 1],
              outputRange: [0.35, 0.9],
            }),
            transform: [
              {
                translateY: motion.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -12],
                }),
              },
            ],
          }}
        >
          <Ionicons name="sparkles" size={12 + i * 2} color="#FFE5A5" />
        </Animated.View>
      ))}
      <Animated.View
        style={{
          width: 225,
          height: 190,
          alignItems: "center",
          transform: [
            { scale: compact ? 0.72 : 1 },
            {
              translateY: motion.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -6],
              }),
            },
          ],
        }}
      >
        <View
          style={{
            position: "absolute",
            bottom: 2,
            width: 230,
            height: 35,
            borderRadius: 120,
            backgroundColor: "rgba(0,0,0,0.15)",
            transform: [{ scaleY: 0.5 }],
          }}
        />
        <LinearGradient
          colors={["#FFF8EE", "#CFC0C9"]}
          style={{
            position: "absolute",
            bottom: 15,
            width: 224,
            height: 35,
            borderRadius: 120,
          }}
        />
        <LinearGradient
          colors={[colour, "#FFFFFF"]}
          start={{ x: 0, y: 1 }}
          end={{ x: 1, y: 0 }}
          style={{
            position: "absolute",
            bottom: 29,
            width: 188,
            height: 106,
            borderBottomLeftRadius: 42,
            borderBottomRightRadius: 42,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
          }}
        />
        <View
          style={{
            position: "absolute",
            bottom: 103,
            width: 188,
            height: 56,
            borderRadius: 100,
            backgroundColor: colour,
            borderWidth: 2,
            borderColor: "rgba(255,255,255,0.7)",
          }}
        />
        {Array.from({ length: 12 }, (_, i) => (
          <View
            key={i}
            style={{
              position: "absolute",
              left: 23 + i * 15,
              bottom: 100 - (i % 3) * 5,
              width: 13,
              height: 20 + (i % 3) * 7,
              borderBottomLeftRadius: 9,
              borderBottomRightRadius: 9,
              backgroundColor: colour,
            }}
          />
        ))}
        <View
          style={{
            position: "absolute",
            bottom: 112,
            width: 150,
            alignItems: "center",
          }}
        >
          <Text
            numberOfLines={2}
            style={{
              color: "#4A2438",
              fontSize: 13,
              fontWeight: "800",
              textAlign: "center",
              lineHeight: 17,
            }}
          >
            {message || "Made for your moment"}
          </Text>
        </View>
        {Array.from({ length: decorations > 0 ? 8 : 0 }, (_, i) => (
          <View
            key={i}
            style={{
              position: "absolute",
              left: 108 + Math.cos((i / 8) * Math.PI * 2) * 73,
              bottom: 137 + Math.sin((i / 8) * Math.PI * 2) * 19,
              width: 8,
              height: 30,
              borderRadius: 3,
              backgroundColor: i % 2 ? "#EA5FA0" : "#F2C968",
              transform: [{ rotate: `${i % 2 ? 6 : -6}deg` }],
            }}
          >
            <View
              style={{
                position: "absolute",
                top: -12,
                left: 0,
                width: 8,
                height: 13,
                borderRadius: 8,
                backgroundColor: "#FFE39A",
              }}
            />
          </View>
        ))}
      </Animated.View>
      <Text
        style={{
          position: "absolute",
          bottom: 4,
          color: "#F5D6E6",
          fontSize: 10,
          letterSpacing: 1,
        }}
      >
        YOUR DESIGN CANVAS · ILLUSTRATION
      </Text>
    </View>
  );
}

/** A large radio card used for shape, tiers and icing. */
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
        minHeight: 64,
        padding: 12,
        gap: 6,
        borderRadius: 18,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? colors.brandStrong : colors.border,
        backgroundColor: selected ? colors.brandLight : colors.surface,
        opacity: disabled ? 0.45 : 1,
      }}
    >
      {children}
      <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 14 }}>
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
    <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 15 }}>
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
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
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
              backgroundColor: swatch.hex,
              borderWidth: chosen ? 3 : 1,
              borderColor: chosen ? colors.brandStrong : colors.border,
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
          </Pressable>
        );
      })}
    </View>
  );
}

/** Flat front view of the tiers, used for saved designs and the summary. */
export function TierStackPreview({
  colours,
  shape,
  accent,
  border,
}: {
  colours: string[];
  shape: CakeShape;
  accent: string;
  border: Border;
}) {
  const widths =
    colours.length === 1
      ? [150]
      : colours.length === 2
        ? [150, 104]
        : [150, 116, 82];
  const height = colours.length === 1 ? 62 : colours.length === 2 ? 46 : 36;
  return (
    <View
      accessibilityLabel={`${colours.length}-tier ${shape} cake preview`}
      style={{
        alignItems: "center",
        justifyContent: "flex-end",
        paddingVertical: 10,
      }}
    >
      {colours
        .map((colour, i) => (
          <View
            key={i}
            style={{
              width: widths[i],
              height,
              backgroundColor: colour,
              borderTopLeftRadius: shape === "round" ? 16 : 4,
              borderTopRightRadius: shape === "round" ? 16 : 4,
              borderBottomLeftRadius: shape === "round" ? 10 : 3,
              borderBottomRightRadius: shape === "round" ? 10 : 3,
              borderWidth: 1,
              borderColor: "rgba(68,35,56,0.18)",
              borderBottomWidth: border === "clean" ? 1 : 5,
              borderBottomColor:
                border === "clean" ? "rgba(68,35,56,0.18)" : accent,
            }}
          />
        ))
        .reverse()}
      <View
        style={{
          width: widths[0] + 30,
          height: 7,
          borderRadius: 4,
          backgroundColor: "#E2BE72",
        }}
      />
    </View>
  );
}

export function InventoryStudio() {
  const { customer } = useAuth();
  return <InventoryEditor key={customer?.id || "guest"} />;
}

export function InventoryEditor() {
  const viewport = useWindowDimensions();
  const compact = viewport.height < 720 || viewport.width <= 380;
  const keyboard = useStudioKeyboard();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { customer } = useAuth();
  const toast = useToast();
  const addBundle = useBag((s) => s.addBundle);
  const owner = customer?.id || "guest";
  const drafts = usePreferences((s) => s.designs[owner] ?? EMPTY_DESIGNS);
  const saveDesign = usePreferences((s) => s.saveDesign);
  const deleteDesign = usePreferences((s) => s.deleteDesign);
  const [draftId, setDraftId] = useState(() => randomUUID());
  const [saved, setSaved] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [mode, setMode] = useState<"diy" | "inspo">("diy");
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
  const writingMessage = mode === "diy" && step === LAST_STEP && !!cake;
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
  const cakes = useQuery({
    enabled: mode === "diy",
    queryKey: ["diy-inventory", submitted],
    queryFn: ({ signal }) =>
      api.get<Item[]>(
        `/v1/diy/inventory?search=${encodeURIComponent(submitted)}`,
        { signal },
      ),
    staleTime: 60000,
    select: (items) =>
      items.flatMap((item) => {
        const variants = icedVariants(item.variants ?? []);
        return (item.variants?.length && !variants.length) ||
          !icedVariants([item]).length
          ? []
          : [{ ...item, variants }];
      }),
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
    setQuote(null);
    setPreviewImage(null);
    setSaved(false);
    setCompletedSteps((steps) => steps.filter((s) => s !== LAST_STEP));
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
  function newSketch() {
    if (busy) return;
    if (cake && !saved) saveDraft();
    requestVersion.current += 1;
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
    setSearch("");
    setSubmitted("");
    setCompletedSteps([]);
    setStep(0);
    setMode("diy");
    setSaved(false);
  }
  function saveDraft() {
    if (!cake) return;
    saveDesign(owner, {
      id: draftId,
      name: cake.name,
      version: "inventory-v2",
      selections: {
        cake: [String(cake.id)],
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
        candle_ring: scene.candleStyle ? ["yes"] : [],
      },
      message,
      updated_at: new Date().toISOString(),
    });
    setSaved(true);
    toast("Your creation is saved in your sketchbook on this device.");
  }
  async function restoreDraft(draft: (typeof drafts)[number]) {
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
      const available = await api.get<Item[]>("/v1/diy/inventory?group=decor");
      const selected = available.filter((x) =>
        draft.selections.extras?.includes(String(x.id)),
      );
      if (selected.length !== (draft.selections.extras?.length || 0))
        throw Error(
          "An extra in this design is unavailable. Choose current decorations before continuing.",
        );
      const first = draft.selections.colour?.[0] || "#FFF8EE";
      const savedColours = draft.selections.tier_colours?.length
        ? draft.selections.tier_colours
        : [first];
      const savedIcing: Icing =
        draft.selections.icing?.[0] === "hard" ? "hard" : "soft";
      const savedBorder = draft.selections.border?.[0] as Border | undefined;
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
      setStep(LAST_STEP);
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
      setCompletedSteps(STEPS.map((_, i) => i));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry your design.");
    } finally {
      setBusy(false);
    }
  }
  function add() {
    if (!quote || Date.parse(quote.expires_at) <= Date.now()) {
      setError("Refresh your design price before adding it.");
      return;
    }
    const ok = addBundle(
      quote.lines.map((l) => ({
        key: "",
        product_id: l.product_id,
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
            <BrandLogo width={40} />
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
              paddingHorizontal: 16,
              paddingVertical: 6,
              gap: 8,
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
              <BrandLogo width={48} />
            </View>
            <NeonDiyShortcut />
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
              {cake ? (
                <Button
                  label="New"
                  accessibilityLabel="Start a new sketch"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onPress={newSketch}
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
            onPress={newSketch}
            style={{ alignSelf: "center" }}
          />
        ) : undefined
      }
      scroll={false}
    >
      <View
        testID="diy-fixed-tabs"
        style={{
          paddingHorizontal: 16,
          flex: onCakeTyping ? 1 : undefined,
          minHeight: 0,
          paddingBottom: keyboard.editing ? 4 : compact ? 8 : 12,
          backgroundColor: colors.background,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <View
          style={{
            display: keyboard.editing ? "none" : "flex",
            flexDirection: "row",
            gap: 6,
            padding: 5,
            borderRadius: 20,
            backgroundColor: colors.surfaceRaised,
          }}
        >
          {(["diy", "inspo"] as const).map((value) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === value }}
              onPress={() => setMode(value)}
              style={{
                flex: 1,
                borderRadius: 19,
                shadowColor: tokens.color.brandStrong,
                shadowOpacity: mode === value ? 0.22 : 0,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 4 },
                elevation: mode === value ? 4 : 0,
              }}
            >
              <LinearGradient
                colors={
                  mode === value
                    ? tokens.gradient.primary
                    : [colors.surfaceRaised, colors.surfaceRaised]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  minHeight: 48,
                  borderRadius: 19,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: compact ? 6 : 9,
                  padding: compact ? 8 : 12,
                  borderWidth: 1,
                  borderColor:
                    mode === value ? "rgba(255,255,255,0.45)" : colors.border,
                }}
              >
                <Ionicons
                  name={value === "diy" ? "color-wand" : "images"}
                  size={compact ? 20 : 24}
                  color={mode === value ? "#FFFFFF" : colors.brandStrong}
                />
                <View style={{ gap: 3, flexShrink: 1 }}>
                  <Text
                    style={{
                      color: mode === value ? "#FFFFFF" : colors.ink,
                      fontWeight: "800",
                      fontSize: compact ? 15 : 17,
                      letterSpacing: 0.3,
                    }}
                  >
                    {value === "diy" ? "DIY" : "Inspiration"}
                  </Text>
                  {!compact ? (
                    <Text
                      style={{
                        color: mode === value ? "#FFFFFF" : colors.muted,
                        fontSize: 10,
                      }}
                    >
                      {value === "diy"
                        ? "Mix. Match. Magic."
                        : "Dream it. Make it."}
                    </Text>
                  ) : null}
                </View>
              </LinearGradient>
            </Pressable>
          ))}
        </View>
        {mode === "diy" && step === 0 ? (
          <View
            testID="diy-fixed-search"
            style={{ paddingTop: compact ? 6 : 10 }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                minHeight: 50,
                borderRadius: 25,
                paddingHorizontal: 16,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: search ? colors.brandStrong : colors.border,
                shadowColor: "#351A2B",
                shadowOpacity: 0.04,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 3 },
                overflow: "hidden",
              }}
            >
              <GlossSheen surface highlight={false} strength={0.8} />
              <Ionicons
                name="search-outline"
                size={22}
                color={colors.brandStrong}
              />
              <TextInput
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
                  flex: 1,
                  color: colors.ink,
                  fontSize: 15,
                  paddingVertical: 14,
                  minWidth: 0,
                }}
              />
              {search ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear flavour search"
                  hitSlop={8}
                  onPress={() => {
                    setSearch("");
                    setSubmitted("");
                  }}
                  style={{
                    width: 32,
                    height: 36,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name="close-circle"
                    size={22}
                    color={colors.muted}
                  />
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}
        {mode === "diy" ? (
          <View
            testID="diy-preview-space"
            pointerEvents={keyboard.editing && !onCakeTyping ? "none" : "auto"}
            accessibilityElementsHidden={keyboard.editing && !onCakeTyping}
            importantForAccessibility={
              keyboard.editing && !onCakeTyping ? "no-hide-descendants" : "auto"
            }
            style={
              onCakeTyping
                ? { flex: 1, minHeight: 0 }
                : keyboard.editing
                  ? { height: 0, overflow: "hidden", opacity: 0 }
                  : undefined
            }
          >
            <CakeStage
              key={cake?.id || "new"}
              image={variant?.image || cake?.image || null}
              name={cake?.name || ""}
              colour={colours[0]}
              paused={keyboard.editing && !onCakeTyping}
              writing={onCakeTyping}
              focusTarget={
                onCakeTyping
                  ? writingMessage
                    ? "message"
                    : "decor"
                  : undefined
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
        ) : null}

        {mode === "diy" ? (
          <View
            testID="diy-fixed-steps"
            style={{
              display: keyboard.editing ? "none" : "flex",
              flexDirection: "row",
              gap: 5,
              paddingTop: 10,
            }}
          >
            {STEPS.map((label, i) => (
              <Pressable
                key={label}
                accessibilityRole="tab"
                accessibilityLabel={`Step ${i + 1}: ${label}`}
                accessibilityState={{ selected: step === i }}
                onPress={() => {
                  keyboard.dismiss();
                  setStep(i);
                }}
                style={{
                  flex: 1,
                  minHeight: 44,
                  paddingVertical: 6,
                  borderRadius: 12,
                  backgroundColor: completedSteps.includes(i)
                    ? colors.successLight
                    : step === i
                      ? colors.brandLight
                      : colors.surfaceRaised,
                  alignItems: "center",
                  gap: 2,
                }}
              >
                <Text
                  style={{
                    color: completedSteps.includes(i)
                      ? colors.success
                      : step === i
                        ? colors.brandStrong
                        : colors.muted,
                    fontWeight: "800",
                    fontSize: 12,
                  }}
                >
                  {completedSteps.includes(i) ? "✓" : `0${i + 1}`}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    color: completedSteps.includes(i)
                      ? colors.success
                      : step === i
                        ? colors.brandStrong
                        : colors.muted,
                    fontSize: 10,
                    fontWeight: "700",
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
      <ScrollView
        ref={keyboard.scrollRef}
        key={`${mode}-${step}`}
        style={{
          flex: 1,
          minHeight: 0,
          display: onCakeTyping && writingMessage ? "none" : "flex",
        }}
        onLayout={keyboard.reveal}
        onContentSizeChange={keyboard.reveal}
        contentContainerStyle={{
          padding: keyboard.editing ? 8 : 16,
          paddingBottom: 20,
          gap: keyboard.editing ? 10 : 18,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {mode === "inspo" ? (
          <CustomCakeBrief
            onFieldFocus={keyboard.onFocus}
            onFieldBlur={keyboard.onBlur}
          />
        ) : (
          <>
            {step === 0 ? (
              <>
                <Text
                  style={{
                    display: keyboard.editing ? "none" : "flex",
                    color: colors.ink,
                    fontWeight: "800",
                    fontSize: 22,
                  }}
                >
                  {customer?.first_name?.trim()
                    ? `${customer.first_name.trim().split(/\s+/)[0]}, what is your flavour?`
                    : "Choose your favourite flavour"}
                </Text>
                {!keyboard.editing && !cakes.isPending && !cakes.isError ? (
                  <Text
                    accessibilityLiveRegion="polite"
                    style={{ color: colors.muted, fontSize: 12 }}
                  >
                    {cakes.data?.length
                      ? `${cakes.data.length} cake${cakes.data.length === 1 ? "" : "s"} to make your own`
                      : "No cakes match yet. Try a different flavour."}
                  </Text>
                ) : null}
                {cakes.isPending ? (
                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <Skeleton
                      height={keyboard.editing ? 64 : 210}
                      radius={23}
                      width={keyboard.editing ? "100%" : "48%"}
                    />
                    {!keyboard.editing ? (
                      <Skeleton height={210} radius={23} width="48%" />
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
                      flexDirection: keyboard.editing ? "column" : "row",
                      flexWrap: "wrap",
                      gap: keyboard.editing ? 8 : 12,
                    }}
                  >
                    {keyboard.editing && !cakes.data.length ? (
                      <Text
                        accessibilityLiveRegion="polite"
                        style={{ color: colors.muted, padding: 8 }}
                      >
                        No cakes match yet. Try another flavour.
                      </Text>
                    ) : null}
                    {cakes.data.map((item) => (
                      <Pressable
                        key={item.id}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: cake?.id === item.id }}
                        onPress={() => {
                          keyboard.dismiss();
                          const start = item.canvas_colour || "#FFF8EE";
                          setCake(item);
                          setCompletedSteps([0]);
                          setTierColours([start, start, start]);
                          setLinked(true);
                          setVariant(item.variants?.[0] || null);
                          setStep(1);
                        }}
                        style={{
                          width: keyboard.editing ? "100%" : "48%",
                          flexDirection: keyboard.editing ? "row" : "column",
                          alignItems: keyboard.editing ? "center" : undefined,
                          borderRadius: 24,
                          padding: 0,
                          gap: 0,
                          overflow: "hidden",
                          borderWidth: 2,
                          borderColor:
                            cake?.id === item.id
                              ? colors.brandStrong
                              : colors.border,
                          backgroundColor: colors.surface,
                        }}
                      >
                        <LoadingImage
                          source={{
                            uri: item.image ? appMedia(item.image) : "",
                          }}
                          contentFit="cover"
                          style={
                            keyboard.editing
                              ? {
                                  width: 48,
                                  height: 48,
                                  margin: 8,
                                  borderRadius: 14,
                                }
                              : {
                                  width: "100%",
                                  aspectRatio: 1,
                                  borderTopLeftRadius: 22,
                                  borderTopRightRadius: 22,
                                }
                          }
                        />
                        <View
                          style={
                            keyboard.editing
                              ? { flex: 1, minWidth: 0 }
                              : undefined
                          }
                        >
                          <Text
                            numberOfLines={2}
                            style={{
                              color: colors.ink,
                              fontWeight: "800",
                              fontSize: 15,
                              paddingHorizontal: 12,
                              paddingTop: keyboard.editing ? 4 : 12,
                              minHeight: keyboard.editing ? undefined : 54,
                            }}
                          >
                            {item.name}
                          </Text>
                          <Text
                            style={{
                              color: colors.brandStrong,
                              fontWeight: "700",
                              paddingHorizontal: 12,
                              paddingTop: keyboard.editing ? 2 : 6,
                              paddingBottom: keyboard.editing ? 4 : 14,
                            }}
                          >
                            From{" "}
                            {cash(
                              item.variants?.[0]?.price_minor ||
                                item.price_minor,
                            )}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )}
              </>
            ) : null}
            {step === 2 ? (
              <>
                <Text
                  style={{ color: colors.ink, fontWeight: "800", fontSize: 22 }}
                >
                  Build your cake
                </Text>
                {!cake ? (
                  <Notice message="Choose a cake first to see its sizes, then pick the shape, tiers and icing." />
                ) : (
                  <>
                    <SectionTitle>Size</SectionTitle>
                    <SizeFinishPicker
                      hideIncludedCream
                      variants={cake.variants?.length ? cake.variants : [cake]}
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
                              width: 30,
                              height: 30,
                              borderRadius: value === "round" ? 15 : 6,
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
                      style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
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
                              {sizeLabel(t, shape)} × {t.height_cm} cm · {t.kg}{" "}
                              kg
                            </Text>
                          ))
                          .reverse()}
                        <Text style={{ color: colors.muted, fontSize: 12 }}>
                          {serves ? `Serves about ${serves}. ` : ""}Sizes are
                          approximate; your price stays the inventory price for
                          this weight.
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
                  style={{ color: colors.ink, fontWeight: "800", fontSize: 22 }}
                >
                  Colour it in
                </Text>
                {!cake ? (
                  <Notice message="Choose a cake first, then colour each tier." />
                ) : (
                  <>
                    <SectionTitle>Ready-made schemes</SectionTitle>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 8 }}
                    >
                      {PALETTES.map((palette) => (
                        <Pressable
                          key={palette.name}
                          accessibilityRole="button"
                          accessibilityLabel={`Use the ${palette.name} colour scheme`}
                          onPress={() => {
                            const chosen = paletteColours(palette.tiers, tiers);
                            setTierColours(
                              [0, 1, 2].map(
                                (i) => chosen[i] ?? chosen[chosen.length - 1],
                              ),
                            );
                            setLinked(new Set(chosen).size === 1);
                            setAccent(palette.accent);
                          }}
                          style={{
                            paddingVertical: 10,
                            paddingHorizontal: 12,
                            borderRadius: 16,
                            borderWidth: 1,
                            borderColor: colors.border,
                            backgroundColor: colors.surface,
                            gap: 6,
                            alignItems: "center",
                          }}
                        >
                          <View style={{ flexDirection: "row", gap: 3 }}>
                            {[...palette.tiers, palette.accent].map((c, i) => (
                              <View
                                key={i}
                                style={{
                                  width: 14,
                                  height: 14,
                                  borderRadius: 7,
                                  backgroundColor: c,
                                  borderWidth: 1,
                                  borderColor: colors.border,
                                }}
                              />
                            ))}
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
                      ))}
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
                          <View
                            style={{
                              flexDirection: "row",
                              gap: 6,
                              padding: 4,
                              borderRadius: 16,
                              backgroundColor: colors.surfaceRaised,
                            }}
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
                                    minHeight: 44,
                                    borderRadius: 13,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexDirection: "row",
                                    gap: 6,
                                    backgroundColor:
                                      editing === i
                                        ? colors.surface
                                        : "transparent",
                                    borderWidth: editing === i ? 1 : 0,
                                    borderColor: colors.brandStrong,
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
                                      color: colors.ink,
                                      fontSize: 12,
                                      fontWeight: "700",
                                    }}
                                  >
                                    {name.replace(" tier", "")}
                                  </Text>
                                </Pressable>
                              ))
                              .reverse()}
                          </View>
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
                      . Colours are matched with food colouring, so the finished
                      cake can differ slightly from the screen.
                    </Text>
                  </>
                )}
              </>
            ) : null}
            {step === 3 ? (
              <>
                <Text
                  style={{ color: colors.ink, fontWeight: "800", fontSize: 22 }}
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
                            <Text style={{ color: colors.muted, fontSize: 12 }}>
                              A birthday, anniversary or milestone ·{" "}
                              {cash(
                                digitItems.values().next().value?.price_minor ??
                                  0,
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
                                    : v.length < 10
                                      ? [...v, item]
                                      : v,
                                )
                              }
                              style={{
                                padding: 15,
                                borderRadius: 25,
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
                                source={{
                                  uri: item.image ? appMedia(item.image) : "",
                                }}
                                contentFit="contain"
                                style={{
                                  width: 55,
                                  height: 55,
                                  borderRadius: 14,
                                }}
                              />
                              <View style={{ flex: 1, gap: 5 }}>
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
            {step === LAST_STEP ? (
              <>
                <Text
                  style={{ color: colors.ink, fontWeight: "800", fontSize: 22 }}
                >
                  Give it your signature
                </Text>
                <Text style={{ color: colors.muted }}>
                  Use the pencil above to start typing. Your message appears
                  directly on the icing. Weddings, graduations, anniversaries,
                  thank-yous or any celebration — no age or number required.
                </Text>
                {cake ? (
                  <View
                    testID="diy-summary"
                    style={{
                      padding: 16,
                      gap: 8,
                      borderRadius: 22,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                    }}
                  >
                    <Text
                      style={{
                        color: colors.ink,
                        fontWeight: "800",
                        fontSize: 16,
                      }}
                    >
                      Your build sheet
                    </Text>
                    {previewImage ? (
                      <LoadingImage
                        testID="diy-build-sheet-preview"
                        source={{ uri: previewImage }}
                        contentFit="contain"
                        accessibilityLabel="Your actual cake design, including the message and decorations"
                        style={{
                          width: "100%",
                          aspectRatio: 1.7,
                          borderRadius: 16,
                        }}
                      />
                    ) : (
                      <Text style={{ color: colors.muted }}>
                        Your complete design is shown in the live 3D preview
                        above.
                      </Text>
                    )}
                    <Text style={{ color: colors.ink, fontWeight: "700" }}>
                      {cake.name}
                      {kg ? ` · ${kg} kg` : ""}
                      {serves ? ` · serves ${serves}` : ""}
                    </Text>
                    <Text style={{ color: colors.muted }}>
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
                ) : null}
                {quote ? (
                  <>
                    <Text
                      style={{
                        color: colors.ink,
                        fontWeight: "800",
                        fontSize: 25,
                      }}
                    >
                      {cash(quote.subtotal_minor)}
                    </Text>
                    <Notice message={quote.preview_notice} />
                  </>
                ) : null}
                <Notice message="Your build sheet goes straight to our kitchen with your order, with no extra approval step. The 3D cake is an illustration of your choices; hand-made cakes can differ slightly. Delivery is quoted at checkout." />
              </>
            ) : null}
            {error ? <Notice error message={error} /> : null}
            {drafts.some((d) => d.version.startsWith("inventory-")) ? (
              <Disclosure title="Your saved creations">
                {drafts
                  .filter((d) => d.version.startsWith("inventory-"))
                  .map((d) => (
                    <View key={d.id} style={{ gap: 10, paddingVertical: 12 }}>
                      <View
                        style={{
                          borderRadius: 22,
                          overflow: "hidden",
                          backgroundColor:
                            d.version === "inventory-v2"
                              ? colors.surfaceRaised
                              : "#38243B",
                          borderWidth: 1,
                          borderColor: colors.border,
                        }}
                      >
                        {d.version === "inventory-v2" ? (
                          <TierStackPreview
                            colours={
                              d.selections.tier_colours?.length
                                ? d.selections.tier_colours
                                : [d.selections.colour?.[0] || "#FFF3D6"]
                            }
                            shape={
                              d.selections.shape?.[0] === "square"
                                ? "square"
                                : "round"
                            }
                            accent={d.selections.accent?.[0] || "#FFFFFF"}
                            border={
                              (d.selections.border?.[0] as Border) || "rosettes"
                            }
                          />
                        ) : (
                          <CakeCanvas
                            compact
                            colour={d.selections.colour?.[0] || "#FFF3D6"}
                            message={d.message}
                            decorations={d.selections.candle_ring?.length || 0}
                          />
                        )}
                        <Text
                          style={{
                            color:
                              d.version === "inventory-v2"
                                ? colors.muted
                                : "#EED9E5",
                            fontSize: 11,
                            paddingHorizontal: 14,
                            paddingBottom: 12,
                          }}
                        >
                          Your saved design preview
                        </Text>
                      </View>
                      <Text style={{ color: colors.ink, fontWeight: "700" }}>
                        {d.name}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {d.message || "A little magic in the making"}
                      </Text>
                      <View style={{ flexDirection: "row", gap: 10 }}>
                        <Button
                          label="Continue creating"
                          size="sm"
                          disabled={busy}
                          onPress={() => void restoreDraft(d)}
                        />
                        <Button
                          label="Remove"
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onPress={() => deleteDesign(owner, d.id)}
                        />
                      </View>
                    </View>
                  ))}
              </Disclosure>
            ) : null}
          </>
        )}
      </ScrollView>
      {keyboard.editing ? (
        <View
          testID="diy-typing-actions"
          style={{
            paddingHorizontal: 16,
            paddingVertical: 8,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <Button
            label={mode === "diy" && step === 0 ? "See matching cakes" : "Done"}
            accessibilityLabel="Finish typing and close the keyboard"
            onPress={() => {
              if (mode === "diy" && step === 0) setSubmitted(search.trim());
              keyboard.dismiss();
            }}
          />
        </View>
      ) : mode === "diy" ? (
        <View
          testID="diy-fixed-actions"
          style={{
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: Math.max(12, insets.bottom + 8),
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.surface,
            flexDirection: "row",
            gap: 10,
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
              onPress={saveDraft}
              style={{ maxWidth: "42%" }}
            />
          ) : null}
          <Button
            size={compact ? "sm" : "md"}
            label={
              step < LAST_STEP
                ? `Next: ${STEPS[step + 1]}`
                : quote
                  ? compact
                    ? "Add to bag"
                    : "Add my creation to bag"
                  : compact
                    ? "Check price"
                    : "Confirm my design price"
            }
            style={{ flex: 1 }}
            disabled={!cake || busy || (step >= 3 && !!missingDigit)}
            loading={busy}
            onPress={() => {
              if (step < LAST_STEP) {
                setCompletedSteps((v) => [...new Set([...v, step])]);
                setStep((s) => s + 1);
              } else if (quote) add();
              else void review();
            }}
          />
        </View>
      ) : null}
    </Screen>
  );
}
