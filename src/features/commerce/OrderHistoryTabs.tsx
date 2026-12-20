import { CompactTabs } from "@/components/ui/CompactTabs";
import { selectionFeedback } from "@/native/haptics";
import type { ReactNode } from "react";
import { PanResponder, Platform, View } from "react-native";

type Scope = "active" | "past";

/** Swiping the list turns the page. Dragging the tab itself moves the pill. */
export function OrderHistorySwipe({
  tab,
  enabled,
  onChange,
  children,
}: {
  tab: Scope;
  enabled: boolean;
  onChange: (tab: Scope) => void;
  children: ReactNode;
}) {
  const direction = tab === "active" ? -1 : 1;
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) =>
      enabled &&
      g.numberActiveTouches === 1 &&
      g.x0 > 24 &&
      g.dx * direction > 12 &&
      Math.abs(g.dx) > Math.abs(g.dy) * 1.8,
    onPanResponderRelease: (_, g) => {
      if (
        !enabled ||
        g.dx * direction < 40 ||
        Math.abs(g.dx) <= Math.abs(g.dy) * 1.5
      )
        return;
      void selectionFeedback();
      onChange(tab === "active" ? "past" : "active");
    },
  });
  return (
    <View
      {...swipe.panHandlers}
      style={Platform.OS === "web" ? { touchAction: "pan-y" } : undefined}
    >
      {children}
    </View>
  );
}

export function OrderHistoryTabs({
  tab,
  onChange,
}: {
  tab: Scope;
  onChange: (tab: Scope) => void;
}) {
  return (
    <CompactTabs<Scope>
      label="Order history"
      slide
      value={tab}
      items={[
        {
          id: "active",
          label: "Active",
          accessibilityLabel: "Active orders",
          icon: "time-outline",
          activeIcon: "time",
        },
        {
          id: "past",
          label: "Past",
          accessibilityLabel: "Past orders",
          icon: "receipt-outline",
          activeIcon: "receipt",
        },
      ]}
      onChange={(value) => {
        if (value !== tab) void selectionFeedback();
        onChange(value);
      }}
    />
  );
}
