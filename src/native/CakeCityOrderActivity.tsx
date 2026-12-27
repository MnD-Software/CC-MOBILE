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
  resizable,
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
  simbaUri?: string;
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
  const confirmed =
    props.stage === "paid" ||
    props.stage === "confirmed" ||
    props.stage === "processing";
  const display = confirmed
    ? stage.paid
    : (stage[props.stage as keyof typeof stage] ?? stage.previous);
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
  const compactArrival =
    travelling && !stale && props.arrivalLabel
      ? props.arrivalLabel
          .replace(" EAT", "")
          .replace(" AM", "a")
          .replace(" PM", "p")
      : "";
  const spokenStatus =
    "Cake City. " + title + (stale ? ". Last checked " + props.updatedAt : "");
  // A single silhouette and keyline in every presentation. Keep the glyph
  // optically centred inside the Island's tighter vertical bounds.
  const wide = travelling || symbol === "birthday.cake.fill";
  const badge = (color: string, diameter: number) => {
    const small = diameter < 30;
    const simba =
      confirmed &&
      props.simbaUri?.startsWith("file://") &&
      props.simbaUri.endsWith("/cake-city-chef-v1.png");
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
            foregroundStyle(simba ? "#AD0058" : face),
          ]}
        />
        <Circle
          modifiers={[
            frame({ width: diameter - 2, height: diameter - 2 }),
            foregroundStyle(color + (dim ? "00" : "18")),
          ]}
        />
        {simba ? (
          <Image
            uiImage={props.simbaUri}
            modifiers={[
              resizable(),
              frame({ width: diameter - 2, height: diameter - 2 }),
            ]}
          />
        ) : (
          <Image
            systemName={symbol}
            color={color}
            size={small ? (wide ? 13 : 14) : wide ? 21 : 23}
            modifiers={transition}
          />
        )}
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
  const steps = pickup ? [1, 2, 3, 4] : [1, 2, 3, 4, 5];
  const position = props.stage === "completed" ? steps.length : step;
  const next = confirmed
    ? "In the kitchen"
    : props.stage === "preparing"
      ? pickup
        ? "Ready for pickup"
        : delivery
          ? "Packed for delivery"
          : "Ready"
      : ready
        ? pickup
          ? "Collect your cake"
          : delivery
            ? "On the way"
            : ""
        : travelling
          ? "Delivery"
          : "";
  const rail =
    (pickup || delivery) && step > 0 ? (
      <HStack
        spacing={4}
        modifiers={[
          accessibilityLabel("Stage " + position + " of " + steps.length),
        ]}
      >
        {steps.map((n) => (
          <Capsule
            key={n}
            modifiers={[
              frame({ height: 4 }),
              foregroundStyle(
                n < position
                  ? dim
                    ? "#DADAE0"
                    : "#65E5BE"
                  : n === position
                    ? accent
                    : "#3A3842",
              ),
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
        {stale ? props.updatedAt : compactArrival || short}
      </Text>
    ),
    minimal: badge(accent, 22),
    expandedLeading: (
      <HStack spacing={4}>
        {confirmed ? (
          <Image systemName="checkmark.seal.fill" color={pink} size={14} />
        ) : null}
        {brand}
      </HStack>
    ),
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
        spacing={8}
        modifiers={[padding({ horizontal: 6, top: 5, bottom: 4 })]}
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
        {!stale && step > 0 && (pickup || delivery) ? (
          <HStack spacing={5}>
            <Text
              modifiers={[
                font({ size: 11, weight: "semibold", design: "rounded" }),
                foregroundStyle(accent),
                lineLimit(1),
              ]}
            >
              {"Stage " + position + " of " + steps.length}
            </Text>
            <Spacer />
            <Text
              modifiers={[
                font({ size: 11, weight: "medium" }),
                foregroundStyle("#C7C5CF"),
                lineLimit(1),
              ]}
            >
              {travelling && props.arrivalLabel
                ? "Updated " + props.updatedAt
                : ready && pickup
                  ? "Show your order number"
                  : mode}
            </Text>
          </HStack>
        ) : null}
        {next && !stale ? (
          <HStack spacing={6}>
            <Image
              systemName={
                confirmed ? "oven.fill" : pickup ? "bag.fill" : "box.truck.fill"
              }
              color={accent}
              size={12}
            />
            <Text
              modifiers={[
                font({ size: 12, weight: "semibold", design: "rounded" }),
                foregroundStyle("#E6E3ED"),
                lineLimit(1),
                minimumScaleFactor(0.8),
              ]}
            >
              {"Next · " + next}
            </Text>
          </HStack>
        ) : null}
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
          {rail}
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
