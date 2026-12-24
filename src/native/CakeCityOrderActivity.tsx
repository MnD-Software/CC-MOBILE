import {
  Capsule,
  Circle,
  HStack,
  Image,
  Spacer,
  Text,
  VStack,
  ZStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityLabel,
  animation,
  Animation,
  contentTransition,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  padding,
} from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";

export type OrderActivityProps = {
  orderNumber: string;
  stage?: string;
  fulfilment?: string;
  statusLabel: string;
  compactLabel: string;
  updatedAt: string;
  arrivalLabel?: string;
};

function OrderActivity(
  props: OrderActivityProps,
  environment: LiveActivityEnvironment,
) {
  "widget";
  // The extension evaluates this function in its own JS runtime. Keep the
  // presentation self-contained and tolerate activities from the prior layout.
  // A stale activity still has a verified milestone. Only the age and ETA
  // change until the customer opens the order or a new update arrives.
  const stale = environment.isStale && props.stage !== "completed";
  const dim = environment.isLuminanceReduced;
  const dark = environment.colorScheme === "dark";
  const travelling = props.stage === "out_for_delivery";
  const pickup = props.fulfilment === "pickup" && !travelling;
  const delivery = props.fulfilment === "delivery" || travelling;
  const ready = props.stage === "ready";
  const pink = dim ? "#FFFFFF" : "#FF70B8";
  const stage = {
    paid: {
      step: 1,
      symbol: "birthday.cake.fill",
      tint: pink,
      ink: "#AC005B",
      title: props.statusLabel,
      short: props.compactLabel,
    },
    preparing: {
      step: 2,
      symbol: "oven.fill",
      tint: "#FFC680",
      ink: "#984600",
      title: "In the kitchen",
      short: "In prep",
    },
    ready: {
      step: 3,
      symbol: pickup
        ? "bag.fill"
        : delivery
          ? "gift.fill"
          : "birthday.cake.fill",
      tint: pink,
      ink: "#AC005B",
      title: pickup
        ? "Ready for pickup"
        : delivery
          ? "Ready for dispatch"
          : props.statusLabel,
      short: "Ready",
    },
    out_for_delivery: {
      step: 4,
      symbol: "box.truck.fill",
      tint: "#71D4FF",
      ink: "#006595",
      title: "On the way",
      short: "En route",
    },
    completed: {
      step: pickup ? 3 : 4,
      symbol: "checkmark.seal.fill",
      tint: "#65E5BE",
      ink: "#00674E",
      title: pickup ? "Collected" : delivery ? "Delivered" : "Order complete",
      short: "Done",
    },
    refresh: {
      step: 0,
      symbol: "birthday.cake.fill",
      tint: pink,
      ink: "#AC005B",
      title: "View your order",
      short: "Order",
    },
    previous: {
      step: 0,
      symbol: "birthday.cake.fill",
      tint: pink,
      ink: "#AC005B",
      title: props.statusLabel,
      short: props.compactLabel,
    },
  } as const;
  const display = stage[props.stage as keyof typeof stage] ?? stage.previous;
  const { step, symbol, title, short } = display;
  const transition =
    dim || environment.isActivityUpdateReduced
      ? []
      : [
          contentTransition("interpolate"),
          animation(
            Animation.easeInOut({ duration: 0.28 }),
            props.stage === "completed" ? 5 : step,
          ),
        ];
  const accent = dim ? "#FFFFFF" : display.tint;
  const ink = dark || dim ? accent : display.ink;
  const mode = pickup ? "Pickup" : delivery ? "Delivery" : "";
  const caption =
    travelling && !stale && props.arrivalLabel
      ? "Est. arrival " + props.arrivalLabel
      : (mode && !ready && !travelling ? mode + "  ·  " : "") +
        (stale ? "Last checked " : "Updated ") +
        props.updatedAt;
  const spokenStatus =
    "Cake City. " + title + (stale ? ". Last checked " + props.updatedAt : "");
  // A single silhouette and keyline in every presentation. Keep the glyph
  // optically centred inside the Island's tighter vertical bounds.
  const wide = travelling || symbol === "birthday.cake.fill";
  const badge = (color: string, diameter: number) => {
    const small = diameter < 30;
    const face = dim ? "#19191C" : small || dark ? "#251925" : "#FFFFFF";
    return (
      <ZStack modifiers={[accessibilityLabel(spokenStatus)]}>
        <Circle
          modifiers={[
            frame({ width: diameter, height: diameter }),
            foregroundStyle(dim ? "#58585C" : color + (small ? "BD" : "66")),
          ]}
        />
        <Circle
          modifiers={[
            frame({ width: diameter - 2, height: diameter - 2 }),
            foregroundStyle(face),
          ]}
        />
        <Circle
          modifiers={[
            frame({ width: diameter - 2, height: diameter - 2 }),
            foregroundStyle(color + (dim ? "00" : "18")),
          ]}
        />
        <Image
          systemName={symbol}
          color={color}
          size={small ? (wide ? 13 : 14) : wide ? 21 : 23}
          modifiers={transition}
        />
      </ZStack>
    );
  };
  const brand = (
    <Text
      modifiers={[
        font({ size: 14, weight: "bold", design: "rounded" }),
        foregroundStyle(pink),
      ]}
    >
      Cake City
    </Text>
  );
  // Only verified milestones, never elapsed time or an estimated delivery date.
  const steps = pickup ? [1, 2, 3] : [1, 2, 3, 4];
  const rail =
    (pickup || delivery) && step > 0 ? (
      <HStack
        spacing={4}
        modifiers={[
          accessibilityLabel("Stage " + step + " of " + steps.length),
        ]}
      >
        {steps.map((n) => (
          <Capsule
            key={n}
            modifiers={[
              frame({ height: 4 }),
              foregroundStyle(n <= step ? accent : "#3A3842"),
              ...transition,
            ]}
          />
        ))}
      </HStack>
    ) : null;
  return {
    compactLeading: badge(accent, 23),
    compactTrailing: (
      <Text
        modifiers={[
          font({ size: 11, weight: "semibold", design: "rounded" }),
          ...transition,
          foregroundStyle(stale && !dim ? "#D5D3DC" : "#FFFFFF"),
          lineLimit(1),
          minimumScaleFactor(0.82),
        ]}
      >
        {stale ? props.updatedAt : short}
      </Text>
    ),
    minimal: badge(accent, 22),
    expandedLeading: brand,
    expandedTrailing: (
      <Text
        modifiers={[
          foregroundStyle("#C7C5CF"),
          font({ size: 11, weight: "medium", design: "monospaced" }),
          lineLimit(1),
          minimumScaleFactor(0.8),
        ]}
      >
        {"#" + props.orderNumber}
      </Text>
    ),
    expandedBottom: (
      <VStack
        alignment="leading"
        spacing={12}
        modifiers={[padding({ horizontal: 6, top: 8, bottom: 5 })]}
      >
        <HStack spacing={11}>
          {badge(accent, 42)}
          <VStack alignment="leading" spacing={3}>
            <Text
              modifiers={[
                font({ size: 18, weight: "bold", design: "rounded" }),
                ...transition,
                foregroundStyle("#FFFFFF"),
                lineLimit(2),
                minimumScaleFactor(0.85),
              ]}
            >
              {title}
            </Text>
            <Text
              modifiers={[
                font({ size: 12, weight: "medium" }),
                foregroundStyle("#C7C5CF"),
                lineLimit(1),
                minimumScaleFactor(0.85),
              ]}
            >
              {caption}
            </Text>
          </VStack>
          <Spacer />
          <Image systemName="chevron.right" color="#B1AEBB" size={11} />
        </HStack>
        {rail}
      </VStack>
    ),
    banner: (
      <HStack spacing={12} modifiers={[padding({ all: 16 })]}>
        {badge(ink, 42)}
        <VStack alignment="leading" spacing={3}>
          <Text
            modifiers={[
              font({ size: 12, weight: "semibold" }),
              foregroundStyle(ink),
              lineLimit(1),
              minimumScaleFactor(0.8),
            ]}
          >
            {"Cake City  ·  #" + props.orderNumber}
          </Text>
          <Text
            modifiers={[
              font({ size: 18, weight: "bold", design: "rounded" }),
              ...transition,
              lineLimit(2),
              minimumScaleFactor(0.85),
            ]}
          >
            {title}
          </Text>
          <Text
            modifiers={[
              font({ size: 12 }),
              lineLimit(1),
              minimumScaleFactor(0.8),
            ]}
          >
            {caption}
          </Text>
        </VStack>
        <Spacer />
      </HStack>
    ),
  };
}

export default createLiveActivity<OrderActivityProps>(
  "CakeCityOrder",
  OrderActivity,
);
